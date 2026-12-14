"use client";

import { useLayoutEffect, useRef } from "react";
import { GLYPHS } from "./glyphs";
import { STICKER } from "./extras";
import { can, compose, execOf, held, mark, phases, place, printed, rows, shirt, staged, suffixed, TEE, unheld, WAYS, type Composition, type Exec, type Mark, type WayName } from "./set";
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
 * The object is set on something, at the top of the page, and each phrase
 * on its own thing, round and round (`EXECS` in set.ts): a ruled box, a
 * T-shirt with the phrase across its chest, a can that turns with the
 * phrase printed all over it. Each comes as its phrase arrives and goes as
 * it leaves. (`box` is kept so the drafts before read the same.)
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
 * that has left comes down the right edge as a small row. A chat bubble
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
    // A can is on the page and turning, so the page is drawn again every frame; and where the zoom was last kept.
    let spinning = false;
    let saved = NaN;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // The can's label, flat, twice round, so that any strip of it can be cut out whole: black, with the phrase in rows across it.
    let print: { key: string; cv: HTMLCanvasElement; round: number } | null = null;
    function label(r: number, tall: number) {
      const key = [r.toFixed(1), tall.toFixed(1), dpr].join();
      if (print?.key === key) return print;
      const round = 2 * Math.PI * r * dpr;
      const cv2 = document.createElement("canvas");
      cv2.width = Math.ceil(2 * round);
      cv2.height = Math.ceil(tall * dpr);
      const g = cv2.getContext("2d")!;
      g.fillStyle = "#000";
      g.fillRect(0, 0, cv2.width, cv2.height);
      const flat = printed();
      const count = 13;
      const pitch = cv2.height / count;
      const s = (0.46 * pitch) / flat.cap;
      // As many to a row as go round with room between them, and each row a step along from the one over it.
      const n = Math.max(1, Math.floor(round / (flat.wide * s * 1.16)));
      const step = round / n;
      const words = new Path2D();
      for (let row = 0; row < count; row++) {
        const y = (row + 0.5) * pitch + (flat.cap / 2) * s;
        for (let i = -1; i < 2 * n + 1; i++) {
          const x = (i + (row % 2) * 0.5) * step;
          for (const letter of flat.letters) {
            for (const [, to] of GLYPHS[letter.ch].outlines) trace(words, to, to, 1, x + letter.x * s, y, s);
          }
        }
      }
      g.fillStyle = "#fff";
      g.fill(words);
      print = { key, cv: cv2, round };
      return print;
    }

    /** The can, turning: its label cut into upright strips, each set where that part of the can is seen. */
    function tin(alpha: number) {
      const k = can(comp);
      const wrap = label(k.r, k.bottom - k.top);
      const turn = still ? 0.6 : performance.now() / 1400;
      const [cx, top, bottom, r, e] = [k.cx * dpr, k.top * dpr, k.bottom * dpr, k.r * dpr, k.tilt * dpr];
      ctx!.save();
      ctx!.globalAlpha = alpha;
      // Its wall: between the near halves of its top and bottom circles.
      const wall = new Path2D();
      wall.moveTo(cx - r, top);
      wall.lineTo(cx - r, bottom);
      wall.ellipse(cx, bottom, r, e, 0, Math.PI, 0, true);
      wall.lineTo(cx + r, top);
      wall.ellipse(cx, top, r, e, 0, 0, Math.PI, false);
      wall.closePath();
      ctx!.save();
      ctx!.clip(wall);
      ctx!.fillStyle = "#000";
      ctx!.fillRect(cx - r, top - e, 2 * r, bottom - top + 2 * e);
      const STRIPS = 44;
      for (let i = 0; i < STRIPS; i++) {
        const a0 = -Math.PI / 2 + (i / STRIPS) * Math.PI;
        const a1 = -Math.PI / 2 + ((i + 1) / STRIPS) * Math.PI;
        const from = ((((a0 + turn) / (2 * Math.PI)) % 1) + 1) % 1;
        const x = cx + r * Math.sin(a0);
        ctx!.drawImage(wrap.cv, from * wrap.round, 0, ((a1 - a0) / (2 * Math.PI)) * wrap.round, wrap.cv.height, x, top + e * Math.cos((a0 + a1) / 2), r * (Math.sin(a1) - Math.sin(a0)) + 0.75, bottom - top);
      }
      // The light: from the upper left, the far side in shade.
      const light = ctx!.createLinearGradient(cx - r, 0, cx + r, 0);
      light.addColorStop(0, "rgba(255,255,255,0)");
      light.addColorStop(0.24, "rgba(255,255,255,0.3)");
      light.addColorStop(0.36, "rgba(255,255,255,0.06)");
      light.addColorStop(0.7, "rgba(0,0,0,0)");
      light.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx!.fillStyle = light;
      ctx!.fillRect(cx - r, top - e, 2 * r, bottom - top + 2 * e);
      ctx!.restore();
      // Its lid, and its foot.
      ctx!.beginPath();
      ctx!.ellipse(cx, top, r, e, 0, 0, 2 * Math.PI);
      ctx!.fillStyle = "#d4d6d9";
      ctx!.fill();
      ctx!.lineWidth = 1.2 * dpr;
      ctx!.strokeStyle = "#000";
      ctx!.stroke();
      ctx!.beginPath();
      ctx!.ellipse(cx, top + 0.02 * r, 0.86 * r, 0.86 * e, 0, 0, 2 * Math.PI);
      ctx!.fillStyle = "#b9bcc1";
      ctx!.fill();
      ctx!.beginPath();
      ctx!.ellipse(cx - 0.08 * r, top + 0.02 * r, 0.27 * r, 0.3 * e, 0, 0, 2 * Math.PI);
      ctx!.fillStyle = "#e6e7e9";
      ctx!.fill();
      ctx!.restore();
    }

    function draw() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.fillStyle = "#fff";
      ctx!.fillRect(0, 0, cv!.width, cv!.height);

      // Each phrase, and what it is set on when it is the object: a box, a shirt, a can, round and round.
      const now = held(z);
      const base = Math.floor(now);
      const list = phases(now);
      const marks: Mark[] = [];
      const sets: { set: NonNullable<ReturnType<typeof place>>; path: Path2D }[] = [];
      const objects: { on: Exec; alpha: number }[] = [];
      for (let i = 0; i < list.length; i++) {
        const phase = list[i];
        // The object at rest when the zoom stands at a whole number is that number's: the box first.
        const on = execOf(base - (3 - i) + 1);
        marks.push(...mark(phase, comp, on));
        const there = staged(phase);
        if (there > 0) objects.push({ on, alpha: there });
        const set = place(phase, comp, on);
        if (!set) continue;
        const s = set.scale * dpr;
        // Every letter is drawn part of the way from its serif to its sans, point by point.
        const path = new Path2D();
        for (const letter of set.letters) {
          for (const [from, to] of GLYPHS[letter.ch].outlines) trace(path, from, to, set.face, letter.x * dpr, letter.y * dpr, s);
        }
        sets.push({ set, path });
      }

      // The rows down the right edge: the objects that have left, in the object's face.
      ctx!.fillStyle = "#000";
      for (const row of rows(now, comp)) {
        const one = new Path2D();
        for (const letter of row.letters) {
          for (const [from, to] of GLYPHS[letter.ch].outlines) trace(one, from, to, 1, letter.x * dpr, letter.y * dpr, row.scale * dpr);
        }
        ctx!.globalAlpha = row.alpha;
        ctx!.fill(one);
      }
      ctx!.globalAlpha = 1;

      const b = comp.box;
      const inside = new Path2D();
      inside.rect((b.x + b.rule / 2) * dpr, (b.y + b.rule / 2) * dpr, (b.w - b.rule) * dpr, (b.h - b.rule) * dpr);

      // The objects, where they stand at the top of the page: each comes as its phrase arrives and goes as it leaves.
      spinning = false;
      ctx!.strokeStyle = "#000";
      ctx!.lineWidth = b.rule * dpr;
      ctx!.lineJoin = "miter";
      for (const object of objects) {
        ctx!.globalAlpha = object.alpha;
        if (object.on === "box") {
          ctx!.strokeRect(b.x * dpr, b.y * dpr, b.w * dpr, b.h * dpr);
        } else if (object.on === "shirt") {
          const t = shirt(comp);
          const outline = new Path2D();
          outline.addPath(new Path2D(TEE.d), new DOMMatrix([t.u * dpr, 0, 0, t.u * dpr, t.x * dpr, t.y * dpr]));
          ctx!.stroke(outline);
        } else {
          tin(object.alpha);
          if (!still) spinning = true;
        }
      }
      ctx!.globalAlpha = 1;

      // The phrases over them: the one in the box is seen only in it.
      ctx!.fillStyle = "#000";
      for (const { set, path } of sets) {
        ctx!.globalAlpha = set.alpha;
        if (set.boxed) {
          ctx!.save();
          ctx!.clip(inside);
          ctx!.fill(path);
          ctx!.restore();
        } else {
          ctx!.fill(path);
        }
      }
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
      else {
        if (saved !== z) keep();
        saved = z;
        if (spinning) frame = requestAnimationFrame(tick);
      }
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
      if (spinning) go();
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
      <canvas ref={canvas} role="img" aria-label="This is a symbol, set in turn in a ruled box with a black sticker, on a T-shirt, and on a can. Under it, its label: this is a symbol .com" />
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
