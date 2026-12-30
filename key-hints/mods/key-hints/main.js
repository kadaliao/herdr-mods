// Shows the keys for what you do with the mouse: beside a button you rest on, and near the click once it is done.
// The block draws nothing itself. Hints are small windows without a frame, which never take the keyboard.
// Block props: hover (false: none on buttons), times (reminders per shortcut, 0: none), lang.
import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, keys, layout, layoutOptions, nextCommand, notify, openOverlay, panes, props, readTextFile, settings, shared, spaces, terminals, theme, window } from "herdr";
import { changed, due, keysFor, reminded, snapshot, used } from "./lib.js";
import { chip, HEIGHT, inside, known, MODS, place, shownLayout, spotFor, spots, stage } from "./spots.js";
import { say, setLanguage } from "./text.js";

const REST = 450, SHOWN = 3000, CLICK = 400, QUIET = 8000, FADE = 140;
const DOCUMENT = 'PATH="$PATH:$HOME/.local/bin"; printf "%s\\n" \'{"id":1,"method":"doc.get","params":{"name":"herdr-app"}}\' | hc connect';

const find = (node, id) => node?.id === id ? node : (node?.children ?? []).reduce((hit, c) => hit ?? find(c, id), null);
const load = () => { try { return JSON.parse(localStorage.getItem("memory") ?? "{}") ?? {}; } catch { return {}; } };

/** One hint. It fades in, and out again after its time. */
class Chip {
  constructor(options, cx) {
    this.options = options;
    this.on = false;
    cx.timer.after(16, (cx) => { this.on = true; cx.notify(); });
    cx.timer.after(options.life, (cx) => { this.on = false; cx.notify(); });
    cx.timer.after(options.life + FADE, () => closeOverlay(props().overlay));
  }
  render() {
    const t = theme(), { parts, width } = this.options;
    return h_flex().id("key-hint").w(width).h(HEIGHT).px(6).gap(6).items_center().justify_center().rounded(7).bg(t.popover).border(1).border_color(t.border)
      .opacity(this.on ? 1 : 0).transition("opacity", FADE)
      // Never in the way: it goes when the pointer gets to it.
      .on_hover((hovered) => { if (hovered) closeOverlay(props().overlay); })
      .children(parts.map((p) => p.cap
        ? h_flex().w(p.w).h(17).flex_none().items_center().justify_center().rounded(4).bg(t.raised).text_size(11.5).font_medium().text_color(t.foreground).child(p.cap)
        : div().flex_none().whitespace_nowrap().text_size(12).text_color(t.muted).child(p.word)));
  }
}

export default class KeyHints extends View {
  init(_props, cx) {
    if (props()?.chip) { this.chip = new Chip(props().chip, cx); return; }
    this.text = {};
    this.moved = MODS;
    this.memory = load();
    this.seen = null;
    this.hit = this.over = this.shown = null;
    if (checking()) return;
    cx.spawn(async () => {
      const r = await exec("sh", ["-c", 'defaults read -g AppleLanguages 2>/dev/null || printf %s "$LANG"']).catch(() => null);
      setLanguage(props()?.lang ?? (/\bzh/.test(r?.stdout ?? "") ? "zh" : "en"));
    });
    cx.spawn(async () => {
      const sources = await Promise.all(MODS.map((mod) => readTextFile(`${appHome()}/mods/${mod}/main.js`).catch(() => null)));
      this.moved = MODS.filter((mod, i) => !known(mod, sources[i]));
      this.places = null;
    });
    cx.spawn(async () => {
      for (;;) if (await nextCommand() === "pause") {
        const paused = !this.memory.paused;
        this.remember({ ...this.memory, paused });
        this.hide();
        notify({ title: say(paused ? "paused" : "resumed") });
      }
    });
  }

  remember(memory) {
    this.memory = memory;
    localStorage.setItem("memory", JSON.stringify(memory));
  }

  now() {
    const root = layout();
    return { ...snapshot({ spaces: spaces(), panes: panes(), sidebar: find(root, "sidebar"), panel: find(root, "panel"), body: find(root, "panel-body") }) };
  }

  // -- What the pointer does

  where(e) {
    const zoom = settings().zoom ?? 1;
    return { x: e.position.x / zoom, y: e.position.y / zoom };
  }

  move(e, cx) {
    this.at = this.where(e);
    this.held = e.pressed_button === "left";
    if (e.pressed_button) {
      // A click may slip a little; further than that something is being dragged.
      if (!this.hit || Math.hypot(this.at.x - this.hit.p.x, this.at.y - this.hit.p.y) > 6) this.dragged = Date.now();
      return;
    }
    const spot = props()?.hover === false || this.memory.paused || window()?.active === false ? null : this.spots(cx).find((s) => inside(s, this.at)) ?? null;
    if (spot?.id === this.over?.id) return;
    this.resting?.cancel();
    if (this.shown?.resting) this.hide();
    this.over = spot;
    if (spot) this.resting = cx.timer.after(REST, () => { if (this.over === spot) this.show(spot.did, { spot }); });
  }

