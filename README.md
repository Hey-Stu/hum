# Hum

Hum is a graphical dashboard that lives in your terminal. It gives you a place to glance at Claude Code and Codex usage, the weather, and what’s coming up on your calendar while you work.

Hum is built with [Pixel](https://pixelgui.com/), a framework for drawing graphical interfaces inside terminals. It’s designed for Rex, Ghostty, and other terminals that support the Kitty graphics protocol.

![Hum Overview showing sample weather and a two-week agent usage chart](overview.png)

## Download and open Hum

You’ll need an **Apple silicon Mac**, [Node.js](https://nodejs.org/), and a terminal like **Rex** or **Ghostty**. To check for Node.js, open your terminal and type `node --version`. If you see a version number, you’re ready. If the command is missing, install Node.js and reopen your terminal.

1. [Download Hum for Mac](https://github.com/Hey-Stu/hum/releases/download/v0.1.0/hum-macos-arm64.zip).
2. In Finder, open **Downloads** and double-click the ZIP to extract it. Leave the resulting **hum** folder in Downloads for now.
3. Open Rex or Ghostty, paste this command, and press Return:

   ```sh
   ~/Downloads/hum/bin/hum.mjs
   ```

That’s the command to open Hum again whenever you want. In Rex, it opens a side pane. In Ghostty, it opens in the current pane. If you move the **hum** folder, update the path in the command to match.

## What to do on your first launch

- **See your usage.** Hum opens on Overview and looks for Claude Code and Codex session logs already on your Mac. If it says **No agent sessions yet**, run a session in either tool and press `R` in Hum.
- **Set up weather and your profile.** Click **Settings** at the top or press the comma key. Choose your city for the weather and add your name or pick a pet under **Profile**.
- **Connect your calendar.** In **Settings**, add your calendar’s iCalendar feed URL. Press `2` to see your Agenda and `1` to go back to Overview.
- **Close Hum.** Press `Q`.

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
