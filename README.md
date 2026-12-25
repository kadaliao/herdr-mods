# herdr-mods

English | [简体中文](README.zh-CN.md)

Mods for the [Herdr](https://herdr.dev) desktop app. One folder per mod.

| Mod | What it does |
| --- | --- |
| [explorer](explorer/) | A better Files panel: a tree with Git marks, search, previews of pictures, PDF, Word, video, Markdown and code, and a right-click menu |
| [status-bar](status-bar/) | Network speed, CPU, memory and battery in the tab row, colored only when something needs attention |

![explorer](explorer/preview.png)

![status-bar](status-bar/preview.png)

## Install

```sh
git clone https://github.com/kadaliao/herdr-mods.git && cd herdr-mods
./install.sh explorer                      # copy the mod
./install.sh explorer --layout my-layout   # and use it as that layout's Files panel
./install.sh status-bar --layout my-layout # put it at the right end of the tab row
```

Herdr restores its own layouts (`main`, `terminals`, `win98`) on every start, so make a copy first:

```sh
herdr-app do layout.clone '{"name":"main","as":"my-layout"}'
```

To go back, edit `~/.config/herdr-app/layouts/my-layout.json`: set the `files` block's `"mod"` to `"files"`,
or delete the block with the id `status-bar`.

## Development

```sh
node --import ./test/stubs/register.mjs --test test/*.test.mjs   # Node 22.15+
herdr-app check explorer/mods/explorer
herdr-app check status-bar/mods/status-bar
```

The tests run the mod against stand-ins for Herdr's modules (`test/stubs/`), with real `sh`, `git` and,
on macOS, Quick Look.

## License

[MIT](LICENSE). The icons are from [Lucide](https://lucide.dev), under the ISC license
(`LICENSE-Lucide.txt` in each `icons` folder).
