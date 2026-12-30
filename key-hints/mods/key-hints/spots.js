// Where the buttons are. A mod can't ask for another mod's elements, so this works them out: the layout gives
// every block's place, and Herdr's own mods (sheet-side, sheet-tabs, sheet-pane) use fixed sizes inside theirs.
// All numbers are px at zoom 1.

// What those sizes are taken from. If an update of Herdr changes one of these lines, that mod's buttons may have moved,
// and no hint is better than one on the wrong button.
const RELIES = {
  "sheet-side": ["size(26).flex_none().items_center().justify_center()", "size_full().pt(11).pr(8).items_center().justify_end().child(toggle)", 'this.heading(t, narrow ? "" : "Spaces").mt(1).mx(narrow ? 0 : 8)',
    "h_flex().h(30).flex_none().px(8).items_center().justify_between()", "h_flex().flex_none().px(8).child(this.search(t, mac, width))", "h_flex().size_full().px(8).items_center().justify_between().border_t(1)"],
  "sheet-tabs": ["const TAB_HEIGHT = 35;", ".h(TAB_HEIGHT).px(squeeze ? 4 : 13).gap(squeeze ? 4 : 7)", "Math.max(compact ? 4 : 11, lightsPadding)", "min_w(0).max_w(170).truncate().child(name)", "size = round ? 22 : 28",
    "when(c.active && !compact, el => el.px(9))", '.child(button("tab-new",', ".h(28).px(9).gap(6).flex_none()", 'svg("mods/pane/close.svg").size(12)'],
  "sheet-pane": [".size_full()\n      .px(14)\n      .gap(8)", ".p(3)\n", ".svg`).size(14)", '"split-right", "pane.split", { direction: "right", pane }))\n        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))\n        .child(this.button(t, `ph-z-${pane}`', '"close", "pane.close", { pane })));'],
};
export const MODS = Object.keys(RELIES);
export const known = (mod, source) => RELIES[mod].every((line) => (source ?? "").includes(line));

export const inside = (r, p) => Boolean(r && p) && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** The layout as it is shown: the chosen options change nodes, but layout() leaves that out. */
export function shownLayout(root, chosen = {}) {
  const patches = new Map();
  for (const [name, option] of Object.entries(root?.options ?? {})) {
    const value = chosen[name], set = option.set?.[value === true ? "on" : value === false ? "off" : value];
    for (const [id, patch] of Object.entries(set ?? {})) patches.set(id, { ...patches.get(id), ...patch });
  }
  const visit = (node) => {
    const patch = patches.get(node.id), out = { ...node, ...patch };
    if (patch?.content) out.content = { ...node.content, ...patch.content, ...(node.content?.pane ? { pane: { ...node.content.pane, ...patch.content.pane } } : {}) };
    if (node.children) out.children = node.children.map(visit);
    return out;
  };
  return root ? visit(root) : null;
}

/** Every visible block with its place: [{ node, x, y, w, h }]. `gap` is what lies between children that say nothing. */
export function place(node, box, gap = 0, out = []) {
  if (!node || node.hidden) return out;
  const [v, h] = Array.isArray(node.padding) ? node.padding : [node.padding ?? 0, node.padding ?? 0];
  const r = { x: box.x + h, y: box.y + v, w: box.w - 2 * h, h: box.h - 2 * v };
  out.push({ node, x: box.x, y: box.y, w: box.w, h: box.h });
  const kids = (node.children ?? []).filter((c) => !c.hidden && (node.type !== "stack" || c.id === node.active));
  if (!kids.length) return out;
  if (node.type === "stack") { place(kids[0], r, gap, out); return out; }
  const row = node.type === "row", between = node.gap || node.divider?.width || gap;
  const room = (row ? r.w : r.h) - between * (kids.length - 1), size = new Map();
  const clamp = (c, n) => Math.min(c.max ?? Infinity, Math.max(c.min ?? 0, n));
  for (const c of kids) if (c.size?.px !== undefined) size.set(c, clamp(c, c.size.px));
  // Shares of what is left; one that hits its limit gives the rest to the others.
  for (let open = kids.filter((c) => !size.has(c)); open.length;) {
    const left = room - [...size.values()].reduce((a, b) => a + b, 0), total = open.reduce((a, c) => a + (c.size?.weight ?? 1), 0);
    const share = (c) => Math.max(0, left) * (c.size?.weight ?? 1) / total, stuck = open.filter((c) => clamp(c, share(c)) !== share(c));
    for (const c of stuck.length ? stuck : open) size.set(c, clamp(c, share(c)));
    open = stuck.length ? open.filter((c) => !stuck.includes(c)) : [];
  }
  let at = row ? r.x : r.y;
  for (const c of kids) {
    place(c, row ? { x: at, y: r.y, w: size.get(c), h: r.h } : { x: r.x, y: at, w: r.w, h: size.get(c) }, gap, out);
    at += size.get(c) + between;
  }
  return out;
}

