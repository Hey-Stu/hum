import path from "node:path";
import { useMemo, useSyncExternalStore } from "react";
import { createRoot } from "@zenbu-labs/pixel";
import { nativeTheme } from "@zenbu-labs/pixel/electron";
import { createProviders } from "./data";
import type { SettingsPatch } from "./data/config";
import { createSettings } from "./data/settings";
import type { SettingsKeys } from "./ui/SettingsPopover";
import { isUnavailable, unavailable, type Loaded, type Providers } from "./data/providers";
import { VIEWS, navigate, viewForKey, type ViewId } from "./lib/nav";
import { nextFilter, type UsageFilter } from "./lib/usage";
import { LOG_FILE, ROOT, log } from "./log";
import { fonts, resolveTokens, rgb, unitFor, type Mode } from "./theme/tokens";
import { themes } from "./theme/themes";
import { TokensContext } from "./ui/theme";
import { EmptyState, Loading } from "./ui/blocks";
import { Shell } from "./ui/Shell";
import { AgendaView } from "./ui/views/AgendaView";
import { UsageView } from "./ui/views/UsageView";

const APP_NAME = "hum";

// Theme: follows macOS appearance; T flips it until the system appearance
// changes again. HUM_THEME=dark|light forces a mode (used by `pnpm frame`).
const forced = process.env.HUM_THEME === "dark" || process.env.HUM_THEME === "light" ? (process.env.HUM_THEME as Mode) : null;
const systemMode = (): Mode => forced ?? (nativeTheme.shouldUseDarkColors ? "dark" : "light");

const providers = createProviders();
const settings = createSettings();
const settingsKeys: SettingsKeys = { current: null, saving: false };

type Source = keyof Providers;
type Snapshots = { [K in Source]: Awaited<ReturnType<Providers[K]["load"]>> | null };

// Tiny store: active view, the latest snapshot per view, pane size and theme.
// HUM_VIEW=usage|agenda picks the starting view (used by `pnpm frame`).
const startView = (VIEWS as readonly string[]).includes(process.env.HUM_VIEW ?? "") ? (process.env.HUM_VIEW as ViewId) : "usage";
let state = {
  view: startView as ViewId,
  data: { usage: null, weather: null, agenda: null } as Snapshots,
  size: { width: 0, height: 0, basePx: 16 },
  mode: systemMode(),
  /** Usage screen: all tools combined or one (S cycles). */
  usageFilter: "all" as UsageFilter,
  popup: null as "info" | "settings" | null,
};
const listeners = new Set<() => void>();
const update = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

const pending: Partial<Record<Source, Promise<void>>> = {};

/** Loads one source through its provider. */
function load(source: Source, afterSave = false): void {
  const provider = providers[source] as { load(now: Date): Promise<Loaded<object>> };
  // Usage shares an in-flight scan. After saving, wait for that scan so the new
  // request reads the newly persisted profile.
  const previous = pending[source];
  if (source === "usage" && previous && !afterSave) return;
  const snapshot = afterSave && source === "usage" && previous
    ? previous.then(() => provider.load(new Date()))
    : provider.load(new Date());
  const task = snapshot.then(
    (snapshot) => {
      if (pending[source] !== task) return;
      update({ data: { ...state.data, [source]: snapshot } });
      log("loaded", source, isUnavailable(snapshot) ? snapshot.title : "ok");
    },
    (err: unknown) => {
      if (pending[source] !== task) return;
      log("load failed", source, String(err));
      // Keep showing good data through a failed refresh (e.g. offline).
      const prev = state.data[source];
      if (prev && !isUnavailable(prev)) return;
      update({ data: { ...state.data, [source]: unavailable(`COULDN'T LOAD ${source.toUpperCase()}`, ["Press R to retry. Details in debug.log."], new Date()) } });
    },
  ).finally(() => {
    if (pending[source] === task) delete pending[source];
  });
  pending[source] = task;
}

function loadView(view: ViewId) {
  load(view);
  if (view === "usage") load("weather");
}

