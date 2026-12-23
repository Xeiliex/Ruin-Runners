import { useMemo, useRef, useState } from 'react';
import { KIT, kitById } from '../game/stagekit/kitRegistry';
import { DRAFT_KEY, getStageSpec, specPlatforms, validateSpec, type StageSpec } from '../game/stagespecs/stageSpec';

const LEN = 4800, TIERS = [584, 462, 342, 228];
export function StageEditor() {
  const [spec, setSpec] = useState<StageSpec>(() => structuredClone(getStageSpec('mossbound-tollhouse')!));
  const [sel, setSel] = useState<string | null>(null);
  const [json, setJson] = useState('');
  const drag = useRef<{ id: string; dx: number } | null>(null);
  const v = useMemo(() => validateSpec(spec, LEN), [spec]);
  const rects = specPlatforms(spec, LEN);
  const piece = spec.pieces.find(p => p.instanceId === sel);
  const update = (fn: (s: StageSpec) => void) => setSpec(prev => { const n = structuredClone(prev); fn(n); localStorage.setItem(DRAFT_KEY(n.stageId), JSON.stringify(n)); return n; });
  const toSim = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * LEN, y: (e.clientY - r.top) / r.height * 700 }; };
  return (
    <div style={{ position:'fixed', inset:0, zIndex:9999, background:'#101410', color:'#e8dcc0', fontFamily:'monospace', overflow:'auto', padding:12 }}>
      <h2>Stage Editor — Mossbound Tollhouse (winding road) · ?editor=1</h2>
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {KIT.map(k => <button key={k.pieceId} onClick={() => update(s => { const id = `${k.pieceId}-${Date.now() % 100000}`; s.pieces.push({ instanceId:id, pieceId:k.pieceId, s:0.5, lat:-1.2, rotY:0, scale:1 }); setSel(id); })}>+ {k.label}</button>)}
      </div>
      <svg viewBox={`0 0 ${LEN} 700`} style={{ width:'100%', background:'linear-gradient(#1d2b22,#0e150f)', marginTop:10, touchAction:'none' }}
        onPointerMove={e => { if (!drag.current) return; const { x, y } = toSim(e); update(s => { const p = s.pieces.find(q => q.instanceId === drag.current!.id); if (!p) return; p.s = Math.max(0, Math.min(1, (x - drag.current!.dx) / LEN)); const tier = TIERS.reduce((a,b) => Math.abs(b-y) < Math.abs(a-y) ? b : a); if (Math.abs(tier - y) < 40) p.y = tier; }); }}
        onPointerUp={() => { drag.current = null; }}>
        <rect x={0} y={584} width={LEN} height={116} fill="#2c3a2a" />
        {spec.zones.map(z => <g key={z.banner}><line x1={z.triggerX*LEN} x2={z.triggerX*LEN} y1={80} y2={584} stroke="#c9a227" strokeDasharray="8 8"/><text x={z.triggerX*LEN+6} y={100} fill="#c9a227" fontSize={34}>{z.banner}</text></g>)}
        {spec.landmark && <text x={spec.landmark.worldXFraction*LEN} y={180} fill="#7fd4c1" fontSize={40}>◆ landmark {spec.landmark.assetId}</text>}
        {rects.map((r,i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={26} fill="#8a7a52" stroke="#e8dcc0" />)}
        {spec.pieces.map(p => { const kit = kitById(p.pieceId); const x = p.s*LEN; const y = p.y ?? kit?.rects[0]?.y ?? 584; return (
          <g key={p.instanceId} onPointerDown={e => { setSel(p.instanceId); drag.current = { id:p.instanceId, dx: toSim(e as unknown as React.PointerEvent<SVGSVGElement>).x - x }; }} style={{ cursor:'grab' }}>
            <rect x={x} y={y-70} width={(kit?.footprint[0]??3)*52*p.scale} height={70} fill={sel===p.instanceId?'#c9a227':'#3f5a44'} opacity={0.85} transform={`rotate(${p.rotY*10} ${x} ${y})`} />
            <text x={x} y={y-78} fill="#fff" fontSize={30}>{p.pieceId}</text>
          </g>); })}
      </svg>
      {piece && <div style={{ display:'flex', gap:8, marginTop:8 }}>
        <span>{piece.instanceId} s={piece.s.toFixed(3)} lat={piece.lat}</span>
        <button onClick={() => update(s => { const p=s.pieces.find(q=>q.instanceId===sel)!; p.rotY += 0.15; })}>rotate</button>
        <button onClick={() => update(s => { const p=s.pieces.find(q=>q.instanceId===sel)!; p.scale = Math.round((p.scale+0.05)*100)/100; })}>scale+</button>
        <button onClick={() => update(s => { const p=s.pieces.find(q=>q.instanceId===sel)!; p.scale = Math.max(0.5, Math.round((p.scale-0.05)*100)/100); })}>scale−</button>
        <button onClick={() => update(s => { const p=s.pieces.find(q=>q.instanceId===sel)!; s.pieces.push({ ...p, instanceId:p.instanceId+'-copy', s:Math.min(1,p.s+0.03) }); })}>duplicate</button>
        <button onClick={() => update(s => { s.pieces = s.pieces.filter(q=>q.instanceId!==sel); setSel(null); })}>delete</button>
      </div>}
      <div style={{ marginTop:10 }}><b>Bend knots (winding road)</b>
        {spec.bends.map((b,i) => <label key={i} style={{ marginLeft:12 }}>t={b.t} <input type="range" min={-40} max={40} value={b.headingDeg} onChange={e => update(s => { s.bends[i].headingDeg = Number(e.target.value); })} />{b.headingDeg}°</label>)}
      </div>
      <div style={{ marginTop:10, color: v.errors.length ? '#ff8a7a' : '#9fe8a8' }}>
        Validation: reachability {v.reachable}/{v.totalRects} rects · draw-call est {v.drawCalls} (target ≤350)
        {v.errors.map(e => <div key={e}>✗ {e}</div>)}{v.warnings.map(w => <div key={w}>⚠ {w}</div>)}
      </div>
      <div style={{ display:'flex', gap:8, marginTop:10 }}>
        <button onClick={() => setJson(JSON.stringify(spec, null, 2))}>Export JSON</button>
        <button onClick={() => { try { const p = JSON.parse(json) as StageSpec; setSpec(p); localStorage.setItem(DRAFT_KEY(p.stageId), json); } catch { alert('invalid JSON'); } }}>Import JSON</button>
        <button onClick={() => { localStorage.setItem(DRAFT_KEY(spec.stageId), JSON.stringify(spec)); location.search = '?editorDraft=1'; }}>Play from here (draft spec)</button>
      </div>
      <textarea value={json} onChange={e => setJson(e.target.value)} rows={8} style={{ width:'100%', marginTop:8 }} placeholder="Exported StageSpec JSON" />
    </div>
  );
}
export const editorEnabled = () => new URLSearchParams(location.search).get('editor') === '1';
