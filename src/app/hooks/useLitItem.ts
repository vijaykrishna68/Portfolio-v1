import { useState } from "react";

/**
 * One item lit at a time, as on the tool wall: the light starts on `initial`
 * and moves to whichever item is hovered, focused or tapped.
 */
export function useLitItem(initial: string | undefined) {
  const [lit, setLit] = useState(initial);
  const bind = (id: string) => ({
    onMouseEnter: () => setLit(id),
    onFocus: () => setLit(id),
  });
  return [lit, bind] as const;
}
