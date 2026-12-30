# herdr-mods

English | [简体中文](README.zh-CN.md)

Mods for the [Herdr](https://herdr.dev) desktop app. One folder per mod; take only the ones you want.

| Mod | What it does |
| --- | --- |
| [explorer](#explorer) | A better Files panel: a tree with Git marks, search, previews and a right-click menu |
| [status-bar](#status-bar) | Network speed, CPU, memory and battery in the tab row, colored only when something needs attention |
| [auto-name](#auto-name) | Names spaces and tabs after what is going on in them |
| [key-hints](#key-hints) | Shows the shortcut for what you just did with the mouse, or for the button you rest on |

They are made for macOS. [How to install](#install)

## explorer

Takes the place of the Files panel. It shows the focused pane's folder and previews the file you click:
pictures, PDF, Word, video, Markdown and code.

![The Files panel: a file tree with Git marks, a photo previewed beside it, and the right-click menu open](explorer/preview.png)

In a narrow panel the preview moves under the tree. From left to right: search and code, a PDF, Markdown.

![Three narrow panels: search results above a code file, a PDF page, and a rendered Markdown file](explorer/panels.png)

- **Open:** click a folder to unfold it, click a file to preview it, double-click a file to open it in its
  default app. Unfolded folders are remembered per project folder.
- **Git marks:** `M` is changed, `A` is new, a dot means changes inside the folder. Ignored files are dimmed.
- **Search:** Up and Down select, Enter previews, Escape clears.
- **Right-click:** open with the default app, reveal in Finder, preview in a new tab, open a terminal here, copy
  the path or relative path, rename, move to Trash.
- **Drag** a file onto a terminal to paste its path. Drag the line beside the preview to resize it.
- **PDF, Word and video** show the first page or one frame. This relies on macOS's Quick Look.
- **On another machine** the tree follows the pane there. Pictures, documents and videos are copied to this computer
  for the preview, up to 40 MB each. Opening, Finder and Trash are left out.

**Settings:** the language follows the system. To fix it, add `"lang": "en"` or `"zh"` to the `props` of the block
with the id `files` in [your layout](#settings-and-going-back).

**Go back:** set that block's `"mod"` to `"files"`.

[How it's built](explorer/RECIPE.md)

## status-bar

Sits at the right end of the tab row and stays gray until a number needs attention.

![The bar in the tab row, and enlarged in its three states: gray, yellow and red](status-bar/preview.png)

| | Yellow | Red |
| --- | --- | --- |
| CPU | from 70% | from 90% |
| Memory | macOS reports high memory pressure | macOS reports critical pressure |
| Battery, when not plugged in | 20% or less | 10% or less |

- **Updates** every 2 seconds, and reads nothing while the window is hidden or fully covered.
- **Hover** over a number for details. Click it to open Activity Monitor (macOS).
- **In a narrow window** the network speed goes first, then battery, then memory. Numbers with a warning stay longest.
- **Always this computer:** the numbers don't change in a space on another machine.

**Settings:** add `props` to the block with the id `status-bar` in [your layout](#settings-and-going-back), for example
`"content": { "mod": "status-bar", "props": { "show": ["cpu", "mem"], "seconds": 5 } }`. All are optional:

| Prop | What it sets |
| --- | --- |
| `show` | Which numbers to show, in the order you write them: `"net"`, `"cpu"`, `"mem"`, `"battery"` |
| `seconds` | Time between updates, 1 to 60 |
| `interface` | The network interface, such as `"en0"`; normally the one in use |
| `lang` | Language of the hover details, `"en"` or `"zh"`; normally the system's |

**Go back:** delete that block.

[How it's built](status-bar/RECIPE.md)

## auto-name

Makes the sidebar and the tab row readable at a glance. Two spaces on one project become `shop-api-login` and
`shop-api-search` instead of `shop-api` twice, and a tab that only says `node` becomes `server.js`. It has no
interface of its own, and names you typed stay as they are.

![The sidebar and tab row before and after: both shop-api spaces have their own name, and the tab shows a task instead of a command line](auto-name/preview.png)

- **Spaces:** Haiku names them after what is being worked on there now, from the agents' tasks and the folder, and keeps a
  name that still fits. When a new agent or task begins, or the space goes to another project, the new name comes within
  a minute or two, three at most. Other changes wait up to half an hour. Nothing is asked while the window is hidden or
  fully covered; it catches up when you come back.
- **Tabs:** Herdr already shows an agent's live title, so only the others get a name: a program is named after its
  command, an agent whose title holds no task after the task it reports. When the program ends, Herdr's own name returns.
- **Your names are yours:** it never changes a name you typed, nor one of its own that you changed. Clear a name to
  hand it back.
- **In the command palette,** under "Auto name": name everything now, pause or resume, take all its names back and pause.

**Needs** [Claude Code](https://claude.com/claude-code), installed and logged in (the `claude` command). Each look uses
a little of that account.

**What the model gets to see:** names of spaces and tabs, folders, Git branches, machine names, and agents' titles and
whether they are working. For an agent without a title also the end of its screen, at most 1600 characters.

**Settings:** add `props` to the block with the id `auto-name`, under `floating` in
[your layout](#settings-and-going-back), for example
`"content": { "mod": "auto-name", "props": { "instructions": "One word per space." } }`. All are optional:

| Prop | What it sets |
| --- | --- |
| `instructions` | Your own naming rules, in plain words. With rules set, spaces without an agent are named too. To apply them at once, name everything now from the command palette |
| `spaces`, `tabs` | `false` leaves spaces or tabs alone |
| `model` | `"haiku"`, or another name `claude --model` takes. `false` uses no model: only tabs are named, by rule |
| `lines` | For an agent without a title, how many lines to read above its screen, normally 40. `0` never sends a screen |
| `minutes`, `hold` | The least minutes between looks (10), and how long a given name stays (30). A new task, a new agent or another project skips both |
| `max` | The longest space name in columns, normally 18; a Chinese character takes 2 |
| `command` | Another model command: it reads the prompt on standard input and prints JSON |
| `lang` | Language of the notifications, `"en"` or `"zh"`; normally the system's |

**Go back:** take the names back in the command palette, then delete that block.

[How it's built](auto-name/RECIPE.md)

## key-hints

Shows the keyboard shortcut at the moment you could use it, then gets out of the way.

![Hints beside the + button and the split button, below a tab that was clicked, and on the row of a space that was clicked](key-hints/preview.png)

- **Resting on a button:** after half a second its shortcut appears beside it. This works for the sidebar button, new space,
  settings, new tab, close tab, and splitting, zooming and closing a pane.
- **After a click:** if a shortcut could have done it, the hint shows for three seconds. This also covers switching spaces, tabs,
  panes and agents.
- **It doesn't nag:** at most 5 reminders per shortcut, each one longer after the last (10 minutes, then 20, 40, 80). Once you
  have used a shortcut three times for switching, zooming, the sidebar or the panel, those reminders stop.
- **Your own keys:** it shows what you have set, and nothing for things without a shortcut.
- **Never in the way:** a hint doesn't take the keyboard, and goes when the pointer gets to it.
- **In the command palette,** under "Key hints": pause or resume.

Hints on buttons know Herdr's own sidebar, tab row and pane header. If an update of Herdr changes one of these, its buttons
get no hints until this mod is updated; the ones after a click keep working. Made with Herdr 0.1.21.

**What it runs:** `hc`, Herdr's own command line, to see how a tab is split, and `defaults` for the system's language.
It sends nothing.

**Settings:** add `props` to the block with the id `key-hints`, under `floating` in
[your layout](#settings-and-going-back), for example
`"content": { "mod": "key-hints", "props": { "times": 2 } }`. All are optional:

| Prop | What it sets |
| --- | --- |
| `hover` | `false` shows no hints on buttons |
| `times` | The most reminders per shortcut after a click, normally 5. `0` shows none |
| `lang` | Language of the hints, `"en"` or `"zh"`; normally the system's |

**Go back:** delete that block.

[How it's built](key-hints/RECIPE.md)

## Install

Nothing to download yourself. Send this line to your coding agent, such as Claude Code or Codex. For another mod, change
the name at the end:

```
Read ~/.config/herdr-app/AGENTS.md, then add this mod to my layout: https://github.com/kadaliao/herdr-mods/tree/main/key-hints
```

The agent reads the files, tells you what the mod runs, and puts it in your layout. To update, ask it to update the mod
from the same address. You can also pick these mods in [Herdr's gallery](https://herdr.dev/gallery/?type=mods).

### Without an agent

1. Make your own copy of Herdr's layout, with the app open. Herdr restores the layouts it ships (`main`, `terminals`,
   `win98`) on every start, so changes to those don't last. Skip this if you already have a layout of your own.

   ```sh
   herdr-app do layout.clone '{"name":"main","as":"my-layout"}'
   ```

2. Get the mods:

   ```sh
   git clone https://github.com/kadaliao/herdr-mods.git && cd herdr-mods
   ```

3. Install the ones you want:

   ```sh
   ./install.sh explorer --layout my-layout     # becomes the Files panel
   ./install.sh status-bar --layout my-layout   # goes to the right end of the tab row
   ./install.sh auto-name --layout my-layout    # runs in the background, takes no room
   ./install.sh key-hints --layout my-layout    # takes no room either
   ```

To update, run `git pull` and the same command again. Without `--layout` the script only copies the mod, and you put
it in a layout yourself.

### Settings and going back

Both are edits to your layout, `~/.config/herdr-app/layouts/my-layout.json`. Each mod's section above says what to
change. When the script changes a layout, it keeps the version before as `my-layout.json.bak`.

## Development

```sh
node --import ./test/stubs/register.mjs --test test/*.test.mjs   # Node 22.15+
herdr-app check explorer/mods/explorer
herdr-app check status-bar/mods/status-bar
herdr-app check auto-name/mods/auto-name
herdr-app check key-hints/mods/key-hints
```

The tests run the mods against stand-ins for Herdr's modules (`test/stubs/`), with real `sh`, `git` and,
on macOS, Quick Look.

## License

[MIT](LICENSE). The icons are from [Lucide](https://lucide.dev), under the ISC license
(`LICENSE-Lucide.txt` in each `icons` folder).
