import type { GearSlot, GearRarity } from './types';
import { RARITY_COLORS } from './data';

export function drawGearArt(canvas: HTMLCanvasElement, slot: GearSlot, rarity: GearRarity) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = canvas.height = 32;
  const gem = RARITY_COLORS[rarity].text;
  const shape = (fill: string, points: number[]) => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.strokeStyle = '#211a17';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  switch (slot) {
    case 'weapon':
      shape('#8e5d39', [4, 25, 10, 19, 14, 23, 8, 29]);
      shape('#bacbd6', [10, 19, 23, 6, 28, 4, 27, 11, 14, 23]);
      shape('#edebe0', [11, 19, 28, 4, 24, 10, 14, 20]);
      shape('#d29c50', [6, 17, 9, 14, 18, 23, 15, 26]);
      break;
    case 'armor':
      shape('#7e929b', [3, 9, 11, 5, 16, 10, 21, 5, 29, 9, 28, 18, 23, 17, 24, 27, 8, 27, 9, 17, 4, 18]);
      shape('#b9c7c7', [10, 10, 16, 14, 22, 10, 21, 20, 16, 23, 11, 20]);
      shape(gem, [8, 23, 24, 23, 24, 26, 8, 26]);
      break;
    case 'ring':
      ctx.beginPath();
      ctx.ellipse(16, 19, 9, 8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#211a17';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#d8a655';
      ctx.lineWidth = 4;
      ctx.stroke();
      shape(gem, [10, 10, 13, 5, 19, 5, 22, 10, 16, 16]);
      break;
    case 'charm':
      ctx.beginPath();
      ctx.arc(16, 8, 9, 0, Math.PI);
      ctx.strokeStyle = '#bf9a61';
      ctx.lineWidth = 2;
      ctx.stroke();
      shape('#9e753f', [16, 12, 24, 20, 16, 29, 8, 20]);
      shape(gem, [16, 16, 20, 20, 16, 25, 12, 20]);
      break;
  }
}
