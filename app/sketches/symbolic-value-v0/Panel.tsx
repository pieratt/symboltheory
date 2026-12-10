"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type PanelSection = { id: string; label: string };

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * The box of text in the top left. It is a fixed size, so whatever does not
 * fit scrolls inside it. The scrolling is the browser's own (wheel, touch,
 * keys); only the bar is drawn here: a hairline down the right side with a
 * short ink mark on it, which can be dragged, or the line pressed to jump.
 *
 * The row above the box is an index to what is in it, and marks the section
 * being read.
 */
export default function Panel({
  sections,
  lead,
  children,
}: {
  sections: PanelSection[];
  /** What stays put above the index. */
  lead: ReactNode;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  /** A section picked from the index stays marked until the reader scrolls for themselves. */
  const chosen = useRef<string | null>(null);
  const [current, setCurrent] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const root = rootRef.current;
    const scroller = scrollRef.current;
    const inner = innerRef.current;
    const bar = barRef.current;
    const thumb = thumbRef.current;
    if (!root || !scroller || !inner || !bar || !thumb) return;

    let max = 0; // how far the text can scroll
    let travel = 0; // how far the mark can move down the line

    function update() {
      if (!root || !scroller || !bar || !thumb) return;
      const view = scroller.clientHeight;
      const full = scroller.scrollHeight;
      max = Math.max(0, full - view);
      const length = bar.clientHeight;
      const size = max > 0 ? clamp(Math.round((length * view) / full), 16, length) : length;
      travel = Math.max(0, length - size);
      const top = clamp(scroller.scrollTop, 0, max);
      thumb.style.height = `${size}px`;
      thumb.style.transform = `translateY(${max > 0 ? ((travel * top) / max).toFixed(1) : 0}px)`;
      root.dataset.scroll = max <= 1 ? "none" : top <= 1 ? "start" : top >= max - 1 ? "end" : "mid";

      if (chosen.current) return;
      // The section being read: the last one to have come a third of the way
      // up the box. The ends are fixed, since a short last section never gets there.
      let now = sections[0]?.id ?? "";
      if (max > 1 && top >= max - 1) now = sections[sections.length - 1]?.id ?? now;
      else if (top > 1) {
        const edge = scroller.getBoundingClientRect().top + view * 0.32;
        for (const section of sections) {
          const el = document.getElementById(section.id);
          if (el && el.getBoundingClientRect().top <= edge) now = section.id;
        }
      }
      setCurrent(now);
    }

    const release = () => {
      chosen.current = null;
    };

    // Dragging the mark, or pressing the line to bring the mark there first.
    let from: number | null = null;
    let fromTop = 0;
    function grab(event: PointerEvent) {
      if (!scroller || !bar || !thumb || !root || max <= 0 || event.button !== 0) return;
      event.preventDefault();
      release();
      // The box eases to a section picked from the index; under the hand it must not.
      scroller.style.scrollBehavior = "auto";
      if (event.target !== thumb) {
        const box = bar.getBoundingClientRect();
        const to = travel > 0 ? clamp((event.clientY - box.top - thumb.offsetHeight / 2) / travel, 0, 1) : 0;
        scroller.scrollTop = to * max;
      }
      from = event.clientY;
      fromTop = scroller.scrollTop;
      bar.setPointerCapture(event.pointerId);
      root.dataset.dragging = "true";
    }
    function drag(event: PointerEvent) {
      if (!scroller || from === null || travel <= 0) return;
      scroller.scrollTop = fromTop + ((event.clientY - from) / travel) * max;
    }
    function drop() {
      if (!root || !scroller) return;
      from = null;
      scroller.style.scrollBehavior = "";
      delete root.dataset.dragging;
    }

    scroller.addEventListener("scroll", update, { passive: true });
    scroller.addEventListener("wheel", release, { passive: true });
    scroller.addEventListener("touchstart", release, { passive: true });
    scroller.addEventListener("keydown", release);
    bar.addEventListener("pointerdown", grab);
    bar.addEventListener("pointermove", drag);
    bar.addEventListener("pointerup", drop);
    bar.addEventListener("pointercancel", drop);

    const resize = new ResizeObserver(update);
    resize.observe(scroller);
    resize.observe(inner);
    update();

    return () => {
      resize.disconnect();
      scroller.removeEventListener("scroll", update);
      scroller.removeEventListener("wheel", release);
      scroller.removeEventListener("touchstart", release);
      scroller.removeEventListener("keydown", release);
      bar.removeEventListener("pointerdown", grab);
      bar.removeEventListener("pointermove", drag);
      bar.removeEventListener("pointerup", drop);
      bar.removeEventListener("pointercancel", drop);
    };
  }, [sections]);

  return (
    <div className="sl-panel" ref={rootRef} data-sl-clear="corner">
      {lead}

      <nav className="sl-nav" aria-label="Sections">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={section.id === current ? "location" : undefined}
            onClick={() => {
              chosen.current = section.id;
              setCurrent(section.id);
            }}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <div className="sl-box">
        <div className="sl-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label="Text">
          <div className="sl-scroll-in" ref={innerRef}>
            {children}
          </div>
        </div>
        <div className="sl-bar" ref={barRef} aria-hidden="true">
          <div className="sl-thumb" ref={thumbRef} />
        </div>
      </div>
    </div>
  );
}
