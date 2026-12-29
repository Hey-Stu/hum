import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Box, Input, type ClickEvent, type EngineKeyEvent, type NodeHandle } from "@zenbu-labs/pixel";
import type { HumConfig, Profile, SettingsPatch, WeatherConfig } from "../data/config";
import { validCalendarUrl, type Location, type Settings } from "../data/settings";
import { drawPet } from "../art/avatars";
import { AVATAR_CHOICES, AVATAR_LABELS, DEFAULT_AVATAR, type AvatarChoice } from "../lib/pets";
import type { TempUnit } from "../lib/weather";
import { Label, PixelArt, Rule } from "./primitives";
import { useTokens } from "./theme";

const SECTIONS = ["Profile", "Weather", "Agenda"] as const;
type Section = typeof SECTIONS[number];

export type SettingsKeys = { current: ((event: EngineKeyEvent) => boolean | void) | null; saving: boolean };

function Action({ children, onClick, active, disabled }: {
  children: string; onClick: () => void; active?: boolean; disabled?: boolean;
}) {
  const t = useTokens();
  return (
    <Box onClick={disabled ? undefined : onClick} style={{
      flexShrink: 0, alignItems: "center", justifyContent: "center",
      padding: { left: t.space.gapS, right: t.space.gapS, top: t.space.badgePadY, bottom: t.space.badgePadY },
      background: active ? t.color.fillActive : undefined,
      hoverBackground: disabled || active ? undefined : t.color.track,
      pointerShape: disabled ? "default" : "pointer",
    }}>
      <Label size={t.type.header} bold={active} color={active ? t.color.textOnFill : disabled ? t.color.text.quiet : t.color.text.primary}>
        {children}
      </Label>
    </Box>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const t = useTokens();
  return (
    <Box style={{ flexDirection: "column", gap: t.space.gapXs, flexShrink: 0 }}>
      <Label size={t.type.header} color={t.color.text.secondary}>{label}</Label>
      {children}
    </Box>
  );
}

function SettingsInput({ value, onChange, onSubmit, onCaret, inputRef, autoFocus }: {
  value: string; onChange: (value: string) => void; onSubmit?: (value: string) => void; onCaret?: () => void; inputRef?: Ref<NodeHandle>; autoFocus?: boolean;
}) {
  const t = useTokens();
  return (
    <Input ref={inputRef} value={value} autoFocus={autoFocus} onChange={(text) => onChange(text.replace(/[\r\n]/g, " "))}
      onSubmit={onSubmit} onCaret={onCaret} caretColor={t.color.text.primary} selectionColor={t.color.fillActive}
      style={{
        width: "100%", flexShrink: 1, minWidth: 0, height: t.space.settingsInputHeight, overflow: "hidden", wrap: false,
        background: t.color.track, border: { width: t.space.hairline, color: t.color.border },
        color: t.color.text.primary, fontFamily: [...t.font.body], fontSize: t.type.header,
        padding: { left: t.space.gapS, right: t.space.gapS, top: t.space.badgePadY, bottom: t.space.badgePadY },
      }} />
  );
}

function WeatherSettings({ weather, onChange, search }: {
  weather: WeatherConfig | undefined;
  onChange: (value: WeatherConfig | undefined) => void;
  search: Settings["search"];
}) {
  const t = useTokens();
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState<TempUnit>(weather?.unit ?? "C");
  const [results, setResults] = useState<Location[]>([]);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const request = useRef<AbortController | null>(null);
  const submitted = useRef(false);
  useEffect(() => () => request.current?.abort(), []);

  function clearSearch() {
    request.current?.abort();
    setResults([]);
    setMessage("");
    setSearching(false);
  }

  async function find(value: string) {
    clearSearch();
    if (value.trim().length < 2) {
      setMessage("Enter at least two characters.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    try {
      const matches = await search(value, controller.signal);
      if (controller.signal.aborted) return;
      setResults(matches);
      setMessage(matches.length ? `Matches for ${value.trim()}` : "No matches. Try another city or postal code.");
    } catch {
      if (!controller.signal.aborted) setMessage("Search failed. Try again.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  return (
    <>
      <Field label="City or postal code">
        <Box style={{ gap: t.space.gapS }}>
          <SettingsInput value={query} autoFocus onChange={(value) => {
            // Pixel clears the field after onSubmit. Keep that search running.
            if (!submitted.current || value) clearSearch();
            submitted.current = false;
            setQuery(value);
          }} onSubmit={(value) => {
            submitted.current = true;
            void find(value);
          }} />
          <Action onClick={() => void find(query)} disabled={searching}>{searching ? "Searching…" : "Search"}</Action>
        </Box>
      </Field>
      {message ? <Label size={t.type.header} color={t.color.text.secondary} style={{ wrap: true }}>{message}</Label> : null}
      {results.map((location) => (
        <Box key={JSON.stringify(location)} style={{ flexShrink: 0, hoverBackground: t.color.track, pointerShape: "pointer", padding: { left: t.space.gapS, right: t.space.gapS, top: t.space.badgePadY, bottom: t.space.badgePadY }, border: { width: t.space.hairline, color: t.color.border } }}
          onClick={() => { onChange({ ...location, unit }); clearSearch(); setQuery(""); }}>
          <Label size={t.type.header} style={{ wrap: true }}>{location.label}</Label>
        </Box>
      ))}
      <Field label="Selected location">
        <Box style={{ alignItems: "center", gap: t.space.gapS }}>
          <Label size={t.type.header} style={{ flexGrow: 1, flexShrink: 1, wrap: true }}>{weather?.label ?? "None"}</Label>
          {weather ? <Action onClick={() => onChange(undefined)}>Remove</Action> : null}
        </Box>
      </Field>
      <Box style={{ alignItems: "center", gap: t.space.gapS }}>
        <Label size={t.type.header} color={t.color.text.secondary}>Temperature</Label>
        {(["C", "F"] as const).map((option) => (
          <Action key={option} active={unit === option} onClick={() => {
            setUnit(option);
            if (weather && weather.unit !== option) onChange({ ...weather, unit: option });
          }}>{`°${option}`}</Action>
        ))}
      </Box>
      <Label size={t.type.attribution} color={t.color.text.quiet}>Location data by GeoNames via Open-Meteo</Label>
    </>
  );
}

function PetPicker({ value, onChange }: { value: AvatarChoice; onChange: (value: AvatarChoice) => void }) {
  const t = useTokens();
  return (
    <Field label="Pet">
      <Box style={{ gap: t.space.gapS, flexWrap: "wrap", flexShrink: 0 }}>
        {AVATAR_CHOICES.map((choice) => (
          <Action key={choice} active={value === choice} onClick={() => onChange(choice)}>{AVATAR_LABELS[choice]}</Action>
        ))}
      </Box>
      {value === "none"
        ? <Label size={t.type.attribution} color={t.color.text.quiet}>No pet. The profile uses the full width.</Label>
        : <PixelArt bitmap={drawPet(value)} scale={t.space.artPixel} />}
    </Field>
  );
}

const PROFILE_FIELDS = [["name", "Display name"], ["handle", "Handle"], ["badge", "Badge"]] as const;

export function SettingsPopover({ settings, keys, initialSection, onClose, onSaved, onClickOutside, top, left, width, maxHeight }: {
  settings: Settings; keys: SettingsKeys; initialSection: Section; onClose: () => void;
  onSaved: (patch: SettingsPatch) => void; onClickOutside: (event: ClickEvent) => void;
  top: number; left: number; width: number; maxHeight: number;
}) {
  const t = useTokens();
  const [section, setSection] = useState<Section>(initialSection);
  const [initial, setInitial] = useState<HumConfig | null>(null);
  const [patch, setPatch] = useState<SettingsPatch>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const profileInputs = useRef<(NodeHandle | null)[]>([]);
  const profileFocus = useRef(0);

  useEffect(() => {
    let active = true;
    settings.load().then(
      (config) => { if (active) setInitial(config); },
      () => { if (active) setError("Couldn’t read config.json. Check the file and reopen Settings."); },
    );
    return () => { active = false; };
  }, [settings]);

  const profile = "profile" in patch ? patch.profile : initial?.profile;
  const weather = "weather" in patch ? patch.weather : initial?.weather;
  const hasCalendar = !!initial?.agenda && !("agenda" in patch);
  const calendar = patch.agenda?.icsUrl ?? "";
  const canSave = !!initial && Object.keys(patch).length > 0 && !busy;

  function edit<K extends keyof SettingsPatch>(key: K, value: SettingsPatch[K]) {
    setPatch((previous) => ({ ...previous, [key]: value }));
    setError("");
  }

  function close() {
    if (!keys.saving) onClose();
  }

  async function save() {
    if (!canSave || keys.saving) return;
    const url = calendar.trim();
    if (patch.agenda && !validCalendarUrl(url)) {
      setSection("Agenda");
      setError("Enter an HTTP, HTTPS, or webcal calendar feed URL.");
      return;
    }
    const next = { ...patch };
    if ("agenda" in next) next.agenda = url ? { icsUrl: url } : undefined;
    keys.saving = true;
    setBusy(true);
    setError("");
    try {
      await settings.save(next);
    } catch {
      setError("Couldn’t save settings. Check config.json and try again.");
      return;
    } finally {
      keys.saving = false;
      setBusy(false);
    }
    onSaved(next);
  }

  useEffect(() => {
    const handle: NonNullable<SettingsKeys["current"]> = (event) => {
      const key = event.key.toLowerCase();
      if (key === "escape") {
        close();
        return true;
      }
      if (keys.saving) return true;
      if (event.mods.alt) return;
      if (!event.mods.ctrl && !event.mods.super) {
        if (key === "tab" && section === "Profile" && initial) {
          const step = event.mods.shift ? -1 : 1;
          const count = PROFILE_FIELDS.length;
          profileFocus.current = (profileFocus.current + step + count) % count;
          const input = profileInputs.current[profileFocus.current];
          input?.focus();
          input?.scrollIntoView();
          return true;
        }
        return;
      }
      if (key === "s") {
        void save();
        return true;
      }
      const target = SECTIONS[Number(event.key) - 1];
      if (target && !busy) {
        setSection(target);
        return true;
      }
    };
    keys.current = handle;
    return () => { keys.current = null; };
  });

  return (
    <Box onClickOutside={(event) => { if (!keys.saving) onClickOutside(event); }} style={{
      position: "absolute", inset: { top, left }, width, maxHeight,
      flexDirection: "column", gap: t.space.gapS, padding: t.space.gapM, background: t.color.background,
      border: { width: t.space.hairline, color: t.color.borderStrong },
    }}>
      <Box style={{ justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        <Label size={t.type.header} bold>SETTINGS</Label>
        <Action onClick={close} disabled={busy}>[x]</Action>
      </Box>
      <Rule />
      {initial ? (
        <>
          <Box style={{ gap: t.space.gapS, flexWrap: "wrap", flexShrink: 0 }}>
            {SECTIONS.map((tab) => <Action key={tab} active={section === tab} onClick={() => setSection(tab)} disabled={busy}>{tab}</Action>)}
          </Box>
          <Box key={section} style={{ flexDirection: "column", gap: t.space.gapS, overflow: "scroll", minWidth: 0, flexShrink: 1 }}>
            {section === "Profile" ? (
              <>
                {PROFILE_FIELDS.map(([key, label], index) => (
                  <Field key={key} label={label}>
                    <SettingsInput value={profile?.[key] ?? ""} autoFocus={key === "name"}
                      inputRef={(node) => { profileInputs.current[index] = node; }}
                      onCaret={() => { profileFocus.current = index; }}
                      onChange={(value) => edit("profile", { ...profile, [key]: value } satisfies Partial<Profile>)} />
                  </Field>
                ))}
                <PetPicker value={profile?.avatar ?? DEFAULT_AVATAR}
                  onChange={(avatar) => edit("profile", { ...profile, avatar } satisfies Partial<Profile>)} />
              </>
            ) : section === "Weather" ? (
              <WeatherSettings weather={weather} search={settings.search} onChange={(value) => edit("weather", value)} />
            ) : (
              <Field label="Calendar feed URL (.ics)">
                <SettingsInput value={calendar} autoFocus onChange={(value) => {
                  if (value) edit("agenda", { icsUrl: value });
                  else {
                    setPatch(({ agenda: _agenda, ...other }) => other);
                    setError("");
                  }
                }} />
                <Box style={{ justifyContent: "space-between", alignItems: "center", gap: t.space.gapS }}>
                  <Label size={t.type.attribution} color={t.color.text.secondary} style={{ wrap: true, flexShrink: 1 }}>
                    {hasCalendar ? "Feed configured. Paste a new URL to replace it." : "Paste the calendar subscription URL."}
                  </Label>
                  {hasCalendar ? <Action onClick={() => edit("agenda", undefined)}>Remove</Action> : null}
                </Box>
              </Field>
            )}
          </Box>
          {error ? <Label size={t.type.header} color={t.color.semantic.error} style={{ wrap: true }}>{error}</Label> : null}
          <Rule />
          <Box style={{ justifyContent: "end", gap: t.space.gapS, flexShrink: 0 }}>
            <Action onClick={close} disabled={busy}>Cancel</Action>
            <Action onClick={save} active={canSave} disabled={!canSave}>{busy ? "Saving…" : "Save"}</Action>
          </Box>
        </>
      ) : <Label size={t.type.header} color={error ? t.color.semantic.error : t.color.text.secondary} style={{ wrap: true }}>{error || "Loading settings…"}</Label>}
    </Box>
  );
}
