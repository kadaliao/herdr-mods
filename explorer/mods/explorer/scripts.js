// The shell scripts the explorer runs. POSIX sh, so they also work on another machine.

/** args: root, then folders relative to it ("" = the root). Read with parseListing(). */
export const LIST = `
cd -- "$1" 2>/dev/null || exit 3
printf '%s\\0' "$(pwd -P)" "$(git rev-parse --show-toplevel 2>/dev/null)"
shift
names() { for p in * .[!.]* ..?*; do { [ -e "$p" ] || [ -L "$p" ]; } && [ "$p" != .git ] && printf './%s\\0' "$p"; done; }
for d in "$@"; do (
  if ! cd -- "./$d" 2>/dev/null; then printf '!\\0%s\\0' "$d"; exit; fi
  printf '@\\0%s\\0' "$d"
  n=0
  for p in * .[!.]* ..?*; do
    [ -e "$p" ] || [ -L "$p" ] || continue
    [ "$p" = .git ] && continue
    n=$((n+1)); if [ $n -gt 1000 ]; then printf '+\\0\\0'; break; fi
    if [ -d "$p" ]; then k=d; else k=f; fi
    [ -L "$p" ] && k="$k"l
    printf '%s\\0%s\\0' "$k" "$p"
  done
  names | git check-ignore -z --stdin 2>/dev/null | xargs -0 printf 'i\\0%s\\0'
) done
exit 0`;

/** args: root. Every file under it for the search box: Git's list, else a bounded walk. */
export const FILES = `
cd -- "$1" || exit 3
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then git -c core.quotePath=false ls-files -co --exclude-standard -z
else find . -maxdepth 7 \\( -name .git -o -name node_modules -o -name Library -o -name .Trash \\) -prune -o -type f -print0 2>/dev/null; fi | head -c 6000000`;

/** args: file, limit. Prints its size, a NUL, then its first bytes. */
export const HEAD = `[ -f "$1" ] || exit 4; printf '%s\\0' "$(($(wc -c < "$1")))"; head -c "$2" "$1"`;

/** args: file. Its kind, size and time, one per line. */
export const FACTS = `[ -e "$1" ] || exit 4
stat -L -f '%z %m' "$1" 2>/dev/null || stat -L -c '%s %Y' "$1"; file -b "$1" 2>/dev/null | head -1`;

/**
 * args: file, cache folder, mode (image | thumb), machine ("" = here).
 * Puts something image() can draw in the cache and prints: name, width, height, size.
 * image() only reads under the app's folder, so a picture is linked there; what it can't
 * decode or a huge one goes through Quick Look or sips first.
 */
export const PICTURE = `
f=$1 cache=$2 mode=$3 on=$4
mkdir -p "$cache" || exit 1
ext=$(printf '%s' "\${f##*.}" | tr 'A-Z' 'a-z')
if [ -n "$on" ]; then
  meta=$(hc exec --on "$on" sh -c 'stat -L -c "%s %Y" "$1" 2>/dev/null || stat -L -f "%z %m" "$1"' sh "$f") || exit 4
else
  [ -f "$f" ] || exit 4
  meta=$(stat -L -f '%z %m' "$f" 2>/dev/null || stat -L -c '%s %Y' "$f")
fi
size=\${meta%% *}
key=$(printf '%s' "$on|$f|$meta" | cksum | tr ' ' '-')
if [ -n "$on" ]; then
  [ "$size" -gt 40000000 ] && exit 5
  if [ ! -s "$cache/$key-src.$ext" ]; then
    hc exec --on "$on" --timeout 120 cat "$f" > "$cache/$key.part" && mv "$cache/$key.part" "$cache/$key-src.$ext" || { rm -f "$cache/$key.part"; exit 4; }
  fi
  f=$cache/$key-src.$ext
fi
dims() { sips -g pixelWidth -g pixelHeight "$1" 2>/dev/null | awk '/pixelWidth/{w=$2} /pixelHeight/{h=$2} END{print w+0, h+0}'; }
out=
if [ "$mode" = image ]; then
  set -- $(dims "$f"); w=\${1:-0} h=\${2:-0}
  # A photo taken sideways: image() turns it, sips gives the size before turning.
  case $(file -b "$f") in *orientation=upper-right*|*orientation=lower-left*|*'orientation=[*5'*|*'orientation=[*7'*) t=$w; w=$h; h=$t;; esac
  if [ "$ext" = svg ] || [ "$ext" = gif ] || { [ "$w" -le 6000 ] && [ "$h" -le 6000 ] && [ "$size" -le 30000000 ]; }; then
    out=$key.$ext; ln -sf "$f" "$cache/$out"
  fi
fi
if [ -z "$out" ]; then
  out=$key.png
  if [ ! -s "$cache/$out" ]; then
    tmp=$cache/$key.d; rm -rf "$tmp"; mkdir -p "$tmp"
    qlmanage -t -s 1800 -o "$tmp" "$f" >/dev/null 2>&1
    for p in "$tmp"/*.png; do [ -s "$p" ] && mv "$p" "$cache/$out" && break; done
    [ -s "$cache/$out" ] || sips -s format png -Z 1800 "$f" --out "$cache/$out" >/dev/null 2>&1
    [ -s "$cache/$out" ] || ffmpeg -loglevel error -y -i "$f" -frames:v 1 "$cache/$out" >/dev/null 2>&1
    rm -rf "$tmp"
  fi
  [ -s "$cache/$out" ] || exit 6
  set -- $(dims "$cache/$out"); w=\${1:-0} h=\${2:-0}
fi
printf '%s\\n%s\\n%s\\n%s\\n' "$out" "$w" "$h" "$size"`;

/** args: cache folder. Previews nobody opened for a week. */
export const CLEAN = `[ -d "$1" ] && find "$1" -mindepth 1 -maxdepth 1 \\( -type f -o -type l \\) -mtime +7 -delete; exit 0`;

/** args: from, to. 17: the name is taken (a change of case only is fine). */
export const RENAME = `if { [ -e "$2" ] || [ -L "$2" ]; } && ! [ "$1" -ef "$2" ]; then exit 17; fi; mv -- "$1" "$2"`;

/** args: path. */
export const TRASH = `if [ -x /usr/bin/trash ]; then /usr/bin/trash "$1"
elif [ "$(uname)" = Darwin ]; then osascript -e 'on run a' -e 'tell application "Finder" to delete (POSIX file (item 1 of a) as alias)' -e 'end run' "$1" >/dev/null
else gio trash -- "$1"; fi`;
