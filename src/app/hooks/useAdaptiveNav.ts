import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * Adaptive nav text. For every element marked `data-nav-item` inside the nav we
 * look at what sits beneath its centre and decide which colour token the item
 * should use. Over a quiet surface it keeps its own theme tokens (ink-muted,
 * accent for the current page). Where those drop under 4.5:1, for instance over
 * a splash colour, it switches as a whole to `ink` or to that surface's `on-`
 * token. Only the token name is set here (`data-nav-ink`, see theme.css), never
 * a colour value, so a theme change recolours the text in the same frame.
 *
 * The glass fill is adaptive: the theme's glass-fill (ground at 40%), rising
 * through 55%, 66% and 77% only as far as needed for every item to reach 4.5:1.
 * Runs on scroll, resize, load and image load (throttled with
 * requestAnimationFrame) and synchronously on theme change, before paint.
 *
 * Backdrop detection, top layer first (document.elementsFromPoint, ignoring the nav):
 *   1. an explicit `data-surface="dark|light"` on any element wins;
 *   2. <img>: the pixel under the point (same-origin or CORS-clean images);
 *   3. SVG shapes: their fill;
 *   4. otherwise the computed background-color, compositing translucent layers.
 * Photos we cannot read (cross-origin, no data-surface) fall through to whatever
 * sits behind them, which the cover overlays on the Playground make a safe guess.
 */

type Rgb = [number, number, number];

/** Fill steps (share of the theme ground colour in the glass). The first is the glass-fill token. */
const FILL_STEPS = [0.4, 0.55, 0.66, 0.77] as const;
const MIN_CONTRAST = 4.5;
const DROP_MARGIN = 1.08; // hysteresis: only step down when the lower step clears 4.5 by 8%

/** Filled surfaces that have their own text colour. Anything else pairs with on-slab, the inverse of ink. */
const SPLASHES = ["accent", "tension", "mint", "lit", "slab"] as const;
const TOKEN_NAMES = [
  "ground", "ink", "ink-muted", "accent", "tension", "mint", "lit", "slab",
  "on-accent", "on-tension", "on-mint", "on-lit", "on-slab", "glass-ink",
] as const;

type Tokens = Record<(typeof TOKEN_NAMES)[number], Rgb>;
type Override = "ink" | `on-${(typeof SPLASHES)[number]}`;
/** "theme": the item's own tokens. Otherwise the whole item takes one token. */
type Choice = "theme" | Override;

function lin(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function luminance(c: Rgb) {
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}
function contrast(a: Rgb, b: Rgb) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function mix(top: Rgb, bottom: Rgb, a: number): Rgb {
  return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a)];
}
const sameColour = (a: Rgb, b: Rgb) => a.every((v, i) => Math.abs(v - b[i]) <= 4);

/** The current theme's token values, read from <html>. */
function readTokens(): Tokens {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    TOKEN_NAMES.map((name) => {
      const c = parseColor(style.getPropertyValue(`--${name}`));
      return [name, c ? [c[0], c[1], c[2]] : [0, 0, 0]];
    }),
  ) as Tokens;
}

/** Parse rgb()/rgba()/color(srgb ...) / #hex into [r,g,b,a]. */
function parseColor(raw: string): [number, number, number, number] | null {
  const v = raw.trim();
  if (!v || v === "transparent") return null;
  if (v.startsWith("#")) {
    let h = v.slice(1);
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    if (h.length === 6) h += "ff";
    if (h.length !== 8) return null;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), n(6) / 255];
  }
  const rgb = v.match(/^rgba?\(([^)]+)\)/);
  if (rgb) {
    const p = rgb[1].replace("/", " ").split(/[\s,]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  const srgb = v.match(/^color\(srgb\s+([^)]+)\)/);
  if (srgb) {
    const p = srgb[1].replace("/", " ").split(/\s+/).filter(Boolean).map(parseFloat);
    return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1];
  }
  return null;
}

const imageCache = new WeakMap<HTMLImageElement, { data: Uint8ClampedArray; w: number; h: number } | null>();

