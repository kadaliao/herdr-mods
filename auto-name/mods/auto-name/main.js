// Names spaces and tabs after what goes on in them. Draws nothing: it lives in an empty floating block.
// Block props: spaces, tabs (false: leave them alone), model ("haiku", another name for `claude --model`,
// or false for none), command (any argv that reads the prompt and prints the answer), minutes (between
// looks), hold (minutes a given name stays while no new task or project turns up), max (columns), lines (of
// screen the model may see), instructions (your own naming rules), lang.
import { View, div } from "gpui-kit";
import * as fs from "fs/promises";
import { appHome, checking, exec, hc, home, machines, nextCommand, notify, panes, props, run, setShared, shared, spaces, terminals, window } from "herdr";
import { answer, owner, plan, prompt, tabWish, verdict, words } from "./lib.js";
import { say, setLanguage } from "./text.js";

// { given: {id: {name, was, at, loose}}, seen: {id: {fp, at, git}}, asked, paused }
// loose: the name is from another project and nothing better came yet, so `hold` no longer keeps it.
const KEY = "auto-name";
const TICK = 5000;
const SETTLE = 10000; // a tab's wish holds this long before it becomes its name
const QUIET = 30000; // the same for what the model is asked about
const SOON = 60000; // the least time between two questions, for a new space, or another project, task or agent in it
const DAY = 86400000;
// No tools, no MCP servers, no settings (so no hooks), no saved session. The CLAUDE* variables would make it
// think it runs inside another session.
const CLAUDE = ["env", "-u", "CLAUDECODE", "-u", "CLAUDE_CODE_ENTRYPOINT", "MAX_THINKING_TOKENS=0", "claude", "-p", "--no-session-persistence", "--tools", "", "--setting-sources", "", "--strict-mcp-config",
  "--system-prompt", "You name spaces and tabs in a terminal app. Reply with one JSON object and nothing else."];

const number = (value, fallback, least) => (Number.isFinite(Number(value ?? NaN)) ? Math.max(least, Number(value)) : fallback);
export function settings(p = {}) {
  const model = p.model === undefined || p.model === true ? "haiku" : p.model;
  const custom = Array.isArray(p.command) && p.command.length ? p.command.map(String) : null;
  return {
    spaces: p.spaces !== false, tabs: p.tabs !== false,
    command: custom ?? (model ? [...CLAUDE, "--model", String(model)] : null),
    minutes: number(p.minutes, 10, 1) * 60000, hold: number(p.hold, 30, 0) * 60000,
    max: number(p.max, 18, 6), lines: Math.min(200, number(p.lines, 40, 0)), instructions: p.instructions ?? "",
  };
}

export default class AutoName extends View {
  init(_props, cx) {
    this.since = {}; // id -> { is, at }: how long something has been the same
    this.asking = false;
    this.failures = 0;
    if (checking()) return;
    cx.timer.every(TICK, (cx) => this.tick(cx));
    cx.spawn(async (cx) => {
      const r = await exec("sh", ["-c", 'defaults read -g AppleLanguages 2>/dev/null || printf %s "$LANG"']).catch(() => null);
      setLanguage(props()?.lang ?? (/\bzh/.test(r?.stdout ?? "") ? "zh" : "en"));
      for (;;) await this.command(await nextCommand(), cx);
    });
  }

  get state() { const s = shared(KEY) ?? {}; return { ...s, given: { ...s.given }, seen: { ...s.seen } }; }
  save(change) { setShared(KEY, { ...this.state, ...change }); }

  /** Spaces whose machine answers. The others can't be renamed now. */
  spaces() {
    const ready = new Set(machines().filter((m) => m.layout === "ready").map((m) => m.name));
    return spaces().filter((s) => ready.has(s.machine));
  }

  steady(id, is, now) {
    if (this.since[id]?.is !== is) this.since[id] = { is, at: now };
    return now - this.since[id].at;
  }