  press(e, cx) {
    const p = this.where(e), spot = this.spots(cx).find((s) => inside(s, p)) ?? null;
    // Whoever has just read the keys on the button needs no reminder.
    if (e.button === "left") this.hit = { at: Date.now(), p, spot, told: this.shown?.resting ? this.shown.did.skill : null };
    this.held = e.button === "left";
    this.resting?.cancel();
    this.hide();
    // The pointer still rests on it: no second hint before it has left.
    this.over = spot;
  }

  release(cx) {
    this.held = false;
    if (this.hit) this.hit.at = Date.now();
    // Dragging the line between two panes moves their buttons.
    if (this.dragged > Date.now() - 1000) this.readPanes(cx);
  }

  // -- What it led to

  /** Runs on every change of the live data. Waits a moment, as one click changes several things in turn. */
  notice(cx) {
    const now = this.now();
    if (!this.seen) { this.seen = now; return; }
    if (this.settling || JSON.stringify(now) === JSON.stringify(this.seen)) return;
    const since = Date.now(), hit = this.hit && since - this.hit.at < 1500 ? this.hit : null;
    const settle = (cx) => {
      // The press already moves the focus; what the click does comes with the release.
      if (this.held && Date.now() - since < 500) { this.settling = cx.timer.after(60, settle); return; }
      const before = this.seen, did = changed(before, this.now()), dragged = this.dragged > since - 1000;
      this.settling = null;
      this.seen = this.now();
      this.hide();
      if (String(before.panes) !== String(this.seen.panes)) this.readPanes(cx);
      if (!did || window()?.active === false) return;
      if (hit) {
        this.hit = null;
        // Long after the click nobody can tell what did it.
        if (since - hit.at < CLICK && !dragged) this.remind(this.meant(did, hit), hit, cx);
      } else if (!dragged && !(did.skill === "tab.select" && inside(this.row, this.at))) {
        // The wheel over the tabs switches them too, so that proves nothing.
        const memory = used(this.memory, did.skill);
        if (memory) this.remember(memory);
      }
    };
    this.settling = cx.timer.after(120, settle);
  }

  /** A click in the agents list goes to an agent, wherever that is. The button pressed says which way a pane was split. */
  meant(did, { p, spot }) {
    if (spot?.did.skill === did.skill) return spot.did;
    return ["space.select", "tab.select", "pane.go"].includes(did.skill) && this.seen.agent && inside(this.agents, p) ? { skill: "agent.step" } : did;
  }

  remind(did, hit, cx) {
    const now = Date.now(), times = Number(props()?.times ?? 5);
    if (this.memory.paused || hit.told === did.skill || now - (this.reminded ?? 0) < QUIET || !due(this.memory, did.skill, now, times)) return;
    if (did.skill === "tab.new") this.whenPlain(cx, () => this.tell(did, hit));
    else this.tell(did, hit);
  }

  tell(did, { p, spot }) {
    if (!this.show(did, { p, spot, done: true })) return;
    this.reminded = Date.now();
    this.remember(reminded(this.memory, did.skill, this.reminded));
  }

  /** The key opens a plain terminal; an agent from the + menu is something else. What a new terminal runs is known only
   *  after a moment: a shell alone has nothing but flags. */
  whenPlain(cx, then, tries = 10) {
    const { tab } = this.seen, pane = panes().find((p) => p.tab === tab), argv = terminals().find((t) => t.address === pane?.terminal)?.argv;
    if (argv) { if (argv.slice(1).every((a) => a.startsWith("-"))) then(); return; }
    if (tries) cx.timer.after(100, (cx) => { if (this.seen.tab === tab && !this.hit) this.whenPlain(cx, then, tries - 1); });
  }

  // -- Showing it

  show(did, { spot = null, p = this.at, done = false }) {
    const found = keysFor(did, keys(), shared("layout"), window()?.platform !== "linux" && window()?.platform !== "windows");
    if (!found) return false;
    const inSidebar = done && inside(this.sidebar, p);
    // Beside a button with a tooltip, and on the row just clicked, the keys say enough.
    const plain = done ? inSidebar && did.skill === "space.select" : !spot.label;
    const words = plain ? [] : found.also ? [say(found.say), say(found.also)] : found.caps.map((_c, i) => i === found.caps.length - 1 ? say(found.say) : null);
    const { parts, width } = chip({ caps: found.caps, words });
    const zoom = settings().zoom ?? 1, at = spotFor({ spot, done, p, width, sidebar: this.sidebar, strip: this.strip, view: this.view });
    this.hide();
    this.shown = { resting: !done, did, id: openOverlay({ mod: "key-hints", kind: "window", frame: "none", width, height: HEIGHT, at: { x: at.x * zoom, y: at.y * zoom }, props: { chip: { parts, width, life: SHOWN } } }) };
    return true;
  }

