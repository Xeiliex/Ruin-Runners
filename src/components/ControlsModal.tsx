import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Gamepad2,
  HardDrive,
  Keyboard,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CONTROL_META,
  formatKeyCode,
  loadBindings,
  resetBindings,
  saveBindings,
  type ControlAction,
  type ControlBindings,
} from '../game/controls';
import {
  clearSave,
  createInitialSave,
  exportSaveJson,
  getActiveSlot,
  importSaveJson,
  listSaveSlots,
  loadSave,
  persistSave,
  setActiveSlot,
  type SaveSlotIndex,
  type SaveSlotSummary,
} from '../game/save';
import type { SaveData } from '../game/types';
import { TouchControlsSetting } from './TouchControlsSetting';
import { TelemetrySetting } from './TelemetrySetting';
import { PerformanceProfileSetting } from './PerformanceProfileSetting';

interface ControlsModalProps {
  currentSave: SaveData;
  initialTab?: 'controls' | 'saves';
  onSwitchSave: (save: SaveData, slot: SaveSlotIndex, existed: boolean) => void;
  onClose: () => void;
}

export function ControlsModal({
  currentSave,
  initialTab = 'controls',
  onSwitchSave,
  onClose,
}: ControlsModalProps) {
  const [tab, setTab] = useState<'controls' | 'saves'>(initialTab);
  const [bindings, setBindings] = useState<ControlBindings>(() => loadBindings());
  const [rebinding, setRebinding] = useState<ControlAction | null>(null);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [activeSlot, setActiveSlotState] = useState<SaveSlotIndex>(() => getActiveSlot());
  const [slots, setSlots] = useState<SaveSlotSummary[]>(() => listSaveSlots());
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const check = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const found = Array.from(pads || []).find((p): p is Gamepad => Boolean(p && p.connected));
      setGamepadName(found ? found.id : null);
    };
    check();
    const timer = window.setInterval(check, 600);
    window.addEventListener('gamepadconnected', check);
    window.addEventListener('gamepaddisconnected', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('gamepadconnected', check);
      window.removeEventListener('gamepaddisconnected', check);
    };
  }, []);

  useEffect(() => {
    if (!rebinding) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebinding(null);
        return;
      }
      const next = { ...bindings, [rebinding]: e.code };
      setBindings(next);
      saveBindings(next);
      setRebinding(null);
      setNotice(`Bound to [${formatKeyCode(e.code)}]`);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [bindings, rebinding]);

  const handleReset = () => {
    const def = resetBindings();
    setBindings(def);
    setRebinding(null);
    setNotice('Restored default keybindings.');
  };

  const handleSelectSlot = (slot: SaveSlotIndex) => {
    setActiveSlot(slot);
    setActiveSlotState(slot);
    const loaded = loadSave(slot);
    if (loaded) {
      onSwitchSave(loaded, slot, true);
      setNotice(`Switched to Slot ${slot} (Party Lv.${loaded.level}).`);
    } else {
      const fresh = createInitialSave();
      persistSave(fresh, slot);
      onSwitchSave(fresh, slot, false);
      setNotice(`Started fresh adventure in Slot ${slot}.`);
    }
    setSlots(listSaveSlots());
  };

  const handleDeleteSlot = (slot: SaveSlotIndex) => {
    clearSave(slot);
    const refreshed = listSaveSlots();
    setSlots(refreshed);
    if (slot === activeSlot) {
      const fresh = createInitialSave();
      onSwitchSave(fresh, slot, false);
      setNotice(`Cleared Slot ${slot}.`);
    } else {
      setNotice(`Deleted Slot ${slot}.`);
    }
  };

  const handleExport = () => {
    const json = exportSaveJson(currentSave);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ruin-runners-slot${activeSlot}-lv${currentSave.level}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported Slot ${activeSlot} save JSON.`);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = importSaveJson(String(reader.result || ''));
      if (!parsed) {
        setNotice('Invalid save JSON file — import aborted.');
        return;
      }
      persistSave(parsed, activeSlot);
      onSwitchSave(parsed, activeSlot, true);
      setSlots(listSaveSlots());
      setNotice(`Imported save into Slot ${activeSlot} (Party Lv.${parsed.level})!`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      data-gamepad-ui="true"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/84 backdrop-blur-sm p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !rebinding) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[86dvh] flex flex-col bg-[#14100d]/98 border border-[#5c4832] rounded-xl shadow-2xl overflow-hidden">
        <header className="px-5 py-3.5 bg-[#1b1510] border-b border-[#342a21] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-gamepad-tab="true"
              data-gamepad-active={tab === 'controls' ? 'true' : 'false'}
              data-gamepad-autofocus={tab === 'controls' ? 'true' : undefined}
              onClick={() => setTab('controls')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                tab === 'controls'
                  ? 'bg-[#2c2218] border-[#d9a441] text-[#fef3c7]'
                  : 'bg-[#120e0b] border-[#342a21] text-[#a89b88] hover:text-[#faf4ea]'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Controls &amp; Gamepad</span>
            </button>
            <button
              type="button"
              data-gamepad-tab="true"
              data-gamepad-active={tab === 'saves' ? 'true' : 'false'}
              data-gamepad-autofocus={tab === 'saves' ? 'true' : undefined}
              onClick={() => setTab('saves')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                tab === 'saves'
                  ? 'bg-[#192826] border-[#5eead4] text-[#ccfbf1]'
                  : 'bg-[#120e0b] border-[#342a21] text-[#a89b88] hover:text-[#faf4ea]'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Save Slots &amp; JSON</span>
            </button>
          </div>

          <button
            type="button"
            data-gamepad-back="true"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#292019] hover:bg-[#382b21] text-[#fef3c7] border border-[#6e573b] rounded-md"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {notice && (
            <div className="px-3.5 py-2 rounded-lg bg-[#1d2b25] border border-[#3d6b57] text-xs font-mono text-[#6ee7b7]">
              {notice}
            </div>
          )}

          {tab === 'controls' ? (
            <>
              <div className="p-3 rounded-lg bg-[#1b1612] border border-[#45382c]">
                <TouchControlsSetting />
              </div>
              <div className="p-3 rounded-lg bg-[#1b1612] border border-[#45382c]">
                <PerformanceProfileSetting />
              </div>
              <div className="p-3 rounded-lg bg-[#1b1612] border border-[#45382c]">
                <TelemetrySetting />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#1b1612] border border-[#45382c]">
                <div className="flex items-center gap-2.5 text-xs">
                  <Gamepad2
                    className={`w-4 h-4 ${gamepadName ? 'text-[#4ade80]' : 'text-[#8c7e6d]'}`}
                  />
                  <div>
                    <div className="font-semibold text-[#faf4ea]">
                      {gamepadName ? 'Controller Connected' : 'No Gamepad Detected'}
                    </div>
                    <div className="text-[11px] text-[#a89b88] font-mono truncate max-w-md">
                      {gamepadName ?? 'Plug in Xbox / PS / Switch controller and press any button.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#261f18] hover:bg-[#362b21] border border-[#5c4a38] text-[#fde68a]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {CONTROL_META.map((item) => {
                  const isWaiting = rebinding === item.action;
                  return (
                    <div
                      key={item.action}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#191410] border border-[#342a21]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#faf4ea] truncate">
                          {item.label}
                        </div>
                        <div className="text-[10px] font-mono text-[#9e9180] truncate">
                          Gamepad: {item.gamepadHint}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRebinding(isWaiting ? null : item.action)}
                        className={`shrink-0 px-2.5 py-1 text-xs font-mono font-bold rounded border transition-colors ${
                          isWaiting
                            ? 'bg-[#713f12] border-[#fde047] text-[#fef08a] animate-pulse'
                            : 'bg-[#251d16] hover:bg-[#33281e] border-[#5c4a38] text-[#fbbf24]'
                        }`}
                      >
                        {isWaiting ? 'Press key...' : formatKeyCode(bindings[item.action])}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {slots.map((s) => {
                  const active = s.slot === activeSlot;
                  return (
                    <div
                      key={s.slot}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                        active
                          ? 'bg-[#1b2421] border-[#5eead4]'
                          : 'bg-[#191410] border-[#3d3228]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-[#faf4ea]">
                            Slot {s.slot}
                          </span>
                          {active && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#143028] text-[#6ee7b7] border border-[#2c5c4a]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        {s.exists ? (
                          <div className="text-xs font-mono text-[#d6cab8] space-y-0.5">
                            <div>Party Lv.{s.level} · {s.gold}S</div>
                            <div>Relics {s.relics}/6 · Stamps {s.stamps}</div>
                            <div className="text-[#9e9180]">Max Combo: {s.highestCombo}</div>
                          </div>
                        ) : (
                          <div className="text-xs text-[#8c7e6d] italic py-2">Empty Save Slot</div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSelectSlot(s.slot)}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded transition-colors ${
                            active
                              ? 'bg-[#2dd4bf] text-[#09201c]'
                              : 'bg-[#2c2218] hover:bg-[#3c2e21] text-[#fef3c7] border border-[#5c4a38]'
                          }`}
                        >
                          {s.exists ? (active ? 'Reload' : 'Load Slot') : 'Start Here'}
                        </button>
                        {s.exists && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSlot(s.slot)}
                            title={`Delete Slot ${s.slot}`}
                            className="p-1.5 rounded bg-[#2d1717] hover:bg-[#472020] border border-[#7f1d1d] text-[#fca5a5]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-[#191410] border border-[#3d3228] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-sm font-bold text-[#faf4ea]">
                    Portable Save JSON Backup
                  </div>
                  <div className="text-xs text-[#a89b88]">
                    Export Slot {activeSlot} to a local `.json` file or import a backup into Slot {activeSlot}.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#d9a441] hover:bg-[#e5b659] text-[#140f0b]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#261f18] hover:bg-[#352b20] border border-[#5c4a38] text-[#fef3c7]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import JSON</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
