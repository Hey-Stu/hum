import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { useMemo, useRef, type ReactNode } from "react";
import { Box, Image, Text, useRect, type NodeHandle, type Style } from "@zenbu-labs/pixel";
import { ACCENT, ACCENT_STRONG, INK, MID, PAPER, RULE, SERIES, toRgba, type Bitmap, type Raster } from "../art/bitmap";
import { SOURCES } from "../lib/usage";
import { encodePng } from "../art/png";
import { dashedLine } from "../art/patterns";
import { rgb, type Rgb, type Tokens } from "../theme/tokens";
import { log } from "../log";
import { useTokens } from "./theme";

const ART_DIR = path.join(os.tmpdir(), "hum-art");

function artPalette(c: Tokens["color"]): Record<number, Rgb> {
  return {
    [INK]: rgb(c.art.ink),
    [MID]: rgb(c.art.mid),
    [PAPER]: rgb(c.art.paper),
    [RULE]: rgb(c.border),
    [ACCENT]: rgb(c.art.accent),
    [ACCENT_STRONG]: rgb(c.art.accentStrong),
    ...Object.fromEntries(SOURCES.map((s, i) => [SERIES + i, rgb(c.art.usage[s])])),
  };
}

/** Writes a raster to a content-addressed PNG and returns its path. */
function rasterFile({ rgba, width, height }: Raster): string {
  const png = encodePng(rgba, width, height);
  const file = path.join(ART_DIR, `${crypto.createHash("sha1").update(png).digest("hex")}.png`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(ART_DIR, { recursive: true });
    fs.writeFileSync(file, png);
    log("art", path.basename(file), `${width}x${height}`);
  }
  return file;
}

/** Pixel art drawn with crisp, integer-scaled pixels. */
export function PixelArt({ bitmap, scale, style }: { bitmap: Bitmap; scale: number; style?: Style }) {
  const t = useTokens();
  const src = useMemo(() => rasterFile(toRgba(bitmap, scale, artPalette(t.color))), [bitmap, scale, t]);
  return <Image src={src} style={{ width: bitmap.width * scale, height: bitmap.height * scale, flexShrink: 0, ...style }} />;
}

export function RasterArt({ raster, style }: { raster: Raster; style?: Style }) {
  const src = useMemo(() => rasterFile(raster), [raster]);
  return <Image src={src} style={{ width: raster.width, height: raster.height, flexShrink: 0, ...style }} />;
}

/** A box that fills its slot and draws art sized to the space it was given. */
export function Measured({ style, draw }: { style?: Style; draw: (artW: number, artH: number) => Bitmap }) {
  const t = useTokens();
  const ref = useRef<NodeHandle>(null);
  const rect = useRect(ref);
  const s = t.space.artPixel;
  const w = rect ? Math.floor(rect.width / s) : 0;
  const h = rect ? Math.floor(rect.height / s) : 0;
  const bitmap = useMemo(() => (w > 0 && h > 0 ? draw(w, h) : null), [w, h, draw]);
  return (
    <Box ref={ref} style={style}>
      {bitmap ? <PixelArt bitmap={bitmap} scale={s} style={{ position: "absolute", inset: { left: 0, top: 0 } }} /> : null}
    </Box>
  );
}

export function Rule({ strong }: { strong?: boolean }) {
  const t = useTokens();
  return <Box style={{ height: t.space.hairline, background: strong ? t.color.borderStrong : t.color.border, flexShrink: 0 }} />;
}

export function DashedRule({ vertical }: { vertical?: boolean }) {
  const t = useTokens();
  const s = t.space.artPixel;
  const dash = Math.max(1, Math.round(t.space.dash / s));
  const gap = Math.max(1, Math.round(t.space.dashGap / s));
  const draw = useMemo(() => (w: number, h: number) => dashedLine(vertical ? h : w, dash, gap, !!vertical), [vertical, dash, gap]);
  return <Measured draw={draw} style={vertical ? { width: s, flexShrink: 0 } : { height: s, flexShrink: 0 }} />;
}

export function Label({ children, size, bold, color, style }: { children: ReactNode; size: number; bold?: boolean; color?: string; style?: Style }) {
  const t = useTokens();
  return (
    <Text
      style={{
        fontFamily: [...t.font.body],
        fontSize: size,
        fontWeight: bold ? t.font.weightBold : t.font.weightRegular,
        color: color ?? t.color.text.primary,
        selectable: false,
        ...style,
      }}
    >
      {children as string}
    </Text>
  );
}