  hide() {
    if (this.shown) closeOverlay(this.shown.id);
    this.shown = null;
  }

  // -- Where things are

  /** Worked out once per change, not per pointer move. */
  spots(cx) {
    if (this.places) return this.places;
    const root = shownLayout(layout(), layoutOptions()), w = window(), mac = w?.platform === "macos", now = this.now();
    const blocks = place(root, { x: 0, y: 0, ...this.view }), block = (id) => blocks.find((b) => b.node.id === id) ?? null;
    this.sidebar = block("sidebar");
    this.agents = block("agents");
    this.row = blocks.find((b) => b.node.content?.mod === "sheet-tabs") ?? null;
    this.strip = stage(blocks)?.strip ?? null;
    if (now.panes.length > 1 && this.split?.of !== String(now.panes)) this.readPanes(cx);
    const lights = mac && w.titlebar === "none" && !w.fullscreen && root?.traffic_lights ? (root.traffic_lights[0] + 64) / (settings().zoom ?? 1) - (now.sidebar === "hidden" ? 0 : this.sidebar?.w ?? 0) : 0;
    this.places = spots({ blocks, moved: this.moved, tabs: this.labels(), text: this.text, panels: w?.buttons ? [] : shared("workspace.panels") ?? ["files", "changes"], lights, now: { ...now, search: mac && !w.fullscreen }, panes: this.split?.of === String(now.panes) ? this.split.root : null });
    return this.places;
  }

  /** How the shown tab is split. Only the core's document says it. */
  readPanes(cx) {
    const space = spaces().find((s) => s.active), of = String(this.now().panes), tab = space?.tabs.find((t) => t.active)?.id;
    if (this.reading || !of.includes(",")) return;
    this.reading = true;
    cx.spawn(async (cx) => {
      await cx.sleep(250);
      const r = await exec("sh", ["-c", DOCUMENT], { on: space.machine, timeout: 5000 }).catch(() => null);
      const own = space.machine ? `${space.machine}/` : "", named = (n) => ({ ...n, id: own + n.id, children: n.children?.map(named) });
      let root = null;
      for (const line of (r?.stdout ?? "").split("\n")) try { root ??= JSON.parse(line).result.value.spaces.flatMap((s) => s.tabs).find((t) => own + t.id === tab)?.root; } catch {}
      this.split = { of, root: root ? named(root) : null };
      this.reading = false;
      this.places = null;
    });
  }

  /** The tabs as the tab row labels them (sheet-tabs), to know how wide they are. */
  labels() {
    const all = panes(), clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[ [!.] \] /, "").trim();
    return (spaces().find((s) => s.active)?.tabs ?? []).map((tab) => {
      const lead = all.find((p) => p.tab === tab.id && p.program?.agent) ?? all.find((p) => p.tab === tab.id), program = lead?.program?.name;
      let name = tab.named ? tab.name : program ?? "Terminal";
      if (lead?.program?.agent && (tab.name === program || !tab.named)) {
        const live = clean(lead.title), path = /^[~/]|^[A-Za-z]:\\/.test((lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
        if (live && live !== lead.terminal && live !== program && !path && !live.includes("@") && live.toLowerCase() !== lead.program.key) name = live;
      }
      return { id: tab.id, name, icon: Boolean(lead?.program?.icon), active: tab.active, zoomed: tab.zoomed, status: tab.status };
    });
  }

  render(cx) {
    if (this.chip) return this.chip.render();
    const size = globalThis.window.viewport_size(), zoom = settings().zoom ?? 1;
    this.view = { w: size.width / zoom, h: size.height / zoom };
    this.places = null;
    if (!checking()) this.notice(cx);
    const measure = (id, text, bold = false) => div().id(`measure-${id}`).absolute().whitespace_nowrap().text_size(12.5).when(bold, (el) => el.font_medium())
      .on_size_change(({ width }) => { this.text[id] = width / zoom; this.places = null; }).child(text);
    return div().id("key-hints").relative().w(0).h(0).overflow_hidden()
      .on_window_mouse_move((e, cx) => this.move(e, cx))
      // This element has no size, so every press in the window is outside it.
      .on_mouse_down_out((e, cx) => this.press(e, cx))
      .on_window_mouse_up("left", (_e, cx) => this.release(cx))
      .child(div().absolute().w(2000).opacity(0).children([...this.labels().map((t) => measure(t.id, t.name, t.active)), measure("files", "Files"), measure("changes", "Changes")]));
  }
}