const square = (cx, cy, size) => ({ x: cx - size / 2, y: cy - size / 2, w: size, h: size });
const uses = (blocks, mod, part) => blocks.find((b) => b.node.content?.mod === mod && (part === undefined || b.node.content.props?.part === part));

/** The block with the shown tab's terminals, and the strip along its top where a hint covers no terminal text. */
export function stage(blocks) {
  const main = blocks.find((b) => b.node.content?.tab);
  if (!main) return null;
  const header = main.node.content.pane?.header;
  return { ...main, strip: { x: main.x, y: main.y + 1, w: main.w, h: header && header.position !== "bottom" ? header.height ?? 30 : 34 } };
}

/** How the tab row lays its tabs out (sheet-tabs). `text` holds the measured widths of the labels.
 *  Null when they don't fit: then the row scrolls and their places can't be told. */
export function tabRow(b, { tabs, text, panels, lights, restore }) {
  const left = Math.max(11, lights) + (restore ? 28 : 0), right = 12, room = b.w - left - right - 28;
  const wide = (panels.includes("files") ? 64 : 0) + (panels.includes("changes") ? 86 : 0), labels = room >= 110 + wide;
  if (b.w < 360 || tabs.some((t) => text[t.id] === undefined)) return null;
  let x = b.x + left, close = null;
  for (const t of tabs) {
    const mark = t.status === "working" ? 19 : t.status === "blocked" || t.status === "done" ? 13 : 0;
    const w = 26 + (t.icon ? 21 : 0) + Math.min(170, text[t.id]) + (t.zoomed ? 19 : 0) + mark + (t.active ? 19 : 0);
    if (t.active) close = { x: x + 9 + w - 13 - 12, y: 0, w: 12, h: 12 };
    x += w + (t.active ? 18 : 0);
  }
  return x - b.x - left > room - (labels ? wide : panels.length * 32) ? null : { end: x, close, labels };
}

/**
 * The buttons a key can stand in for, without those of the `moved` mods: [{ id, x, y, w, h, did, side, label, from }].
 * `side`: where the hint goes. Herdr's own tooltip opens to the lower right of the pointer, so a hint stays to the left
 * of the button, or of the pointer ("tip") where a tab is in the way.
 * Herdr keeps windows 24px off the lower edge, so the one in the footer goes above it.
 */
