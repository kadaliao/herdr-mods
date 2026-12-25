# Status bar

Network speed, CPU, memory and battery of this computer, at the right end of the tab row. Quiet gray
numbers that turn yellow or red when something needs attention.

![Status bar](preview.png)

## What you see

- One line of 12px text in `muted`, 12px between segments, lined up with the tabs (the lower 35px of a
  46px row; centered in a strip under 40px high).
- **Network:** a down and an up arrow, each with a speed such as `1.2M` or `85K` (bytes per second).
- **CPU**, **memory**, **battery:** a 13px icon in `dim` and a percentage. The battery stands upright, so
  it can't be taken for the memory stick, and shows full, medium, low, charging or plugged in. Without a
  battery the segment is missing.
- **Warnings** color icon and number, `ansi3` then `ansi1`: CPU from 70% and 90%; memory by macOS's own
  pressure level (on Linux from 85% and 95%); battery from 20% and 10% while discharging.

## How it behaves

- It updates every 2 seconds; CPU and network are averages over that time. The first speed takes a moment.
- Hover for details: interface, apps and system share, load and cores, memory used and total, time left.
- Click a segment for Activity Monitor (macOS).
- The block is as wide as what it shows. When the tabs would get less than 420px, segments go: network
  first, then battery, memory, CPU. A segment with a warning goes last.
- It reads nothing while the window is hidden or covered. Agent status isn't shown.
- Chinese or English tooltips, by the system's languages.

## Built from

- One mod, `mods/status-bar`, `"place": "none"`. Block props, all optional: `show` (which segments, in
  order: `["net", "cpu", "mem", "battery"]`), `seconds` (1 to 60), `interface` (such as `"en0"`; normally
  the one carrying the default route), `lang` (`"zh"` or `"en"`).
- In a layout: a row with the `tabs` block and, after it, `{ "id": "status-bar", "type": "block",
  "size": { "px": 316 }, "window_drag": true, "content": { "mod": "status-bar" } }`. The row takes the
  `size` that `tabs` had.
- One `sh` script per update. macOS: `iostat`, `vm_stat`, `sysctl`, `route`, `netstat`, `pmset`. Linux:
  `/proc`, `/sys/class/power_supply`. No files written, no network access.
- `herdr`: `exec`, `layout`, `window`, `run("layout.resize")`.
- Icons: Lucide (ISC), in `icons/`; the batteries are drawn upright after Lucide's.

## Watch out

- Every redraw of a mod redraws the whole window: ask for one only when a shown number changed.
- `iostat`'s first line is the average since startup; use the second.
- A block with a share and a `max` leaves the rest of the row empty. A fixed width the mod sets itself doesn't.
- `window.viewport_size()` may only be asked in `render`.
- Speeds come from two counters of the same interface: skip one when it changed or the counter went back.
- macOS keeps memory full on purpose, so a percentage says little there: color it by pressure.
- It always shows this computer, also in a space on another machine. The Linux part is tested with made-up
  `/proc` files only. On Linux Herdr draws the window buttons in the `tabs` block, so the bar sits to their
  right: a strip of its own may look better. Not made for Windows.

## Done when

- `herdr-app check mods/status-bar` passes.
- Memory matches "Memory Used" in Activity Monitor within a few percent.
- A download shows up in the network speed within a few seconds.
- Making the sidebar wide in a small window removes the network speed, and narrow again brings it back.
