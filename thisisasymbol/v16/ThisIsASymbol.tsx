"use client";

import { useLayoutEffect, useRef } from "react";
import { GLYPHS } from "./glyphs";
import { compose, held, phases, place, unheld, WAYS, type Composition, type WayName } from "./set";
import "./symbol.css";

/** Where the zoom was left, kept for the tab, so coming back finds it as it stood. */
const KEPT = "tias";

/** A wheel turned this far, in pixels, goes one level in. */
const WHEEL = 720;

/** How long a press takes to go one level, in milliseconds. */
const GLIDE = 1500;

/** How quickly the page catches up with the hand, in milliseconds. */
const FOLLOW = 70;

const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Adds one closed outline to a path: each point `m` of the way from one run to the other, set at an origin and a size. */
function trace(path: Path2D, from: number[], to: number[], m: number, ox: number, oy: number, s: number) {
  for (let i = 0; i < from.length; i += 2) {
    const x = ox + (from[i] + (to[i] - from[i]) * m) * s;
    const y = oy + (from[i + 1] + (to[i + 1] - from[i + 1]) * m) * s;
    if (i) path.lineTo(x, y);
    else path.moveTo(x, y);
  }
  path.closePath();
}

/**
 * THIS IS A SYMBOL, and under it its label, THIS IS A SYMBOL. Each is one
 * line of capitals; the object is a serif and the label a sans. Going in,
 * the label becomes the object: it grows, and its letters turn from the one
 * face into the other, and that is all. A new label comes up under it,
 * without end;
 * going out, the object becomes the label of a larger one.
 *
 * Nothing here moves by itself. The wheel, a pinch and a drag go in and out
 * by as much as the hand does and stop where it stops. A press, a tap, or an
 * arrow key goes one whole level, to the next place the page is at rest.
 *
 * The object stands in a box ruled in black, which stays where it is: the
 * label comes up into it, and the object before leaves by its top, cut off
 * by its edge. The label under the box is plain, and stays the plain sans
 * until it is in the box.
 *
 * The page holds a little at each rest: see `held`. `way` is this draft's
 * own, `box`, or one of the four of the draft before.
 */
