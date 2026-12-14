"use client";

import { useLayoutEffect, useRef } from "react";

/** Where the bubble was left, kept for the tab: its middle as shares of the window, and how far round its tail is. */
const KEPT = "tias-bubble-4";

/** Left alone it never quite stops: it drifts this fast, in pixels a second. */
const DRIFT = 8;

const TEXT = "hey ben, what’s the difference between a logo and a symbol?";

/** A throw dies away to the drift over about this long, in seconds. */
const CALM = 1.6;

/** Held, it hangs from the finger by a spring this stiff and this damped. */
const PULL = 190;
const DRAG = 21;

/** How much of its speed it keeps off the edge of the window. */
const BOUNCE = 0.82;

/** Once a spin has died down, the tail is drawn back to its own corner this strongly. */
const HOME = 1.3;

/** The bubble's corners, in pixels: the same as in symbol.css. */
const ROUND = 18;

/**
 * The question, as a chat bubble afloat over the page with no weight. It
 * drifts slowly, and comes back off the edges of the window. It can be
 * taken hold of anywhere, and let go it flies as it was thrown.
 *
 * The bubble and its words stay level, so the words can always be read, and
 * are always in it. What a swing or a throw spins is the tail: it goes
 * round the bubble's edge, once round for each turn, and when the spin has
 * died down it comes back to the bottom right corner, where a sent message
 * has it. (The twenty-third draft turned the whole bubble under level
 * words, which left the words hanging out of it at a quarter turn.)
 *
 * The wheel still goes through it to the page under it; a press on it is not
 * a press on the page.
 */
