// A file explorer for the focused pane's folder: a tree with Git marks, search, previews of
// pictures, documents, Markdown and code, and a right-click menu. One mod, four parts:
//   (none)  the panel: tree, search and preview          part: "file"    one preview, as a pane
//   part: "menu"  the right-click menu                   part: "rename"  the rename dialog
import { View } from "gpui-kit";
import { props } from "herdr";
import { Panel } from "./panel.js";
import { FilePane } from "./preview.js";
import { Menu, Rename } from "./menu.js";

const PARTS = { file: FilePane, menu: Menu, rename: Rename };

export default class Explorer extends View {
  init(_props, cx) {
    this.part = new (PARTS[props()?.part] ?? Panel)();
    this.part.init(cx);
  }

  render(cx) {
    return this.part.render(cx);
  }

  async close() {
    this.part.close?.();
  }
}
