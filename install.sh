#!/bin/sh
# Installs or updates a mod from this repository in the Herdr app.
#
#   ./install.sh explorer                   copy the mod
#   ./install.sh explorer --layout <name>   and put it in that layout
#
# Where a mod goes: explorer becomes the Files panel, status-bar the right end of the tab row,
# auto-name and key-hints an invisible floating block.
#
# Writes only mods/<mod>/ in the app's folder and, with --layout, that layout's file (a copy is
# kept beside it as <name>.json.bak). HERDR_APP_HOME picks another app folder.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
mod=${1:-}
if [ -z "$mod" ] || [ ! -d "$here/$mod/mods/$mod" ]; then sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 2; fi
shift
layout=
if [ "${1:-}" = --layout ]; then layout=${2:?--layout needs a name}; fi
[ -d "$app/mods" ] || { echo "No Herdr app folder at $app. Open Herdr once first." >&2; exit 1; }

if [ -n "$layout" ]; then
  case $layout in main|terminals|win98)
    echo "\"$layout\" is Herdr's own and is restored on every start. Make your copy first:" >&2
    echo "  herdr-app do layout.clone '{\"name\":\"$layout\",\"as\":\"my-layout\"}' && $0 $mod --layout my-layout" >&2
    exit 1;;
  esac
  [ -f "$app/layouts/$layout.json" ] || { echo "No layout named $layout in $app/layouts." >&2; exit 1; }
fi

mkdir -p "$app/mods/$mod"
cp -R "$here/$mod/mods/$mod/." "$app/mods/$mod/"
echo "Installed $app/mods/$mod"

if [ -n "$layout" ]; then
  python3 - "$app/layouts/$layout.json" "$mod" <<'PY'
import json, os, shutil, sys
path, mod = sys.argv[1:]
tree = json.load(open(path, encoding="utf-8"))
def nodes(node, parent=None):
    yield node, parent
    for child in node.get("children", []): yield from nodes(child, node)
def by_id(name): return next(((n, p) for n, p in nodes(tree) if n.get("id") == name), (None, None))
floating = [f for n, _ in nodes(tree) for f in n.get("floating", [])]
if any((n.get("content") or {}).get("mod") == mod for n in floating + [n for n, _ in nodes(tree)]): sys.exit(0)
if mod == "status-bar":
    tabs, parent = by_id("tabs")
    if not tabs or not parent: sys.exit(f'{path} has no block with the id "tabs". Put {{"mod": "{mod}"}} in a block yourself.')
    if parent["type"] != "row":
        row = {"id": "tabs-row", "type": "row", "resizable": False, "children": [tabs]}
        if "size" in tabs: row["size"] = tabs.pop("size")
        parent["children"][parent["children"].index(tabs)] = row
        parent = row
    # The bar sets its own width from here on.
    parent["children"].append({"id": "status-bar", "type": "block", "size": {"px": 316}, "window_drag": True, "content": {"mod": mod}})
elif mod in ("auto-name", "key-hints"):
    # Draws nothing where it sits: a floating block runs it without taking room.
    tree.setdefault("floating", []).append({"id": mod, "content": {"mod": mod}, "edge": "bottom", "align": "end"})
else:
    block, _ = by_id("files")
    if not block: sys.exit(f'{path} has no block with the id "files". Put {{"mod": "{mod}"}} in a block yourself.')
    block["content"]["mod"] = mod
shutil.copyfile(path, path + ".bak")
with open(path + ".tmp", "w", encoding="utf-8") as out: out.write(json.dumps(tree, indent=2, ensure_ascii=False) + "\n")
os.replace(path + ".tmp", path)
PY
  echo "The layout \"$layout\" shows $mod"
fi
if command -v herdr-app >/dev/null 2>&1; then HERDR_APP_HOME="$app" herdr-app check "$app/mods/$mod"; fi
