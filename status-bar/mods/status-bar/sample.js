// One reading of the machine, printed as "name value value…" lines (parse() in lib.js reads them).
// $1: the network interface, or "auto" for the one carrying the default route.
// $2: how many seconds the CPU figure averages over; the script takes that long.
// $3: a folder to use instead of / for /proc and /sys (the tests use it).
export const SAMPLE = `
if [ -r "$3/proc/stat" ]; then
  ticks() { awk '/^cpu /{ for (i = 2; i <= 9; i++) all += $i; print all - $5 - $6, all; exit }' "$3/proc/stat"; }
  before=$(ticks "$@"); sleep "$2"; after=$(ticks "$@")
  echo "ticks $before $after"
  echo "load $(cut -d' ' -f1 "$3/proc/loadavg")"
  echo "cores $(grep -c '^processor' "$3/proc/cpuinfo")"
  awk '{ v[$1] = $2 * 1024 } END { printf "mem %.0f %.0f 0\\n", v["MemTotal:"] - v["MemAvailable:"], v["MemTotal:"] }' "$3/proc/meminfo"
  dev=$1; [ "$dev" != auto ] || dev=$(awk '$2 == "00000000" && $8 == "00000000" { print $1; exit }' "$3/proc/net/route")
  [ -z "$dev" ] || sed 's/:/ /' "$3/proc/net/dev" | awk -v dev="$dev" '$1 == dev { print "net", dev, $2, $10 }'
  for b in "$3"/sys/class/power_supply/BAT*; do
    [ -r "$b/capacity" ] && echo "battery $(cat "$b/capacity") $(tr 'A-Z ' 'a-z-' < "$b/status")" && break
  done
else
  iostat -n 0 -w "$2" -c 2 | awk 'END { print "cpu", $1, $2; print "load", $4 }'
  echo "cores $(sysctl -n hw.ncpu)"
  # The same figure as Activity Monitor's "Memory Used": app memory + wired + compressed.
  vm_stat | awk -v total="$(sysctl -n hw.memsize)" -v pressure="$(sysctl -n kern.memorystatus_vm_pressure_level)" -F: '
    NR == 1 { match($0, /[0-9]+ bytes/); page = substr($0, RSTART, RLENGTH) + 0 }
    { v[$1] = $2 + 0 }
    END { printf "mem %.0f %.0f %d\\n", (v["Anonymous pages"] - v["Pages purgeable"] + v["Pages wired down"] + v["Pages occupied by compressor"]) * page, total, pressure }'
  dev=$1; [ "$dev" != auto ] || dev=$(route -n get default 2>/dev/null | awk '/interface:/{ print $2 }')
  # Counted from the end: an interface without a hardware address has no address column.
  [ -z "$dev" ] || netstat -ibn -I "$dev" | awk -v dev="$dev" '$3 ~ /^<Link#/ { print "net", dev, $(NF-4), $(NF-1); exit }'
  pmset -g batt | sed -nE 's/.*[^0-9]([0-9]+)%; *([^;]+);( *([0-9]+:[0-9]+) remaining)?.*/\\1|\\2|\\4/p' | head -1 | tr ' ' - | awk -F'|' '{ print "battery", $1, $2, $3 }'
fi
exit 0
`;
