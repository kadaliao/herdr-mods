#!/bin/sh
# Installs or updates a mod from this repository in the Herdr app.
#
#   ./install.sh explorer                   copy the mod
#   ./install.sh explorer --layout <name>   and show it as the Files panel of that layout
#
# Writes only mods/<mod>/ in the app's folder and, with --layout, that layout's file (a copy is
# kept beside it as <name>.json.bak). HERDR_APP_HOME picks another app folder.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
mod=${1:-}
if [ -z "$mod" ] || [ ! -d "$here/$mod/mods/$mod" ]; then sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 2; fi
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
def find(node):
    if node.get("id") == "files": return node
    return next((hit for child in node.get("children", []) if (hit := find(child))), None)
block = find(tree)
if not block: sys.exit(f'{path} has no block with the id "files". Put {{"mod": "{mod}"}} in a block yourself.')
if block["content"].get("mod") == mod: sys.exit(0)
block["content"]["mod"] = mod
shutil.copyfile(path, path + ".bak")
with open(path + ".tmp", "w", encoding="utf-8") as out: out.write(json.dumps(tree, indent=2, ensure_ascii=False) + "\n")
os.replace(path + ".tmp", path)
PY
  echo "The Files panel of the layout \"$layout\" is now $mod"
fi
if command -v herdr-app >/dev/null 2>&1; then HERDR_APP_HOME="$app" herdr-app check "$app/mods/$mod"; fi
