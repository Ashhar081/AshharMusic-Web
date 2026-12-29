import { Track } from '../types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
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

export async function renderShareCardDataUrl(track: Track): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Obsidian & Emerald atmospheric backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0E2417');
  bg.addColorStop(0.48, '#090D0B');
  bg.addColorStop(1, '#050605');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(540, 390, 60, 540, 390, 560);
  glow.addColorStop(0, 'rgba(30,215,96,0.28)');
  glow.addColorStop(1, 'rgba(30,215,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Inner card frame
  drawRoundedRect(ctx, 84, 96, W - 168, H - 192, 48);
  ctx.fillStyle = 'rgba(15, 19, 17, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(30, 215, 96, 0.35)';
  ctx.stroke();

  // Artwork
  const artSize = 680;
  const artX = (W - artSize) / 2;
  const artY = 176;
  ctx.save();
  drawRoundedRect(ctx, artX, artY, artSize, artSize, 32);
  ctx.clip();
  let drewImage = false;
  if (track.artworkUrl) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('art'));
        img.src = track.artworkUrl;
      });
      ctx.drawImage(img, artX, artY, artSize, artSize);
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }
  if (!drewImage) {
    const fallback = ctx.createLinearGradient(artX, artY, artX + artSize, artY + artSize);
    fallback.addColorStop(0, '#1ED760');
    fallback.addColorStop(1, '#0D2618');
    ctx.fillStyle = fallback;
    ctx.fillRect(artX, artY, artSize, artSize);
    ctx.fillStyle = '#070908';
    ctx.font = '800 180px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AM', W / 2, artY + 410);
  }
  ctx.restore();

  // Song title & artist
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F4F7F5';
  ctx.font = '700 58px Poppins, sans-serif';
  const titleLines = wrapText(ctx, track.title, 760, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 160, 955 + idx * 68);
  });

  ctx.fillStyle = '#9BB0A3';
  ctx.font = '500 38px Poppins, sans-serif';
  ctx.fillText(track.artist.slice(0, 38), 160, 955 + titleLines.length * 68 + 18);

  // Footer branding
  ctx.fillStyle = '#1ED760';
  ctx.beginPath();
  ctx.arc(196, 1170, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070908';
  ctx.font = '800 28px Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AM', 196, 1180);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F4F7F5';
  ctx.font = '700 34px Poppins, sans-serif';
  ctx.fillText('AshharMusic', 250, 1168);
  ctx.fillStyle = '#9BB0A3';
  ctx.font = '500 24px Poppins, sans-serif';
  ctx.fillText('Listen on Web, Desktop & Android', 250, 1200);

  return canvas.toDataURL('image/png');
}
