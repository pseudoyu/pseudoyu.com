# Show slots

Each moment below is drawn or synthesised by the site itself. To use a file of your own instead, put it in this folder
and list it in `src/logics/show-manifest.json` under its slot, e.g. `{ "boot": "boot.webp", "blip": "blip.mp3" }`. A slot not in the
manifest is never requested. The manifest is bundled at build time, so a change needs a redeploy.

| Slot         | File                  | Size                                     | Where                                                              |
| ------------ | --------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| `boot`       | `boot.webp`           | 640x400 (shown up to 640x400 in the CRT) | the CRT's first boot, 1.2 s before the boot text, first visit only |
| `irrelevant` | `irrelevant.webp`     | 1280x720                                 | behind the 404, at 20%                                             |
| `samaritan`  | `samaritan.webp`      | 1920x1080                                | full screen for 300 ms when Samaritan starts                       |
| `grid`       | `grid.webp`           | 640x400                                  | the CRT's channel 3, 120 ms between cameras                        |
| `bear`       | `bear.webp`           | 192x192, square                          | Bear's card on /house, shown at 96x96                              |
| `blip`       | `blip.mp3` or `.opus` | at most 0.3 s                            | when the frame locks onto something, sound on                      |
| `ring`       | `ring.mp3` or `.opus` | at most 3 s                              | when line 4 rings, sound on                                        |

- Images: webp, metadata stripped, under 150 KB each. Sounds: mono, under 30 KB each.
- Sound stays off until the visitor turns it on in the top line; nothing in the `blip` or `ring` slot is fetched before that.
- The footer shows a credit line as soon as the manifest lists anything; list where every file came from in `SOURCES.md`
  next to this file, which the credit links to.
