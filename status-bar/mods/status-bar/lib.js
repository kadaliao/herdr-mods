// Pure helpers: reading a sample, speeds, numbers as short text, what fits.
export const SEGMENTS = ["net", "cpu", "mem", "battery"];

export function parse(text) {
  const s = {}, n = Number;
  for (const line of text.split("\n")) {
    const [name, ...v] = line.trim().split(/\s+/);
    if (name === "cpu" && v.length >= 2) s.cpu = { busy: n(v[0]) + n(v[1]), user: n(v[0]), system: n(v[1]) };
    else if (name === "ticks" && n(v[3]) > n(v[1])) s.cpu = { busy: 100 * (v[2] - v[0]) / (v[3] - v[1]) };
    else if (name === "load") s.load = n(v[0]);
    else if (name === "cores") s.cores = n(v[0]);
    else if (name === "mem" && n(v[1]) > 0) s.mem = { used: n(v[0]), total: n(v[1]), percent: 100 * v[0] / v[1], pressure: n(v[2]) };
    else if (name === "net" && v.length >= 3) s.net = { device: v[0], down: n(v[1]), up: n(v[2]) };
    else if (name === "battery" && v[0]) s.battery = { percent: n(v[0]), state: batteryState(v[1] ?? ""), left: v[2] && v[2] !== "0:00" ? v[2] : null };
  }
  return s;
}

// "charged", "AC attached" and "not charging" all mean: on power, not filling up.
const batteryState = (raw) => raw === "charging" || raw === "finishing-charge" ? "charging" : raw === "discharging" ? "discharging" : "plugged";

/** Bytes per second between two samples' counters; null without a usable pair. */
export function speed(before, after, seconds) {
  if (!before || !after || before.device !== after.device || !(seconds > 0)) return null;
  const down = after.down - before.down, up = after.up - before.up;
  return down < 0 || up < 0 ? null : { device: after.device, down: down / seconds, up: up / seconds };
}

/** At most four characters: 512B, 9.9K, 85K, 1.2M. Speeds count in 1000s, memory in 1024s. */
export function short(bytes, base = 1000) {
  const units = ["B", "K", "M", "G", "T"];
  let i = 0;
  while (bytes >= 999.5 && i < units.length - 1) { bytes /= base; i++; }
  return i === 0 ? `${Math.floor(bytes)}B` : `${bytes < 9.95 ? bytes.toFixed(1) : Math.round(bytes)}${units[i]}`;
}

/** "bad" and "warn" color a segment; null leaves it quiet. */
export function level(name, s) {
  if (name === "cpu") return s.cpu.busy >= 90 ? "bad" : s.cpu.busy >= 70 ? "warn" : null;
  // macOS runs with full memory by design, so there its own pressure level (2 warning, 4 critical) decides.
  if (name === "mem") return s.mem.pressure ? (s.mem.pressure >= 4 ? "bad" : s.mem.pressure >= 2 ? "warn" : null) : s.mem.percent >= 95 ? "bad" : s.mem.percent >= 85 ? "warn" : null;
  if (name === "battery") return s.battery.state !== "discharging" ? null : s.battery.percent <= 10 ? "bad" : s.battery.percent <= 20 ? "warn" : null;
  return null;
}

export const batteryIcon = ({ state, percent }) => state === "charging" ? "battery-charging" : state === "plugged" ? "plug" : percent > 60 ? "battery-full" : percent > 25 ? "battery-medium" : "battery-low";

const WIDTH = { net: 106, cpu: 50, mem: 50, battery: 50 };
export const GAP = 12;
export const widthOf = (names) => names.reduce((sum, n) => sum + WIDTH[n], 0) + GAP * Math.max(0, names.length - 1);
/** The segments that fit, in the order asked for. The least urgent goes first: a warning stays longest. */
export function fitting(names, width, alerts = {}) {
  const kept = [...names], rank = (n) => (alerts[n] ? 10 : 0) + { cpu: 4, mem: 3, battery: 2, net: 1 }[n];
  while (kept.length && widthOf(kept) > width) kept.splice(kept.indexOf([...kept].sort((a, b) => rank(a) - rank(b))[0]), 1);
  return kept;
}

/**
 * For a bar with a fixed width in a row: its layout node, and how wide it may be in a window of this
 * width, with `keep` px left for the tabs beside it. Null anywhere else: there the block's own width counts.
 */
export function room(root, width, keep = 420) {
  const find = (node, path) => {
    if (node?.content?.mod === "status-bar") return [...path, node];
    for (const child of node?.children ?? []) { const hit = find(child, [...path, node]); if (hit) return hit; }
    return null;
  };
  const path = find(root, []), node = path?.at(-1), row = path?.at(-2);
  if (row?.type !== "row" || node.size?.px === undefined) return null;
  let left = width;
  path.slice(0, -1).forEach((parent, i) => {
    if (parent.type !== "row") return;
    for (const other of parent.children) if (other !== path[i + 1] && !other.hidden) left -= other.size?.px ?? (parent === row ? keep : 0);
  });
  return { node, left };
}
