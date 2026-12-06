# Show slots

Each slot below takes a file of Yu's: put it in this folder and list it in `src/logics/show-manifest.json` under its
slot, e.g. `{ "boot": "boot.webp", "press": "press.opus" }`. A slot not in the manifest is never requested. An empty
image slot falls back to what the site draws itself; **an empty sound slot is silent**: the site makes no sound of its
own. The manifest is bundled at build time, so a change needs a redeploy.

## Images

| Slot         | File              | Size                                     | Where                                                              |
| ------------ | ----------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| `boot`       | `boot.webp`       | 640x400 (shown up to 640x400 in the CRT) | the CRT's first boot, 1.2 s before the boot text, first visit only |
| `irrelevant` | `irrelevant.webp` | 1280x720                                 | behind the 404, at 20%                                             |
| `samaritan`  | `samaritan.webp`  | 1920x1080                                | full screen for 300 ms when Samaritan starts                       |
| `grid`       | `grid.webp`       | 640x400                                  | the CRT's channel 3, 120 ms between cameras                        |
| `bear`       | `bear.webp`       | 192x192, square                          | Bear's card on /house, shown at 96x96                              |

## Sounds: from the show

Sound files are mono; one longer than its slot's length is cut there.

| Slot              | File                             | Size                  | Where                                                       |
| ----------------- | -------------------------------- | --------------------- | ----------------------------------------------------------- |
| `boot-sound`      | `boot-sound.mp3` or `.opus`      | at most 1.5 s, 30 KB  | the CRT's power coming on (PWR, and after a blackout)       |
| `type`            | `type.mp3` or `.opus`            | at most 0.05 s, 30 KB | each character the terminal prints, at most one every 38 ms |
| `scan`            | `scan.mp3` or `.opus`            | at most 0.4 s, 30 KB  | the sweep into its view (M)                                 |
| `unscan`          | `unscan.mp3` or `.opus`          | at most 0.4 s, 30 KB  | leaving its view                                            |
| `tune`            | `tune.mp3` or `.opus`            | at most 0.3 s, 30 KB  | between two of the CRT's channels                           |
| `samaritan-sound` | `samaritan-sound.mp3` or `.opus` | at most 1.5 s, 30 KB  | when Samaritan takes over the site                          |
| `blip`            | `blip.mp3` or `.opus`            | at most 0.3 s, 30 KB  | when the frame locks onto something                         |
| `ring`            | `ring.mp3` or `.opus`            | at most 3 s, 30 KB    | when line 4 rings                                           |

## Sounds: machine room

| Slot           | File                          | Size                  | Where                                                                                          |
| -------------- | ----------------------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `press`        | `press.mp3` or `.opus`        | at most 0.1 s, 30 KB  | a key going down: the CRT's panel, the keys under the desk, the payphone with the handset down |
| `release`      | `release.mp3` or `.opus`      | at most 0.1 s, 30 KB  | a key coming back up                                                                           |
| `latch`        | `latch.mp3` or `.opus`        | at most 0.15 s, 30 KB | the CRT's PWR key                                                                              |
| `knob`         | `knob.mp3` or `.opus`         | at most 0.05 s, 30 KB | each notch of the YEAR and TOPIC knobs                                                         |
| `power-off`    | `power-off.mp3` or `.opus`    | at most 0.5 s, 30 KB  | the CRT folding to a dot                                                                       |
| `degauss`      | `degauss.mp3` or `.opus`      | at most 1.5 s, 30 KB  | SIMULATE's wobble                                                                              |
| `keystroke`    | `keystroke.mp3` or `.opus`    | at most 0.05 s, 30 KB | each key typed at the terminal's prompt                                                        |
| `intercept`    | `intercept.mp3` or `.opus`    | at most 0.1 s, 30 KB  | each row arriving on the CRT's channel 2                                                       |
| `desk-press`   | `desk-press.mp3` or `.opus`   | at most 0.1 s, 30 KB  | anything on the 3D desk pressed                                                                |
| `printer-feed` | `printer-feed.mp3` or `.opus` | at most 0.8 s, 30 KB  | the receipt printer feeding an intercept                                                       |
| `printer-tear` | `printer-tear.mp3` or `.opus` | at most 0.3 s, 30 KB  | its slip torn off                                                                              |
| `print`        | `print.mp3` or `.opus`        | at most 0.3 s, 30 KB  | a photo picked up or put back on the pile                                                      |
| `handset-up`   | `handset-up.mp3` or `.opus`   | at most 0.8 s, 30 KB  | the payphone's handset lifted                                                                  |
| `handset-down` | `handset-down.mp3` or `.opus` | at most 0.3 s, 30 KB  | and put back                                                                                   |
| `dtmf`         | `dtmf.mp3` or `.opus`         | at most 0.15 s, 30 KB | a key on the payphone's keypad with the handset up                                             |
| `tape`         | `tape.mp3` or `.opus`         | at most 0.6 s, 30 KB  | a tape taken from the stack                                                                    |

- Images: webp, metadata stripped, under 150 KB each.
- Sound is on unless the visitor turns it off in the top line. While the manifest lists no sound, nothing is loaded to
  play one; once it does, no file is fetched before the visitor's first click or key, and each only the first time it
  plays. Repeats closer than a sound's gap are dropped, and no more than six play at once.
- The footer shows a credit line as soon as the manifest lists anything; list where every file came from in `SOURCES.md`
  next to this file, which the credit links to.
