import type { Providers } from "../providers";
import { mockAgendaProvider } from "./agenda";
import { mockUsageProvider } from "./usage";
import { mockWeatherProvider } from "./weather";

/** Deterministic mock providers (HUM_DATA=mock). */
export const mockProviders: Providers = {
  usage: mockUsageProvider,
  weather: mockWeatherProvider,
  agenda: mockAgendaProvider,
};