  async command(name, cx) {
    if (name === "now") return this.ask(cx, true);
    if (name === "pause") {
      const paused = !this.state.paused;
      this.save({ paused });
      this.tell(say(paused ? "paused" : "resumed"));
    }
    if (name === "undo") this.undo();
  }

  tell(body, level = "info") { notify({ title: say("title"), body, level }); }

  tick(cx) {
    const now = Date.now(), options = settings(props() ?? {}), state = this.state;
    if (state.paused) return;
    if (options.tabs) this.tabs(now, options);
    this.forget(now);
    if (!options.command || this.asking) return;
    const { asks } = this.plan(options, now);
    const ripe = asks.filter((a) => this.steady(`? ${a.id}`, a.fp, now) >= QUIET);
    // Nobody reads the names of a window they can't see, so nothing is asked then.
    if (!ripe.length || window()?.visible === false) return;
    const waited = now - (state.asked ?? 0), soon = ripe.some((a) => a.moved || a.fresh || !state.seen[a.id]);
    // After failures it asks less and less often, down to every few hours.
    if (waited >= (this.failures ? options.minutes * 2 ** Math.min(5, this.failures) : soon ? SOON : options.minutes)) cx.spawn((cx) => this.ask(cx));
  }

  plan(options, now, force = false) {
    return plan({ spaces: this.spaces(), panes: panes(), terminals: terminals(), state: this.state, now, home: home(), options, force });
  }

  /** Tabs whose agent or program tells enough: no model needed. */
  tabs(now, options, force = false) {
    const all = panes(), byAddress = new Map(terminals().map((t) => [t.address, t])), changes = [];
    for (const tab of this.spaces().flatMap((s) => s.tabs)) {
      const wish = tabWish(tab, all, byAddress), given = this.state.given[tab.id];
      if (wish.ask && options.command && options.lines) { delete this.since[tab.id]; continue; }
      wish.name ??= ""; // nobody to ask: Herdr's own name, not the one of the program before
      const whose = owner(tab, given, now, wish.program);
      if (this.steady(tab.id, wish.name, now) < SETTLE && !force) continue;
      if (whose === "theirs" || (whose === "ours" ? wish.name === tab.name : !wish.name)) continue;
      const before = tab.named ? tab.name : wish.program ?? tab.name;
      if (this.rename("tab", tab, wish.name, now)) changes.push(`${before} → ${wish.name || say("own")}`);
    }
    return changes;
  }

  rename(kind, item, name, now = Date.now()) {
    try { run(`${kind}.rename`, { id: item.id, name }); } catch (e) { console.log(`auto-name: ${kind} ${item.name}: ${e}`); return false; }
    const given = this.state.given;
    if (name) given[item.id] = { name, was: item.name, at: now }; else delete given[item.id];
    this.save({ given });
    return true;
  }

  async ask(cx, force = false) {
    const options = settings(props() ?? {});
    if (this.asking) return;
    const changes = force && options.tabs ? this.tabs(Date.now(), options, true) : [];
    if (!options.command) { if (force) this.tell(changes.join("\n") || say("noModel")); return; }
    const looked = this.plan(options, Date.now(), force);
    if (!looked.asks.length) { if (force) this.tell(changes.join("\n") || say("nothing")); return; }
    this.asking = true;
    if (force) this.tell(say("asking"));
    this.save({ asked: Date.now() });
    try {
      const screens = {};
      for (const a of looked.asks.filter((a) => a.kind === "tab")) {
        const r = await hc(["read", a.terminal, "--lines", String(options.lines)]).catch(() => null);
        if (r?.code === 0) screens[a.id] = words(r.stdout);
      }
      const names = answer(await this.model(options.command, prompt(looked, options, screens)), looked.asks);
      changes.push(...this.apply(looked.asks, names, options));
      this.failures = 0;
      if (force) this.tell(changes.join("\n") || say("nothing"));
    } catch (e) {
      const why = String(e?.message ?? e).slice(0, 200);
      console.log(`auto-name: ${why}`);
      // Once is enough: the next ones only show when somebody asked.
      if (force || !this.failures) this.tell(say("failed", { why }), "warning");
      this.failures++;
    } finally { this.asking = false; }
  }

