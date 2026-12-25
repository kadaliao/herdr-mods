// One file's preview: a picture, rendered Markdown, code, or its facts when there's nothing to draw.
import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, TextView } from "gpui-base";
import { theme, settings, props, watchFolder, shared, checking } from "herdr";
import { basename, dirname, fileIcon, fit, formatSize, language } from "./lib.js";
import { preview, openFile, reveal, isMac, pickLanguage } from "./host.js";
import { w } from "./text.js";

export const icon = (name, size, color) => svg(`mods/explorer/icons/${name}.svg`).size(size).flex_none().text_color(color);

export function iconButton(id, name, tip, action, t) {
  return h_flex().id(id).size(22).flex_none().items_center().justify_center().rounded(6).cursor_pointer()
    .hover((s) => s.bg(t.hover)).tooltip(tip).on_click(action).child(icon(name, 13, t.muted));
}

/** Holds what's shown for one path. The owner calls load() to show or refresh it, and view() to draw it. */
export class Preview {
  constructor() { this.path = null; this.on = null; this.data = null; this.code = null; this.source = false; this.error = null; this.turn = 0; }

  clear() {
    this.turn++;
    this.code?.release();
    this.path = this.data = this.code = this.error = null;
  }

  load(path, on, cx) {
    const again = path === this.path && on === this.on, turn = again ? ++this.turn : (this.clear(), this.turn);
    this.path = path; this.on = on;
    cx.spawn(async (cx) => {
      let data = null, error = null;
      try { data = await preview(path, on); } catch (e) { error = String(e?.message ?? e); }
      if (turn !== this.turn) return;
      const before = this.data;
      this.data = data; this.error = error;
      if (data && (data.kind === "text" || data.kind === "markdown")) this.setCode(data.text);
      else { this.code?.release(); this.code = null; }
      cx.notify();
      // A picture decodes in the background and nothing redraws the window when it's ready.
      if (data?.kind === "image" && data.src !== before?.src) for (const ms of [60, 200, 600, 1500]) {
        cx.timer.after(ms, (cx) => { if (turn === this.turn) cx.notify(); });
      }
    });
  }

  setCode(text) {
    if (this.code) { if (this.code.value() !== text) this.code.set_value(text); return; }
    const t = theme();
    this.code = EditorState.new({
      language: language(this.path), readonly: true, value: text, font_family: settings().font_family,
      syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6, property: t.ansi4, heading: t.ansi4, link: t.ansi6 },
    });
  }

  /** What the header says after the name. */
  facts() {
    const d = this.data;
    if (!d) return "";
    return [d.kind === "image" && !d.converted && d.width ? `${d.width}×${d.height}` : "", formatSize(d.size)].filter(Boolean).join(" · ");
  }

  header(t, buttons) {
    const [name, color] = fileIcon(this.path);
    return h_flex().h(32).flex_none().pl(12).pr(6).gap(7).items_center()
      .child(icon(name, 14, t[color]))
      .child(div().min_w(0).truncate().text_size(12.5).font_medium().child(basename(this.path)))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(this.facts()))
      .when(this.data?.kind === "markdown", (el) => el.child(iconButton("pv-source", this.source ? "eye" : "code", w(this.source ? "rendered" : "source"), (_e, cx) => { this.source = !this.source; cx.notify(); }, t)))
      .when(!this.on && !this.data?.gone, (el) => el.child(iconButton("pv-open", "external-link", w("open"), () => openFile(this.path), t)))
      .children(buttons);
  }

  /** The body, in a box of this size. */
  view(t, width, height) {
    const box = v_flex().w_full().h(height).flex_none().min_h(0).overflow_hidden();
    const d = this.data;
    if (!d) return box.p(14).text_size(12.5).text_color(t.dim).child(this.error ?? w("loading"));
    if (d.kind === "image") {
      const size = fit(d.width, d.height, width - 24, height - 24);
      return box.items_center().justify_center().child(image(d.src).w(size.width).h(size.height).flex_none());
    }
    if (d.kind === "markdown" && !this.source) {
      return box.child(div().size_full().px(16).pb(12).text_size(13.5).child(TextView.markdown(`md-${this.path}`, d.text).selectable(true).scrollable(true).raw_html(false).size_full()));
    }
    if (this.code) {
      const look = settings();
      return box.child(Editor.new(this.code).font_family(look.font_family).text_size(look.font_size).flex_1().min_h(0));
    }
    const [name, color] = fileIcon(this.path);
    const button = (id, label, action) => h_flex().id(id).h(28).px(12).items_center().rounded(7).border_1().border_color(t.input).bg(t.raised)
      .text_size(12).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(action).child(label);
    return box.items_center().justify_center().gap(8).p(16)
      .child(icon(name, 34, t[color]))
      .child(div().text_size(12.5).text_color(t.muted).child(d.note))
      .when(Boolean(d.about), (el) => el.child(div().max_w(Math.min(420, width - 32)).text_center().text_size(11.5).text_color(t.dim).child(d.about)))
      .when(Boolean(d.time), (el) => el.child(div().text_size(11.5).text_color(t.dim).child(new Date(d.time).toLocaleString())))
      .when(!this.on && !d.gone, (el) => el.child(h_flex().pt(6).gap(8)
        .child(button("pv-go", w("open"), () => openFile(this.path)))
        .child(button("pv-reveal", w(isMac() ? "reveal" : "revealOther"), () => reveal(this.path)))));
  }
}

/** A preview as a pane or tab of its own: props { path, on }. */
export class FilePane {
  init(cx) {
    this.shown = new Preview();
    this.size = { width: 800, height: 600 };
    const { path, on, lang } = props() ?? {};
    if (!path || checking()) return;
    this.seen = shared("explorer.changed");
    cx.spawn(async (cx) => { await pickLanguage(lang); cx.notify(); });
    this.shown.load(path, on ?? null, cx);
    if (!on) cx.spawn(async (cx) => {
      for (;;) {
        let paths;
        try { this.watch = watchFolder(dirname(path)); paths = await this.watch; } catch { return; }
        if (!paths.length) return; // cancelled
        if (paths.some((p) => basename(p) === basename(path))) this.shown.load(path, null, cx);
        await cx.sleep(300);
      }
    });
  }

  close() { this.watch?.cancel(); }

  render() {
    const t = theme(), zoom = settings().zoom || 1;
    const root = v_flex().id("explorer-file").size_full().min_h(0).overflow_hidden().bg(t.background).text_color(t.foreground)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); });
    if (!this.shown.path) return root;
    return root.child(this.shown.header(t, [])).child(div().h(1).flex_none().bg(t.border))
      .child(this.shown.view(t, this.size.width / zoom, Math.max(40, this.size.height / zoom - 33)));
  }
}
