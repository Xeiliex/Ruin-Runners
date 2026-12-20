import type { PreparationId, ReagentId } from '../../game/AlchemyEconomy';

interface GlyphProps {
  className?: string;
  size?: number;
}

/** Tuned Brasswright Bell emblem for Borrowed Resonance. */
export function ResonanceBellGlyph({ className = '', size = 16 }: GlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v2" />
      <path d="M7.5 17h9l-1.3-2.4V10a3.2 3.2 0 0 0-6.4 0v4.6L7.5 17Z" />
      <path d="M10.4 17a1.6 1.6 0 0 0 3.2 0" />
      <path d="M4.2 10.5c-.5 1.8-.3 3.7.6 5.2" opacity={0.65} />
      <path d="M19.8 10.5c.5 1.8.3 3.7-.6 5.2" opacity={0.65} />
    </svg>
  );
}

/** Engraved reagent silhouettes (distinct shapes independent of hue). */
export function ReagentGlyph({
  id,
  className = '',
  size = 16,
}: GlyphProps & { id: ReagentId }) {
  if (id === 'heartwood_resin') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M12 3.5c3.5 4.4 5.5 7.4 5.5 10.3a5.5 5.5 0 0 1-11 0C6.5 10.9 8.5 7.9 12 3.5Z" />
        <path d="M9.6 14.5a2.8 2.8 0 0 0 2.9 2.3" opacity={0.7} />
      </svg>
    );
  }
  if (id === 'cinder_ash') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M4 18.5h16l-3.4-5.2L12 10.8l-4.6 2.5L4 18.5Z" />
        <path d="M9.5 7.5c.4-1.4 1.3-2.5 2.5-3.2 1.2.7 2.1 1.8 2.5 3.2" opacity={0.75} />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 15.5 9.5 8l4 1.5L16.5 16l-4.5 3-5-3.5Z" />
      <path d="M12 4.5 14.5 6" opacity={0.75} />
      <path d="M17.5 10 19 8.5" opacity={0.75} />
    </svg>
  );
}

/** Engraved preparation flask/sigil silhouettes. */
export function PreparationGlyph({
  id,
  className = '',
  size = 18,
}: GlyphProps & { id: PreparationId }) {
  if (id === 'fracturing_charge') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M9 3h6l-1 4.2 4.5 3.6-2 8.7h-9l-2-8.7L10 7.2 9 3Z" />
        <path d="m12 9.5-1.8 3.2 2.4 1.6-1.4 3.2" />
      </svg>
    );
  }
  if (id === 'conductive_oil') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M9.5 3.5h5v3.2l4.2 7.8a3.2 3.2 0 0 1-2.8 4.8H8.1a3.2 3.2 0 0 1-2.8-4.8l4.2-7.8V3.5Z" />
        <path d="m12.8 11-2 3.2h2.4l-1.4 3" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx={12} cy={12} r={7.5} />
      <path d="M12 7.5v9" />
      <path d="M8.5 12h7" />
    </svg>
  );
}

export type BrasswrightMaterialKind =
  | 'timber'
  | 'stone'
  | 'iron'
  | 'bronze'
  | 'vegetation'
  | 'crystal';

/** Engraved material silhouettes for all 6 canonical Resonance materials. */
export function MaterialGlyph({
  kind,
  className = '',
  size = 15,
}: GlyphProps & { kind: BrasswrightMaterialKind }) {
  switch (kind) {
    case 'timber':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x={4} y={6} width={16} height={12} rx={1} />
          <path d="M4 10h16M4 14h16" opacity={0.7} />
        </svg>
      );
    case 'stone':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M5 17 7.5 7 14 5l5 5.5L17.5 18 5 17Z" />
          <path d="m10 10 3.5 2-1.5 4" opacity={0.7} />
        </svg>
      );
    case 'iron':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6 16h12l-1.5-8h-9L6 16Z" />
          <path d="M9 12h6" opacity={0.7} />
        </svg>
      );
    case 'bronze':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx={12} cy={12} r={7.5} />
          <circle cx={12} cy={12} r={3.5} opacity={0.7} />
        </svg>
      );
    case 'vegetation':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 20V8" />
          <path d="M12 13c-3.5 0-6-2.5-6-6 3.5 0 6 2.5 6 6Z" />
          <path d="M12 11c3.5 0 6-2.5 6-6-3.5 0-6 2.5-6 6Z" />
        </svg>
      );
    case 'crystal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 3 18 12l-6 9-6-9 6-9Z" />
          <path d="M6 12h12" opacity={0.55} />
        </svg>
      );
  }
}
