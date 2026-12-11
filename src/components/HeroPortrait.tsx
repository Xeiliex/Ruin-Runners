import { ASSETS, HERO_PROFILES } from '../game/data';
import type { HeroId } from '../game/types';

// Exact mathematical crop coordinates from the 2720x1530 Tactics Bell UI & Portrait Asset Sheet
const PORTRAIT_CROPS: Record<HeroId, { x: string; y: string }> = {
  alina: { x: '84.33%', y: '20.90%' },
  sareth: { x: '84.33%', y: '43.41%' },
  garren: { x: '84.33%', y: '65.93%' },
  vespera: { x: '84.33%', y: '88.44%' },
};

interface HeroPortraitProps {
  heroId: HeroId;
  className?: string;
}

export function HeroPortrait({ heroId, className = 'w-14 h-14' }: HeroPortraitProps) {
  const crop = PORTRAIT_CROPS[heroId];
  const profile = HERO_PROFILES[heroId];

  return (
    <div
      role="img"
      aria-label={`${profile.name} — ${profile.title}`}
      className={`bg-[#1e1813] bg-no-repeat overflow-hidden shrink-0 ${className}`}
      style={{
        backgroundImage: `url(${ASSETS.tacticsBellSheet})`,
        backgroundSize: '1214.3% 683.0%',
        backgroundPosition: `${crop.x} ${crop.y}`,
      }}
    />
  );
}
