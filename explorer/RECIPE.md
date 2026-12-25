# Explorer

A Files panel for the Herdr app. It shows the focused pane's folder as a tree with Git marks, finds files
by name, previews pictures, documents, Markdown and code beside the tree, and has a right-click menu.

![Explorer](preview.png)

## What you see

- **Header**, 32px: the folder's name (12.5px, medium), its parent path in `dim`, a collapse-all button.
- **Search box**, 28px high, 10px from the sides, `surface` with a `border` line (`accent` while typing).
- **Tree**, 26px rows, 13px text, 16px per level with a 1px `border` guide line. Each row: chevron, a 14px
  icon tinted by file type, the name, and `M` (`ansi3`), `A` (`ansi2`), `D` or `U` (`ansi1`). A folder with
  changes inside gets a 6px `ansi3` dot. Ignored files are `dim`.
- **Preview**, under the tree, or to its right from 640px: a 32px header (icon, name, size) with buttons for
  Markdown source, the default app, filling the panel and closing, then the picture, text or facts.

## How it behaves

- The tree follows the focused pane's live folder and machine. Open folders are remembered per folder.
- Click a folder to open it, a file to preview it; double-click a file for the default app. Drag a row onto a
  terminal to paste its path. Drag the line between tree and preview to resize.
- Right-click: open, reveal in Finder, preview in a new tab, open a terminal here, copy path, copy relative
  path, rename, move to Trash. On another machine, open, reveal and Trash are left out.
- Search needs every word to match the path; matches in the name come first. Up, Down, Enter, Escape work.
- With the keyboard on the panel (`pane.go`): arrows move, Left and Right fold, Enter previews.
- Changes on disk show by themselves, and an open preview reloads. Agent status isn't shown.
- Chinese or English, by the system's languages; `props.lang` fixes it.

## Built from

- One mod, `mods/explorer`, `"place": "none"`. By `props.part`: none (the panel), `file` (a preview as a tab,
  with `path` and `on`), `menu` and `rename` (overlays). `props.bare` drops the frame, as in the shipped `files`.
- In a layout: the block with the id `files` gets `"mod": "explorer"`, so the Files button keeps working.
- `v_virtual_list` for the rows, `EditorState` for code, `TextView.markdown`, `image()`.
- `herdr`: `focused`, `panes`, `spaces`, `watchFolder`, `exec`, `openOverlay`, `shared("explorer.changed")`.
- Programs: `sh`, `git`; on macOS `qlmanage`, `sips`, `open`, `/usr/bin/trash`; `ffmpeg` if present; `hc exec`
  to copy a picture from another machine. No network access of its own.
- Icons: Lucide (ISC), in `icons/`.

## Watch out

- `image()` only reads under the app's folder. Pictures are linked into `~/.config/herdr-app/.explorer/`,
  converted ones are saved there; files older than a week are removed when the panel starts.
- A picture decodes in the background and nothing redraws the window when it's ready: ask for a few redraws.
- `image()` turns sideways photos by itself, but `sips` reports the size before turning. Swap the two.
- AVIF, HEIC, ICO and PSD can't be drawn directly. PDF, Office files and video show one page or frame.
- Virtual list rows take no handlers: use `on_item_click` and `on_item_secondary_click` on the list.
- `stat` needs `-L`, or a link reports its own size.
- Limits: 1,000 entries per folder, 400 KB of text, 40 MB per remote picture. Not made for Windows.

## Done when

- `herdr-app check mods/explorer` passes.
- PNG, JPEG, GIF, WebP, SVG, HEIC, PDF, DOCX and MP4 files each show a picture.
- A sideways photo is upright and its header gives the turned size.
- Editing a tracked file marks it `M` and its folders with a dot, without a click.
- Renaming onto an existing name is refused.
- Open folders are still open after a restart.
