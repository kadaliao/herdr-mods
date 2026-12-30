# Key hints

Shows the keyboard shortcut for what you do with the mouse: beside a button you rest on, and near the click once
it is done. It reads the keys you have set, comes seldom, and goes by itself.

![Key hints](preview.png)

## What you see

- **Resting on a button** for half a second: its keys, `⌘D Split right`, beside the row of buttons. Where Herdr shows
  a tooltip, only the keys, right beside it. They go when the pointer leaves.
- **After a click** that a shortcut could have done: the keys for three seconds. For a space, on its row in the
  sidebar; for the rest, in the strip above the terminal, below the click.
- Nothing for things without a key.
- One command in the command palette: "Key hints: pause or resume".

## How it behaves

- Hints never take the keyboard, and one the pointer gets to goes at once.
- Reminders after a click get rarer: at most 5 per shortcut, the next one 10, 20, 40 and 80 minutes after the last,
  and never two within 8 seconds.
- Three uses from the keyboard and that shortcut is known: no more reminders. This holds for spaces, tabs, moving
  between panes, zoom, the sidebar and the panel. The others can also happen without you (a program ends and its pane closes).
- No reminder for a click on a button whose keys were showing, for dragging, or for an agent started from the + menu.
- Agent status isn't shown.

## Built from

- One mod, `mods/key-hints`, `"place": "none"`, with a `palette` entry for `key-hints.pause`.
- In a layout, at the root: `"floating": [{ "id": "key-hints", "content": { "mod": "key-hints" }, "edge": "bottom",
  "align": "end" }]`. Without this nothing runs. It has to be a layout of the person's own: Herdr restores `main`,
  `terminals` and `win98` on every start, so clone one of those first (`layout.clone`).
- The block is 0 × 0 and shows no frame. A hint is `openOverlay({ kind: "window", frame: "none", at })`.
- Block props, all optional: `hover` (`false`: none on buttons), `times` (5 reminders per shortcut, `0` for none),
  `lang` (`"zh"` or `"en"`).
- `herdr`: `keys`, `layout`, `layoutOptions`, `spaces`, `panes`, `terminals`, `shared`, `settings`, `window`,
  `openOverlay`, `closeOverlay`, `nextCommand`, `notify`, `readTextFile`, `exec`.
- `lib.js` has the keys and the reminders, `spots.js` the geometry. Both are plain functions, tested without the app.
- **Runs** `defaults read -g AppleLanguages` once, for the language. In a tab with several panes also `hc connect` for
  one `doc.get`, when the panes change and after dragging: only the core's document says how a tab is split. For a space
  on a remote machine it runs there.
- **Reads** `main.js` of Herdr's `sheet-side`, `sheet-tabs` and `sheet-pane` (see below). **Sends** nothing.
- **Keeps** how often each hint was shown and each shortcut used, and whether it is paused, in the mod's `localStorage`.
  That belongs to the mod with its props, so changing a prop starts it over.
- To remove it, delete the block and `mods/key-hints`.

## Watch out

- A mod can't ask where another mod's buttons are. `spots.js` works it out from the layout tree and the sizes in
  `sheet-side`, `sheet-tabs` and `sheet-pane`. It compares the lines it relies on (`RELIES`) with the installed files.
  When an update of Herdr changes one, that mod's buttons get no hints until the sizes here are checked again. The sizes
  are those of Herdr 0.1.21.
- Nothing says whether a command came from a key or the mouse. A change within 0.4 seconds of a click counts as the click's,
  any other as the keyboard's. So a command from `herdr-app do` counts as a use of the keyboard.
- A press already moves the focus to another pane. Wait for the release before deciding what the click did.
- What a new terminal runs is known only after 0.1 to 0.4 seconds. Until then an agent looks like a plain shell.
- Herdr keeps such windows 24px off the lower edge. Place a hint there yourself or it jumps.
- `on_window_mouse_move` runs on every move: work out the places once per change, not in the handler.
- Tested on macOS; not on Linux or Windows.

## Done when

- `herdr-app check mods/key-hints` passes.
- The rest takes a mouse, so ask the person to try it.
- Rest on the sidebar button, `+`, `×` and the buttons of a pane: each shows its keys, clear of the tooltip. The zoom
  button has a hint only when there is more than one pane.
- The same with two and three panes, a hidden sidebar and a larger zoom.
- Click another space, another tab, another pane: one hint each, gone after three seconds, and typing still goes to the terminal.
- Click the same again: nothing for ten minutes.
- Change a shortcut in Settings: the hint shows the new one.
