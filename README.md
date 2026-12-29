# Hum

Hum is a graphical terminal dashboard for Claude Code and Codex usage, local weather, and your calendar.

![Hum Overview with sample data](overview.png)

## Install on an Apple silicon Mac

You’ll need [Node.js](https://nodejs.org/) and Rex or another terminal that supports the kitty graphics protocol.

1. Download **hum-macos-arm64.zip** from the [latest release](https://github.com/Hey-Stu/hum/releases/latest).
2. Unzip it and keep the extracted `hum` folder together. If it’s in Downloads, run this from your terminal:

   ```sh
   ~/Downloads/hum/bin/hum.mjs
   ```

In Rex, this opens Hum in a side pane. Add `--here` to run it in the current pane.

Hum reads your local Claude Code and Codex session logs. Open Settings to add your profile, choose a city, or connect an iCalendar feed. Press `1` for Overview, `2` for Agenda, and `Q` to quit.
