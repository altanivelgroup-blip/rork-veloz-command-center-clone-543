import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CITIES, STATUS_META, type Shipment } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";
import { CORRIDOR_COLOR, CORRIDOR_LABEL_TYPE, type CorridorEvent } from "@/lib/corridors";
import { cn } from "@/lib/utils";
import { opsDebug } from "@/lib/opsDebug";

/**
 * Real geographic coordinates [lat, lng] for the cities used by the
 * dashboard. These project onto the Leaflet tile layer so routes and
 * shipment markers land on real geography.
 */
const CITY_COORDS: Record<string, [number, number]> = {
  LAX: [34.0522, -118.2437],
  LAS: [36.1699, -115.1398],
  PHX: [33.4484, -112.074],
  SEA: [47.6062, -122.3321],
  DEN: [39.7392, -104.9903],
  DAL: [32.7767, -96.797],
  CHI: [41.8781, -87.6298],
  ATL: [33.749, -84.388],
  MIA: [25.7617, -80.1918],
  NYC: [40.7128, -74.006],
  SLC: [40.7608, -111.891],
  HOU: [29.7604, -95.3698],
};

interface WeatherCell {
  id: string;
  lat: number;
  lng: number;
  radiusKm: number;
  kind: "storm" | "snow" | "rain";
  label: string;
}

/** Weather radar cells positioned over real geography. */
const WEATHER_CELLS: WeatherCell[] = [
  { id: "w1", lat: 40.5, lng: -106.0, radiusKm: 380, kind: "snow", label: "Snow · Rockies" },
  { id: "w2", lat: 33.8, lng: -97.5, radiusKm: 420, kind: "storm", label: "Severe · N. TX" },
  { id: "w3", lat: 39.5, lng: -84.0, radiusKm: 320, kind: "rain", label: "Rain · Ohio Valley" },
  { id: "w4", lat: 27.2, lng: -81.0, radiusKm: 260, kind: "storm", label: "Tropical · SE FL" },
];

const WEATHER_COLOR: Record<WeatherCell["kind"], string> = {
  storm: "hsl(272 85% 65%)",
  snow: "hsl(195 90% 78%)",
  rain: "hsl(210 90% 65%)",
};

interface UsaMapProps {
  onSelect?: (s: Shipment) => void;
}

interface ProjectedPoint {
  x: number;
  y: number;
}

/** Curved quadratic bezier control point for a route. */
function controlPoint(a: ProjectedPoint, b: ProjectedPoint): ProjectedPoint {
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2 - Math.abs(b.x - a.x) * 0.18 - 18;
  return { x: cx, y: cy };
}

/**
 * Inner component rendered as a child of MapContainer so it can access the
 * Leaflet map instance, listen for move/zoom events, and project lat/lng to
 * container pixels. All routes, markers, weather radar, and HUD overlays
 * live inside a single absolute SVG so dashed paths, glows, and pulses
 * render predictably on top of the tile layer.
 */