function sampleImage(img: HTMLImageElement, x: number, y: number): Rgb | null {
  if (!img.complete || !img.naturalWidth) return null;
  let entry = imageCache.get(img);
  if (entry === undefined) {
    try {
      const w = 64;
      const h = Math.max(1, Math.round((64 * img.naturalHeight) / img.naturalWidth));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("no ctx");
      ctx.drawImage(img, 0, 0, w, h);
      entry = { data: ctx.getImageData(0, 0, w, h).data, w, h };
    } catch {
      entry = null; // cross-origin without CORS: pixels are unreadable
    }
    imageCache.set(img, entry);
  }
  if (!entry) return null;

  const rect = img.getBoundingClientRect();
  const cs = getComputedStyle(img);
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const cover = cs.objectFit === "cover";
  const scale = cover ? Math.max(rect.width / nw, rect.height / nh) : Math.min(rect.width / nw, rect.height / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  const pos = cs.objectPosition.split(" ").map((p) => (p.endsWith("%") ? parseFloat(p) / 100 : 0.5));
  const ox = (rect.width - dw) * (pos[0] ?? 0.5);
  const oy = (rect.height - dh) * (pos[1] ?? 0.5);
  const u = (x - rect.left - ox) / dw;
  const v = (y - rect.top - oy) / dh;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const px = Math.min(entry.w - 1, Math.max(0, Math.floor(u * entry.w)));
  const py = Math.min(entry.h - 1, Math.max(0, Math.floor(v * entry.h)));
  // average a 5x5 neighbourhood: the blur softens detail anyway
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const sx = Math.min(entry.w - 1, Math.max(0, px + dx));
      const sy = Math.min(entry.h - 1, Math.max(0, py + dy));
      const i = (sy * entry.w + sx) * 4;
      r += entry.data[i];
      g += entry.data[i + 1];
      b += entry.data[i + 2];
      n++;
    }
  }
  return [r / n, g / n, b / n];
}

/** Effective backdrop colour beneath a point, ignoring the nav itself. */
function backdropAt(x: number, y: number, nav: HTMLElement, tokens: Tokens): Rgb {
  const stack = document.elementsFromPoint(x, y).filter((el) => !nav.contains(el));
  const translucent: Array<[Rgb, number]> = [];
  let base: Rgb | null = null;

  for (const el of stack) {
    const surface = (el as HTMLElement).dataset?.surface;
    if (surface === "dark") {
      base = tokens["on-lit"]; // near-black in both themes
      break;
    }
    if (surface === "light") {
      base = tokens["glass-ink"]; // off-white in both themes
      break;
    }
    if (el instanceof HTMLImageElement) {
      const px = sampleImage(el, x, y);
      if (px) {
        base = px;
        break;
      }
      continue;
    }
    const cs = getComputedStyle(el);
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) {
      const fill = cs.fill;
      if (fill && fill !== "none" && !fill.startsWith("url(")) {
        const c = parseColor(fill);
        const a = (c?.[3] ?? 1) * (parseFloat(cs.fillOpacity) || 1);
        if (c && a > 0.02) {
          if (a >= 0.95) {
            base = [c[0], c[1], c[2]];
            break;
          }
          translucent.push([[c[0], c[1], c[2]], a]);
        }
      }
      continue;
    }
    const bg = parseColor(cs.backgroundColor);
    if (bg && bg[3] > 0.02) {
      if (bg[3] >= 0.95) {
        base = [bg[0], bg[1], bg[2]];
        break;
      }
      translucent.push([[bg[0], bg[1], bg[2]], bg[3]]);
    }
  }

  let out: Rgb = base ?? tokens.ground;
  for (let i = translucent.length - 1; i >= 0; i--) out = mix(translucent[i][0], out, translucent[i][1]);
  return out;
}

function clear(item: HTMLElement) {
  delete item.dataset.navInk;
  delete item.dataset.navContrast;
}

