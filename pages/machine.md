---
title: Analog Interface - pseudoyu
display: Analog Interface
description: The Machine of this site in your Mac's menu bar, an open-source app.
subtitle: The Machine of this site, in your Mac's menu bar.
cmd: 'cat machine/README'
cmdNote: 'v0.1.0 · macOS 13+'
---

<p><img src="/machine/panel.png" alt="The panel under the menu bar: the title strip, ADMIN, ASSETS and ASAKUSA, the CRT on channel 1 waiting for a question, the channel keys and the RECORD knob" width="380" height="580" style="width: 380px; max-width: 100%; height: auto"></p>

<p><a class="btn primary" href="https://github.com/pseudoyu/analog-interface/releases/latest" target="_blank" rel="noopener">Download for Mac</a></p>

## What it does

A square in the menu bar counts the agents the admin has running now. Click it, or press ⌥⌘M from any app, and the
CRT drops down on the site's four channels: TERM to ask the Machine, DAILY, TRACE and ASSETS. DESK pulls the same
CRT out onto your desk, bigger, with its lamp, SIMULATE and DEGAUSS.

Line 4 rings, as a notification, when a new Daily post or a new record comes in. Turn either off in Settings.

## What it sends

- It reads `/api/now` every minute, `/api/daily` every five minutes and `/machine.json` every hour.
- What you type in TERM goes to `/api/ask` only when it is a question the Machine has to answer; `help`, `whoami`
  and the other commands answer on your Mac. The site counts questions that came from the app, nothing more.
- Your visitor Number, the records you opened and your settings stay on your Mac. No analytics, no account.

## The first time you open it

v0.1 is not notarized yet. macOS will say it cannot check the app: open System Settings › Privacy & Security, and
click Open Anyway beside Analog Interface.

On a Mac with a notch and a full menu bar, macOS may hide the square behind the notch. Hide a few other menu bar
items, or press ⌥⌘M.

## Source

MIT, on [GitHub](https://github.com/pseudoyu/analog-interface). Written in Go with
[MyGo](https://github.com/egoist/mygo); the look, the sounds and the font (IBM Plex Mono) are this site's.
