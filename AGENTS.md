# hum

Proof of concept: a graphical terminal dashboard (Overview with usage and weather, plus Agenda) built with
Pixel (`@zenbu-labs/pixel`), a React API over a Rust engine that draws real
pixels via the kitty graphics protocol. Real data: Claude Code and Codex
session logs, Open-Meteo and an .ics feed; mocks behind `HUM_DATA=mock`. Overrides the parent
`personal-projects/AGENTS.md` stack defaults (no Next.js, Tailwind or Vercel).

## Hard rules
- Native Pixel primitives only (`Box`, `Text`, `Image`, ...). No WebView,
  HTML/DOM, web servers, Next.js, Vite or Ink. Pixel's runtime is a patched
  Electron process; that is unavoidable, but nothing on screen may use Chromium.
- All colours, fonts, sizes and spacing come from `src/theme/`. No hard-coded
  values in components.
- Data reaches views only through the provider interfaces in
  `src/data/providers.ts` (`load(now): Promise<Snapshot | Unavailable>`).
  `Unavailable` (title + hint lines) renders as `EmptyState`; a thrown error
  becomes one unless good data is already on screen. Providers are wired in
  `src/data/index.ts`: real sources by default, mocks (`src/data/mock/`) when
  `HUM_DATA=mock`.
- No personal data in the repo. Name, handle, badge, weather location and
  calendar URL come from the config file (see Data). The .ics URL is a
  secret: log its host only.
- Tests use fixtures in `test/fixtures/` only. Inject paths and `fetch`;
  `test/setup.ts` points HOME, CLAUDE_CONFIG_DIR, CODEX_HOME and HUM_CONFIG_DIR at a temp
  folder and blocks the network. Vitest runs with TZ=UTC.
- Never log to the screen; use `log()` from `src/log.ts` (writes `debug.log`).
- Pixel is a project dependency; never install it globally.
- The user runs `pnpm dev` in their own Rex pane. Don't start it; verify with
  `pnpm typecheck`, `pnpm test` and `pnpm frame`.

## Commands
- `pnpm dev`: build, run in the current pane, rebuild and restart on save in
  `src/` or `assets/`. Kills any previous instance first (`.dev.pid`). Q or
  ctrl+c quits the app and ends `pnpm dev`.
