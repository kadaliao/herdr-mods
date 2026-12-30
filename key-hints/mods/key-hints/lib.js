// Pure helpers: which keys do a thing, what just changed, and whether a reminder is due.

const MAC = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", fn: "Fn" };
const OTHER = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", cmd: "Super", fn: "Fn" };
const ORDER = ["ctrl", "alt", "shift", "cmd", "fn"];
const NAMES = { left: "←", right: "→", up: "↑", down: "↓", escape: "Esc", pageup: "PgUp", pagedown: "PgDn", space: "Space" };
const MAC_NAMES = { enter: "⏎", tab: "⇥", backspace: "⌫", delete: "⌦" };

/** "cmd-shift-]" → { mods: ["shift", "cmd"], key: "]" }. The key itself may be "-". */
function stroke(text, mac) {
  const dash = text.endsWith("--") || text === "-", parts = (dash ? text.slice(0, -1) : text).split("-").filter(Boolean);
  const key = dash ? "-" : parts.pop() ?? "";
  const alias = { control: "ctrl", option: "alt", super: "cmd", win: "cmd", secondary: mac ? "cmd" : "ctrl" };
  const held = new Set(parts.map((p) => alias[p.toLowerCase()] ?? p.toLowerCase()));
  if (/^[A-Z]$/.test(key)) held.add("shift");
  return { mods: ORDER.filter((m) => held.has(m)), key: key.toLowerCase() };
}
const prefix = (mods, mac) => mods.map((m) => (mac ? MAC : OTHER)[m] + (mac ? "" : "+")).join("");
const keyName = (key, mac) => NAMES[key] ?? (mac ? MAC_NAMES[key] : null) ?? (key ? key[0].toUpperCase() + key.slice(1) : "");

/** A binding as people read it, one text per stroke: "ctrl-b f" → ["⌃B", "F"]. */
export const caps = (keys, mac) => keys.split(/\s+/).filter(Boolean).map((s) => { const { mods, key } = stroke(s, mac); return prefix(mods, mac) + keyName(key, mac); });

/** The simplest keys that run an action now, or null. A key the terminal section uses for something else
 *  wouldn't get there while a terminal has the keyboard. */
export function binding(list, action, layout) {
  const taken = new Map(list.filter((k) => k.section === "terminal").map((k) => [k.keys, k.action]));
  const local = new Map(list.filter((k) => k.section === `layout:${layout}`).map((k) => [k.keys, k.action]));
  const found = list.filter((k) => k.action === action && (k.section === `layout:${layout}` || (k.section === "global" && !local.has(k.keys))) && (taken.get(k.keys) ?? action) === action);
  const cost = ({ keys }) => keys.split(/\s+/).length * 10 + keys.split("-").length;
  return found.sort((a, b) => cost(a) - cost(b))[0]?.keys ?? null;
}

/** The key caps for something done: [["⌘D"], ["⇧⌘D"]] is two shortcuts, [["⌃B", "F"]] one of two strokes. Null: no key does it. */
export function keysFor(did, list, layout, mac) {
  const one = (action) => { const keys = binding(list, action, layout); return keys ? caps(keys, mac) : null; };
  const all = (...actions) => { const got = actions.map(one).filter(Boolean); return got.length ? got : null; };
  const step = (what) => { const got = [one(`${what}.prev`), one(`${what}.next`)]; return got.every(Boolean) ? got : null; };
  switch (did.skill) {
    case "tab.select": case "space.select": {
      const what = did.skill.split(".")[0], direct = one(`${did.skill}:${did.index}`);
      return direct ? { caps: [direct], say: did.skill } : step(what) && { caps: step(what), say: `${what}.step` };
    }
    case "agent.step": return step("agent") && { caps: step("agent"), say: "agent.step" };
    case "pane.split": {
      const parts = ["right", "down"].filter((d) => (did.direction ?? d) === d).map((d) => ({ keys: one(`pane.split:${d}`), say: `pane.split:${d}` })).filter((p) => p.keys);
      return parts.length ? { caps: parts.map((p) => p.keys), say: parts[0].say, also: parts[1]?.say } : null;
    }
    case "pane.go": {
      const sides = ["left", "up", "down", "right"].map((d) => binding(list, `pane.go:${d}`, layout));
      if (!sides.every(Boolean)) return null;
      const s = sides.map((k) => stroke(k, mac));
      const together = sides.every((k) => !/\s/.test(k)) && s.every((x) => String(x.mods) === String(s[0].mods));
      return { caps: together ? [[prefix(s[0].mods, mac) + s.map((x) => keyName(x.key, mac)).join("")]] : sides.map((k) => caps(k, mac)), say: "pane.go" };
    }
    case "pane.zoom": return all("pane.zoom") && { caps: all("pane.zoom"), say: did.zoomed ? "pane.zoom" : "pane.unzoom" };
    case "sidebar": case "panel": return all(`layout.toggle:${did.skill}`) && { caps: all(`layout.toggle:${did.skill}`), say: did.skill };
    default: return all(did.skill) && { caps: all(did.skill), say: did.skill };
  }
}

