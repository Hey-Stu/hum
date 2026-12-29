// Navigation state: which view is showing. Pure, no engine imports.

export const VIEWS = ["usage", "agenda"] as const;
export type ViewId = (typeof VIEWS)[number];

export const VIEW_LABELS: Record<ViewId, string> = { usage: "OVERVIEW", agenda: "AGENDA" };

/** "1" -> first view, "2" -> second, ... ; anything else -> null. */
export function viewForKey(key: string): ViewId | null {
  if (!/^[1-9]$/.test(key)) return null;
  return VIEWS[Number(key) - 1] ?? null;
}

/** The view after pressing `key`; unchanged for keys that don't select a view. */
export function navigate(current: ViewId, key: string): ViewId {
  return viewForKey(key) ?? current;
}

export const viewIndex = (view: ViewId): number => VIEWS.indexOf(view);
