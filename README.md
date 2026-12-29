# Hum

Hum is a graphical dashboard that lives in your terminal. It gives you a place to glance at Claude Code and Codex usage, the weather, and what’s coming up on your calendar while you work.

Hum is built with [Pixel](https://pixelgui.com/), a framework for drawing graphical interfaces inside terminals. It’s designed for Rex, Ghostty, and other terminals that support the Kitty graphics protocol.

![Hum Overview showing sample weather and a two-week agent usage chart](overview.png)

## Install Hum

You’ll need an **Apple silicon Mac**, [Node.js](https://nodejs.org/), and a terminal like **Rex** or **Ghostty**. Run `node --version` to check whether Node.js is installed.

Paste this into your terminal once:

```sh
installer=$(mktemp)
curl -fsSL https://github.com/Hey-Stu/hum/releases/download/v0.1.0/install.sh -o "$installer" && sh "$installer"
rm -f "$installer"
```

The installer puts Hum in your home folder and adds the command to your PATH in zsh, the default macOS shell, if needed. Open a new terminal tab and type:

```sh
hum
```

In Rex, Hum opens in a side pane. In Ghostty, it opens in the current pane. Use `hum --here` to open it in your current Rex pane.

If you prefer a manual download, [get the ZIP](https://github.com/Hey-Stu/hum/releases/download/v0.1.0/hum-macos-arm64.zip), extract it in Downloads, and run `~/Downloads/hum/bin/hum.mjs`.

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