/** What the reminders look at, taken from the live data. */
export function snapshot({ spaces, panes, sidebar, panel, body }) {
  const space = spaces.find((s) => s.active), tab = space?.tabs.find((t) => t.active);
  const here = panes.filter((p) => p.tab === tab?.id);
  return {
    space: space?.id ?? null, spaces: spaces.map((s) => s.id),
    tab: tab?.id ?? null, tabs: (space?.tabs ?? []).filter((t) => !t.settled).map((t) => t.id),
    panes: here.map((p) => p.pane), pane: here.find((p) => p.focused)?.pane ?? null, zoomed: here.some((p) => p.zoomed),
    agent: here.some((p) => p.focused && p.program?.agent),
    sidebar: !sidebar ? null : sidebar.hidden ? "hidden" : (sidebar.size?.px ?? 268) >= 160 ? "open" : "rail",
    panel: !panel ? null : panel.hidden ? "hidden" : "open", body: body?.active ?? null,
  };
}

/** The one thing a person did between two snapshots, or null. One click changes several fields at once (a new
 *  space brings a tab and a pane), so the biggest change names it. */
export function changed(a, b) {
  const added = (x, y) => y.filter((id) => !x.includes(id)), gone = (x, y) => added(y, x);
  if (a.space !== b.space || a.spaces.length !== b.spaces.length) {
    if (added(a.spaces, b.spaces).includes(b.space)) return { skill: "space.new" };
    if (gone(a.spaces, b.spaces).includes(a.space)) return { skill: "space.close" };
    if (a.space !== b.space && a.spaces.includes(b.space)) return { skill: "space.select", index: b.spaces.indexOf(b.space) + 1 };
    return null;
  }
  if (added(a.tabs, b.tabs).length) return added(a.tabs, b.tabs).includes(b.tab) ? { skill: "tab.new" } : null;
  // The key closes the shown tab; a menu can close another one.
  if (gone(a.tabs, b.tabs).length) return gone(a.tabs, b.tabs).includes(a.tab) ? { skill: "tab.close" } : null;
  if (a.tab !== b.tab) return { skill: "tab.select", index: b.tabs.indexOf(b.tab) + 1 };
  if (added(a.panes, b.panes).length) return { skill: "pane.split" };
  if (gone(a.panes, b.panes).length) return { skill: "pane.close" };
  if (a.zoomed !== b.zoomed) return { skill: "pane.zoom", zoomed: b.zoomed };
  if (a.pane !== b.pane) return a.pane && b.pane ? { skill: "pane.go" } : null;
  if (a.sidebar !== b.sidebar) return { skill: "sidebar" };
  // The key keeps the panel's page, so choosing another page is something else.
  if (a.panel !== b.panel && a.body === b.body) return { skill: "panel" };
  return null;
}

// Doing these with the keyboard shows that the person knows the key. The others can also happen by themselves
// (a program ends and its pane closes, an agent opens a tab).
const TELLING = new Set(["space.select", "tab.select", "pane.go", "pane.zoom", "sidebar", "panel"]);
export const LEARNED = 3, MINUTE = 60000;

/** Notes a use from the keyboard; null when that changes nothing. */
export function used(memory, skill) {
  const m = memory[skill] ?? {};
  return !TELLING.has(skill) || (m.keys ?? 0) >= LEARNED ? null : { ...memory, [skill]: { ...m, keys: (m.keys ?? 0) + 1 } };
}

/** Whether to remind now: at most `times` per thing, 10, 20, 40… minutes apart, and never once it is known. */
export function due(memory, skill, now, times) {
  const { shown = 0, at = 0, keys = 0 } = memory[skill] ?? {};
  return keys < LEARNED && shown < times && (shown === 0 || now - at >= 10 * MINUTE * 2 ** (shown - 1));
}
export const reminded = (memory, skill, now) => ({ ...memory, [skill]: { ...memory[skill], shown: (memory[skill]?.shown ?? 0) + 1, at: now } });
