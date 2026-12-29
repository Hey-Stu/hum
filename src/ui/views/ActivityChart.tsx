import { useMemo, useRef, useState } from "react";
import { Box, useRect, type NodeHandle } from "@zenbu-labs/pixel";
import { SERIES, type Bitmap } from "../../art/bitmap";
import { barChart, barGlow, barLayout } from "../../art/patterns";
import { formatCompact, formatHeaderDate, fromIsoDate } from "../../lib/format";
import { SOURCE_LABELS, SOURCES, type ChartDay, type SourceId, type UsageFilter } from "../../lib/usage";
import { layout, rgb } from "../../theme/tokens";
import { PathLabel } from "../blocks";
import { Label, PixelArt, RasterArt } from "../primitives";
import { useTokens } from "../theme";

function Legend({ sources, day }: { sources: SourceId[]; day: ChartDay | undefined }) {
  const t = useTokens();
  return (
    <Box style={{ gap: t.space.gapM, alignItems: "center", flexShrink: 0 }}>
      {sources.map((source) => {
        const usage = sources.length > 1 ? day?.bySource.find((item) => item.source === source) : undefined;
        return (
          <Box key={source} style={{ gap: t.space.gapXs, alignItems: "center" }}>
            <Box style={{ width: t.space.swatch, height: t.space.swatch, background: t.color.usage[source], flexShrink: 0 }} />
            <Label size={t.type.path} color={t.color.text.secondary}>{SOURCE_LABELS[source]}</Label>
            {usage ? <Label size={t.type.path}>{formatCompact(usage.value)}</Label> : null}
          </Box>
        );
      })}
    </Box>
  );
}

function BarGlow({ bitmap, left, width }: { bitmap: Bitmap; left: number; width: number }) {
  const t = useTokens();
  const scale = t.space.chartPixel;
  const radius = t.space.barGlowRadius;
  const opacity = t.chart.glowOpacity[t.color.mode];
  const glow = useMemo(
    () => barGlow(bitmap, left, width, scale, radius, opacity, SOURCES.map((source) => rgb(t.color.usage[source]))),
    [bitmap, left, width, scale, radius, opacity, t.color.usage],
  );
  if (!glow) return null;
  return <RasterArt raster={glow} style={{ position: "absolute", inset: { left: left * scale - radius, top: glow.top } }} />;
}

export function ActivityChart({ days, lanes, filter, switchable }: {
  days: ChartDay[];
  lanes: SourceId[];
  filter: UsageFilter;
  switchable: boolean;
}) {
  const t = useTokens();
  const chart = useRef<NodeHandle>(null);
  const rect = useRect(chart);
  const [hovered, setHovered] = useState<string | null>(null);
  const day = days.find((item) => item.date === hovered);

  const scale = t.space.chartPixel;
  const gap = Math.max(1, Math.round(t.space.barGap / scale));
  const laneGap = Math.max(1, Math.round(t.space.barLaneGap / scale));
  const laneCount = lanes.length;
  const width = Math.floor((rect?.width ?? 0) / scale);
  const height = Math.floor((rect?.height ?? 0) / scale);
  const geometry = useMemo(
    () => barLayout(width, days.length, gap, laneCount, laneGap),
    [width, days.length, gap, laneCount, laneGap],
  );
  const bitmap = useMemo(() => {
    if (!geometry || height === 0) return null;
    const groups = days.map((item, i) => ({
      bars: item.bySource.map(({ value, source }) => ({ value, ink: SERIES + SOURCES.indexOf(source) })),
      today: i === days.length - 1,
    }));
    return barChart(width, height, groups, geometry, t.chart);
  }, [days, width, height, geometry, t.chart]);

  const scope = switchable ? `${filter} · ` : "";
  const activeIndex = day ? days.indexOf(day) : -1;
  const activeLeft = geometry ? geometry.offset + activeIndex * geometry.pitch : 0;
  const edgePadding = geometry ? (geometry.pitch - geometry.dayWidth) * scale / 2 : 0;

  return (
    <Box style={{ flexDirection: "column", gap: t.space.gapS, flexGrow: 1, flexBasis: 0 }}>
      <Box style={{ justifyContent: "space-between", alignItems: "center", flexShrink: 0, gap: t.space.gapS }}>
        {day ? (
          <Label size={t.type.path} bold style={{ flexShrink: 1, wrap: false, ellipsis: true }}>
            {`${formatHeaderDate(fromIsoDate(day.date))} · ${formatCompact(day.total)} TOKENS`}
          </Label>
        ) : <PathLabel>{`/proc/token_activity [${scope}${layout.chartDays}d]`}</PathLabel>}
        <Legend sources={lanes} day={day} />
      </Box>
      <Box ref={chart} style={{ flexGrow: 1, flexBasis: 0 }}>
        {day && geometry && bitmap ? geometry.barOffsets.map((offset) => (
          <BarGlow key={offset} bitmap={bitmap} left={activeLeft + offset} width={geometry.barWidth} />
        )) : null}
        {bitmap ? <PixelArt bitmap={bitmap} scale={scale} style={{ position: "absolute", inset: { left: 0, top: 0 } }} /> : null}
        {rect && geometry && height > 0 ? days.map(({ date }, i) => {
          // Split the visual gaps between neighbouring dates to keep the targets contiguous.
          const edge = (index: number) => Math.round((geometry.offset + index * geometry.pitch) * scale - edgePadding);
          const left = i === 0 ? 0 : edge(i);
          const right = i === days.length - 1 ? rect.width : edge(i + 1);
          return (
            <Box key={date}
              onMouseEnter={() => setHovered(date)}
              onMouseLeave={() => setHovered((current) => current === date ? null : current)}
              style={{ position: "absolute", inset: { top: 0, bottom: 0, left }, width: right - left }}
            />
          );
        }) : null}
      </Box>
    </Box>
  );
}
