# Hum

Hum is a graphical dashboard that lives in your terminal. It gives you a place to glance at Claude Code and Codex usage, the weather, and what’s coming up on your calendar while you work.

Hum is built with [Pixel](https://pixelgui.com/), a framework for drawing graphical interfaces inside terminals. It’s designed for Rex, Ghostty, and other terminals that support the Kitty graphics protocol.

![Hum Overview showing sample weather and a two-week agent usage chart](overview.png)

## Install

The current release is for **Apple silicon Macs**. You’ll need [Node.js](https://nodejs.org/) and a compatible terminal.

1. Download **hum-macos-arm64.zip** from the [latest release](https://github.com/Hey-Stu/hum/releases/latest).
2. Unzip it and keep the extracted `hum` folder together.
3. If you extracted it in Downloads, run this from your terminal:

   ```sh
   ~/Downloads/hum/bin/hum.mjs
   ```

In Rex, Hum opens in a side pane. In Ghostty and other compatible terminals, it opens in the current pane. Add `--here` to open it in the current pane in Rex too.

## Use Hum

- **Overview** shows today’s token usage, a two-week usage chart, and your streak. It reads Claude Code and Codex session logs already on your machine. If you’re starting fresh, run a session and press `R` to refresh.
- **Weather** shows current conditions and the forecast on Overview. Open **Settings** and choose a city to enable it.
- **Agenda** shows your upcoming events and highlights what’s happening now and next. Add an iCalendar feed URL in **Settings** to enable it.
- **Profile** lets you set your display name, handle, badge, and terminal pet in **Settings**. Your preferences are stored locally.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1` | Open Overview |
| `2` | Open Agenda |
| `,` | Open Settings |
| `S` | Cycle between combined and per-tool usage on Overview when both tools have data |
| `R` | Refresh the current view |
| `T` | Toggle light and dark mode |
| `?` | Show keyboard shortcuts |
| `Q` | Quit |

Weather data by [Open-Meteo](https://open-meteo.com/).
