import React from 'react';
import { Play, Shield, Trash2, X } from 'lucide-react';
import type { CombatActor, CombatCommand, CombatCommandKind, CombatMode, CombatStructure } from '../../game/combat/CombatSimulation';
import { BrasswrightBadge, BrasswrightButton, BrasswrightPanel } from './BrasswrightPrimitives';

export interface BrasswrightTacticalPauseProps {
  mode?: CombatMode;
  activeActorId?: string | null;
  party?: CombatActor[];
  selectedActorId?: string;
  onSelectActor?: (actorId: string) => void;
  alina: CombatActor | undefined;
  reservedMp: number;
  targets: Array<{ kind: 'actor'; actor: CombatActor } | { kind: 'structure'; structure: CombatStructure }>;
  selectedTargetId: string | null;
  queue: CombatCommand[];
  maxQueue: number;
  feedback: string | null;
  onSelectTarget: (targetId: string) => void;
  onQueueCommand: (kind: CombatCommandKind) => void;
  onRemoveCommand: (commandId: string) => void;
  onClearQueue: () => void;
  onResume: () => void;
  onEndTurn?: () => void;
}

export const BrasswrightTacticalPause: React.FC<BrasswrightTacticalPauseProps> = ({
  mode = 'realtime',
  activeActorId = 'alina',
  party,
  selectedActorId,
  onSelectActor,
  alina,
  reservedMp,
  targets,
  selectedTargetId,
  queue,
  maxQueue,
  feedback,
  onSelectTarget,
  onQueueCommand,
  onRemoveCommand,
  onClearQueue,
  onResume,
  onEndTurn,
}) => {
  const isTurnBased = mode === 'turn_based';
  const isAlinaTurn = !isTurnBased || activeActorId === 'alina';
  const selected = targets.find((t) =>
    t.kind === 'actor' ? t.actor.actorId === selectedTargetId : t.structure.targetId === selectedTargetId
  );
  const availMp = Math.max(0, (alina?.mp ?? 0) - reservedMp);

  return (
    <div
      data-gamepad-ui="true"
      className="fixed inset-x-0 bottom-0 z-40 pointer-events-none p-4 flex flex-col items-center gap-2"
    >
      {/* Subtle top-center indicator keeping the battlefield unobstructed */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 pointer-events-none flex items-center gap-2 px-3 py-1.5 rounded border border-[#b08d57]/70 bg-[#11161d]/85 shadow-lg">
        <Shield className="w-3.5 h-3.5 text-[#7aa2b8]" />
        <span className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#f0e6d2]">
          {isTurnBased ? 'Turn-Based' : 'Tactical Pause'}
        </span>
        <span className="text-[10px] text-[#9eb4c2] font-mono">
          {isTurnBased ? `Active: ${activeActorId ?? '—'}` : `Queue ${queue.length}/${maxQueue}`}
        </span>
      </div>

      <BrasswrightPanel className="pointer-events-auto w-full max-w-4xl px-4 py-3 bg-[#11161d]/92 border-[#b08d57]/60">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
          {/* Column 1: Alina Status & Target Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {party && party.length > 1 && onSelectActor ? (
                  party.map((member) => {
                    const sel = (selectedActorId ?? alina?.actorId) === member.actorId;
                    return (
                      <button
                        key={member.actorId}
                        type="button"
                        onClick={() => onSelectActor(member.actorId)}
                        className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded border transition-colors ${
                          sel
                            ? 'border-[#d4af6a] bg-[#2a3946] text-[#f7efe0]'
                            : 'border-[#3d4c59] bg-[#161e26] text-[#9eb4c2] hover:border-[#7aa2b8]'
                        }`}
                      >
                        {member.label}
                      </button>
                    );
                  })
                ) : (
                  <span className="text-xs font-semibold tracking-wider uppercase text-[#f0e6d2]">
                    {alina?.label ?? 'Alina'}
                  </span>
                )}
              </div>
              <BrasswrightBadge tone="armed">
                HP {alina?.hp ?? 0}/{alina?.maxHp ?? 0} · MP {availMp}/{alina?.maxMp ?? 0}
                {reservedMp > 0 ? ` (${reservedMp} res.)` : ''}
              </BrasswrightBadge>
            </div>
            {alina && (alina.actionPhase === 'windup' || alina.actionPhase === 'recovery' || alina.cooldownSec > 0.01) && (
              <div className="text-[10px] font-mono text-[#7aa2b8]">
                {alina.actionPhase === 'windup' || alina.actionPhase === 'recovery'
                  ? `Active: ${alina.activeCommandKind?.replace('_', ' ') ?? alina.actionPhase} (${alina.actionTimerSec.toFixed(2)}s)`
                  : `Cooldown: ${alina.cooldownSec.toFixed(2)}s`}
              </div>
            )}
            <div className="text-[10px] uppercase tracking-wider text-[#9eb4c2]">
              Select Target
            </div>
            <div className="flex flex-wrap gap-1.5">
              {targets.length === 0 ? (
                <span className="text-[11px] text-[#9eb4c2]/70 italic">No active targets</span>
              ) : (
                targets.map((t) => {
                  const id = t.kind === 'actor' ? t.actor.actorId : t.structure.targetId;
                  const label =
                    t.kind === 'actor'
                      ? `${t.actor.label} (${t.actor.hp})`
                      : `${t.structure.targetId} (${t.structure.destroyed ? 'Open' : `${t.structure.hp} HP`})`;
                  const active = id === selectedTargetId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTarget(id)}
                      className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                        active
                          ? 'border-[#d4af6a] bg-[#2a3946] text-[#f7efe0]'
                          : 'border-[#3d4c59] bg-[#161e26] text-[#9eb4c2] hover:border-[#7aa2b8]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Shared Command Palette */}
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-[#9eb4c2]">
              Orders · {selected ? (selected.kind === 'actor' ? selected.actor.label : selected.structure.targetId) : 'Pick target'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <BrasswrightButton
                data-gamepad-autofocus="true"
                onClick={() => onQueueCommand('attack')}
                disabled={!selected || selected.kind !== 'actor'}
                className="text-[11px] px-2.5 py-1"
              >
                Attack
              </BrasswrightButton>
              <BrasswrightButton
                onClick={() => onQueueCommand('use_ability')}
                disabled={!selected || selected.kind !== 'actor' || availMp < 10}
                className="text-[11px] px-2.5 py-1"
              >
                Echo Strike (10 MP)
              </BrasswrightButton>
              <BrasswrightButton
                onClick={() => onQueueCommand('attack_structure')}
                disabled={!selected || selected.kind !== 'structure' || selected.structure.destroyed}
                className="text-[11px] px-2.5 py-1"
              >
                Strike Cover
              </BrasswrightButton>
              <BrasswrightButton
                onClick={() => onQueueCommand('interact_target')}
                disabled={!selected || selected.kind !== 'structure' || selected.structure.destroyed}
                className="text-[11px] px-2.5 py-1"
              >
                Resonance
              </BrasswrightButton>
              <BrasswrightButton
                onClick={() => onQueueCommand('wait')}
                className="text-[11px] px-2.5 py-1"
              >
                Wait
              </BrasswrightButton>
            </div>
            {feedback && (
              <div className="text-[11px] text-[#e5c17d]">{feedback}</div>
            )}
          </div>

          {/* Column 3: Planned Action Queue & Resume */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-[#9eb4c2]">
                Planned Queue
              </span>
              {queue.length > 0 && (
                <button
                  type="button"
                  data-gamepad-secondary="true"
                  onClick={onClearQueue}
                  className="text-[10px] text-[#c7a063] hover:text-[#f0e6d2] flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              )}
            </div>
            <div className="space-y-1 min-h-[44px]">
              {queue.length === 0 ? (
                <div className="text-[11px] text-[#9eb4c2]/60 italic">No orders queued</div>
              ) : (
                queue.map((cmd, idx) => (
                  <div
                    key={cmd.commandId}
                    className="flex items-center justify-between text-[11px] px-2 py-0.5 rounded bg-[#1a242e] border border-[#32404d] text-[#f0e6d2]"
                  >
                    <span>
                      {idx + 1}. {cmd.kind.replace('_', ' ')} {cmd.targetId ? `→ ${cmd.targetId}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveCommand(cmd.commandId)}
                      className="text-[#9eb4c2] hover:text-[#f87171]"
                      aria-label="Remove order"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
            {isTurnBased && onEndTurn ? (
              <BrasswrightButton
                data-gamepad-primary="true"
                onClick={onEndTurn}
                disabled={!isAlinaTurn}
                className="w-full justify-center gap-1.5 text-xs py-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>End Turn (E)</span>
              </BrasswrightButton>
            ) : (
              <BrasswrightButton
                data-gamepad-primary="true"
                data-gamepad-back="true"
                onClick={onResume}
                className="w-full justify-center gap-1.5 text-xs py-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume Combat (T)</span>
              </BrasswrightButton>
            )}
          </div>
        </div>
      </BrasswrightPanel>
    </div>
  );
};
