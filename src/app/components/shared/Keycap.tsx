import type { ReactNode } from "react";

import type { Splash } from "../../lib/splash";

type KeycapProps = {
  splash: Splash;
  /** The one key in use: yellow. At most one per view. */
  lit?: boolean;
  /** Short legend, e.g. "01". Without one the key is a plain marker. */
  children?: ReactNode;
};

/** A small flat keycap-style marker: hard edges, 1.5px line border, no shadow. */
export function Keycap({ splash, lit = false, children }: KeycapProps) {
  return (
    <span
      aria-hidden={children ? undefined : true}
      data-lit={lit || undefined}
      className={`inline-flex h-8 min-w-8 items-center justify-center px-1.5 border-stroke border-line rounded-slab type-label transition-colors duration-[240ms] motion-reduce:transition-none ${
        lit ? "bg-lit text-on-lit" : splash.fill
      }`}
    >
      {children}
    </span>
  );
}
