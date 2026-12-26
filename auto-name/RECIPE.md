# Auto name

Gives spaces and tabs names from what goes on in them: two spaces on one project become `shop-api-login` and
`shop-api-search`, a tab called `node` becomes `server.js`. It draws nothing, and names you typed stay yours.

![Auto name](preview.png)

## What you see

- **Spaces** in the sidebar get a short name, up to 18 columns, in the style of the folder names. One whose
  folder name fits keeps it.
- **Tabs** get a name only where Herdr has none to show. An agent's live title already shows, so it is left
  alone. The others: an agent that only leaves its command line there (`agy --dangerously-sk ~/w/P/video`) gets
  the task it reports, a program gets its command (`server.js`, `nvim notes.md`).
- Nothing else. Its three commands are in the command palette under "Auto name", and answer with a notification.

## How it behaves

- **A name you typed is never changed**, and a name of its own that you change is yours from then on. Clear a
  name (rename to nothing) to hand it back.
- Tabs follow after 10 seconds without a change. When the program ends or a live title turns up, the tab goes
  back to Herdr's own name.
- Spaces are asked about when an agent's task or folder changed: a new one after 30 seconds, others at most every
  10 minutes, and a given name stays at least 30 minutes. Nothing is asked while the window is hidden or covered.
- A space that goes to another project waits for neither: 30 seconds there, at most one question a minute. Moving
  between a project and its subfolders is no other project; from a plain folder into a Git repository is.
- **Name everything now** asks at once and lists what changed. **Pause or resume** stops and starts it. **Take its
  names back and pause** gives every name it gave back to Herdr.
- If the model can't be reached, one notification says why, and it tries again less and less often.
- Agent status isn't shown.

## Built from

- One mod, `mods/auto-name`, `"place": "none"`, with `palette` entries for `auto-name.now`, `.pause` and `.undo`.
- In a layout, at the root: `"floating": [{ "id": "auto-name", "content": { "mod": "auto-name" }, "edge": "bottom",
  "align": "end" }]`. It renders an empty 0 × 0 element, so nothing shows.
- Block props, all optional: `spaces`, `tabs` (`false` leaves them alone), `model` (`"haiku"`, another name for
  `claude --model`, or `false` for none: then only tabs are named), `command` (any argv that reads the prompt
  and prints the answer), `minutes` (10), `hold` (30), `max` (18 columns), `lines` (40), `instructions` (your
  own rules, such as `"Space names in Chinese."`), `lang` (`"zh"` or `"en"`).
- `herdr`: `spaces`, `panes`, `terminals` (for `report.title` and `foreground.argv`), `machines`, `shared`,
  `run("space.rename")`, `run("tab.rename")`, `notify`, `nextCommand`, `exec`, `hc read`.
- **Runs** `claude -p` (Claude Code, logged in) with Haiku, no tools, no MCP servers, no hooks, no saved session.
  One look takes 5 to 30 seconds and uses a little of that account.
- **Sends** to the model: names of spaces and tabs, folders, branches, machine names and agents' titles. Only for
  an agent without a title, also the last lines of its screen: `lines` of history and what is visible, at most
  1600 characters. `"lines": 0` turns that off, `"model": false` everything.

## Watch out

- A named tab hides its agent's live title. So a tab with a telling title must stay unnamed.
- Herdr doesn't show a title with an `@` in it, or one that is a path. A shell's title for a running command starts
  with the command and ends in a folder: that isn't a task either.
- Remember which names were given (`shared("auto-name")`, by id): `named` doesn't say by whom. A rename takes a
  moment to show up in `spaces()`; until then the old name must not count as typed by the person.
- When the answer is the folder's own name, rename to `""`: then Herdr shows it and it follows the folder.
- Command lines hold passwords. Stop at the first option, drop `NAME=value`, keep only the host of an address.
- `exec` has no stdin, and arguments show in `ps`: the prompt goes through a file in a folder only you can read.
- When the model has no name for a space that changed projects, stop holding the old one: it is from the project before.
- Look at the spaces again when the answer arrives: names may have changed meanwhile.
- Tested on macOS; not on Linux or Windows (it needs `sh`).

## Done when

- `herdr-app check mods/auto-name` passes.
- Two spaces on one folder, each with a Claude Code task, get different names within a minute or two.
- `node server.js` in a tab names it `server.js` after 10 to 15 seconds; Ctrl-C gives the tab back.
- `cd` to another project in a space it named: the name follows within a minute or two.
- Rename a space by hand, then "Name everything now": it keeps your name.
- "Take its names back and pause" leaves only the names you typed.
