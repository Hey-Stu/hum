import { useMemo, type ReactNode } from "react";
import { Box } from "@zenbu-labs/pixel";
import { drawPet } from "../../art/avatars";
import { isUnavailable, type Loaded } from "../../data/providers";
import type { WeatherSnapshot } from "../../lib/weather";
import { formatCompact } from "../../lib/format";
import { summarize, type UsageFilter, type UsageSnapshot } from "../../lib/usage";
import { layout } from "../../theme/tokens";
import { Cells, EmptyState, Loading, PathLabel, Stat, Tag } from "../blocks";
import { DashedRule, Label, PixelArt, Rule } from "../primitives";
import { useTokens } from "../theme";
import { ActivityChart } from "./ActivityChart";
import { CurrentWeather, WeatherStrip } from "./WeatherStrip";

function Profile({ name, handle, badge, avatar, children }: UsageSnapshot["profile"] & { children: ReactNode }) {
  const t = useTokens();
  return (
    <Box style={{ flexShrink: 0, alignItems: "stretch", gap: t.space.gapL }}>
      <Box style={{ flexDirection: "column", gap: t.space.gapXs, flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
        <PathLabel>/dev/user</PathLabel>
        <Box style={{ flexDirection: "column", justifyContent: "center", gap: t.space.gapM, flexGrow: 1 }}>
          <Label size={t.type.name} style={{ wrap: false, ellipsis: true }}>{name}</Label>
          <Label size={t.type.handle} color={t.color.text.secondary} style={{ wrap: false, ellipsis: true }}>{handle}</Label>
          {badge ? (
            <Box style={{ flexDirection: "row" }}>
              <Tag size={t.type.badge}>{badge.toUpperCase()}</Tag>
            </Box>
          ) : null}
        </Box>
      </Box>
      <DashedRule vertical />
      {avatar === "none" ? null : (
        <>
          <Box style={{ flexDirection: "column", justifyContent: "end", flexShrink: 0 }}>
            <PixelArt bitmap={drawPet(avatar)} scale={t.space.profileArtPixel} />
          </Box>
          <DashedRule vertical />
        </>
      )}
      {children}
    </Box>
  );
}

function UsageStats({ snapshot, filter }: { snapshot: UsageSnapshot; filter: UsageFilter }) {
  const t = useTokens();
  const v = useMemo(() => summarize(snapshot, layout.chartDays, filter), [snapshot, filter]);
  return (
    <>
      <Cells>
        {[
          <Stat key="t" label="TODAY" value={formatCompact(v.today)} />,
          <Stat key="l" label="LIFETIME" value={formatCompact(v.lifetime)} />,
          <Stat key="s" label="CURRENT STREAK" value={`${v.currentStreak} ${v.currentStreak === 1 ? "day" : "days"}`} />,
        ]}
      </Cells>
      <Rule />
      <ActivityChart days={v.chart} lanes={v.lanes} filter={v.filter} switchable={snapshot.sources.length > 1} />
      <Rule />
      <Cells>
        {[
          <Label key="p" size={t.type.summary} bold>{`PEAK DAY ${formatCompact(v.peakDay)}`}</Label>,
          <Label key="s" size={t.type.summary} bold>{`LONGEST STREAK ${v.longestStreak}D`}</Label>,
          <Label key="w" size={t.type.summary} bold>{`7D TOTAL ${formatCompact(v.last7)}`}</Label>,
        ]}
      </Cells>
    </>
  );
}

export function UsageView({ snapshot, weather, filter }: {
  snapshot: Loaded<UsageSnapshot> | null;
  weather: Loaded<WeatherSnapshot> | null;
  filter: UsageFilter;
}) {
  const usage = snapshot && !isUnavailable(snapshot) ? snapshot : null;
  const currentWeather = <CurrentWeather weather={weather} />;
  return (
    <>
      {usage ? <Profile {...usage.profile}>{currentWeather}</Profile> : currentWeather}
      <WeatherStrip weather={weather} />
      <Rule />
      {usage ? <UsageStats snapshot={usage} filter={filter} />
        : isUnavailable(snapshot) ? <EmptyState title={snapshot.title} hint={snapshot.hint} />
        : <Loading />}
    </>
  );
}
