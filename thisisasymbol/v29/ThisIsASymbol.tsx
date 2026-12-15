"use client";

import { useLayoutEffect, useRef } from "react";
import { GLYPHS } from "./glyphs";
import { STICKER } from "./extras";
import { compose, held, LEAN, mark, phases, place, rows, suffixed, unheld, WAYS, type Composition, type Mark, type WayName } from "./set";
import Bubble from "./Bubble";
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
 * line of capitals; the label is a serif and the object a heavy sans leaning
 * forward. Going in, the label becomes the object: it grows, and its letters
 * turn from the one face into the other, and that is all. A new label comes
 * up under it, without end; going out, the object becomes the label of a
 * larger one.
 *
 * The object stands in a box, which stays where it is: ruled in black
 * (`box` "ruled"), or black with the object white in it (`box` "black").
 * The label comes up into it, and the object before leaves by its top, cut
 * off by its edge. The label under the box is plain, and stays the serif
 * until it is in the box.
 *
 * Only those two are to be seen at a rest: what is smaller than the label
 * is not drawn until it is on its way to being the label.
 *
 * The wheel, a pinch and a drag go in and out as the hand does, and the
 * page stops where the hand leaves it. A press, a tap, or an arrow key goes
 * one whole level.
 *
 * After the label, on its line, is .COM, which fades where it is as the
 * label rises. As the phrase comes into the box a black sticker that says
 * .com! opens out of the box's corner, and it leaves when the object does. Every object
 * that has left comes down the right edge as a small row, and the rows go
 * on stacking, off the edge and the foot of the page, at a slight angle. A chat bubble
 * floats over the page, and can be thrown (Bubble.tsx).
 *
 * `way` is the setting's timing: `box`, or one of the four of drafts twelve
 * to fifteen.
 */
export default function ThisIsASymbol({ way = "box", box = "ruled" }: { way?: WayName; box?: "black" | "ruled" }) {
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
      // The phrase that is coming up out of nothing to be the next label; and each phrase's .com.
      const coming = new Path2D();
      let come = 1;
      const marks: Mark[] = [];
      for (const phase of phases(held(z))) {
        marks.push(...mark(phase, comp));
        const set = place(phase, comp);
        if (!set) continue;
        const s = set.scale * dpr;
        // Every letter is drawn part of the way from its serif to its sans, point by point.
        const faint = set.alpha < 1;
        if (faint) come = set.alpha;
        for (const letter of set.letters) {
          for (const [from, to] of GLYPHS[letter.ch].outlines) trace(faint ? coming : set.boxed ? boxed : plain, from, to, set.face, letter.x * dpr, letter.y * dpr, s);
        }
      }

      // The rows down the right edge: the objects that have left, in the object's face, the stack at a slight angle.
      const stack = rows(held(z), comp);
      const all = new Path2D();
      for (const row of stack.list) {
        for (const letter of row.letters) {
          for (const [from, to] of GLYPHS[letter.ch].outlines) trace(all, from, to, 1, letter.x * dpr, letter.y * dpr, row.scale * dpr);
        }
      }
      ctx!.save();
      ctx!.translate(stack.pivot.x * dpr, stack.pivot.y * dpr);
      ctx!.rotate(LEAN);
      ctx!.translate(-stack.pivot.x * dpr, -stack.pivot.y * dpr);
      ctx!.fillStyle = "#000";
      ctx!.fill(all);
      ctx!.restore();

      const b = comp.box;
      const black = box === "black";
      // The inside of the box: all of it, or as far as the inside of its rule.
      const inset = black ? 0 : b.rule / 2;
      const inside = new Path2D();
      inside.rect((b.x + inset) * dpr, (b.y + inset) * dpr, (b.w - 2 * inset) * dpr, (b.h - 2 * inset) * dpr);
      const outside = new Path2D();
      outside.rect(0, 0, cv!.width, cv!.height);
      outside.rect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);

      ctx!.fillStyle = "#000";
      if (black) {
        ctx!.fillRect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
      } else {
        ctx!.strokeStyle = "#000";
        ctx!.lineWidth = b.rule * dpr;
        ctx!.strokeRect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
      }

      // What is in the box is seen only in it; on black it is white.
      ctx!.save();
      ctx!.clip(inside);
      ctx!.fillStyle = black ? "#fff" : "#000";
      ctx!.fill(boxed);
      ctx!.restore();

      // What is plain goes over everything: black on the page, and on a black box white where it is over the box.
      ctx!.fillStyle = "#000";
      if (black) {
        ctx!.save();
        ctx!.clip(outside, "evenodd");
        ctx!.fill(plain);
        ctx!.restore();
        ctx!.save();
        ctx!.clip(inside);
        ctx!.fillStyle = "#fff";
        ctx!.fill(plain);
        ctx!.restore();
      } else {
        ctx!.fill(plain);
      }
      ctx!.fillStyle = "#000";
      ctx!.globalAlpha = come;
      ctx!.fill(coming);
      ctx!.globalAlpha = 1;

      // Each phrase's .com, over everything: .COM under the label, the black sticker on the box, or on its way from the one to the other.
      for (const own of marks) {
        ctx!.save();
        ctx!.translate(own.x * dpr, own.y * dpr);
        ctx!.rotate(own.turn);
        if (own.caps) {
          const caps = new Path2D();
          for (const letter of own.caps.letters) {
            for (const run of suffixed(letter.ch).outlines) trace(caps, run, run, 0, letter.x * dpr, letter.y * dpr, own.caps.scale * dpr);
          }
          ctx!.globalAlpha = own.alpha * own.caps.alpha;
          ctx!.fillStyle = "#000";
          ctx!.fill(caps);
        }
        if (own.disc > 0) {
          // The disc opens under the .COM and takes it in; the sticker's word is white, and is seen only on the disc.
          const disc = new Path2D();
          disc.arc(0, 0, own.disc * dpr, 0, 2 * Math.PI);
          ctx!.globalAlpha = own.alpha;
          ctx!.fillStyle = "#000";
          ctx!.fill(disc);
          const word = new Path2D();
          for (const run of STICKER.outlines) trace(word, run, run, 0, 0, 0, own.word * dpr);
          ctx!.clip(disc);
          ctx!.fillStyle = "#fff";
          ctx!.fill(word);
        }
        ctx!.restore();
      }
      ctx!.globalAlpha = 1;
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
      else if (e.type !== "gestureend") move(pinched + Math.log(scale) / Math.log(comp.k));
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
    el.addEventListener("gestureend", gesture);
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
      el.removeEventListener("gestureend", gesture);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("pointerup", lift);
      el.removeEventListener("pointercancel", lift);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("pagehide", keep);
    };
  }, [way, box]);

  return (
    <div className="tias" ref={stage}>
      <canvas ref={canvas} role="img" aria-label="This is a symbol, in a ruled box with a black sticker: .com! Under it, its label: this is a symbol, and under that, .com" />
      <Bubble />
    </div>
  );
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
