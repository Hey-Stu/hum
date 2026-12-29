import { useEffect, useMemo, useRef, useState } from "react";
import { Box } from "@zenbu-labs/pixel";
import { systemPreferences } from "@zenbu-labs/pixel/electron";
import { drawWeatherSprite } from "../../art/weatherIcons";
import { isUnavailable, type Loaded } from "../../data/providers";
import { formatWeekday, fromIsoDate } from "../../lib/format";
import { CONDITION_LABELS, formatTemp, type TempUnit, type WeatherDay, type WeatherSnapshot } from "../../lib/weather";
import { layout, weatherHover } from "../../theme/tokens";
import { EmptyState, PathLabel } from "../blocks";
import { Label, PixelArt, Rule } from "../primitives";
import { useTokens } from "../theme";

function WeatherIcon({ condition, small = false }: { condition: WeatherDay["condition"]; small?: boolean }) {
  const t = useTokens();
  const sprite = useMemo(
    () => drawWeatherSprite(condition, t.art.weatherIconGrid, weatherHover.frameCount),
    [condition, t.art.weatherIconGrid],
  );
  const scale = small ? t.space.forecastIconPixel : t.space.weatherIconPixel;
  const size = t.art.weatherIconGrid * scale;
  const [frame, setFrame] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>();
  useEffect(() => () => clearInterval(timer.current), []);

  function stopTimer() {
    clearInterval(timer.current);
    timer.current = undefined;
  }

  function animate() {
    if (timer.current !== undefined || systemPreferences.getAnimationSettings().prefersReducedMotion) return;
    setFrame(1);
    timer.current = setInterval(() => {
      setFrame((current) => (current + 1) % weatherHover.frameCount);
    }, weatherHover.frameMs);
  }

  function reset() {
    stopTimer();
    setFrame(0);
  }

  return (
    <Box onMouseEnter={animate} onMouseLeave={reset} style={{ width: size, height: size, overflow: "hidden", flexShrink: 0 }}>
      <PixelArt bitmap={sprite} scale={scale} style={{ position: "absolute", inset: { left: -frame * size, top: 0 } }} />
    </Box>
  );
}

function Temperatures({ high, low, unit, labeled = false }: {
  high: number; low: number; unit: TempUnit; labeled?: boolean;
}) {
  const t = useTokens();
  return (
    <Box style={{ gap: t.space.gapS }}>
      <Label size={t.type.path} style={{ flexShrink: 0 }}>{(labeled ? "H " : "") + formatTemp(high, unit)}</Label>
      <Label size={t.type.path} color={t.color.text.secondary} style={{ flexShrink: 0 }}>{(labeled ? "L " : "") + formatTemp(low, unit)}</Label>
    </Box>
  );
}

function CurrentConditions({ weather }: { weather: WeatherSnapshot }) {
  const t = useTokens();
  return (
    <Box style={{ alignItems: "center", gap: t.space.gapM, flexShrink: 1 }}>
      <WeatherIcon condition={weather.current.condition} />
      <Label size={t.type.weatherTemp} style={{ flexShrink: 0 }}>{formatTemp(weather.current.temp, weather.unit)}</Label>
      <Box style={{ flexDirection: "column", gap: t.space.gapXs, flexShrink: 1 }}>
        <Label size={t.type.path} style={{ wrap: false, ellipsis: true }}>{weather.location}</Label>
        <Label size={t.type.path} color={t.color.text.secondary} style={{ wrap: false, ellipsis: true }}>
          {CONDITION_LABELS[weather.current.condition]}
        </Label>
        <Temperatures {...weather.today} unit={weather.unit} labeled />
      </Box>
    </Box>
  );
}

export function CurrentWeather({ weather }: { weather: Loaded<WeatherSnapshot> | null }) {
  const t = useTokens();
  return (
    <Box style={{ width: t.space.weatherCurrentWidth, flexShrink: 0, flexDirection: "column", justifyContent: "center", gap: t.space.gapS }}>
      {weather === null ? <PathLabel>LOADING WEATHER</PathLabel>
        : isUnavailable(weather) ? <EmptyState title={weather.title} hint={weather.hint} compact />
        : (
          <>
            <Box style={{ flexDirection: "column", justifyContent: "center", flexGrow: 1 }}>
              <CurrentConditions weather={weather} />
            </Box>
            {weather.attribution ? (
              <Label size={t.type.attribution} color={t.color.text.quiet}>{weather.attribution}</Label>
            ) : null}
          </>
        )}
    </Box>
  );
}

function ForecastDay({ day, unit }: { day: WeatherDay; unit: TempUnit }) {
  const t = useTokens();
  return (
    <Box style={{ alignItems: "center", justifyContent: "center", gap: t.space.gapM, flexGrow: 1, flexBasis: 0 }}>
      <WeatherIcon condition={day.condition} small />
      <Box style={{ flexDirection: "column", gap: t.space.gapXs }}>
        <Label size={t.type.path} color={t.color.text.secondary}>{formatWeekday(fromIsoDate(day.date))}</Label>
        <Temperatures high={day.high} low={day.low} unit={unit} />
      </Box>
    </Box>
  );
}

export function WeatherStrip({ weather }: { weather: Loaded<WeatherSnapshot> | null }) {
  const t = useTokens();
  if (weather === null || isUnavailable(weather)) return null;
  const days = weather.forecast.slice(1, layout.forecastDays);
  if (days.length === 0) return null;
  return (
    <>
      <Rule />
      <Box style={{ alignItems: "center", gap: t.space.gapS, flexShrink: 0 }}>
        {days.map((day) => <ForecastDay key={day.date} day={day} unit={weather.unit} />)}
      </Box>
    </>
  );
}