function togglePopup(popup: NonNullable<typeof state.popup>) {
  if (!settingsKeys.saving) update({ popup: state.popup === popup ? null : popup });
}

function savedSettings(patch: SettingsPatch) {
  update({ popup: null });
  if ("profile" in patch) load("usage", true);
  if ("weather" in patch) load("weather", true);
  if ("agenda" in patch) load("agenda", true);
}

const root = createRoot({
  name: APP_NAME,
  fonts: fonts.faces.map((f) => ({ family: f.family, src: path.join(ROOT, f.file), weight: f.weight })),
  onKey(event) {
    if (event.kind !== "press") return;
    if (event.mods.ctrl && event.key === "c") {
      log("quit (ctrl+c)");
      root.stop();
      return true;
    }
    if (state.popup === "settings" && settingsKeys.current) return settingsKeys.current(event);
    if (event.mods.alt || event.mods.super || event.mods.ctrl) return;
    if (event.key === "Escape" || event.key === "escape") {
      update({ popup: null });
      return true;
    }
    if (state.popup === "settings") return;
    if (event.key === "," || event.key === "i" || event.key === "?") {
      togglePopup(event.key === "," ? "settings" : "info");
      return true;
    }
    if (event.key === "q") {
      log("quit (q)");
      root.stop();
      return true;
    }
    if (event.key === "t") {
      update({ mode: state.mode === "dark" ? "light" : "dark" });
      log("theme toggle", state.mode);
      return true;
    }
    if (event.key === "s" && state.view === "usage") {
      const usage = state.data.usage;
      if (!usage || isUnavailable(usage)) return true;
      update({ usageFilter: nextFilter(state.usageFilter, usage.sources) });
      log("usage filter", state.usageFilter);
      return true;
    }
    if (event.key === "r") {
      log("refresh", state.view);
      loadView(state.view);
      return true;
    }
    if (viewForKey(event.key)) {
      update({ view: navigate(state.view, event.key) });
      log("view", state.view);
      return true;
    }
  },
  onResize(size) {
    log("resize", size);
    update({ size });
  },
});

root.setLogFile(LOG_FILE);
const applyClearColor = () => root.setClearColor([...rgb(themes[state.mode].background), 255]);
applyClearColor();
subscribe(applyClearColor);
nativeTheme.on("updated", () => {
  if (systemMode() === state.mode) return;
  update({ mode: systemMode() });
  log("theme follows system", state.mode);
});
update({ size: { width: root.info.width, height: root.info.height, basePx: root.info.basePx } });
VIEWS.forEach(loadView);
log("start", { view: state.view, mode: state.mode, info: { width: root.info.width, height: root.info.height, basePx: root.info.basePx, renderer: root.info.renderer } });

function App() {
  const { view, data, size, mode, usageFilter, popup } = useSyncExternalStore(subscribe, () => state);
  const tokens = useMemo(() => resolveTokens(unitFor(size.width, size.height, size.basePx), mode), [size, mode]);
  const agenda = data.agenda;
  const content = view === "usage"
    ? <UsageView snapshot={data.usage} weather={data.weather} filter={usageFilter} />
    : agenda === null ? <Loading />
    : isUnavailable(agenda) ? <EmptyState title={agenda.title} hint={agenda.hint} />
    : <AgendaView snapshot={agenda} />;
  const syncedAt = view === "usage" && data.usage && data.weather
    ? new Date(Math.min(data.usage.syncedAt.getTime(), data.weather.syncedAt.getTime()))
    : view === "agenda" ? agenda?.syncedAt ?? null
    : null;
  return (
    <TokensContext.Provider value={tokens}>
      <Shell appName={APP_NAME} active={view} syncedAt={syncedAt} pane={size}
        popup={popup} onTogglePopup={togglePopup} onClosePopup={() => update({ popup: null })}
        settings={settings} settingsKeys={settingsKeys} onSavedSettings={savedSettings}>
        {content}
      </Shell>
    </TokensContext.Provider>
  );
}

root.render(<App />);
