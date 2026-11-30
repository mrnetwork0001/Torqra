/**
 * Torqra mark: a hex bolt head with a torque stripe painted across it. Mechanics paint
 * that stripe after torquing so any later movement shows; it is the product in one mark.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <polygon
        points="16,2.5 27.7,9.25 27.7,22.75 16,29.5 4.3,22.75 4.3,9.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="5.2" fill="none" stroke="currentColor" strokeWidth="2" />
      {/* torque stripe */}
      <path d="M7.2 23.6 L24.8 8.4" stroke="rgb(var(--chromate-rgb))" strokeWidth="3.4" strokeLinecap="butt" />
    </svg>
  );
}

export function BrandFull({ size = 26, sub }: { size?: number; sub?: string }) {
  return (
    <span className="flex items-center gap-2.5 text-fg">
      <BrandMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="font-sans text-[17px] font-semibold tracking-[0.22em]">TORQRA</span>
        {sub && <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-faint">{sub}</span>}
      </span>
    </span>
  );
}