function MapOverlays({
  onSelect,
  hoverRoute,
  setHoverRoute,
  tick,
  hoverCorridor,
  setHoverCorridor,
  layers,
}: {
  onSelect: (s: Shipment) => void;
  hoverRoute: string | null;
  setHoverRoute: (id: string | null) => void;
  tick: number;
  hoverCorridor: string | null;
  setHoverCorridor: (id: string | null) => void;
  layers: { traffic: boolean; weather: boolean; corridors: boolean; drivers: boolean; heatmap: boolean };
}) {
  const map = useMap();
  const {
    shipments,
    selectedShipmentId,
    focusedRoute,
    corridorEvents,
    focusedCorridorId,
    focusCorridor,
    corridorsByShipment,
  } = useOps();
  const [, force] = useState(0);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  useMapEvents({
    move: () => force((v) => v + 1),
    zoom: () => force((v) => v + 1),
    resize: () => force((v) => v + 1),
  });

  useEffect(() => {
    const size = map.getSize();
    sizeRef.current = { w: size.x, h: size.y };
    force((v) => v + 1);
  }, [map]);

  const project = (lat: number, lng: number): ProjectedPoint => {
    const p = map.latLngToContainerPoint(L.latLng(lat, lng));
    return { x: p.x, y: p.y };
  };

  const { w, h } = (() => {
    const size = map.getSize();
    return { w: Math.max(1, size.x), h: Math.max(1, size.y) };
  })();

  const routes = useMemo(() => {
    return shipments.flatMap((s) => {
      const aLL = CITY_COORDS[s.origin];
      const bLL = CITY_COORDS[s.destination];
      if (!aLL || !bLL) return [];
      const a = project(aLL[0], aLL[1]);
      const b = project(bLL[0], bLL[1]);
      const c = controlPoint(a, b);
      return [{ s, a, b, c }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipments, w, h, tick]);

  const corridor = useMemo(() => {
    if (!focusedRoute || focusedRoute.shipmentId) return null;
    if (focusedRoute.origin === focusedRoute.destination) return null;
    const aLL = CITY_COORDS[focusedRoute.origin as string];
    const bLL = CITY_COORDS[focusedRoute.destination as string];
    if (!aLL || !bLL) return null;
    const a = project(aLL[0], aLL[1]);
    const b = project(bLL[0], bLL[1]);
    const c = controlPoint(a, b);
    return { a, b, c };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedRoute, w, h]);

  const weather = useMemo(() => {
    return WEATHER_CELLS.map((wc) => {
      const center = project(wc.lat, wc.lng);
      // Compute pixel radius from km by projecting a second point.
      const east = project(wc.lat, wc.lng + wc.radiusKm / 88);
      const radius = Math.max(20, Math.abs(east.x - center.x));
      return { ...wc, center, radius };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h]);

  const corridors = useMemo(() => {
    return corridorEvents.map((c) => {
      const pts = c.waypoints.map(([la, ln]) => project(la, ln));
      // Build a smoothed path using quadratic curves between midpoints.
      let d = "";
      if (pts.length === 1) {
        d = `M${pts[0].x},${pts[0].y}`;
      } else if (pts.length === 2) {
        d = `M${pts[0].x},${pts[0].y} L${pts[1].x},${pts[1].y}`;
      } else {
        d = `M${pts[0].x},${pts[0].y}`;
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i + 1].x) / 2;
          const my = (pts[i].y + pts[i + 1].y) / 2;
          d += ` Q${pts[i].x},${pts[i].y} ${mx},${my}`;
        }
        d += ` T${pts[pts.length - 1].x},${pts[pts.length - 1].y}`;
      }
      // Label midpoint.
      const mid = pts[Math.floor(pts.length / 2)];
      return { c, pts, d, mid };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corridorEvents, w, h]);

  const cities = useMemo(() => {
    return Object.values(CITIES).flatMap((c) => {
      const ll = CITY_COORDS[c.id];
      if (!ll) return [];
      const p = project(ll[0], ll[1]);
      return [{ ...c, p }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h]);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="absolute inset-0 h-full w-full"
      style={{ pointerEvents: "none", zIndex: 500 }}
    >
      <defs>
        <filter id="map-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="map-soft-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <radialGradient id="weather-grad-storm" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(272 85% 65%)" stopOpacity="0.55" />
          <stop offset="55%" stopColor="hsl(272 85% 65%)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="hsl(272 85% 65%)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="weather-grad-snow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(195 90% 78%)" stopOpacity="0.45" />
          <stop offset="55%" stopColor="hsl(195 90% 78%)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="hsl(195 90% 78%)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="weather-grad-rain" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(210 90% 65%)" stopOpacity="0.5" />
          <stop offset="55%" stopColor="hsl(210 90% 65%)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="hsl(210 90% 65%)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <defs>
        <filter id="corridor-heat" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      {/* Corridor heat bands (operational intelligence layer) */}
      {layers.corridors && corridors.map(({ c, d, mid }) => {
        const color = CORRIDOR_COLOR[c.type];
        const isFocused = focusedCorridorId === c.id;
        const isHover = hoverCorridor === c.id;
        const emphasized = isFocused || isHover;
        const sevWidth =
          c.severity === "critical" ? 44 : c.severity === "warn" ? 34 : 26;
        const breath = 1 + Math.sin((tick + c.id.charCodeAt(2)) / 35) * 0.06;
        const innerOp =
          c.severity === "critical" ? 0.22 : c.severity === "warn" ? 0.16 : 0.11;
        return (
          <g
            key={`corr-${c.id}`}
            style={{ pointerEvents: "auto", cursor: "pointer" }}
            onClick={(e) => {
              e.stopPropagation();
              focusCorridor(isFocused ? null : c.id);
            }}
            onMouseEnter={() => setHoverCorridor(c.id)}
            onMouseLeave={() => setHoverCorridor(hoverCorridor === c.id ? null : hoverCorridor)}
          >
            {/* Outer haze */}
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeOpacity={(emphasized ? 0.22 : 0.13) * breath}
              strokeWidth={sevWidth * 1.55}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "url(#corridor-heat)" }}
            />
            {/* Heat band */}
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeOpacity={(emphasized ? innerOp * 2 : innerOp) * breath}
              strokeWidth={sevWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Inner dashed centerline */}
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeOpacity={emphasized ? 0.95 : 0.6}
              strokeWidth={emphasized ? 1.8 : 1.2}
              strokeDasharray="6 6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-dash"
            />
            {/* Corridor label — only when focused/hovered to reduce clutter */}
            {emphasized && (
              <g pointerEvents="none" transform={`translate(${mid.x}, ${mid.y - 16})`}>
                <rect
                  x={-72}
                  y={-12}
                  width={144}
                  height={22}
                  rx={4}
                  fill="hsl(218 60% 6% / 0.92)"
                  stroke={color}
                  strokeOpacity={0.85}
                />
                <text
                  x={0}
                  y={-1}
                  textAnchor="middle"
                  fill={color}
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                  letterSpacing="0.22em"
                  fontWeight={600}
                >
                  {c.short}
                </text>
                <text
                  x={0}
                  y={8}
                  textAnchor="middle"
                  fill="hsl(210 20% 88%)"
                  fontSize="7"
                  fontFamily="JetBrains Mono, monospace"
                  letterSpacing="0.18em"
                  opacity={0.85}
                >
                  {c.severity.toUpperCase()} · {c.affectedShipmentIds.length} OPS
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Weather radar cells */}
      {layers.weather && weather.map((wc) => {
        const color = WEATHER_COLOR[wc.kind];
        const pulse = 0.85 + Math.sin((tick + wc.center.x) / 40) * 0.15;
        const gradId =
          wc.kind === "storm"
            ? "url(#weather-grad-storm)"
            : wc.kind === "snow"
              ? "url(#weather-grad-snow)"
              : "url(#weather-grad-rain)";
        return (
          <g key={wc.id}>
            <circle
              cx={wc.center.x}
              cy={wc.center.y}
              r={wc.radius * 1.15}
              fill={color}
              opacity={0.08 * pulse}
              style={{ filter: "url(#map-soft-glow)" }}
            />
            <circle cx={wc.center.x} cy={wc.center.y} r={wc.radius} fill={gradId} />
            {[0.78, 0.56, 0.34].map((k, i) => (
              <circle
                key={i}
                cx={wc.center.x}
                cy={wc.center.y}
                r={wc.radius * k}
                fill="none"
                stroke={color}
                strokeOpacity={0.35 - i * 0.08}
                strokeWidth="0.7"
              />
            ))}
            {Array.from({ length: 16 }).map((_, i) => {
              const ang = (i / 16) * Math.PI * 2 + tick / 60;
              const rr = 0.45 + ((i * 37) % 50) / 100;
              const x = wc.center.x + Math.cos(ang) * wc.radius * rr;
              const y = wc.center.y + Math.sin(ang) * wc.radius * rr;
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={wc.kind === "storm" ? 1.6 : 1.2}
                  fill={color}
                  opacity={0.8}
                />
              );
            })}
            <text
              x={wc.center.x}
              y={wc.center.y - wc.radius - 6}
              textAnchor="middle"
              fill={color}
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.16em"
              opacity="0.95"
              style={{ textShadow: "0 0 6px rgba(0,0,0,0.8)" }}
            >
              {wc.label.toUpperCase()}
            </text>
          </g>
        );
      })}

      {/* Risk corridor highlight (when an alert focuses an origin/dest pair) */}
      {corridor && (
        <g>
          <path
            d={`M${corridor.a.x},${corridor.a.y} Q${corridor.c.x},${corridor.c.y} ${corridor.b.x},${corridor.b.y}`}
            fill="none"
            stroke="hsl(272 80% 70%)"
            strokeOpacity="0.5"
            strokeWidth="9"
            strokeLinecap="round"
            style={{ filter: "url(#map-soft-glow)" }}
          />
          <path
            d={`M${corridor.a.x},${corridor.a.y} Q${corridor.c.x},${corridor.c.y} ${corridor.b.x},${corridor.b.y}`}
            fill="none"
            stroke="hsl(272 90% 80%)"
            strokeOpacity="0.9"
            strokeWidth="1.6"
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Routes */}
      {routes.map(({ s, a, b, c }) => {
        const meta = STATUS_META[s.status];
        const isSel = selectedShipmentId === s.id;
        const isHover = hoverRoute === s.id;
        const isDimmed = !!selectedShipmentId && !isSel;
        const emphasized = isSel || isHover;
        const pathD = `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`;
        const shipCorridors = corridorsByShipment[s.id] ?? [];
        const corridorFocused =
          focusedCorridorId &&
          shipCorridors.some((cc) => cc.id === focusedCorridorId);
        const topCorridor = shipCorridors.reduce<CorridorEvent | null>((acc, cc) => {
          if (!acc) return cc;
          const order = { critical: 3, warn: 2, info: 1 } as const;
          return order[cc.severity] > order[acc.severity] ? cc : acc;
        }, null);
        const corridorColor = topCorridor ? CORRIDOR_COLOR[topCorridor.type] : null;
        return (
          <g
            key={s.id}
            style={{
              opacity: emphasized || corridorFocused ? 1 : isDimmed ? 0.3 : 0.9,
              cursor: "pointer",
              pointerEvents: "auto",
            }}
            onClick={() => onSelect(s)}
            onMouseEnter={() => setHoverRoute(s.id)}
            onMouseLeave={() => setHoverRoute(hoverRoute === s.id ? null : hoverRoute)}
          >
            {/* Corridor-affected outer glow (synced to operational events). */}
            {corridorColor && (
              <path
                d={pathD}
                fill="none"
                stroke={corridorColor}
                strokeOpacity={corridorFocused ? 0.55 : 0.28}
                strokeWidth={corridorFocused ? 14 : 10}
                strokeLinecap="round"
                style={{ filter: "url(#map-soft-glow)" }}
              />
            )}
            {emphasized && (
              <path
                d={pathD}
                fill="none"
                stroke={meta.color}
                strokeOpacity="0.4"
                strokeWidth="10"
                strokeLinecap="round"
                style={{ filter: "url(#map-soft-glow)" }}
              />
            )}
            <path
              d={pathD}
              fill="none"
              stroke={meta.color}
              strokeOpacity={emphasized ? 0.5 : 0.28}
              strokeWidth={emphasized ? 4 : 2.2}
              strokeLinecap="round"
            />
            <path
              d={pathD}
              fill="none"
              stroke={meta.color}
              strokeWidth={emphasized ? 2.6 : 1.6}
              strokeLinecap="round"
              className="animate-dash"
              style={{ filter: emphasized ? "url(#map-glow)" : undefined }}
            />
          </g>
        );
      })}

      {/* City labels & nodes */}
      {cities.map((c) => (
        <g key={c.id} style={{ pointerEvents: "none" }}>
          <circle cx={c.p.x} cy={c.p.y} r={6} fill="none" stroke="hsl(195 100% 60% / 0.25)" />
          <circle cx={c.p.x} cy={c.p.y} r={3} fill="hsl(195 100% 70%)" opacity="0.9" />
          <circle cx={c.p.x} cy={c.p.y} r={1.4} fill="#fff" />
          <text
            x={c.p.x + 10}
            y={c.p.y + 4}
            fill="hsl(210 30% 94%)"
            fontSize="10.5"
            fontFamily="Inter, system-ui, sans-serif"
            letterSpacing="0.02em"
            fontWeight={500}
            style={{ textShadow: "0 1px 6px rgba(0,0,0,0.95)" }}
          >
            {c.name}
          </text>
        </g>
      ))}

      {/* Live moving shipment markers */}
      {layers.drivers && routes.map(({ s, a, b, c }) => {
        if (s.status === "awaiting") return null;
        const meta = STATUS_META[s.status];
        const shipCorridors = corridorsByShipment[s.id] ?? [];
        const corridorColor =
          shipCorridors.length > 0 ? CORRIDOR_COLOR[shipCorridors[0].type] : null;
        const baseT = s.status === "delivered" ? 1 : s.progress / 100;
        const wobble =
          s.status === "delivered" ? 0 : Math.sin((tick + s.id.charCodeAt(4)) / 40) * 0.012;
        const t = Math.min(1, Math.max(0, baseT + wobble));
        const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x;
        const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y;
        const isSel = selectedShipmentId === s.id;
        const isAlert = s.status === "emergency" || s.status === "weather";
        const corridorPulse =
          corridorColor && (corridorsByShipment[s.id] ?? []).some(
            (cc) => cc.severity === "critical" || cc.severity === "warn"
          );
        return (
          <g
            key={`m-${s.id}`}
            style={{ cursor: "pointer", pointerEvents: "auto" }}
            onClick={() => onSelect(s)}
          >
            {isAlert && (
              <circle
                cx={x}
                cy={y}
                r="14"
                fill={meta.color}
                opacity="0.18"
                className="animate-pulse-ring"
                style={{ transformOrigin: `${x}px ${y}px` }}
              />
            )}
            {corridorPulse && corridorColor && !isAlert && (
              <circle
                cx={x}
                cy={y}
                r="12"
                fill={corridorColor}
                opacity="0.16"
                className="animate-pulse-ring"
                style={{ transformOrigin: `${x}px ${y}px` }}
              />
            )}
            <circle cx={x} cy={y} r={isSel ? 10 : 8} fill={meta.color} opacity="0.22" />
            <circle
              cx={x}
              cy={y}
              r={isSel ? 5 : 4}
              fill={meta.color}
              style={{ filter: "url(#map-glow)" }}
            />
            <circle cx={x} cy={y} r={1.6} fill="#fff" />
          </g>
        );
      })}

      {/* Hover telemetry preview */}
      {hoverRoute &&
        (() => {
          const r = routes.find((x) => x.s.id === hoverRoute);
          if (!r) return null;
          const meta = STATUS_META[r.s.status];
          const mx = (r.a.x + r.b.x) / 2;
          const my = r.c.y - 6;
          return (
            <g pointerEvents="none">
              <rect
                x={mx - 82}
                y={my - 38}
                width="164"
                height="42"
                rx="6"
                fill="hsl(218 60% 6% / 0.92)"
                stroke={meta.color}
                strokeOpacity="0.55"
              />
              <text
                x={mx}
                y={my - 22}
                textAnchor="middle"
                fill="#fff"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="0.16em"
              >
                {r.s.id}
              </text>
              <text
                x={mx}
                y={my - 8}
                textAnchor="middle"
                fill={meta.color}
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="0.18em"
              >
                {r.s.origin} → {r.s.destination} · {r.s.progress}% · ETA {r.s.etaMinutes}m
              </text>
            </g>
          );
        })()}
    </svg>
  );
}

/**
 * Tactical North America operations map. Uses CartoDB dark base tiles for a
 * realistic geographic substrate (state boundaries, coastlines, road
 * structure) combined with an Esri hillshade overlay for terrain shading,
 * matching the high-end logistics intelligence reference target.
 */
export function UsaMap({ onSelect }: UsaMapProps) {
  const { selectShipment, corridorEvents } = useOps();
  opsDebug.rerender("UsaMap");
  const [hoverRoute, setHoverRoute] = useState<string | null>(null);
  const [hoverCorridor, setHoverCorridor] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [layers, setLayers] = useState({
    traffic: false,
    weather: true,
    corridors: true,
    drivers: true,
    heatmap: false,
  });

  const handleSelect = (s: Shipment) => {
    if (onSelect) onSelect(s);
    else selectShipment(s.id, "map");
  };

  useEffect(() => {
    const id = setInterval(() => setTick((t) => (t + 1) % 1_000_000), 80);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/5 bg-[#05080f]">
      <style>{`
        .veloz-boundary-tiles {
          filter: sepia(1) hue-rotate(170deg) saturate(5) brightness(0.85) drop-shadow(0 0 1px hsl(195 100% 60% / 0.6));
        }
      `}</style>
      <MapContainer
        center={[39.5, -98.35]}
        zoom={4}
        minZoom={3}
        maxZoom={7}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        dragging={true}
        worldCopyJump={false}
        className="absolute inset-0 h-full w-full"
        style={{ background: "#03060c" }}
      >
        {/* Satellite imagery base — terrain shading, mountains, deserts, vegetation */}
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          opacity={0.9}
          attribution="&copy; Esri"
        />
        {/* Reference overlay: state/country boundaries + place labels */}
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
          opacity={0.85}
          attribution=""
          className="veloz-boundary-tiles"
        />
        <MapOverlays
          onSelect={handleSelect}
          hoverRoute={hoverRoute}
          setHoverRoute={setHoverRoute}
          tick={tick}
          hoverCorridor={hoverCorridor}
          setHoverCorridor={setHoverCorridor}
          layers={layers}
        />
      </MapContainer>

      {/* Subtle tactical darkening — lighter than before so satellite reads through */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          zIndex: 440,
          background: "hsl(218 60% 5% / 0.28)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          zIndex: 450,
          background:
            "radial-gradient(95% 70% at 50% 50%, transparent 40%, hsl(218 80% 4% / 0.55) 100%)",
        }}
      />

      {/* Title — top left */}
      <div
        className="pointer-events-none absolute left-4 top-4"
        style={{ zIndex: 600 }}
      >
        <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-cyan-300/90 flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 animate-blink" />
          Live Operations Map
        </div>
        <div className="mt-0.5 text-[11px] text-white/55">North America Overview</div>
      </div>

      {/* Layer toggles — left rail (visual only, reflects current overlays) */}
      <div
        className="absolute left-4 top-[68px] flex flex-col gap-1.5"
        style={{ zIndex: 600 }}
      >
        {[
          { key: "traffic", label: "Traffic" },
          { key: "weather", label: "Weather" },
          { key: "corridors", label: "Corridors" },
          { key: "drivers", label: "Drivers" },
          { key: "heatmap", label: "Heatmap" },
        ].map((l) => {
          const active = layers[l.key as keyof typeof layers];
          return (
            <button
              key={l.key}
              type="button"
              onClick={() =>
                setLayers((prev) => ({ ...prev, [l.key]: !prev[l.key as keyof typeof prev] }))
              }
              className={cn(
                "flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[10.5px] font-mono uppercase tracking-[0.18em] backdrop-blur transition-colors",
                active
                  ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-100"
                  : "border-white/10 bg-black/45 text-white/55 hover:text-white/80"
              )}
            >
              <span
                className={cn(
                  "inline-block h-1.5 w-1.5 rounded-full",
                  active ? "bg-cyan-300" : "bg-white/30"
                )}
              />
              {l.label}
            </button>
          );
        })}
      </div>

      {/* Map Layers + Corridor Pressure — top right */}
      <div
        className="absolute right-4 top-4 flex items-center gap-3"
        style={{ zIndex: 600 }}
      >
        <div className="rounded-md border border-white/15 bg-black/55 px-2.5 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm border border-white/30" />
          Map Layers
        </div>
        <div className="rounded-md border border-white/10 bg-black/55 px-3 py-1.5 backdrop-blur">
          <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/55 text-center mb-1">
            Corridor Pressure
          </div>
          <div className="flex items-center gap-3 text-[10px] text-white/80">
            <PressureDot color="hsl(145 70% 50%)" label="Calm" />
            <PressureDot color="hsl(188 95% 55%)" label="Active" />
            <PressureDot color="hsl(38 95% 58%)" label="Congested" />
            <PressureDot color="hsl(0 92% 60%)" label="Overloaded" />
          </div>
        </div>
      </div>

      {/* Network Status — bottom left */}
      <div
        className="absolute bottom-4 left-4 rounded-lg border border-emerald-400/20 bg-black/55 px-3 py-2 backdrop-blur min-w-[230px]"
        style={{ zIndex: 600 }}
      >
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-emerald-300/90">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_hsl(145_80%_55%)]" />
          Network Status
        </div>
        <div className="mt-0.5 text-[11px] text-white/85">All Systems Operational</div>
        <div className="mt-2 grid grid-cols-3 gap-3 text-[9.5px] font-mono uppercase tracking-[0.15em]">
          <div>
            <div className="text-white/45">Sync</div>
            <div className="text-white/90 text-[11px] font-sans tracking-normal">100%</div>
          </div>
          <div>
            <div className="text-white/45">Latency</div>
            <div className="text-white/90 text-[11px] font-sans tracking-normal">120ms</div>
          </div>
          <div>
            <div className="text-white/45">Uptime</div>
            <div className="text-white/90 text-[11px] font-sans tracking-normal">99.98%</div>
          </div>
        </div>
      </div>

      {/* Live Legend — bottom right */}
      <div
        className="pointer-events-none absolute bottom-4 right-4 rounded-lg border border-white/10 bg-black/55 px-3 py-2 backdrop-blur"
        style={{ zIndex: 600 }}
      >
        <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/55 mb-1.5">
          Live Legend
        </div>
        <div className="grid grid-cols-1 gap-1 text-[10.5px] text-white/85">
          <Legend color="hsl(145 70% 50%)" label="Moving" />
          <Legend color="hsl(38 95% 58%)" label="Stopped" />
          <Legend color="hsl(0 92% 60%)" label="Delayed" />
          <Legend color="hsl(188 95% 55%)" label="Delivered" />
          <Legend color="hsl(272 80% 68%)" label="Alert" />
        </div>
      </div>

      {/* Coordinates — small, bottom center */}
      <div
        className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-mono uppercase tracking-[0.22em] text-white/40"
        style={{ zIndex: 600 }}
      >
        39.5° N · −98.35° W · Z 4.0 · {corridorEvents.length} corridors
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
      />
      <span>{label}</span>
    </div>
  );
}

function PressureDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
      />
      <span>{label}</span>
    </div>
  );
}
