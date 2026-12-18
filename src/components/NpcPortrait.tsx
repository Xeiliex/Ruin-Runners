import { ASSETS } from '../game/data';
import type { CampNpcKind } from '../game/types';

const NPC_META: Record<CampNpcKind, { name: string; title: string }> = {
  smith: { name: 'Master Bram', title: 'Salvage Weaponsmith' },
  brasswright: { name: 'Chime-Wright Tala', title: 'Alchemical Bell-Caster' },
  cook: { name: 'Hearth-Cook Mara', title: 'Camp Quarter-Hearth' },
  quartermaster: { name: 'Old Fenn', title: 'Charter Quartermaster' },
};

interface NpcPortraitProps {
  kind: CampNpcKind;
  size?: 'sm' | 'md' | 'lg';
  accentColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NpcPortraitProps['size']>, string> = {
  sm: 'w-14 h-14 rounded-md',
  md: 'w-24 h-24 rounded-lg',
  lg: 'w-full aspect-square rounded-lg',
};

export function NpcPortrait({
  kind,
  size = 'lg',
  accentColor = '#d9a441',
  className = '',
}: NpcPortraitProps) {
  const meta = NPC_META[kind];
  return (
    <div
      className={`relative overflow-hidden bg-[#14100d] border-2 shrink-0 shadow-inner ${SIZE_CLASSES[size]} ${className}`}
      style={{ borderColor: `${accentColor}88` }}
    >
      <img
        src={ASSETS.npcPortraits[kind]}
        alt={`${meta.name} — ${meta.title}`}
        className="w-full h-full object-cover object-top select-none"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,12,9,0.08) 0%, rgba(16,12,9,0) 58%, rgba(14,10,8,0.58) 100%)',
        }}
      />
    </div>
  );
}
