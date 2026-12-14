"use client";

import { useLayoutEffect, useRef } from "react";

/** Where the bubble was left, kept for the tab: its middle as shares of the window, and its turn. */
const KEPT = "tias-bubble-3";

/** Left alone it never quite stops: it drifts this fast, in pixels a second, and turns this fast, in radians a second. */
const DRIFT = 8;
const TURN = 0.02;

const TEXT = "What’s the difference between a logo and a symbol?";

/** A throw dies away to the drift over about this long, in seconds. */
const CALM = 1.6;

/** Held, it hangs from the finger by a spring this stiff and this damped. */
const PULL = 190;
const DRAG = 21;

/** How much of its speed it keeps off the edge of the window. */
const BOUNCE = 0.82;

/**
 * The question, as a chat bubble afloat over the page with no weight. It
 * drifts and turns slowly, and comes back off the edges of the window. It can
 * be taken hold of anywhere: it swings from the point it is held by, and let
 * go it flies and spins as it was thrown.
 *
 * Only the bubble turns. The words stay level where they are, at the
 * bubble's middle, so they can be read whichever way up it is: white where
 * the bubble is behind them, and the bubble's blue where it is not. (There
 * are two copies of the words, one blue under the bubble and one white
 * inside it, cut off by its edge and turned back by as much as it turns.)
 *
 * The wheel still goes through it to the page under it; a press on it is not
 * a press on the page.
 */
export default function Bubble() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const stage = el?.parentElement;
    const turn = el?.querySelector<HTMLElement>(".tias-bubble-turn");
    const over = el?.querySelector<HTMLElement>(".tias-bubble-over");
    if (!el || !stage || !turn || !over) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = stage.clientWidth;
    let H = stage.clientHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const inertia = (w * w + h * h) / 12;

    // At the top right, unless it was left somewhere.
    let x = W < 600 ? W - w / 2 - 22 : W - w / 2 - Math.max(150, 0.09 * W);
    let y = W < 600 ? 0.13 * H : 0.17 * H;
    let a = -0.1;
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
    let va = calm ? 0 : TURN;

    // Held: by which finger, at which point of the bubble (from its middle, unturned), and where the finger is.
    let held: { id: number; lx: number; ly: number; px: number; py: number } | null = null;
    let frame = 0;
    let last = performance.now();

    function show() {
      el!.style.transform = `translate3d(${(x - w / 2).toFixed(2)}px, ${(y - h / 2).toFixed(2)}px, 0)`;
      turn!.style.transform = `rotate(${a.toFixed(4)}rad)`;
      over!.style.transform = `rotate(${(-a).toFixed(4)}rad)`;
    }

    function advance(dt: number) {
      if (held) {
        // It hangs from the finger: the pull acts at the point held, so it moves and turns at once.
        const c = Math.cos(a), s = Math.sin(a);
        const rx = held.lx * c - held.ly * s;
        const ry = held.lx * s + held.ly * c;
        const fx = PULL * (held.px - x - rx) - DRAG * (vx - va * ry);
        const fy = PULL * (held.py - y - ry) - DRAG * (vy + va * rx);
        vx += fx * dt;
        vy += fy * dt;
        va += ((rx * fy - ry * fx) / inertia) * dt;
        va *= Math.exp(-dt * 1.2);
      } else {
        // A throw dies away, but never below the drift.
        const fade = Math.exp(-dt / CALM);
        vx *= fade;
        vy *= fade;
        va *= fade;
        if (!calm) {
          const speed = Math.hypot(vx, vy);
          if (speed < DRIFT) {
            const k = speed > 1e-3 ? DRIFT / speed : 0;
            vx = k ? vx * k : DRIFT;
            vy = k ? vy * k : 0;
          }
          if (Math.abs(va) < TURN) va = (va < 0 ? -1 : 1) * TURN;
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

      // The edges of the window send it back, and take a little turn off it or give it some.
      const ex = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2;
      const ey = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2;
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
      frame = calm && !held && Math.hypot(vx, vy) < 0.5 && Math.abs(va) < 0.002 ? 0 : requestAnimationFrame(tick);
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
      const dx = e.clientX - x, dy = e.clientY - y;
      const c = Math.cos(-a), s = Math.sin(-a);
      held = { id: e.pointerId, lx: dx * c - dy * s, ly: dx * s + dy * c, px: e.clientX, py: e.clientY };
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

  return (
    <div className="tias-bubble" ref={ref}>
      <p className="tias-bubble-under">{TEXT}</p>
      <div className="tias-bubble-turn" aria-hidden="true">
        <svg className="tias-bubble-tail" viewBox="0 0 20 25">
          <path d="M13 15A10 10 0 0 0 20 24.54V25H16A16 14 0 0 1 0 11V0H13Z" />
        </svg>
        <div className="tias-bubble-body">
          <p className="tias-bubble-over">{TEXT}</p>
        </div>
      </div>
    </div>
  );
}
