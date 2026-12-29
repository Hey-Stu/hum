import { useMemo } from "react";
import { Box } from "@zenbu-labs/pixel";
import { drawEmptyCalendar } from "../../art/weatherIcons";
import { ALL_DAY_LABEL, buildAgenda, formatEventTime, type AgendaEvent, type AgendaSnapshot, type TodayItem, type UpcomingDay } from "../../lib/agenda";
import { formatClock, formatHeaderDate, formatLongDate, fromIsoDate } from "../../lib/format";
import { layout } from "../../theme/tokens";
import { PathLabel, Tag } from "../blocks";
import { DashedRule, Label, PixelArt, Rule } from "../primitives";
import { useTokens } from "../theme";

const STATUS_TAG: Partial<Record<TodayItem["status"], { text: string; filled: boolean }>> = {
  now: { text: "NOW", filled: true },
  next: { text: "NEXT", filled: false },
};

const oneLine = { wrap: false, ellipsis: true } as const;

function EventRow({ item }: { item: TodayItem }) {
  const t = useTokens();
  const past = item.status === "past";
  const tag = STATUS_TAG[item.status];
  const { event } = item;
  return (
    <Box style={{ alignItems: "center", gap: t.space.gapM, flexShrink: 0 }}>
      <Box style={{ width: t.space.statusWidth, flexShrink: 0, alignItems: "center" }}>{tag ? <Tag size={t.type.status} filled={tag.filled}>{tag.text}</Tag> : null}</Box>
      <Box style={{ width: t.space.timeWidth, flexShrink: 0, alignItems: "center" }}>
        <Label size={t.type.eventTime} color={past ? t.color.text.quiet : t.color.text.secondary} style={oneLine}>{formatEventTime(event)}</Label>
      </Box>
      <Box style={{ flexGrow: 1, flexShrink: 1, gap: t.space.gapM, alignItems: "center" }}>
        <Label size={t.type.eventTitle} color={past ? t.color.text.quiet : t.color.text.primary} style={{ ...oneLine, flexShrink: 1 }}>{event.title}</Label>
        {event.location ? <Label size={t.type.eventMeta} color={t.color.text.quiet} style={oneLine}>{event.location}</Label> : null}
      </Box>
    </Box>
  );
}

function EmptyToday({ next }: { next: AgendaEvent | null }) {
  const t = useTokens();
  const art = useMemo(() => drawEmptyCalendar(t.art.emptyArtGrid), [t.art.emptyArtGrid]);
  return (
    <Box style={{ flexGrow: 1, alignItems: "center", justifyContent: "center", gap: t.space.gapL }}>
      <PixelArt bitmap={art} scale={t.space.emptyArtPixel} />
      <Box style={{ flexDirection: "column", gap: t.space.gapS }}>
        <Label size={t.type.emptyTitle}>NO EVENTS TODAY</Label>
        <Label size={t.type.eventMeta} color={t.color.text.secondary}>
          {next ? `NEXT: ${formatHeaderDate(next.start)} · ${next.allDay ? ALL_DAY_LABEL : formatClock(next.start)} ${next.title}` : "NOTHING SCHEDULED"}
        </Label>
      </Box>
    </Box>
  );
}

function UpcomingColumn({ day, first }: { day: UpcomingDay; first: boolean }) {
  const t = useTokens();
  const shown = day.events.slice(0, layout.upcomingPerDay);
  const more = day.events.length - shown.length;
  return (
    <Box style={{ flexGrow: 1, flexBasis: 0, flexDirection: "column", gap: t.space.gapXs, padding: { top: 0, bottom: 0, left: first ? 0 : t.space.gapM, right: t.space.gapS } }}>
      <Label size={t.type.upcomingDay} bold color={t.color.text.secondary}>{formatHeaderDate(fromIsoDate(day.date))}</Label>
      {shown.map((e) => (
        <Box key={e.id} style={{ gap: t.space.gapS }}>
          <Label size={t.type.upcomingItem} color={t.color.text.quiet}>{e.allDay ? ALL_DAY_LABEL : formatClock(e.start)}</Label>
          <Label size={t.type.upcomingItem} style={{ ...oneLine, flexShrink: 1 }}>{e.title}</Label>
        </Box>
      ))}
      {more > 0 ? <Label size={t.type.upcomingItem} color={t.color.text.quiet}>{`+${more} MORE`}</Label> : null}
    </Box>
  );
}

export function AgendaView({ snapshot }: { snapshot: AgendaSnapshot }) {
  const t = useTokens();
  const now = snapshot.syncedAt;
  const view = useMemo(() => buildAgenda(snapshot.events, now, layout.upcomingDays), [snapshot, now]);
  const next = view.today.find((i) => i.status === "next");
  const summary = view.today.length === 0
    ? "CLEAR DAY"
    : `${view.today.length} EVENT${view.today.length === 1 ? "" : "S"} TODAY${next ? ` · NEXT ${formatClock(next.event.start)}` : ""}`;
  return (
    <>
      <Box style={{ flexDirection: "column", gap: t.space.gapXs, flexShrink: 0 }}>
        <PathLabel>/var/agenda</PathLabel>
        <Box style={{ justifyContent: "space-between", alignItems: "end" }}>
          <Label size={t.type.agendaDate}>{formatLongDate(now)}</Label>
          <Label size={t.type.agendaSummary} color={t.color.text.secondary}>{summary}</Label>
        </Box>
      </Box>
      <Rule />
      {view.today.length === 0 ? (
        <EmptyToday next={view.nextAfterToday} />
      ) : (
        <Box style={{ flexDirection: "column", gap: t.space.rowGap, flexGrow: 1, overflow: "hidden" }}>
          {view.today.map((item) => <EventRow key={item.event.id} item={item} />)}
        </Box>
      )}
      <Rule />
      <Box style={{ flexDirection: "column", gap: t.space.gapS, flexShrink: 0 }}>
        <PathLabel>{`/proc/upcoming [${layout.upcomingDays}d]`}</PathLabel>
        {view.upcoming.length === 0 ? (
          <Label size={t.type.upcomingItem} color={t.color.text.quiet}>NOTHING SCHEDULED</Label>
        ) : (
          <Box style={{ alignItems: "stretch" }}>
            {view.upcoming.flatMap((day, i) => [
              ...(i > 0 ? [<DashedRule key={`d${i}`} vertical />] : []),
              <UpcomingColumn key={day.date} day={day} first={i === 0} />,
            ])}
          </Box>
        )}
      </Box>
    </>
  );
}
