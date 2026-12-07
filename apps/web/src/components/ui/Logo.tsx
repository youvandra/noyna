import { type Glyph, LOCKUP, MARK } from "@app/core/brand";

/** The traced artwork in currentColor, sized by its height so the ratio never drifts. */
function Art({ g, height, className }: { g: Glyph; height: number; className?: string }) {
  return (
    <svg
      viewBox={g.viewBox}
      height={height}
      width={(height * g.width) / g.height}
      className={className}
      aria-hidden
      focusable="false"
    >
      <path transform={g.transform} fill="currentColor" d={g.d} />
    </svg>
  );
}

/** The mark alone: rail, small spaces. */
export const LogoMark = (p: { height: number; className?: string }) => <Art g={MARK} {...p} />;

/** The mark and the name: headers. */
export const Logo = (p: { height: number; className?: string }) => <Art g={LOCKUP} {...p} />;