export default function Bubble() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.parentElement;
    const tail = el?.querySelector<SVGElement>(".tias-bubble-tail");
    if (!el || !stage || !tail) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = stage.clientWidth;
    let H = stage.clientHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const inertia = (w * w + h * h) / 12;

    // The edge, as the tail goes round it clockwise from the middle of the bottom right corner: each stretch's length, and the point and heading at a distance along it.
    const r = Math.min(ROUND, w / 2, h / 2);
    const quarter = (Math.PI / 2) * r;
    const arc = (cx: number, cy: number, from: number, sweep: number) => ({
      len: r * sweep,
      at: (d: number) => {
        const t = from + d / r;
        return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t), turn: t + Math.PI / 2 };
      },
    });
    const side = (x: number, y: number, turn: number, len: number) => ({
      len,
      at: (d: number) => ({ x: x + Math.cos(turn) * d, y: y + Math.sin(turn) * d, turn }),
    });
    const edge = [
      arc(w - r, h - r, Math.PI / 4, Math.PI / 4),
      side(w - r, h, Math.PI, w - 2 * r),
      arc(r, h - r, Math.PI / 2, Math.PI / 2),
      side(0, h - r, -Math.PI / 2, h - 2 * r),
      arc(r, r, Math.PI, Math.PI / 2),
      side(r, 0, 0, w - 2 * r),
      arc(w - r, r, -Math.PI / 2, Math.PI / 2),
      side(w, r, Math.PI / 2, h - 2 * r),
      arc(w - r, h - r, 0, Math.PI / 4),
    ];
    const round = 2 * (w + h) - 8 * r + 4 * quarter;

    // At the top right, unless it was left somewhere.
    let x = W < 600 ? W - w / 2 - 22 : W - w / 2 - Math.max(150, 0.09 * W);
    let y = W < 600 ? 0.13 * H : 0.17 * H;
    let a = 0;
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null");
      if (kept && [kept.x, kept.y, kept.a].every(Number.isFinite)) {
        x = kept.x * W;
        y = kept.y * H;
        a = kept.a;
      }
    } catch {}
    let vx = calm ? 0 : -DRIFT * 0.9;
    let vy = calm ? 0 : DRIFT * 0.44;
    let va = 0;

    // Held: by which finger, at which point of the bubble (from its middle), and where the finger is.
    let held: { id: number; lx: number; ly: number; px: number; py: number } | null = null;
    let frame = 0;
    let last = performance.now();

    function show() {
      el!.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px, ${(y - h / 2).toFixed(2)}px, 0)`;
      // The tail, as far round the edge as the bubble has been spun.
      let d = (((a / (2 * Math.PI)) % 1) + 1) % 1 * round;
      let at = edge[0].at(0);
      for (const part of edge) {
        if (d <= part.len) {
          at = part.at(d);
          break;
        }
        d -= part.len;
      }
      tail!.style.transform = `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) rotate(${at.turn.toFixed(4)}rad)`;
    }

    function advance(dt: number) {
      if (held) {
        // It hangs from the finger: the pull acts at the point held, so it moves, and its tail is sent round.
        const fx = PULL * (held.px - x - held.lx) - DRAG * vx;
        const fy = PULL * (held.py - y - held.ly) - DRAG * vy;
        vx += fx * dt;
        vy += fy * dt;
        va += ((held.lx * fy - held.ly * fx) / inertia) * dt;
        va *= Math.exp(-dt * 1.2);
      } else {
        // A throw dies away, but never below the drift.
        const fade = Math.exp(-dt / CALM);
        vx *= fade;
        vy *= fade;
        // The spin dies away too, and the tail goes home.
        va = (va - HOME * Math.sin(a) * dt) * Math.exp(-dt * (1 / CALM + 1.1));
        if (!calm) {
          const speed = Math.hypot(vx, vy);
          if (speed < DRIFT) {
            const k = speed > 1e-3 ? DRIFT / speed : 0;
            vx = k ? vx * k : DRIFT;
            vy = k ? vy * k : 0;
          }
        }
      }
      const speed = Math.hypot(vx, vy);
      if (speed > 4000) {
        vx *= 4000 / speed;
        vy *= 4000 / speed;
      }
      va = Math.max(-24, Math.min(24, va));
      x += vx * dt;
      y += vy * dt;
      a += va * dt;

      // The edges of the window send it back, and give its tail some spin or take some off.
      const ex = w / 2;
      const ey = h / 2;
      if (x < ex && vx < 0) { vx = -vx * BOUNCE; va += vy * 0.0015; }
      if (x > W - ex && vx > 0) { vx = -vx * BOUNCE; va -= vy * 0.0015; }
      if (y < ey && vy < 0) { vy = -vy * BOUNCE; va -= vx * 0.0015; }
      if (y > H - ey && vy > 0) { vy = -vy * BOUNCE; va += vx * 0.0015; }
      if (!held) {
        x = Math.max(Math.min(ex, W / 2), Math.min(Math.max(W - ex, W / 2), x));
        y = Math.max(Math.min(ey, H / 2), Math.min(Math.max(H - ey, H / 2), y));
      }
    }

    function tick(now: number) {
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      while (dt > 1e-6) {
        const step = Math.min(dt, 0.004);
        advance(step);
        dt -= step;
      }
      show();
      frame = calm && !held && Math.hypot(vx, vy) < 0.5 && Math.abs(va) < 0.002 && Math.abs(Math.sin(a / 2)) < 0.002 ? 0 : requestAnimationFrame(tick);
    }

    function go() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function press(e: PointerEvent) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // The page under it is not pressed.
      e.stopPropagation();
      if (held) return;
      try {
        el!.setPointerCapture(e.pointerId);
      } catch {}
      held = { id: e.pointerId, lx: e.clientX - x, ly: e.clientY - y, px: e.clientX, py: e.clientY };
      el!.toggleAttribute("data-held", true);
      go();
    }

    function drag(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return;
      held.px = e.clientX;
      held.py = e.clientY;
    }

    function lift(e: PointerEvent) {
      if (!held || e.pointerId !== held.id) return;
      held = null;
      el!.toggleAttribute("data-held", false);
    }

    function size() {
      W = stage!.clientWidth;
      H = stage!.clientHeight;
      go();
    }

    function keep() {
      try {
        sessionStorage.setItem(KEPT, JSON.stringify({ x: x / W, y: y / H, a }));
      } catch {}
    }

    show();
    el.style.opacity = "1";
    go();
    const watch = new ResizeObserver(size);
    watch.observe(stage);
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointermove", drag);
    el.addEventListener("pointerup", lift);
    el.addEventListener("pointercancel", lift);
    window.addEventListener("pagehide", keep);

    return () => {
      keep();
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("pointerup", lift);
      el.removeEventListener("pointercancel", lift);
      window.removeEventListener("pagehide", keep);
    };
  }, []);

  // The tail is drawn about the point of the edge it stands on: along the edge to the right, the bubble under it.
  return (
    <div className="tias-bubble" ref={ref}>
      <svg className="tias-bubble-tail" width="1" height="1" aria-hidden="true">
        <path d="M-8.5 3L-7.07-.38A10 10 0 0 0-5.3-12.05L-4.95-12.4L-2.12-9.57Q2.8-4.7 3.2 3Z" />
      </svg>
      <p className="tias-bubble-body">{TEXT}</p>
    </div>
  );
}