export default function ThisIsASymbol({ way = "box" }: { way?: WayName }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d", { alpha: false });
    if (!el || !cv || !ctx) return;

    let comp: Composition = compose(1, 1, WAYS[way]);
    let dpr = 1;

    // `z` is where the zoom is and `aim` where the hand has put it; `z` follows. What is drawn is `held(z)`.
    let z = 0;
    try {
      const kept = parseFloat(sessionStorage.getItem(KEPT) ?? "");
      if (Number.isFinite(kept)) z = kept;
    } catch {}
    let aim = z;
    let glide: { from: number; to: number; t0: number; dur: number } | null = null;
    let frame = 0;
    let last = 0;

    function draw() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.fillStyle = "#fff";
      ctx!.fillRect(0, 0, cv!.width, cv!.height);

      // What is plain on the page, and what is seen only through the box.
      const plain = new Path2D();
      const boxed = new Path2D();
      const gaps = new Path2D();
      const b = comp.box;
      for (const phase of phases(held(z))) {
        const set = place(phase, comp);
        if (!set) continue;
        const s = set.scale * dpr;
        // Where a plain phrase's strip lies over the top or the foot of the box, the rule is left out for the width of the strip, whole.
        if (!set.boxed) {
          for (const y of [b.y, b.y + b.h]) {
            if (set.strip.y < y + b.rule / 2 && set.strip.y + set.strip.h > y - b.rule / 2) gaps.rect(set.strip.x * dpr, (y - b.rule / 2 - 1) * dpr, set.strip.w * dpr, (b.rule + 2) * dpr);
          }
        }
        // Every letter is drawn part of the way from its sans to its serif, point by point.
        for (const letter of set.letters) {
          for (const [from, to] of GLYPHS[letter.ch].outlines) trace(set.boxed ? boxed : plain, from, to, set.serif, letter.x * dpr, letter.y * dpr, s);
        }
      }
      // The rule first, and it gives way where a plain phrase comes over it.
      ctx!.strokeStyle = "#000";
      ctx!.lineWidth = b.rule * dpr;
      ctx!.strokeRect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
      ctx!.fillStyle = "#fff";
      ctx!.fill(gaps);
      // Then what is in the box, as far as the inside of the rule; then what is plain, over everything.
      ctx!.fillStyle = "#000";
      ctx!.save();
      ctx!.beginPath();
      ctx!.rect((b.x + b.rule / 2) * dpr, (b.y + b.rule / 2) * dpr, (b.w - b.rule) * dpr, (b.h - b.rule) * dpr);
      ctx!.clip();
      ctx!.fill(boxed);
      ctx!.restore();
      ctx!.fill(plain);
    }

    function keep() {
      try {
        sessionStorage.setItem(KEPT, String(z));
      } catch {}
    }

    function tick(now: number) {
      frame = 0;
      const dt = Math.min(64, now - last);
      last = now;
      if (glide) {
        const t = Math.min(1, (now - glide.t0) / glide.dur);
        // A press goes at its own pace, whatever the hold: it is the page that glides, not the hand's zoom.
        z = aim = t < 1 ? unheld(glide.from + (glide.to - glide.from) * inOut(t)) : glide.to;
        if (t >= 1) glide = null;
      } else {
        z += (aim - z) * (1 - Math.exp(-dt / FOLLOW));
        if (Math.abs(aim - z) < 0.0003) z = aim;
      }
      draw();
      if (glide || z !== aim) frame = requestAnimationFrame(tick);
      else keep();
    }

    function go() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    /** By the hand's own amount: the page follows and stops with it. */
    function move(to: number) {
      glide = null;
      aim = to;
      go();
    }

    /** One whole level, to the next place the page is at rest. */
    function step(dir: number) {
      const from = glide ? glide.to : aim;
      const to = dir > 0 ? Math.floor(from + 1e-6) + 1 : Math.ceil(from - 1e-6) - 1;
      const at = held(z);
      glide = { from: at, to, t0: performance.now(), dur: GLIDE * Math.sqrt(Math.min(1.5, Math.abs(to - at))) };
      go();
    }

    function size() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      if (!w || !h) return;
      dpr = window.devicePixelRatio || 1;
      cv!.width = Math.round(w * dpr);
      cv!.height = Math.round(h * dpr);
      comp = compose(w, h, WAYS[way]);
      draw();
    }

    // The wheel: down goes in, as down a page goes on. A pinch goes in as it opens.
    function wheel(e: WheelEvent) {
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= comp.h;
      move(aim + (e.ctrlKey ? (-d * 0.01) / Math.log(comp.k) : d / WHEEL));
    }

    // Safari says a pinch on a trackpad its own way.
    let pinched = 0;
    function gesture(e: Event) {
      e.preventDefault();
      const scale = (e as Event & { scale?: number }).scale ?? 1;
      if (e.type === "gesturestart") pinched = aim;
      else move(pinched + Math.log(scale) / Math.log(comp.k));
    }

    // Fingers: one drags, up to go in; two pinch. A press that does not travel is a step.
    const down = new Map<number, { x: number; y: number }>();
    let from = { x: 0, y: 0, d: 1, z: 0 };
    let travelled = 0;
    let speed = 0;
    let stamp = 0;

    function span() {
      const [a, b] = [...down.values()];
      return b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 1;
    }

    function hold() {
      const [a] = [...down.values()];
      from = { x: a.x, y: a.y, d: span(), z: aim };
      speed = 0;
    }

    function press(e: PointerEvent) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      el!.setPointerCapture(e.pointerId);
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (down.size === 1) travelled = 0;
      else travelled = Infinity;
      hold();
    }

    function drag(e: PointerEvent) {
      const p = down.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (down.size > 1) {
        move(from.z + Math.log(span() / from.d) / Math.log(comp.k));
        return;
      }
      travelled = Math.max(travelled, Math.hypot(p.x - from.x, p.y - from.y));
      if (e.pointerType === "mouse" || travelled < 6) return;
      const to = from.z - (p.y - from.y) / (0.75 * comp.h);
      const now = performance.now();
      if (stamp && now > stamp) speed = mix(speed, (to - aim) / (now - stamp), 0.5);
      stamp = now;
      move(to);
    }

    function lift(e: PointerEvent) {
      if (!down.delete(e.pointerId)) return;
      if (down.size) {
        hold();
        return;
      }
      if (e.type === "pointercancel") return;
      if (travelled < 6) step(e.shiftKey || e.altKey ? -1 : 1);
      // A flick carries a little way on.
      else if (e.pointerType !== "mouse" && performance.now() - stamp < 60) move(aim + clamp(speed * 160, -0.6, 0.6));
      stamp = 0;
    }

    function key(e: KeyboardEvent) {
      el!.toggleAttribute("data-out", e.shiftKey || e.altKey);
      if (e.type !== "keydown" || e.metaKey || e.ctrlKey) return;
      const at = e.target as Element | null;
      if (at?.closest?.(".sl-corner, input, textarea, select, [contenteditable]")) return;
      let dir = 0;
      if (["ArrowDown", "ArrowRight", "PageDown", "Enter", "+", "="].includes(e.key)) dir = 1;
      else if (["ArrowUp", "ArrowLeft", "PageUp", "-", "_"].includes(e.key)) dir = -1;
      else if (e.key === " ") dir = e.shiftKey ? -1 : 1;
      if (!dir) return;
      e.preventDefault();
      // A held key keeps going, a level at a time, and does not run ahead of the page.
      if (e.repeat && glide && performance.now() - glide.t0 < glide.dur * 0.8) return;
      step(dir);
    }

    size();
    const watch = new ResizeObserver(size);
    watch.observe(el);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("gesturestart", gesture);
    el.addEventListener("gesturechange", gesture);
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointermove", drag);
    el.addEventListener("pointerup", lift);
    el.addEventListener("pointercancel", lift);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("pagehide", keep);

    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("gesturestart", gesture);
      el.removeEventListener("gesturechange", gesture);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("pointerup", lift);
      el.removeEventListener("pointercancel", lift);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("pagehide", keep);
    };
  }, [way]);

  return (
    <div className="tias" ref={stage}>
      <canvas ref={canvas} role="img" aria-label="This is a symbol. Under it, its label: this is a symbol." />
    </div>
  );
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
