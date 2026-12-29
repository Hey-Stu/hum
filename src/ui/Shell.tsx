// Chrome shared by every view: the centred display frame, the header (title,
// live clock, last sync) and the tab bar.
import { useEffect, useState, useRef, type ReactNode, type RefObject } from "react";
import { Box, useRect, type NodeHandle, type ClickEvent } from "@zenbu-labs/pixel";
import { formatClock, formatHeaderDate } from "../lib/format";
import { VIEWS, VIEW_LABELS, type ViewId } from "../lib/nav";
import type { SettingsPatch } from "../data/config";
import type { Settings } from "../data/settings";
import { SettingsPopover, type SettingsKeys } from "./SettingsPopover";
import { layout } from "../theme/tokens";
import { Label, Rule } from "./primitives";
import { useTokens } from "./theme";

/** Live date and time with seconds. Ticks on each second boundary and only re-renders itself. */
function LiveClock() {
  const t = useTokens();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = setTimeout(tick, 1000 - d.getMilliseconds());
    };
    timer = setTimeout(tick, 1000 - new Date().getMilliseconds());
    return () => clearTimeout(timer);
  }, []);
  return (
    <Box style={{ gap: t.space.gapL }}>
      <Label size={t.type.header} color={t.color.text.secondary} style={{ wrap: false }}>{formatHeaderDate(now)}</Label>
      <Label size={t.type.header} color={t.color.text.secondary} style={{ wrap: false }}>{formatClock(now, true)}</Label>
    </Box>
  );
}

type Popup = "info" | "settings";
type PopupControls = {
  popup: Popup | null;
  onTogglePopup: (popup: Popup) => void;
  onClosePopup: () => void;
};

const SHORTCUTS = [
  ["1 / 2", "Overview / Agenda"],
  ["S", "Cycle usage tools"],
  ["R", "Refresh current view"],
  ["T", "Toggle light / dark"],
  ["I / ?", "Toggle shortcuts"],
  [",", "Open Settings"],
  ["ESC", "Close popup"],
  ["Q / ^C", "Quit Hum"],
] as const;

function HeaderButton({ label, open, onClick, anchor }: {
  label: string; open: boolean; onClick: () => void; anchor: RefObject<NodeHandle>;
}) {
  const t = useTokens();
  return (
    <Box ref={anchor} onClick={onClick} style={{ pointerShape: "pointer", hoverBackground: t.color.track, background: open ? t.color.fillActive : undefined }}>
      <Label size={t.type.header} color={open ? t.color.textOnFill : t.color.text.secondary} style={{ wrap: false }}>{label}</Label>
    </Box>
  );
}

function ShortcutPopover({ onCloseShortcuts, onClickOutside, top, left }: { onCloseShortcuts: () => void; onClickOutside: (event: ClickEvent) => void; top: number; left: number }) {
  const t = useTokens();
  return (
    <Box onClickOutside={onClickOutside} style={{ position: "absolute", inset: { top, left }, width: t.space.shortcutsWidth, flexDirection: "column", gap: t.space.gapM, padding: t.space.gapM, background: t.color.background, border: { width: t.space.hairline, color: t.color.borderStrong } }}>
      <Box style={{ justifyContent: "space-between" }}>
        <Label size={t.type.header} bold>KEYBOARD SHORTCUTS</Label>
        <Box onClick={onCloseShortcuts} style={{ pointerShape: "pointer" }}><Label size={t.type.header} color={t.color.text.secondary}>[x]</Label></Box>
      </Box>
      <Rule />
      {SHORTCUTS.map(([key, description]) => (
        <Box key={key} style={{ gap: t.space.gapM }}>
          <Label size={t.type.header} style={{ width: t.space.shortcutKeyWidth, flexShrink: 0 }}>{key}</Label>
          <Label size={t.type.header} color={t.color.text.secondary}>{description}</Label>
        </Box>
      ))}
      <Label size={t.type.emptyHint} color={t.color.text.quiet}>S: Overview with multiple usage tools.</Label>
    </Box>
  );
}

function Header({ appName, syncedAt, infoAnchor, settingsAnchor, popup, onTogglePopup }: {
  appName: string; syncedAt: Date | null; infoAnchor: RefObject<NodeHandle>; settingsAnchor: RefObject<NodeHandle>;
} & Pick<PopupControls, "popup" | "onTogglePopup">) {
  const t = useTokens();
  return (
    <Box style={{ flexDirection: "column", gap: t.space.gapXs, flexShrink: 0 }}>
      <Box style={{ justifyContent: "space-between", alignItems: "end" }}>
        <Box style={{ gap: t.space.gapL }}>
          <Label size={t.type.header} style={{ wrap: false }}>{`[ ${appName.toUpperCase()} ]`}</Label>
          <LiveClock />
          <Box style={{ gap: t.space.gapS }}>
            <HeaderButton label="[i]" open={popup === "info"} onClick={() => onTogglePopup("info")} anchor={infoAnchor} />
            <HeaderButton label="[Settings]" open={popup === "settings"} onClick={() => onTogglePopup("settings")} anchor={settingsAnchor} />
          </Box>
        </Box>
        <Label size={t.type.header} color={t.color.text.quiet} style={{ wrap: false }}>{syncedAt ? `LAST SYNC ${formatClock(syncedAt)}` : "SYNCING"}</Label>
      </Box>
      <Rule strong />
    </Box>
  );
}