function glassIsSolid() {
  const noBackdrop = !(CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)"));
  return noBackdrop || window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

/**
 * Which colour one item should use over one effective background, and the
 * contrast it gets. `previous` keeps the choice stable while scrolling.
 */
function choose(tokens: Tokens, behind: Rgb, effective: Rgb, current: boolean, previous?: Choice) {
  // Resting link text is ink-muted; the current page's link is accent.
  const theme = contrast(current ? tokens.accent : tokens["ink-muted"], effective);
  const themeNeeds = previous && previous !== "theme" ? MIN_CONTRAST * DROP_MARGIN : MIN_CONTRAST;
  if (theme >= themeNeeds) return { choice: "theme" as Choice, ratio: theme };

  const splash = SPLASHES.find((name) => sameColour(behind, tokens[name])) ?? "slab";
  const on: Override = `on-${splash}`;
  const inkRatio = contrast(tokens.ink, effective);
  const onRatio = contrast(tokens[on], effective);
  let choice: Override = inkRatio >= onRatio ? "ink" : on;
  let ratio = Math.max(inkRatio, onRatio);

  // Keep the previous override unless the other colour wins by a clear margin.
  if (previous === "ink" || previous === on) {
    const prevRatio = previous === "ink" ? inkRatio : onRatio;
    if (prevRatio >= MIN_CONTRAST && ratio < prevRatio * 1.15) {
      choice = previous as Override;
      ratio = prevRatio;
    }
  }
  return { choice: choice as Choice, ratio };
}

/**
 * @param navRef the nav element
 * @param glass  true while the clear glass is showing (false: nav is transparent over the page)
 * @param key    change to force a re-sample (e.g. the route)
 */
export function useAdaptiveNav(navRef: RefObject<HTMLElement | null>, glass: boolean, key: string) {
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const items = () => Array.from(nav.querySelectorAll<HTMLElement>("[data-nav-item]"));

    // Static fallback: solid ground and theme text. No adaptation.
    if (glassIsSolid()) {
      items().forEach(clear);
      nav.style.removeProperty("--nav-glass-fill");
      return;
    }

    let frame = 0;
    let stepIndex = 0;
    let last = new WeakMap<HTMLElement, Choice>();

    const run = () => {
      frame = 0;
      const tokens = readTokens();

      const measured: Array<{ item: HTMLElement; behind: Rgb; current: boolean }> = [];
      for (const item of items()) {
        const r = item.getBoundingClientRect();
        if (r.width === 0) continue;
        measured.push({
          item,
          behind: backdropAt(r.left + r.width / 2, r.top + r.height / 2, nav, tokens),
          current: item.getAttribute("aria-current") === "page",
        });
      }

      const effectiveAt = (behind: Rgb, i: number) => (glass ? mix(tokens.ground, behind, FILL_STEPS[i]) : behind);

      // Lowest step at which every item reaches MIN_CONTRAST with one of its allowed colours.
      const passes = (i: number, margin: number) =>
        measured.every(
          ({ behind, current }) => choose(tokens, behind, effectiveAt(behind, i), current).ratio >= MIN_CONTRAST * margin,
        );
      let needed = FILL_STEPS.length - 1;
      for (let i = 0; i < FILL_STEPS.length; i++) {
        if (passes(i, 1)) {
          needed = i;
          break;
        }
      }
      // Step up immediately, and also whenever the current step now fails (an on-
      // token can read better on a thinner fill). Otherwise step down only with
      // margin, which avoids flicker.
      if (needed > stepIndex || !passes(stepIndex, 1) || passes(needed, DROP_MARGIN)) stepIndex = needed;

      if (glass && stepIndex > 0) {
        const percent = Math.round(FILL_STEPS[stepIndex] * 100);
        nav.style.setProperty("--nav-glass-fill", `color-mix(in srgb, var(--ground) ${percent}%, transparent)`);
      } else {
        nav.style.removeProperty("--nav-glass-fill"); // back to the glass-fill token
      }
      nav.dataset.navFill = String(glass ? FILL_STEPS[stepIndex] : 0);

      for (const { item, behind, current } of measured) {
        const { choice, ratio } = choose(tokens, behind, effectiveAt(behind, stepIndex), current, last.get(item));
        last.set(item, choice);
        if (choice === "theme") delete item.dataset.navInk;
        else item.dataset.navInk = choice;
        item.dataset.navContrast = ratio.toFixed(2);
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };

    // Theme change: the class on <html> flips and this runs in the same task,
    // so the new choices and fill are in place for the first painted frame.
    let dark = document.documentElement.classList.contains("dark");
    const onRootClass = () => {
      const next = document.documentElement.classList.contains("dark");
      if (next === dark) return;
      dark = next;
      stepIndex = 0;
      last = new WeakMap();
      if (frame) cancelAnimationFrame(frame);
      run();
    };

    schedule();
    const later = window.setTimeout(schedule, 250);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    document.addEventListener("load", schedule, true); // image loads (capture)
    const mo = new MutationObserver(onRootClass);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);

    return () => {
      window.clearTimeout(later);
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("load", schedule);
      document.removeEventListener("load", schedule, true);
      mo.disconnect();
      ro.disconnect();
      items().forEach(clear);
      nav.style.removeProperty("--nav-glass-fill");
      delete nav.dataset.navFill;
    };
  }, [navRef, glass, key]);
}
