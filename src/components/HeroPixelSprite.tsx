import { useEffect, useRef } from 'react';
import {
  HERO_SPRITE_H,
  HERO_SPRITE_W,
  getBellSpriteCanvas,
  getHeroSpriteCanvas,
  type HeroFrameKey,
} from '../game/PixelArtSprites';
import type { ArtificialBellId, HeroId } from '../game/types';

interface HeroPixelSpriteProps {
  heroId: HeroId;
  auraColor?: string;
  scale?: number;
  className?: string;
}

const IDLE_CYCLE: HeroFrameKey[] = ['idle0', 'idle1', 'idle2', 'idle3'];

export function HeroPixelSprite({
  heroId,
  auraColor = '#d9a441',
  scale = 2,
  className = '',
}: HeroPixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Strict integer pixel multiplier (1x = 80x72px for compact cards, 2x = 160x144px for large previews)
  // so imageRendering: 'pixelated' NEVER unevenly doubles every 6th pixel column!
  const intMult = scale >= 3 ? 2 : 1;
  // Hero canvas is 2x hi-bit (192x176), so display at 96x88 or 192x176 cleanly without ballooning UI cards!
  const displayW = Math.round((HERO_SPRITE_W / 2) * intMult);
  const displayH = Math.round((HERO_SPRITE_H / 2) * intMult);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const draw = () => {
      const spr = getHeroSpriteCanvas(heroId, IDLE_CYCLE[frame % IDLE_CYCLE.length], auraColor);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(spr, 0, 0, canvas.width, canvas.height);
    };

    draw();
    const id = window.setInterval(() => {
      frame += 1;
      draw();
    }, 240);

    return () => window.clearInterval(id);
  }, [heroId, auraColor]);

  return (
    <canvas
      ref={canvasRef}
      width={HERO_SPRITE_W}
      height={HERO_SPRITE_H}
      className={className}
      style={{
        width: `${displayW}px`,
        height: `${displayH}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
}

interface ArtificialBellSpriteProps {
  bellId: ArtificialBellId;
  cracked?: boolean;
  size?: number;
  className?: string;
}

export function ArtificialBellSprite({
  bellId,
  cracked = false,
  size = 32,
  className = '',
}: ArtificialBellSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Snap size to clean integer or half-integer multiple of 32px (32 or 64) when close
  const cleanSize = size >= 48 ? 64 : 32;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const spr = getBellSpriteCanvas(bellId, cracked);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(spr, 0, 0);
  }, [bellId, cracked]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      className={className}
      style={{
        width: `${cleanSize}px`,
        height: `${cleanSize}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
}