export function spots({ blocks: all, moved = [], tabs = [], text = {}, panels = [], lights = 0, now, panes = null }) {
  const blocks = all.filter((b) => !moved.includes(b.node.content?.mod));
  const out = [], add = (id, r, did, more = {}) => out.push({ id, ...r, did, side: "left", ...more });
  const top = uses(blocks, "sheet-side", "top"), list = uses(blocks, "sheet-side", "spaces"), foot = uses(blocks, "sheet-side", "foot"), row = uses(blocks, "sheet-tabs"), main = stage(blocks);
  const open = now.sidebar === "open";
  if (top && open) add("sidebar", square(top.x + top.w - 21, top.y + 28.5, 26), { skill: "sidebar" });
  if (list && open) add("space-new", square(list.x + list.w - 29, list.y + (now.search ? 28 : 0) + 16, 26), { skill: "space.new" });
  if (foot && open) add("settings", square(foot.x + foot.w - 21, foot.y + 16.5, 26), { skill: "app.settings" }, { side: "above" });
  if (row) {
    const mid = row.y + row.h - 17.5, t = tabRow(row, { tabs, text, panels, lights, restore: now.sidebar === "hidden" });
    if (now.sidebar === "hidden") add("sidebar", square(row.x + Math.max(11, lights) + 14, mid, 28), { skill: "sidebar" }, { side: "tip" });
    if (t) {
      add("tab-new", square(t.end + 14, mid, 28), { skill: "tab.new" }, { side: "tip" });
      if (t.close) add("tab-close", square(t.close.x + 6, mid, 16), { skill: "tab.close" }, { side: "tip" });
      // The panel's key opens the page it showed last, so only that page's button does the same.
      let x = row.x + row.w - 12;
      for (const id of ["changes", "files"].filter((p) => t.labels && panels.includes(p) && text[p] !== undefined)) {
        const w = 38 + text[id];
        x -= w;
        if (now.body === id) add(`panel-${id}`, { x, y: mid - 14, w, h: 28 }, { skill: "panel" }, { side: "under" });
      }
    }
  }
  const look = main?.node.content.pane, header = look?.header;
  if (main && header?.content?.mod === "sheet-pane" && !moved.includes("sheet-pane") && header.position !== "bottom" && header.reveal !== "hover" && now.panes.length && (look.lone || now.panes.length > 1)) {
    const line = look.border?.width ?? 0, one = now.panes.length === 1 || now.zoomed;
    const cells = one ? [{ node: { id: now.pane ?? now.panes[0] }, x: main.x, y: main.y, w: main.w, h: main.h }] : place(panes, main, look.gap ?? 0).filter((c) => c.node.type === "block");
    if (one || (cells.length === now.panes.length && cells.every((c) => now.panes.includes(c.node.id)))) for (const c of cells) {
      if (c.w < 200) continue;
      const mid = c.y + line + header.height / 2, right = c.x + c.w - line - 14, group = right - 4 * 20 - 3 * 8;
      const button = (n, id, did) => add(`${id}-${c.node.id}`, square(right - 10 - 28 * n, mid, 20), did, { label: true, from: group });
      button(3, "split-right", { skill: "pane.split", direction: "right" });
      button(2, "split-down", { skill: "pane.split", direction: "down" });
      if (now.panes.length > 1) button(1, "zoom", { skill: "pane.zoom", zoomed: !now.zoomed });
      button(0, "close", { skill: "pane.close" });
    }
  }
  return out;
}

export const HEIGHT = 24;
// Close to the real widths of Geist at 12px; the chip is drawn exactly this wide.
const wide = (s, size) => [...s].reduce((n, c) => n + (/[⌃⌥⇧⌘⏎⇥⌫⌦←↑→↓]/.test(c) ? 1 : c > "\u2e80" ? 1 : /[mwMW]/.test(c) ? 0.85 : /[ilIjtfr .,;:']/.test(c) ? 0.36 : 0.58) * size, 0);
export const capWidth = (text) => Math.max(18, Math.ceil(wide(text, 11.5) + 9));

/** The parts of a chip in order, with the width it takes: caps with their words behind them. */
export function chip({ caps, words = [] }) {
  const parts = caps.flatMap((strokes, i) => [...strokes.map((text) => ({ cap: text, w: capWidth(text) })), ...(words[i] ? [{ word: words[i], w: Math.ceil(wide(words[i], 12)) }] : [])]);
  return { parts, width: parts.reduce((n, p) => n + p.w, 0) + 6 * (parts.length - 1) + 12 };
}

/** Where a chip of this width goes: for a button the pointer rests on, or (`done`) after a click at `p`.
 *  It stays inside the window and never under the pointer, where it would go away at once. */
export function spotFor({ spot, done = false, p, width, sidebar, strip, view }) {
  const keep = (x, y) => ({ x: Math.round(Math.min(view.w - width - 4, Math.max(4, x))), y: Math.round(Math.min(view.h - HEIGHT - 24, Math.max(4, y))) });
  const under = (x) => keep(strip ? Math.min(strip.x + strip.w - width - 6, Math.max(strip.x + 6, x)) : x, strip ? strip.y + (strip.h - HEIGHT) / 2 : p.y + 16);
  const beside = (at) => inside({ x: at.x - 8, y: at.y - 8, w: width + 16, h: HEIGHT + 16 }, p) ? keep(p.x - width - 14 >= 4 ? p.x - width - 14 : p.x + 18, at.y) : at;
  if (spot && (!done || spot.from !== undefined)) {
    if (spot.side === "under") return under(spot.x + spot.w / 2 - width / 2);
    if (spot.side === "above") return keep(spot.x + spot.w - width, spot.y - HEIGHT - 10);
    return spot.side === "tip" ? keep(p.x + 1 - width, p.y + 5) : keep((spot.from ?? spot.x) - width - 6, spot.y + spot.h / 2 - HEIGHT / 2);
  }
  return beside(inside(sidebar, p) && sidebar.w >= width + 24 ? keep(sidebar.x + sidebar.w - width - 14, Math.min(view.h - 62, p.y - HEIGHT / 2)) : under(p.x - width / 2));
}
