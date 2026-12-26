// What the explorer asks of the machine: folders, Git, previews, and the menu's actions.
import { exec, appHome, home, focused, spaces, panes, run, notify, window, setShared } from "herdr";
import * as S from "./scripts.js";
import { parseListing, parseStatus, previewKind, basename, dirname } from "./lib.js";
import { w, setLanguage } from "./text.js";

const CACHE = ".explorer"; // in the app's folder: image() reads nothing outside it
const sh = (script, args, options = {}) => exec("sh", ["-c", script, "explorer", ...args], options);
const mac = () => window()?.platform === "macos";

/** `lang` in the panel's props. Previews and menus, which share the words, follow it. */
let fixed = null;
export function fixLanguage(lang) { fixed = lang || null; if (fixed) setLanguage(fixed); }
/** Otherwise Chinese when it's one of the person's languages. */
export async function pickLanguage() {
  if (fixed) return;
  const r = await sh('defaults read -g AppleLanguages 2>/dev/null || printf %s "$LANG"', []).catch(() => null);
  if (!fixed) setLanguage(/\bzh/.test(r?.stdout ?? "") ? "zh" : "en");
}

/** The folder the focused pane is in, on its machine. Null while a mod pane (a preview) is focused. */
export function location() {
  const space = spaces().find((s) => s.active), f = focused();
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  if (pane && !pane.terminal) return null;
  const on = f && f.pane === null && f.terminal ? (f.terminal.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { root: pane?.cwd || f?.cwd || space?.folder || null, on, space: space?.id ?? null };
}

export async function list(root, folders, on) {
  const r = await sh(S.LIST, [root, ...folders], { on });
  if (r.code !== 0) throw new Error(r.stderr.trim() || w("noFolder"));
  return parseListing(r.stdout);
}

export async function status(top, root, on) {
  const r = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames"], { cwd: top, on, timeout: 60000 });
  return r.code === 0 ? parseStatus(r.stdout, top, root) : null;
}

export async function allFiles(root, on) {
  const r = await sh(S.FILES, [root], { on, timeout: 20000 });
  const files = r.stdout.split("\0");
  files.pop(); // the last one ends with a NUL, or was cut off
  return [...new Set(files.map((f) => f.replace(/^\.\//, "")))];
}

const TEXT_LIMIT = 400000;

/** Everything a preview shows: { kind: "image" | "markdown" | "text" | "info", ... }. */
export async function preview(path, on) {
  const kind = previewKind(path);
  if (kind === "image" || kind === "thumb") {
    if (mac() || (kind === "image" && !on)) {
      const r = await sh(S.PICTURE, [path, `${appHome()}/${CACHE}`, kind, on ?? ""], { timeout: 150000 });
      if (r.code === 0) {
        const [name, width, height, size] = r.stdout.split("\n");
        return { kind: "image", src: `${CACHE}/${name}`, width: Number(width), height: Number(height), size: Number(size), converted: kind === "thumb" };
      }
      if (r.code === 5) return { ...(await facts(path, on)), note: w("tooBig") };
    }
    return facts(path, on);
  }
  if (kind === "info") return facts(path, on);
  const r = await sh(S.HEAD, [path, String(TEXT_LIMIT)], { on });
  if (r.code === 4) return { kind: "info", note: w("gone"), gone: true };
  const cut = r.stdout.indexOf("\0");
  if (r.code !== 0 || cut < 0) throw new Error(r.stderr.trim() || w("noPreview"));
  const size = Number(r.stdout.slice(0, cut));
  let text = r.stdout.slice(cut + 1);
  if (text.includes("\0")) return facts(path, on);
  if (size > TEXT_LIMIT) text = `${text.replace(/\uFFFD+$/, "")}\n${w("truncated")}`;
  return { kind, text, size };
}

async function facts(path, on) {
  const r = await sh(S.FACTS, [path], { on });
  if (r.code === 4) return { kind: "info", note: w("gone"), gone: true };
  const [numbers, about] = r.stdout.split("\n");
  const [size, time] = (numbers ?? "").split(" ").map(Number);
  return { kind: "info", size, time: time ? time * 1000 : null, about: about ?? "", note: w("noPreview") };
}

export const cleanCache = () => sh(S.CLEAN, [`${appHome()}/${CACHE}`]).catch(() => {});

const failed = (e) => notify({ title: w("failed"), body: String(e?.message ?? e).slice(0, 300), level: "error" });
async function must(promise) {
  const r = await promise;
  if (r.code !== 0) throw new Error(r.stderr.trim() || `exit ${r.code}`);
}
/** Tells every explorer to look again: a watch only covers this computer. */
export const changed = () => setShared("explorer.changed", Date.now());

export const openFile = (path) => must(exec(mac() ? "open" : "xdg-open", [path])).catch(failed);
export const reveal = (path) => must(mac() ? exec("open", ["-R", path]) : exec("xdg-open", [dirname(path)])).catch(failed);
export const openTab = (path, on) => run("tab.new", { mod: "explorer", name: basename(path), props: { part: "file", path, on: on ?? null } });
export const openTerminal = (folder, space) => run("tab.new", { folder, ...(space ? { space } : {}) });
export const trash = (path) => must(sh(S.TRASH, [path]))
  .then(() => { changed(); notify({ title: w("trashed"), body: basename(path), level: "info" }); }).catch(failed);

/** Resolves with null, or with what's wrong with the name. */
export async function rename(path, name, on) {
  if (!name.trim() || name.includes("/") || name === "." || name === "..") return w("badName");
  if (name === basename(path)) return null;
  const r = await sh(S.RENAME, [path, `${dirname(path).replace(/\/$/, "")}/${name}`], { on }).catch((e) => ({ code: 1, stderr: String(e) }));
  if (r.code === 17) return w("taken");
  if (r.code !== 0) return r.stderr.trim() || w("failed");
  changed();
  return null;
}

export const short = (path) => { const h = home(); return path === h ? "~" : path.startsWith(`${h}/`) ? `~${path.slice(h.length)}` : path; };
export const isMac = mac;
