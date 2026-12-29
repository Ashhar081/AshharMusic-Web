/**
 * Production resilience layer for browser fetches:
 * - Per-request timeout (AbortController)
 * - In-flight request deduplication
 * - In-memory TTL cache (reduces duplicate bandwidth & speeds up navigation)
 * - Stale-request cancellation by key (search debounce safety)
 * - Exponential backoff + jitter retry on transient errors / 5xx / 429
 * - Lightweight per-host circuit breaker (fails fast for 20s when upstream is down)
 */

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

interface CircuitState {
  failures: number;
  openUntil: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();
const activeByCancelKey = new Map<string, AbortController>();
const circuits = new Map<string, CircuitState>();

const MAX_CACHE_ENTRIES = 120;
const CIRCUIT_THRESHOLD = 4;
const CIRCUIT_COOLDOWN_MS = 20_000;

function getHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'unknown';
  }
}

function isCircuitOpen(host: string): boolean {
  const state = circuits.get(host);
  if (!state) return false;
  if (Date.now() < state.openUntil) return true;
  if (state.openUntil > 0 && Date.now() >= state.openUntil) {
    circuits.set(host, { failures: 0, openUntil: 0 });
  }
  return false;
}

function recordSuccess(host: string): void {
  circuits.delete(host);
}

function recordFailure(host: string): void {
  const prev = circuits.get(host) || { failures: 0, openUntil: 0 };
  const nextFailures = prev.failures + 1;
  circuits.set(host, {
    failures: nextFailures,
    openUntil: nextFailures >= CIRCUIT_THRESHOLD ? Date.now() + CIRCUIT_COOLDOWN_MS : 0,
  });
}

function setCache(key: string, data: unknown, ttlMs: number): void {
  if (ttlMs <= 0) return;
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface ResilientFetchOptions {
  timeoutMs?: number;
  retries?: number;
  cacheTtlMs?: number;
  cancelKey?: string;
  headers?: Record<string, string>;
}

export async function resilientFetchJson<T>(
  url: string,
  options: ResilientFetchOptions = {},
): Promise<T | null> {
  const { timeoutMs = 8500, retries = 2, cacheTtlMs = 0, cancelKey, headers } = options;

  // 1. Serve fresh cached response instantly
  if (cacheTtlMs > 0) {
    const hit = cache.get(url);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.data as T;
    }
    if (hit) cache.delete(url);
  }

  // 2. Circuit breaker fail-fast
  const host = getHost(url);
  if (isCircuitOpen(host)) return null;

  // 3. Cancel previous request for same logical key (e.g. fast typing in search)
  let callerController: AbortController | null = null;
  if (cancelKey) {
    activeByCancelKey.get(cancelKey)?.abort();
    callerController = new AbortController();
    activeByCancelKey.set(cancelKey, callerController);
  } else {
    // 4. Deduplicate identical concurrent GET requests
    const pending = inflight.get(url);
    if (pending) return pending as Promise<T | null>;
  }

  const run = (async (): Promise<T | null> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (callerController?.signal.aborted) return null;
      const attemptController = new AbortController();
      const onCallerAbort = () => attemptController.abort();
      callerController?.signal.addEventListener('abort', onCallerAbort, { once: true });
      const timer = window.setTimeout(() => attemptController.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          signal: attemptController.signal,
          headers: { Accept: 'application/json', ...(headers || {}) },
        });
        if (res.ok) {
          const data = (await res.json()) as T;
          recordSuccess(host);
          setCache(url, data, cacheTtlMs);
          return data;
        }
        // Do not retry client errors (except 429 rate-limit)
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          return null;
        }
        if (attempt === retries) {
          recordFailure(host);
          return null;
        }
      } catch {
        if (callerController?.signal.aborted) return null;
        if (attempt === retries) {
          recordFailure(host);
          return null;
        }
      } finally {
        window.clearTimeout(timer);
        callerController?.signal.removeEventListener('abort', onCallerAbort);
      }

      // Exponential backoff + random jitter (450ms, 1000ms, ...)
      const base = 450 * Math.pow(2, attempt);
      await sleep(base + Math.floor(Math.random() * 220));
    }
    return null;
  })();

  if (!cancelKey) {
    inflight.set(url, run);
  }
  try {
    return await run;
  } finally {
    if (!cancelKey) inflight.delete(url);
    else if (activeByCancelKey.get(cancelKey) === callerController) {
      activeByCancelKey.delete(cancelKey);
    }
  }
}

export function clearResilienceCache(): void {
  cache.clear();
  circuits.clear();
}
