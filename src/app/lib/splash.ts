import { getProjects } from "./content";

/**
 * The splash colours projects cycle through, always as flat fills with their
 * `on-` text. Yellow is not in the cycle: it marks the one thing in use.
 * Class names are written out in full so Tailwind can find them.
 */
export const SPLASHES = [
  { fill: "bg-accent text-on-accent", rule: "border-accent" },
  { fill: "bg-tension text-on-tension", rule: "border-tension-text" },
  { fill: "bg-mint text-on-mint", rule: "border-mint" },
] as const;

export type Splash = (typeof SPLASHES)[number];

/** A project keeps the same colour on every page: it follows its place in the catalog. */
export function projectSplash(slug: string): Splash {
  const index = getProjects().findIndex((p) => p.slug === slug);
  return SPLASHES[Math.max(0, index) % SPLASHES.length];
}
