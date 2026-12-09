/**
 * What the menu does, in plain script, so that the page that is not part of
 * the app (Kill Your Darlings) can use the very same file. tools/sync-game.sh
 * copies it out for that page.
 *
 * The markup is already there, and an inline script in it has already put
 * back the tab ("slt"), the fold, the scroll, the visited marks, the open
 * row ("slx") and its open commentary ("sll") before first paint, so the
 * menu NEVER appears to change on a page load. The menu is a notepad:
 * largely inert, nothing opens or closes except under the hand, and what
 * the hand opened stays open — across pages — until the hand closes it.
 * Any number of rows and commentaries stand open at once: opening one
 * never folds another, so no button ever moves but by its own click.
 *
 * The menu is glass when ignored: the pane, its edge and its shadow stay
 * whole, and the ink fades with --sl-wake (0 to 1). The rule is plain:
 * inside the menu it is awake, and a beat after the hand leaves it fades.
 * Fine pointers only; elsewhere it stays 1.
 *
 *   [data-sl-corner]   the corner; data-here names the page's own row
 *   [data-tab-to]      a tab; the panel says which is on in data-tab
 *   [data-row="id"]    a row; data-x on it = expanded (text and log both); data-href its page
 *   .sl-bar            the row's band; data-go = where a click goes (not here); otherwise it holds still
 *   [data-row][data-seen]  a page already visited, its name gray ("slv", localStorage, set before paint)
 *   [data-more]        Read more, and the row's triangle: both toggle the piece in place, standing still
 *   .sl-lbar           a log entry's line, the link to its demo; .sl-lmore its triangle (commentary)
 *   [data-act]         read | link | sponsor | shut | close
 *   [data-grow]        the triangle: the card grown to the full column, and back ("slb")
 *   .sl-head a         the pill; a click anywhere on it folds the menu to it alone, and back ("slm")
 *   [data-fold]        the arrow on the pill's end: the same fold, said out loud
 *   .sl-logs > li      an entry with an .sl-lx unfolds its commentary in place (data-x)
 *   .sl-lcopy          an entry's own Copy: the whole of its text to the clipboard
 *   .sl-reader         the dialog the text is read in, large
 *   [data-ago]         a date told as "n days ago"
 *
 * Where the hand is in the roll is kept too ("sly", a scrollTop per tab),
 * put back before first paint by the inline script, so a page load never
 * loses the place.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** @param {HTMLElement} root @returns {() => void} */
