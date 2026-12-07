"use client";

import { useLayoutEffect, useRef } from "react";
import { GLYPHS } from "./glyphs";
import { compose, phases, place, type Composition } from "./set";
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

/**
 * THIS IS A SYMBOL, and under it its label, THIS IS A SYMBOL. The object is
 * a serif in two lines, white in a black rectangle; the label is a sans in
 * one line, black on the page. Going in, the label becomes the object: its
 * letters turn from the one face into the other, its line breaks, and the
 * rectangle opens behind it. A new label comes up under it, without end;
 * going out, the object becomes the label of a larger one.
 *
 * Nothing here moves by itself. The wheel, a pinch and a drag go in and out
 * by as much as the hand does and stop where it stops. A press, a tap, or an
 * arrow key goes one whole level, to the next place the page is at rest.
 */
export default function ThisIsASymbol() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d", { alpha: false });
    if (!el || !cv || !ctx) return;

    let comp: Composition = compose(1, 1);
    let dpr = 1;

    // `z` is where the zoom is and `aim` where the hand has put it; `z` follows.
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
      const all = phases(z)
        .map((phase) => place(phase, comp))
        .filter((set) => set !== null);

      // The page, then every rectangle, the largest first.
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.globalCompositeOperation = "source-over";
      ctx!.fillStyle = "#fff";
      ctx!.fillRect(0, 0, cv!.width, cv!.height);
      ctx!.fillStyle = "#000";
      for (const set of all) {
        if (set.box) ctx!.fillRect(set.box.x * dpr, set.box.y * dpr, set.box.w * dpr, set.box.h * dpr);
      }

      // Then the letters, drawn as the reverse of whatever is under them: black on the page, white on a rectangle.
      ctx!.globalCompositeOperation = "difference";
      ctx!.fillStyle = "#fff";
      for (const set of all) {
        const s = set.scale * dpr;
        const m = set.serif;
        // Every letter is drawn part of the way from its sans to its serif, point by point.
        ctx!.beginPath();
        for (const letter of set.letters) {
          const ox = letter.x * dpr;
          const oy = letter.y * dpr;
          for (const [sans, serif] of GLYPHS[letter.ch].outlines) {
            for (let i = 0; i < sans.length; i += 2) {
              const x = ox + (sans[i] + (serif[i] - sans[i]) * m) * s;
              const y = oy + (sans[i + 1] + (serif[i + 1] - sans[i + 1]) * m) * s;
              if (i) ctx!.lineTo(x, y);
              else ctx!.moveTo(x, y);
            }
            ctx!.closePath();
          }
        }
        ctx!.fill();
      }
      ctx!.globalCompositeOperation = "source-over";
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
        z = aim = glide.from + (glide.to - glide.from) * inOut(t);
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
      glide = { from: z, to, t0: performance.now(), dur: GLIDE * Math.sqrt(Math.min(1.5, Math.abs(to - z))) };
      go();
    }

    function size() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      if (!w || !h) return;
      dpr = window.devicePixelRatio || 1;
      cv!.width = Math.round(w * dpr);
      cv!.height = Math.round(h * dpr);
      comp = compose(w, h);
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
  }, []);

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
