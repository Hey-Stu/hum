// Bitmaps for dividers and the activity chart. Pure functions.
import type { Rgb } from "../theme/tokens";
import { CLEAR, MID, PAPER, RULE, SERIES, createBitmap, dither, set, type Bitmap, type Raster } from "./bitmap";

/** Dashed line, horizontal or vertical, one art-pixel thick. */
export function dashedLine(length: number, dash: number, gap: number, vertical: boolean): Bitmap {
  const b = vertical ? createBitmap(1, length) : createBitmap(length, 1);
  for (let i = 0; i < length; i++) {
    if (i % (dash + gap) < dash) set(b, vertical ? 0 : i, vertical ? i : 0, RULE);
  }
  return b;
}

export interface ChartBar {
  value: number;
  /** Palette index of the source colour. */
  ink: number;
}

export interface ChartGroup {
  /** One bar per shown source, in lane order. A zero leaves that lane empty. */
  bars: ChartBar[];
  today: boolean;
}

export interface ChartLook {
  minBarFraction: number;
  minPairedBarHeight: number;
  toneOldest: number;
  toneNewest: number;
  ceilingGap: number;
  ceilingDotStep: number;
}

/** Shared geometry for the artwork, hover targets and per-bar glows. */
export function barLayout(width: number, days: number, dayGap: number, lanes: number, laneGap: number) {
  const minimumWidth = days * lanes;
  if (days === 0 || lanes === 0 || width < minimumWidth) return null;
  const spacing = days > 1 ? Math.min(dayGap, Math.floor((width - minimumWidth) / (days - 1))) : 0;
  const dayWidth = Math.floor((width - spacing * (days - 1)) / days);
  const gutter = lanes > 1 ? Math.min(laneGap, Math.floor((dayWidth - lanes) / (lanes - 1))) : 0;
  const barWidth = Math.floor((dayWidth - gutter * (lanes - 1)) / lanes);
  const groupOffset = Math.floor((dayWidth - barWidth * lanes - gutter * (lanes - 1)) / 2);
  const barOffsets = Array.from({ length: lanes }, (_, i) => groupOffset + i * (barWidth + gutter));
  const pitch = dayWidth + spacing;
  const offset = Math.floor((width - pitch * days + spacing) / 2);
  return { barWidth, barOffsets, dayWidth, pitch, offset };
}

/** A common scale for all visible bars, with solid fills for today and a dotted peak guide. */
export function barChart(
  width: number, height: number, groups: ChartGroup[], geometry: NonNullable<ReturnType<typeof barLayout>>, look: ChartLook,
): Bitmap {
  const bitmap = createBitmap(width, height, CLEAR);
  const { barWidth, barOffsets, pitch, offset } = geometry;
  const max = Math.max(1, ...groups.flatMap(({ bars }) => bars.map(({ value }) => value)));
  const usable = Math.max(0, height - look.ceilingGap);
  // A small floor preserves the presence of very low usage at terminal resolution.
  const minimum = barOffsets.length > 1
    ? Math.min(usable, look.minPairedBarHeight)
    : Math.min(usable, Math.max(1, Math.round(usable * look.minBarFraction)));

  for (let x = 0; x < width; x += look.ceilingDotStep) set(bitmap, x, 0, MID);

  groups.forEach(({ bars, today }, i) => {
    const tone = look.toneOldest + (look.toneNewest - look.toneOldest) * (i / Math.max(1, groups.length - 1));
    bars.forEach(({ value, ink }, lane) => {
      if (value <= 0) return;
      const left = offset + i * pitch + barOffsets[lane];
      const right = left + barWidth - 1;
      const top = height - Math.max(minimum, Math.round((value / max) * usable));
      for (let y = top; y < height; y++) {
        for (let x = left; x <= right; x++) {
          const edge = x === left || x === right || y === top;
          set(bitmap, x, y, today || edge || dither(x, y, tone) ? ink : PAPER);
        }
      }
    });
  });
  return bitmap;
}

/** A soft halo around the drawn bar, tinted by its source colour. */
export function barGlow(
  chart: Bitmap, left: number, barWidth: number, scale: number, radius: number, opacity: number, colors: readonly Rgb[],
): (Raster & { top: number }) | null {
  // The chart always paints the left edge of each visible bar in its series colour.
  const inkAt = (row: number) => chart.data[row * chart.width + left];
  let first = 0;
  while (first < chart.height && inkAt(first) < SERIES) first++;
  const color = colors[inkAt(first) - SERIES];
  if (!color) return null;

  const bodyWidth = barWidth * scale;
  const bodyHeight = (chart.height - first) * scale;
  const width = bodyWidth + 2 * radius;
  const height = bodyHeight + 2 * radius;
  const rgba = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const bodyY = y - radius;
    const dy = Math.max(-bodyY, bodyY - bodyHeight + 1, 0);
    for (let x = 0; x < width; x++) {
      const bodyX = x - radius;
      const dx = Math.max(-bodyX, bodyX - bodyWidth + 1, 0);
      const distance = Math.hypot(dx, dy);
      if (distance === 0 || distance >= radius) continue;
      const offset = (y * width + x) * 4;
      rgba.set(color, offset);
      rgba[offset + 3] = Math.round(255 * opacity * (1 - distance / radius) ** 2);
    }
  }
  return { rgba, width, height, top: first * scale - radius };
}