function TabBar({ active }: { active: ViewId }) {
  const t = useTokens();
  return (
    <Box style={{ flexShrink: 0, border: { width: t.space.hairline, color: t.color.borderStrong } }}>
      {VIEWS.map((view, i) => {
        const on = view === active;
        return (
          <Box
            key={view}
            style={{
              flexGrow: 1,
              flexBasis: 0,
              justifyContent: "center",
              padding: { top: t.space.tabPadY, bottom: t.space.tabPadY, left: t.space.gapS, right: t.space.gapS },
              background: on ? t.color.fillActive : undefined,
              border: i > 0 ? { left: [t.space.hairline, t.color.borderStrong] } : undefined,
            }}
          >
            <Label size={t.type.tab} bold color={on ? t.color.textOnFill : t.color.text.secondary}>{`${on ? "> " : ""}${i + 1} ${VIEW_LABELS[view]}`}</Label>
          </Box>
        );
      })}
    </Box>
  );
}

export function Shell(props: {
  appName: string; active: ViewId; syncedAt: Date | null; pane: { width: number; height: number }; children: ReactNode;
  settings: Settings; settingsKeys: SettingsKeys; onSavedSettings: (patch: SettingsPatch) => void;
} & PopupControls) {
  const t = useTokens();
  const infoAnchor = useRef<NodeHandle>(null);
  const settingsAnchor = useRef<NodeHandle>(null);
  const frame = useRef<NodeHandle>(null);
  const infoRect = useRect(infoAnchor);
  const settingsRect = useRect(settingsAnchor);
  const frameRect = useRect(frame);
  const anchor = props.popup === "settings" ? settingsRect : infoRect;
  // The dashboard keeps its design proportions, centred in the pane like a
  // fixed-size desk display; spare space becomes margin.
  const width = Math.min(props.pane.width, Math.round(layout.designWidth * t.unit));
  const height = Math.min(props.pane.height, Math.round(layout.designHeight * t.unit));
  const popupWidth = Math.max(0, Math.min(
    props.popup === "settings" ? t.space.settingsWidth : t.space.shortcutsWidth,
    width - 2 * t.space.pagePad,
  ));
  const top = anchor && frameRect ? anchor.y - frameRect.y + t.space.shortcutsOffset : 0;
  const left = anchor && frameRect
    ? Math.max(t.space.pagePad, Math.min(anchor.x - frameRect.x, width - t.space.pagePad - popupWidth))
    : 0;

  function onClickOutside(event: ClickEvent) {
    // The two header controls handle their own toggles.
    if ([infoRect, settingsRect].some((rect) => rect && event.x >= rect.x && event.x < rect.x + rect.width &&
      event.y >= rect.y && event.y < rect.y + rect.height)) return;
    props.onClosePopup();
  }

  const initialSection = props.active === "usage" ? "Profile" : "Agenda";
  return (
    <Box style={{ width: "100%", height: "100%", justifyContent: "center", alignItems: "center", background: t.color.background }}>
      <Box ref={frame} style={{ flexDirection: "column", width, height, padding: t.space.pagePad, gap: t.space.gapM }}>
        <Header infoAnchor={infoAnchor} settingsAnchor={settingsAnchor} appName={props.appName} syncedAt={props.syncedAt}
          popup={props.popup} onTogglePopup={props.onTogglePopup} />
        <Box style={{ flexDirection: "column", flexGrow: 1, flexShrink: 1, gap: t.space.gapM, overflow: "hidden" }}>{props.children}</Box>
        <TabBar active={props.active} />
        {props.popup === "info" && anchor && frameRect ? (
          <ShortcutPopover onCloseShortcuts={props.onClosePopup} onClickOutside={onClickOutside} top={top} left={left} />
        ) : null}
        {props.popup === "settings" && anchor && frameRect ? (
          <SettingsPopover settings={props.settings} keys={props.settingsKeys} initialSection={initialSection}
            onClose={props.onClosePopup} onSaved={props.onSavedSettings} onClickOutside={onClickOutside} top={top} left={left}
            width={popupWidth} maxHeight={Math.max(0, height - top - t.space.pagePad)} />
        ) : null}
      </Box>
    </Box>
  );
}
