import type { ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * Reusable Brasswright UI Primitives (Project Interface — Phase I).
 * Shared foundation for Alchemy, Inventory, Equipment, Journal & Tactical panels.
 */

export function BrasswrightPanel({
  children,
  className = '',
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role={label ? 'dialog' : undefined}
      aria-label={label}
      className={`relative border border-[#7c6334] bg-[#14171c]/96 text-[#ebe3d0] shadow-[0_14px_38px_rgba(0,0,0,0.68)] ${className}`}
      style={{
        boxShadow:
          'inset 0 0 0 1px rgba(168,135,74,0.22), 0 14px 36px rgba(0,0,0,0.68)',
      }}
    >
      <span className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-[#c4a15e]" />
      <span className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-[#c4a15e]" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-[#c4a15e]" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-[#c4a15e]" />
      {children}
    </div>
  );
}

export function BrasswrightBadge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'ready' | 'armed' | 'warn' | 'short';
  children: ReactNode;
}) {
  const styles: Record<typeof tone, string> = {
    neutral: 'border-[#3d3830] bg-[#1c1f24] text-[#b8af9c]',
    ready: 'border-[#4c6b5e] bg-[#16231d] text-[#a9d6bf]',
    armed: 'border-[#5a96a3] bg-[#142830] text-[#b5dce3]',
    warn: 'border-[#6b5a3c] bg-[#241f16] text-[#d6c29a]',
    short: 'border-[#4a3a37] bg-[#221918] text-[#cfb0aa]',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function BrasswrightButton({
  variant = 'brass',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'brass' | 'teal' | 'slate';
}) {
  const styles =
    variant === 'teal'
      ? 'border-[#5a96a3] bg-[#173038] text-[#cde8ee] hover:bg-[#1e3e48] focus:ring-[#5a96a3]'
      : variant === 'slate'
        ? 'border-[#3d3830] bg-[#1c1f24] text-[#b8af9c] hover:border-[#7c6334] hover:text-[#ebe3d0] focus:ring-[#c4a15e]'
        : 'border-[#a8874a] bg-[#2a2419] text-[#f2e8cf] hover:bg-[#3a3121] focus:ring-[#c4a15e]';

  return (
    <button
      type="button"
      {...props}
      className={`border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:border-[#34302a] disabled:bg-[#1a1d22] disabled:text-[#6d685f] ${styles} ${className}`}
    >
      {children}
    </button>
  );
}