- `pnpm frame [out.png] [--width W --height H --cell 10x20 --wait 5 --keys r]`:
  renders the app off-screen to a PNG through Pixel's embed protocol
  (`scripts/frame.py`, Python stdlib). Uses mock data unless `HUM_DATA` is
  set (`HUM_DATA=real`; pair it with `HUM_CONFIG_DIR=<temp dir>` so frames
  don't write the real history). Env: `HUM_THEME=dark|light`,
  `HUM_VIEW=usage|agenda`, `HUM_AGENDA=empty` (mock agenda empty
  state), `HUM_AVATAR=<pet id>|none` (mock profile pet). Writes `frame.log`.
- `hum` (`bin/hum.mjs`; install once by symlinking it into a folder on
  PATH, e.g. `ln -s "$PWD/bin/hum.mjs" "$(pnpm bin -g)/hum"`; pnpm 11's
  `pnpm link` has no global mode, and a global install would pull in Pixel):
  in a Rex pane, opens hum as a side pane (right column, `HUM_SIDE_WIDTH` default
  42%, hum on top at `HUM_SIDE_HEIGHT` default 52%, a shell below; focuses
  the window's existing `hum`-labelled pane instead of opening a second).
  Outside Rex, or with `hum --here`, runs in the current pane. Uses the
  repo's own Pixel; builds `dist/` only if missing (`pnpm build` after
  changes, then restart).
- `pnpm test` (Vitest), `pnpm typecheck`, `pnpm build` (cleans `dist/` first;
  `pnpm dev` does too, so moved files can't leave stale modules behind).
- pnpm 11: build scripts are approved in `pnpm-workspace.yaml` (`allowBuilds`);
  use `pnpm approve-builds <pkg>` (the `pnpm` field in package.json is ignored).

## Data
- Config dir: `$HUM_CONFIG_DIR`, else `$XDG_CONFIG_HOME/hum`, else
  `~/.config/hum`. `config.json` is re-read on every load (R applies edits):
  ```json
  { "profile": { "name": "…", "handle": "@…", "badge": "PRO", "avatar": "cat" },
    "weather": { "latitude": 37.77, "longitude": -122.42, "label": "San Francisco", "unit": "C" },
    "agenda":  { "icsUrl": "https://… or webcal://…" },
    "usage":   { "sources": ["claude", "codex"] } }
  ```
  Every section is optional; a missing one shows an empty state with a hint.
- Pet (`profile.avatar`, ids in `src/lib/pets.ts`): `listener` (default),
  `cat`, `robot`, `ghost`, or `none` to hide the art and the dashed divider
  (the name block then takes the full width). Picked in Settings > Profile.
  To add a pet: a generator in `src/art/avatars/` on the shared 128x80 canvas
  (`shapes.ts`: same glow, horizon and ground), then its id in `PETS`,
  `AVATAR_LABELS` and `DRAW`.
- Usage (`src/data/usage/`, logic in `src/lib/{usage,claudeUsage,codexUsage,history}.ts`):
  one source per agent tool (`SOURCES` in `src/lib/usage.ts`, chart lane
  order). Every source reads `**/*.jsonl` below its folders with its own
  parser into `{ key, time, tokens }` records; dedup, daily totals and
  history are shared. `usage.sources` in config limits them; otherwise every
  tool with data shows. To add a tool: a parser in `src/lib/`, its folders in
  `config.ts`, an entry in `SOURCES`, `SOURCE_LABELS`, `PARSERS` and
  `theme.usage`, and fixtures + tests.
  - Claude Code: each `$CLAUDE_CONFIG_DIR` entry's `projects/`, else
    `~/.config/claude/projects` and `~/.claude/projects` (subagents
    included), like ccusage. Tokens = input + output + cache creation +
    cache read. Dedup by `message.id` + `requestId` across all files,
    largest copy wins (streamed replies grow); records missing either id are
    kept.
  - Codex: `$CODEX_HOME` (default `~/.codex`) `sessions/` and
    `archived_sessions/`. One `token_usage_record` per response, deduped by
    `response_id`; tokens = `total_tokens` (OpenAI's input already includes
    cached input, so this matches Claude's total). Older logs without those
    records count the growth of `token_count`'s running total.
  - Local calendar days. Files are read async and cached by mtime + size.
    Daily totals merge into `<configDir>/history.json` (version 2: date ->
    tokens per source; version 1 is upgraded; max per day per source, atomic
    write, only when changed; an unreadable file is moved aside, never
    overwritten). Lifetime, peak and streaks come from the history; the
    chart fills missing days with 0. S cycles ALL / each tool (only with two
    or more); ALL gives each source a fixed lane within each day, except a
    source with no usage in the chart window, which gets no lane (and no
    legend entry). Lanes share a scale and tiny nonzero values get a visible minimum.
- Weather (`src/data/weather.ts`, `src/lib/openMeteo.ts`): Open-Meteo
  forecast, no key, always °C. WMO codes map to the six conditions. The
  view shows the required "Weather data by Open-Meteo.com" credit.
- Agenda (`src/data/agenda.ts`, `src/lib/ics.ts`): fetches the .ics, expands
  it with ical.js (RRULE, EXDATE, RECURRENCE-ID, feed VTIMEZONEs; an IANA
  TZID without one is resolved with Intl). Cancelled events are dropped.
  All-day events show "ALL DAY" and never take NOW / NEXT. ical.js is loaded
  through its CommonJS build with a typed `require`.

## Keys
1 / 2 switch view (Overview / Agenda), S cycle ALL / per-tool
usage (Overview, two or more tools), R refresh the current view (including
weather on Overview), T toggle light/dark, Q quit.

## Layout
- `src/main.tsx`: root, keys, store (active view, snapshot per view, pane
  size, theme mode), loads every view at start.
- `src/theme/geist.ts`: raw Vercel Geist values with sources (see below).
- `src/theme/themes.ts`: colour roles per theme (dark, light).
- `src/theme/tokens.ts`: fonts (Geist Mono), type/space sizes in units, chart
  look, layout grid; `resolveTokens(unit, mode)`.
- `src/ui/`: `Shell.tsx` (frame, header with live clock, tab bar),
  `views/{Usage,Agenda}View.tsx` and `views/WeatherStrip.tsx`, `blocks.tsx` (Cells, Stat, Tag,
  PathLabel, EmptyState, Loading), `primitives.tsx` (PixelArt, Measured, Rule,
  DashedRule, Label), `theme.tsx` (tokens context).
- `src/art/`: pure pixel-art generators (pets in `avatars/`, chart, dashed lines, weather
  icons, empty-agenda calendar), bitmap palette indices, PNG encoder. Art is
  cached in `$TMPDIR/hum-art`.
- `src/data/`: `providers.ts` (interfaces), `index.ts` (wiring),
  `config.ts` (config/log paths), `usage/` (log reader, history file, usage provider),
  `weather.ts`, `agenda.ts`, `mock/`.
- `src/lib/`: pure logic (nav, format, streak, pets, usage, claudeUsage, codexUsage, history,
  weather, openMeteo, agenda, ics). Never import Pixel here; tests import
  these directly.
- `test/`: Vitest tests, `fixtures/` (fake Claude and Codex logs, Open-Meteo JSON,
  .ics), `setup.ts` (sandbox), `helpers.ts` (fixture, tempDir, fakeFetch).

## Design system: Vercel Geist
- Sources:
  - Text, backgrounds, semantic and accent colours: the official theme files
    linked from https://vercel.com/geist/terminal (`vercel-dark.ghostty`,
    `vercel-light.ghostty`), copied verbatim into `geist.ts`.
  - Gray scale 100-1000: the `--ds-gray-N-value` HSL values in the stylesheet
    behind https://vercel.com/geist/colors, converted to hex in code.
  - Tool brand colours Geist lacks: `src/theme/brand.ts`, each with its
    source (Claude orange `#d97757`: Anthropic brand guidelines).
  - Never invent a hex value. If a value is missing, ask.
- Backgrounds: dark `#000000`, light `#FBFBFA`.
- Text levels (from the terminal page): primary = values, secondary = labels,
  quiet = timestamps, paths, hints.
- Scale steps: 100-300 backgrounds, 400-600 borders (dividers gray-500,
  strong borders gray-600), 700-800 high-contrast fills (active tab gray-700,
  with dark text for contrast), 900 secondary text, 1000 primary text.
- Semantic colours (red, green, amber, blue) only for meaning, always with a
  text label. Defined in `themes.ts`; unused on the Overview.
- Data colours, used only for data and always with a text label (chart
  legend): one per agent tool on the usage chart (Claude: brand orange;
  Codex: Geist cyan, the one ANSI colour that is neither semantic nor the
  accent). Today's
  usage bar is solid, past days dithered. A third tool has no colour left:
  give it a distinct dither pattern or a gray, never a semantic colour.
- Agenda status (NOW / NEXT) uses text tags, not colour: NOW uses the
  high-contrast fill, NEXT an outline. Past events use quiet text.
- Weather icons are grey only (no amber/blue), since semantic colours are
  reserved for meaning.
- Pixel art uses only Geist colours via `theme.art`.
- Theme follows macOS appearance (Electron `nativeTheme`); T flips it until
  the system appearance changes again.

## Pixel notes
- Style numbers are terminal pixels; sizes scale from a unit (`unitFor`):
  the terminal's font size (`unitOfBase`), so the dashboard stays one size
  as the pane grows (spare space becomes margin, centred) and only shrinks,
  keeping its design aspect ratio, when the pane is too small for it.
- No letterSpacing, lineHeight, textAlign, textTransform or minHeight.
- No drawing primitive: pixel art is generated as PNGs and shown with `Image`.
- A second `pixel` launch on the same tty joins as a tab, so `pnpm dev` must
  kill the old instance first.
