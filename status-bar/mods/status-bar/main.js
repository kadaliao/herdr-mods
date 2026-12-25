// Network speed, CPU, memory and battery of this computer, for the tab row or any other strip.
// Block props: show (segments, in order), interface ("auto" or a name), seconds (between updates), lang.
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, exec, layout, props, run, settings, theme, window } from "herdr";
import { SAMPLE } from "./sample.js";
import { SEGMENTS, GAP, parse, speed, short, level, batteryIcon, fitting, room, widthOf } from "./lib.js";
import { say, setLanguage } from "./text.js";

const icon = (name) => svg(`mods/status-bar/icons/${name}.svg`).size(13).flex_none();
const PAD = 12;

export default class StatusBar extends View {
  init(_props, cx) {
    this.now = null;
    this.last = null;
    this.drawn = "";
    this.size = { width: 0, height: 0 };
    this.room = null;
    if (checking()) {
      this.size = { width: 400, height: 46 };
      this.now = { cpu: { busy: 95, user: 80, system: 15 }, load: 2.5, cores: 10, mem: { used: 2e10, total: 3.4e10, percent: 59, pressure: 2 }, speed: { device: "en0", down: 1.2e6, up: 85000 }, battery: { percent: 8, state: "discharging", left: "0:20" } };
      return;
    }
    cx.spawn(async (cx) => {
      const r = await exec("sh", ["-c", 'defaults read -g AppleLanguages 2>/dev/null || printf %s "$LANG"']).catch(() => null);
      setLanguage(props()?.lang ?? (/\bzh/.test(r?.stdout ?? "") ? "zh" : "en"));
      for (;;) await this.step(cx);
    });
  }

  /** Reads once and waits long enough. Nothing runs while nobody can see it. */
  async step(cx) {
    if (window()?.visible === false || this.size.width < 1) { this.last = null; await cx.sleep(this.size.width < 1 ? 250 : 1000); return; }
    const p = props() ?? {}, seconds = Math.min(60, Math.max(1, Math.round(Number(p.seconds) || 2)));
    // The first reading is a quick one, so the bar isn't empty for long.
    const r = await exec("sh", ["-c", SAMPLE, "status-bar", p.interface ?? "auto", String(this.last ? seconds : 1), ""], { timeout: (seconds + 30) * 1000 }).catch(() => null);
    const at = Date.now(), s = r?.code === 0 ? parse(r.stdout) : {};
    if (!s.cpu && !s.mem) { this.now = this.last = null; this.draw(cx); await cx.sleep(10000); return; }
    s.speed = speed(this.last?.net, s.net, (at - this.last?.at) / 1000);
    this.last = { net: s.net, at };
    this.now = s;
    this.draw(cx);
  }

  /** A redraw redraws the whole window, so only when something on screen changes. */
  draw(cx) {
    const seen = JSON.stringify(this.segments().map((s) => [s.name, s.text, s.level, s.icon]));
    if (seen === this.drawn) return;
    this.drawn = seen;
    cx.notify();
  }

  segments() {
    const s = this.now;
    if (!s) return [];
    const has = { net: s.net || s.speed, cpu: s.cpu, mem: s.mem, battery: s.battery };
    const wanted = props()?.show, names = (Array.isArray(wanted) ? wanted : SEGMENTS).filter((n, i, all) => has[n] && all.indexOf(n) === i);
    const alerts = Object.fromEntries(names.map((n) => [n, level(n, s)]));
    return fitting(names, (this.room?.left ?? this.size.width) - PAD * 2, alerts).map((name) => ({ name, level: alerts[name], ...this[name](s) }));
  }

  /** In a tab row the block is as wide as what it shows, so the tabs get the rest. */
  fit(shown) {
    const width = PAD * 2 + widthOf(shown.map((s) => s.name)), { node } = this.room;
    if (!this.now || !node.id || node.size.px === width || this.asked === width) return;
    this.asked = width;
    run("layout.resize", { id: node.id, px: width });
  }

  net({ speed }) {
    return { text: speed ? [short(speed.down), short(speed.up)] : ["–", "–"], tip: speed ? say("net", { down: short(speed.down), up: short(speed.up), device: speed.device }) : "" };
  }
  cpu({ cpu, load, cores }) {
    const busy = Math.round(cpu.busy);
    return { text: `${busy}%`, icon: "cpu", tip: say("cpu", { busy }) + (cpu.user === undefined ? "" : say("split", cpu)) + (cores ? say("load", { load, cores }) : "") };
  }
  mem({ mem }) {
    return { text: `${Math.round(mem.percent)}%`, icon: "memory-stick", tip: say("mem", { used: short(mem.used, 1024), total: short(mem.total, 1024) }) + (mem.pressure >= 4 ? say("pressure4") : mem.pressure >= 2 ? say("pressure2") : "") };
  }
  battery({ battery }) {
    const { state, left } = battery;
    return { text: `${battery.percent}%`, icon: batteryIcon(battery), tip: say(state, battery) + (left && state !== "plugged" ? say(state === "charging" ? "toFull" : "toEmpty", { left }) : "") };
  }

  render() {
    const t = theme(), zoom = settings().zoom ?? 1, mac = window()?.platform === "macos";
    this.room = checking() ? null : room(layout(), globalThis.window.viewport_size().width / zoom);
    const shown = this.segments();
    if (this.room) this.fit(shown);
    // The numbers sit in boxes of fixed width, so nothing moves when they change.
    const number = (text, width) => div().w(width).flex_none().whitespace_nowrap().child(text);
    const segment = (s) => {
      const color = s.level === "bad" ? t.ansi1 : s.level === "warn" ? t.ansi3 : null;
      return h_flex().id(`status-${s.name}`).h(28).flex_none().gap(4).items_center().text_color(color ?? t.muted).when(Boolean(s.tip), (el) => el.tooltip(mac ? `${s.tip}\n${say("click")}` : s.tip))
        .when(mac, (el) => el.cursor_pointer().hover((h) => h.text_color(color ?? t.foreground))
          // The tab row drags the window; a press on a number doesn't.
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(() => { exec("open", ["-a", "Activity Monitor"]).catch(() => null); }))
        .when(s.name === "net", (el) => el
          .child(icon("arrow-down").text_color(t.dim)).child(number(s.text[0], 34))
          .child(icon("arrow-up").text_color(t.dim)).child(number(s.text[1], 34)))
        .when(s.name !== "net", (el) => el.child(icon(s.icon).text_color(color ?? t.dim)).child(number(s.text, 33)));
    };
    const row = h_flex().flex_none().gap(GAP).items_center().children(shown.map(segment));
    // In a tab row the tabs stand on its lower edge, 35px high: line up with them.
    const tall = this.size.height >= 40;
    return h_flex().id("status-bar").size_full().min_w(0).px(PAD).justify_end().overflow_hidden().text_size(12)
      .on_size_change(({ width, height }, cx) => {
        this.size = { width: width / zoom, height: height / zoom };
        this.drawn = "";
        cx.notify();
      })
      .when(tall, (el) => el.items_end().child(h_flex().h(35).flex_none().items_center().child(row)))
      .when(!tall, (el) => el.items_center().child(row));
  }
}
