// Mock agenda, served through AgendaProvider. Today's events are placed
// relative to `now` so there is always a past, a current and a next event.
// HUM_AGENDA=empty returns no events today, to show the empty state.
import type { AgendaProvider } from "../providers";
import type { AgendaEvent, AgendaSnapshot } from "../../lib/agenda";

const MIN = 60_000;

/** Rounds down to the quarter hour so times look like real meetings. */
const quarter = (t: number) => Math.floor(t / (15 * MIN)) * 15 * MIN;

function at(base: Date, dayOffset: number, hour: number, minute: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, minute);
}

export function loadAgenda(now: Date, empty = false): AgendaSnapshot {
  const q = quarter(now.getTime());
  const rel = (startMin: number, lengthMin: number) => ({ start: new Date(q + startMin * MIN), end: new Date(q + (startMin + lengthMin) * MIN) });
  const today: AgendaEvent[] = empty
    ? []
    : [
        { id: "t1", title: "Team standup", location: "Zoom", ...rel(-180, 15) },
        { id: "t2", title: "Inbox and planning", ...rel(-120, 45) },
        { id: "t3", title: "Design review: Hum dashboard", location: "Room 4B", ...rel(-15, 60) },
        { id: "t4", title: "1:1 with Alex", location: "Cafe", ...rel(75, 30) },
        { id: "t5", title: "Focus time", ...rel(150, 90) },
      ];
  const upcoming: AgendaEvent[] = [
    { id: "u1", title: "Sprint planning", location: "Zoom", start: at(now, 1, 9, 30), end: at(now, 1, 10, 30) },
    { id: "u2", title: "Lunch with Sam", start: at(now, 1, 12, 0), end: at(now, 1, 13, 0) },
    { id: "u3", title: "Dentist", location: "Market St", start: at(now, 2, 8, 0), end: at(now, 2, 8, 45) },
    { id: "u4", title: "Product demo", location: "Room 2A", start: at(now, 3, 14, 0), end: at(now, 3, 15, 0) },
    { id: "u5", title: "Retro", start: at(now, 3, 16, 0), end: at(now, 3, 16, 30) },
    { id: "u6", title: "Team dinner", start: at(now, 3, 18, 30), end: at(now, 3, 20, 30) },
  ];
  return { events: [...today, ...upcoming], syncedAt: now };
}

export const mockAgendaProvider: AgendaProvider = {
  load: async (now) => loadAgenda(now, process.env.HUM_AGENDA === "empty"),
};