export function attach(root) {
  if (!root) return () => {};
  const panel = root.querySelector(".sl-panel") || root;
  const reader = root.querySelector(".sl-reader");
  const here = root.getAttribute("data-here") || "";
  const rows = () => [...root.querySelectorAll("[data-row]")];

  // Dates: "Dec 5" stays as written; data-ago is told as time.
  const today = new Date();
  root.querySelectorAll("[data-ago]").forEach((el) => {
    const then = new Date(`${el.getAttribute("data-ago")}T00:00:00`);
    const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - then) / 864e5);
    if (Number.isFinite(days)) el.textContent = days <= 0 ? "Today" : days === 1 ? "1 day ago" : `${days} days ago`;
  });

  /** @param {Element} row Say the row's open state out loud on its buttons. */
  function say(row) {
    const x = String(row.hasAttribute("data-x"));
    row.querySelectorAll("[data-more]").forEach((b) => b.setAttribute("aria-expanded", x));
  }

  /**
   * @param {string} id @param {boolean} on
   * Opening one row touches no other: every open row stays until its own
   * hand closes it, and the notepad keeps them all ("slx", an array).
   */
  function setX(id, on) {
    const row = root.querySelector(`[data-row="${id}"]`);
    if (!row) return;
    row.toggleAttribute("data-x", on);
    say(row);
    try {
      const open = rows().filter((r) => r.hasAttribute("data-x")).map((r) => r.getAttribute("data-row"));
      sessionStorage.setItem("slx", JSON.stringify(open));
    } catch {}
  }

  // Where the hand is in the roll, kept per tab, so no page load or tab
  // switch loses the place.
  const roll = root.querySelector(".sl-roll");
  function marks() {
    try {
      const m = JSON.parse(sessionStorage.getItem("sly") || "null");
      return m && typeof m === "object" ? m : {};
    } catch {
      return {};
    }
  }
  function keepPlace() {
    if (!roll) return;
    const m = marks();
    m[panel.getAttribute("data-tab") || "index"] = roll.scrollTop;
    try {
      sessionStorage.setItem("sly", JSON.stringify(m));
    } catch {}
  }
  if (roll) roll.addEventListener("scroll", keepPlace, { passive: true });

  /** @param {string} tab */
  function setTab(tab) {
    panel.setAttribute("data-tab", tab);
    root.querySelectorAll("[data-tab-to]").forEach((b) => {
      b.setAttribute("aria-selected", String(b.getAttribute("data-tab-to") === tab));
    });
    try {
      sessionStorage.setItem("slt", tab);
    } catch {}
    if (roll) roll.scrollTop = marks()[tab] || 0;
  }

  // The draft being looked at, in its piece's log.
  root.querySelectorAll(".sl-logs a").forEach((a) => {
    if (a.getAttribute("href") !== location.pathname) return;
    a.setAttribute("aria-current", "page");
    const row = a.closest("li");
    if (row) row.setAttribute("data-now", "");
  });

  /** @param {Element} row */
  function read(row) {
    if (!reader) return;
    const post = row.querySelector(".sl-post");
    if (!post) return;
    for (const [slot, said] of [
      ["kicker", post.getAttribute("data-kicker")],
      ["title", post.getAttribute("data-title")],
      ["by", post.getAttribute("data-by")],
    ]) {
      const el = reader.querySelector(`[data-slot="${slot}"]`);
      if (el) el.textContent = said || "";
    }
    const body = reader.querySelector('[data-slot="body"]');
    if (body) body.innerHTML = post.innerHTML;
    reader.showModal();
  }

  /** @param {MouseEvent} event */
  function click(event) {
    const target = /** @type {HTMLElement} */ (event.target);
    const tab = target.closest("[data-tab-to]");
    if (tab && root.contains(tab)) {
      setTab(tab.getAttribute("data-tab-to") || "index");
      return;
    }
    const grow = target.closest("[data-grow]");
    if (grow && root.contains(grow)) {
      const on = !root.hasAttribute("data-big");
      root.toggleAttribute("data-big", on);
      grow.setAttribute("aria-label", on ? "Back to the card" : "Full height");
      try {
        sessionStorage.setItem("slb", on ? "1" : "");
      } catch {}
      return;
    }
    if (target.closest("[data-fold]")) {
      event.preventDefault();
      foldMenu();
      return;
    }
    // A log entry is 1:1 with its page: the line itself is the link and
    // goes on its way. The triangle unfolds the commentary in place; Copy
    // carries the whole entry, clamped or not.
    const lrow = target.closest(".sl-logs > li");
    if (lrow && root.contains(lrow)) {
      const lcopy = target.closest(".sl-lcopy");
      if (lcopy) {
        event.preventDefault();
        const piece = (sel) => {
          const el = lrow.querySelector(sel);
          return el ? el.textContent.trim() : "";
        };
        const text = [[piece(".sl-ldate"), piece(".sl-lnote")].filter(Boolean).join(" — "), piece(".sl-lsum"), piece(".sl-lby")]
          .filter(Boolean)
          .join("\n");
        const said = lcopy.textContent;
        if (navigator.clipboard)
          navigator.clipboard.writeText(text).then(() => {
            lcopy.textContent = "Copied";
            setTimeout(() => {
              lcopy.textContent = said;
            }, 1100);
          }, () => {});
        return;
      }
      const lmore = target.closest(".sl-lmore");
      if (lmore) {
        const on = !lrow.hasAttribute("data-x");
        lrow.toggleAttribute("data-x", on);
        lmore.setAttribute("aria-expanded", String(on));
        // The notepad keeps every open commentary ("sll", each by its demo).
        try {
          const open = [...root.querySelectorAll(".sl-logs > li[data-x]")]
            .map((li) => {
              const a = li.querySelector("a.sl-lbar");
              return a ? a.getAttribute("href") : "";
            })
            .filter(Boolean);
          sessionStorage.setItem("sll", JSON.stringify(open));
        } catch {}
      }
      return;
    }
    const act = target.closest("[data-act]");
    if (act && root.contains(act)) {
      const row = act.closest("[data-row]");
      const what = act.getAttribute("data-act");
      if (what === "close" && reader) reader.close();
      else if (what === "shut" && row) setX(row.getAttribute("data-row"), false);
      else if (what === "read" && row) read(row);
      else if (what === "link" && row) {
        const id = row.getAttribute("data-row");
        const text = new URL(row.getAttribute("data-href") || `/#x=${id}`, location.href).href;
        const said = act.textContent;
        if (navigator.clipboard)
          navigator.clipboard.writeText(text).then(() => {
            act.textContent = "Copied";
            setTimeout(() => {
              act.textContent = said;
            }, 1100);
          }, () => {});
      }
      // "sponsor" is a plain link and goes on its way.
      return;
    }
    // Read more unfolds the piece, text and log together. Everything else
    // in a bar holds still, except a band that goes to its page.
    const more = target.closest("[data-more]");
    if (more && root.contains(more)) {
      const row = more.closest("[data-row]");
      if (row) setX(row.getAttribute("data-row"), !row.hasAttribute("data-x"));
      return;
    }
    const bar = target.closest(".sl-bar");
    if (!bar || !root.contains(bar)) return;
    const go = bar.getAttribute("data-go");
    if (go) {
      // The trail is marked before the step is taken, so coming back
      // (even out of the cache) finds the name already gray.
      const row = bar.closest("[data-row]");
      if (row) {
        try {
          const sv = JSON.parse(localStorage.getItem("slv") || "null");
          const list = Array.isArray(sv) ? sv : [];
          const id = row.getAttribute("data-row");
          if (id && !list.includes(id)) {
            list.push(id);
            localStorage.setItem("slv", JSON.stringify(list));
          }
          row.setAttribute("data-seen", "");
        } catch {}
      }
      location.href = go;
    }
  }

  // The pill: a click anywhere on it folds the menu to the pill alone,
  // and a click opens it again. The arrow on its end says the same.
  const pill = root.querySelector(".sl-head a");
  function foldMenu() {
    const on = !root.hasAttribute("data-min");
    root.toggleAttribute("data-min", on);
    const f = root.querySelector("[data-fold]");
    if (f) f.setAttribute("aria-label", on ? "Open the menu" : "Fold the menu");
    if (on && root.hasAttribute("data-big")) {
      root.removeAttribute("data-big");
      const g = root.querySelector("[data-grow]");
      if (g) g.setAttribute("aria-label", "Full height");
      try {
        sessionStorage.setItem("slb", "");
      } catch {}
    }
    try {
      sessionStorage.setItem("slm", on ? "1" : "");
    } catch {}
  }
  function pillClick(event) {
    event.preventDefault();
    foldMenu();
  }
  if (pill) pill.addEventListener("click", pillClick);

  root.addEventListener("click", click);
  const shutOnBackdrop = (event) => {
    if (event.target === reader) reader.close();
  };
  if (reader) reader.addEventListener("click", shutOnBackdrop);

  // Glass: the pane stays whole; the ink keeps one plain rule. Inside the
  // menu it is awake, at once. Outside, a short beat after the hand leaves
  // (or the page loads unvisited), it fades — always the same beat, never
  // a guess from distance.
  const fine = typeof window.matchMedia === "function" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let wake = 1;
  let aim = 1;
  let raf = 0;
  let rest = 0;
  function ease() {
    raf = 0;
    wake += (aim - wake) * 0.16;
    if (Math.abs(aim - wake) < 0.004) wake = aim;
    root.style.setProperty("--sl-wake", wake.toFixed(3));
    if (wake !== aim) tick();
  }
  function tick() {
    if (!raf) raf = requestAnimationFrame(ease);
  }
  function fade() {
    if (!rest)
      rest = setTimeout(() => {
        rest = 0;
        aim = 0;
        tick();
      }, 900);
  }
  function woke() {
    if (rest) {
      clearTimeout(rest);
      rest = 0;
    }
    aim = 1;
    tick();
  }
  function near(event) {
    const r = panel.getBoundingClientRect();
    const inside = event.clientX >= r.left - 12 && event.clientX <= r.right + 12 && event.clientY >= r.top - 12 && event.clientY <= r.bottom + 12;
    if (inside) woke();
    else fade();
  }
  if (fine) {
    document.addEventListener("pointermove", near, { passive: true });
    document.documentElement.addEventListener("mouseleave", fade);
    root.addEventListener("focusin", woke);
    // A page opened and left alone: the menu settles on the same beat.
    fade();
  }

  // Say the state the inline script painted out loud.
  const grown = root.querySelector("[data-grow]");
  if (grown) grown.setAttribute("aria-label", root.hasAttribute("data-big") ? "Back to the card" : "Full height");
  const folded = root.querySelector("[data-fold]");
  if (folded) folded.setAttribute("aria-label", root.hasAttribute("data-min") ? "Open the menu" : "Fold the menu");
  rows().forEach((row) => {
    say(row);
    if (row.getAttribute("data-row") === here) row.setAttribute("aria-current", "page");
  });
  root.querySelectorAll(".sl-logs > li[data-x] .sl-lmore").forEach((b) => b.setAttribute("aria-expanded", "true"));

  // A copied link to a piece without a page of its own: #x=<id> expands its row.
  const asked = /^#x=(.+)$/.exec(location.hash);
  if (asked) setX(decodeURIComponent(asked[1]), true);

  root.setAttribute("data-ready", "");

  return () => {
    root.removeEventListener("click", click);
    if (roll) roll.removeEventListener("scroll", keepPlace);
    if (pill) pill.removeEventListener("click", pillClick);
    if (reader) reader.removeEventListener("click", shutOnBackdrop);
    if (fine) {
      document.removeEventListener("pointermove", near);
      document.documentElement.removeEventListener("mouseleave", fade);
      root.removeEventListener("focusin", woke);
      if (rest) clearTimeout(rest);
      if (raf) cancelAnimationFrame(raf);
    }
  };
}
