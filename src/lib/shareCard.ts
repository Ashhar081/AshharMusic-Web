import { Track } from '../types';

export type ShareCardThemeId = 'emerald' | 'obsidian' | 'sunset' | 'ocean' | 'glass';

export const SHARE_CARD_THEMES: { id: ShareCardThemeId; label: string; bg1: string; bg2: string; accent: string; text: string; muted: string }[] = [
  { id: 'emerald', label: 'Emerald', bg1: '#0E2417', bg2: '#050605', accent: '#1ED760', text: '#F4F7F5', muted: '#9BB0A3' },
  { id: 'obsidian', label: 'Obsidian', bg1: '#1A1A22', bg2: '#070709', accent: '#F4F7F5', text: '#FFFFFF', muted: '#A1A1AA' },
  { id: 'sunset', label: 'Sunset', bg1: '#4C1D24', bg2: '#1A0B10', accent: '#F59E0B', text: '#FFF7ED', muted: '#FDBA74' },
  { id: 'ocean', label: 'Ocean', bg1: '#0C2D48', bg2: '#050B14', accent: '#38BDF8', text: '#F0F9FF', muted: '#7DD3FC' },
  { id: 'glass', label: 'Violet', bg1: '#2E1065', bg2: '#0C0714', accent: '#C084FC', text: '#FAF5FF', muted: '#D8B4FE' },
];

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export async function renderShareCardDataUrl(
  track: Track,
  options?: { themeId?: ShareCardThemeId; lyricsLines?: string[] },
): Promise<string> {
  const theme = SHARE_CARD_THEMES.find((t) => t.id === options?.themeId) || SHARE_CARD_THEMES[0];
  const lyricsLines = (options?.lyricsLines || []).map((l) => l.trim()).filter(Boolean).slice(0, 5);
  const hasLyrics = lyricsLines.length > 0;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, theme.bg1);
  bg.addColorStop(1, theme.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(540, 360, 60, 540, 360, 620);
  glow.addColorStop(0, `${theme.accent}44`);
  glow.addColorStop(1, `${theme.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Inner card frame
  drawRoundedRect(ctx, 76, 92, W - 152, H - 184, 52);
  ctx.fillStyle = 'rgba(10, 12, 14, 0.72)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `${theme.accent}55`;
  ctx.stroke();

  if (hasLyrics) {
    // Lyrics Share Mode: small art header + big expressive lyric lines
    const artSize = 148;
    ctx.save();
    drawRoundedRect(ctx, 144, 168, artSize, artSize, 26);
    ctx.clip();
    await drawArtwork(ctx, track, 144, 168, artSize, theme.accent);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.text;
    ctx.font = '700 44px Poppins, sans-serif';
    ctx.fillText(wrapText(ctx, track.title, 610, 1)[0] || track.title, 324, 232);
    ctx.fillStyle = theme.muted;
    ctx.font = '500 32px Poppins, sans-serif';
    ctx.fillText(track.artist.slice(0, 32), 324, 282);

    ctx.fillStyle = theme.text;
    ctx.font = '700 54px Poppins, sans-serif';
    let y = 445;
    for (const line of lyricsLines) {
      const wrapped = wrapText(ctx, line, 792, 2);
      for (const wLine of wrapped) {
        ctx.fillText(wLine, 144, y);
        y += 76;
      }
      y += 22;
    }
  } else {
    // Cover Card Mode
    const artSize = 680;
    const artX = (W - artSize) / 2;
    const artY = 176;
    ctx.save();
    drawRoundedRect(ctx, artX, artY, artSize, artSize, 36);
    ctx.clip();
    await drawArtwork(ctx, track, artX, artY, artSize, theme.accent);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.text;
    ctx.font = '700 58px Poppins, sans-serif';
    const titleLines = wrapText(ctx, track.title, 760, 2);
    titleLines.forEach((ln, idx) => {
      ctx.fillText(ln, 152, 955 + idx * 68);
    });
    ctx.fillStyle = theme.muted;
    ctx.font = '500 38px Poppins, sans-serif';
    ctx.fillText(track.artist.slice(0, 38), 152, 955 + titleLines.length * 68 + 18);
  }

  // Footer branding
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(182, 1170, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070908';
  ctx.font = '800 28px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AM', 182, 1180);

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.text;
  ctx.font = '700 34px Poppins, sans-serif';
  ctx.fillText('AshharMusic', 236, 1168);
  ctx.fillStyle = theme.muted;
  ctx.font = '500 24px Poppins, sans-serif';
  ctx.fillText(hasLyrics ? 'Synced Lyrics Card · Web & Android' : 'Play full songs on AshharMusic', 236, 1200);

  return canvas.toDataURL('image/png');
}

export async function renderWrappedVerdictCard(stats: {
  totalPlays: number;
  totalMinutes: number;
  topSong: string;
  topArtist: string;
  archetype: string;
}): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0B3B24');
  bg.addColorStop(0.5, '#090D0B');
  bg.addColorStop(1, '#1A0B2E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, 76, 92, W - 152, H - 184, 52);
  ctx.fillStyle = 'rgba(12,12,16,0.72)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(30,215,96,0.45)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1ED760';
  ctx.font = '700 30px Poppins, sans-serif';
  ctx.fillText('ASHHARMUSIC WRAPPED', 148, 210);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 68px Poppins, sans-serif';
  ctx.fillText(stats.archetype, 148, 315);

  const items = [
    ['TOTAL MINUTES', `${stats.totalMinutes} min`],
    ['TOTAL PLAYS', String(stats.totalPlays)],
    ['TOP ARTIST', stats.topArtist.slice(0, 24)],
    ['TOP SONG', stats.topSong.slice(0, 24)],
  ];
  let y = 470;
  for (const [k, v] of items) {
    ctx.fillStyle = '#9AA6A0';
    ctx.font = '600 24px Poppins, sans-serif';
    ctx.fillText(k, 148, y);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 48px Poppins, sans-serif';
    ctx.fillText(v, 148, y + 58);
    y += 148;
  }

  ctx.fillStyle = '#1ED760';
  ctx.beginPath();
  ctx.arc(182, 1170, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070908';
  ctx.font = '800 28px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AM', 182, 1180);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px Poppins, sans-serif';
  ctx.fillText('AshharMusic', 236, 1178);

  return canvas.toDataURL('image/png');
}

async function drawArtwork(
  ctx: CanvasRenderingContext2D,
  track: Track,
  x: number,
  y: number,
  size: number,
  accent: string,
) {
  let drew = false;
  if (track.artworkUrl) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('art'));
        img.src = track.artworkUrl;
      });
      ctx.drawImage(img, x, y, size, size);
      drew = true;
    } catch {
      drew = false;
    }
  }
  if (!drew) {
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, '#0B1D14');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#070908';
    ctx.font = `800 ${Math.round(size * 0.28)}px Poppins, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('AM', x + size / 2, y + size * 0.59);
  }
}
