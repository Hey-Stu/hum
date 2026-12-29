// Small building blocks shared by the views.
import type { ReactNode } from "react";
import { Box } from "@zenbu-labs/pixel";
import { DashedRule, Label } from "./primitives";
import { useTokens } from "./theme";

/** Equal cells separated by dashed dividers. */
export function Cells({ children, grow }: { children: ReactNode[]; grow?: boolean }) {
  const t = useTokens();
  return (
    <Box style={{ alignItems: "stretch", flexShrink: 0, ...(grow ? { flexGrow: 1, flexShrink: 1 } : {}) }}>
      {children.flatMap((child, i) => [
        ...(i > 0 ? [<DashedRule key={`d${i}`} vertical />] : []),
        <Box key={i} style={{ flexGrow: 1, flexBasis: 0, flexDirection: "column", alignItems: "center", justifyContent: "center", gap: t.space.gapXs, padding: { top: t.space.gapS, bottom: t.space.gapS, left: 0, right: 0 } }}>
          {child}
        </Box>,
      ])}
    </Box>
  );
}

/** Label over a big value. */
export function Stat({ label, value }: { label: string; value: string }) {
  const t = useTokens();
  return (
    <>
      <Label size={t.type.statLabel} color={t.color.text.secondary}>{label}</Label>
      <Label size={t.type.statValue}>{value}</Label>
    </>
  );
}

/** Quiet "/path/like" section label. */
export function PathLabel({ children }: { children: string }) {
  const t = useTokens();
  return <Label size={t.type.path} color={t.color.text.quiet}>{children}</Label>;
}

/** Outlined tag, e.g. BUSINESS or NEXT; `filled` uses the high-contrast fill, e.g. NOW. */
export function Tag({ children, size, filled }: { children: string; size: number; filled?: boolean }) {
  const t = useTokens();
  return (
    <Box
      style={{
        border: { width: t.space.hairline, color: filled ? t.color.fillActive : t.color.borderStrong },
        background: filled ? t.color.fillActive : undefined,
        padding: { top: t.space.statusPadY, bottom: t.space.statusPadY, left: t.space.statusPadX, right: t.space.statusPadX },
      }}
    >
      <Label size={size} bold={filled} color={filled ? t.color.textOnFill : t.color.text.secondary}>{children}</Label>
    </Box>
  );
}

/** A view with nothing to show: not configured, no data yet, or a failed load. */
export function EmptyState({ title, hint, compact = false }: { title: string; hint: string[]; compact?: boolean }) {
  const t = useTokens();
  const alignItems = compact ? "start" : "center";
  return (
    <Box style={{ flexGrow: compact ? 0 : 1, flexDirection: "column", justifyContent: "center", alignItems, gap: compact ? t.space.gapXs : t.space.gapM }}>
      <Label size={compact ? t.type.path : t.type.emptyTitle} bold>{title}</Label>
      <Box style={{ flexDirection: "column", alignItems, gap: t.space.gapXs }}>
        {hint.map((line, i) => (
          <Label key={i} size={t.type.emptyHint} color={t.color.text.secondary} style={{ wrap: false, ellipsis: true }}>{line}</Label>
        ))}
      </Box>
    </Box>
  );
}

export function Loading() {
  const t = useTokens();
  return (
    <Box style={{ flexGrow: 1, justifyContent: "center", alignItems: "center" }}>
      <Label size={t.type.loading} color={t.color.text.quiet}>LOADING</Label>
    </Box>
  );
}
