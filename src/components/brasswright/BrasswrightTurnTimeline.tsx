import React from 'react';
import { Clock } from 'lucide-react';
import type { InitiativeEntry } from '../../game/combat/CombatSimulation';

export interface BrasswrightTurnTimelineProps {
  entries: InitiativeEntry[];
  activeActorId: string | null;
}

export const BrasswrightTurnTimeline: React.FC<BrasswrightTurnTimelineProps> = ({
  entries,
  activeActorId,
}) => {
  const alive = entries.filter((e) => !e.defeated);
  if (alive.length === 0) return null;

  return (
    <div className="pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#b08d57]/60 bg-[#11161d]/88 shadow-md">
      <Clock className="w-3 h-3 text-[#d4af6a] shrink-0" />
      <span className="text-[10px] uppercase tracking-wider text-[#9eb4c2] mr-1">
        Timeline
      </span>
      {alive.slice(0, 5).map((entry) => {
        const isActive = entry.actorId === activeActorId;
        const isPlayer = entry.team === 'player';
        return (
          <div
            key={entry.actorId}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border flex items-center gap-1 ${
              isActive
                ? 'border-[#e5c17d] bg-[#2a3946] text-[#f7efe0] shadow-sm'
                : isPlayer
                  ? 'border-[#5a7d95]/70 bg-[#16222c] text-[#b9d2e3]'
                  : 'border-[#7c5c3e]/70 bg-[#231b16] text-[#d6bfa3]'
            }`}
          >
            <span>{entry.label}</span>
            <span className="font-mono text-[9px] opacity-75">
              {entry.nextReadySec.toFixed(1)}s
            </span>
          </div>
        );
      })}
    </div>
  );
};
