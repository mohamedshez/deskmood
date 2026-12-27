/**
 * A large heading with the base colour masked off behind each line, as far as the edge of the page.
 * The shadow is a second copy of the mask, moved left over the margin.
 */
export function OnPaint({ children }: { children: string }) {
  return (
    <span className="on-base shadow-[calc(-2px-var(--gutter))_0_0_var(--paint)]">
      {/* Raised, so one line's mask never covers the tails of the line above. */}
      <span className="relative">{children}</span>
    </span>
  );
}