  async model(command, text) {
    // exec gives no stdin, and an argument would show in everybody's `ps`: a file in a folder only this user reads.
    const dir = `${appHome()}/data/auto-name`, file = `${dir}/prompt.txt`;
    const made = await exec("sh", ["-c", 'mkdir -p "$1" && chmod 700 "$1"', "auto-name", dir]);
    if (made.code !== 0) throw new Error(made.stderr.trim());
    await fs.writeFile(file, text);
    const r = await exec("sh", ["-c", 'f=$1; shift; cd "${TMPDIR:-/tmp}"; "$@" < "$f"; c=$?; rm -f "$f"; exit $c', "auto-name", file, ...command], { timeout: 180000 });
    if (r.code !== 0) throw new Error((r.stderr.trim() || r.stdout.trim()).split("\n").pop() || `${command[0]} ended with ${r.code}`);
    return r.stdout;
  }

  /** The answer took a while: look again at what is there now before changing anything. */
  apply(asks, names, options) {
    const now = Date.now(), changes = [], live = this.spaces(), state = this.state;
    const seen = state.seen;
    for (const a of asks) {
      const space = live.find((s) => (a.kind === "space" ? s.id === a.id : s.tabs.some((t) => t.id === a.id)));
      const item = a.kind === "space" ? space : space?.tabs.find((t) => t.id === a.id);
      if (!item) continue;
      seen[a.id] = { fp: a.fp, at: now, git: a.git };
      if (owner(item, state.given[a.id], now, a.program) === "theirs" || (a.kind === "space" && item.name !== a.name)) continue;
      const taken = new Set(this.spaces().filter((s) => s.machine === space.machine && s.id !== a.id).map((s) => (this.state.given[s.id]?.name ?? s.name).toLowerCase()));
      // No name for the agent in a tab: the one from the agent before goes.
      const left = a.kind === "tab" && a.fresh && a.whose === "ours" && names[a.id] === undefined;
      const name = left ? "" : verdict(a, names[a.id], taken, options.max);
      if (name === null) {
        const given = this.state.given;
        if (a.moved && given[a.id]) { given[a.id] = { ...given[a.id], loose: true }; this.save({ given }); }
        continue;
      }
      const before = a.kind === "tab" && !item.named ? a.program : item.name;
      if (this.rename(a.kind, item, name, now)) changes.push(`${before} → ${name || say("own")}`);
    }
    this.save({ seen });
    return changes;
  }

  undo() {
    const now = Date.now(), given = this.state.given;
    let n = 0;
    for (const s of this.spaces()) {
      for (const [kind, item] of [["space", s], ...s.tabs.map((t) => ["tab", t])]) {
        if (given[item.id] && owner(item, given[item.id], now) === "ours" && this.rename(kind, item, "", now)) n++;
      }
    }
    this.save({ paused: true });
    this.tell(say("undone", { n }));
  }

  /** Drops what is long gone; a machine that is away for a day keeps its records. */
  forget(now) {
    if (now - (this.swept ?? 0) < DAY / 24) return;
    this.swept = now;
    const live = new Set(spaces().flatMap((s) => [s.id, ...s.tabs.map((t) => t.id)])), { given, seen } = this.state;
    let gone = 0;
    for (const all of [given, seen]) for (const [id, r] of Object.entries(all)) if (!live.has(id) && now - r.at > 14 * DAY) { delete all[id]; gone++; }
    if (gone) this.save({ given, seen });
  }

  render() { return div().id("auto-name").w(0).h(0); }
}
