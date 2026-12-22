import type { CITIES } from "@/lib/demoData";

/**
 * Corridor-level operational event types. Each corresponds to a class of
 * geographic intelligence the dashboard reasons about (weather, traffic,
 * HOS, emergency response, maintenance, cascading delays).
 */
export type CorridorEventType =
  | "severe-weather"
  | "traffic"
  | "hos-risk"
  | "emergency"
  | "maintenance"
  | "high-delay";

export interface CorridorDef {
  id: string;
  type: CorridorEventType;
  label: string;
  short: string;
  severity: "info" | "warn" | "critical";
  /** Polyline waypoints (lat, lng) defining the corridor band. */
  waypoints: [number, number][];
  /** Conceptual corridor band width in km — used for AI/risk reporting. */
  widthKm: number;
  /** Origin/destination city-pair patterns this corridor impacts. */
  affectedOD: Array<[keyof typeof CITIES, keyof typeof CITIES]>;
  description: string;
  recommendation: string;
}

export interface CorridorEvent extends CorridorDef {
  /** Resolved live shipment ids that pass through this corridor. */
  affectedShipmentIds: string[];
  /** Resolved live driver ids whose active shipment passes through. */
  affectedDriverIds: string[];
}

export const CORRIDOR_COLOR: Record<CorridorEventType, string> = {
  "severe-weather": "hsl(272 85% 68%)",
  traffic: "hsl(38 95% 58%)",
  "hos-risk": "hsl(200 95% 65%)",
  emergency: "hsl(0 92% 60%)",
  maintenance: "hsl(218 95% 68%)",
  "high-delay": "hsl(25 95% 58%)",
};

export const CORRIDOR_LABEL_TYPE: Record<CorridorEventType, string> = {
  "severe-weather": "Severe Weather",
  traffic: "Traffic Congestion",
  "hos-risk": "HOS Risk",
  emergency: "Emergency Zone",
  maintenance: "Maintenance Watch",
  "high-delay": "High Delay",
};

/**
 * Seeded operational corridors. These are the geographic intelligence
 * layers overlaid on the tactical map — each defines a polyline band of
 * influence and the OD pairs it operationally impacts.
 */
export const CORRIDORS: CorridorDef[] = [
  {
    id: "C-WX-ROCK",
    type: "severe-weather",
    label: "Rockies Winter Storm Corridor",
    short: "WX · ROCKIES",
    severity: "critical",
    waypoints: [
      [40.76, -111.89],
      [39.74, -106.0],
      [40.6, -100.0],
      [41.5, -93.5],
      [41.88, -87.63],
    ],
    widthKm: 180,
    affectedOD: [
      ["DEN", "CHI"],
      ["SLC", "CHI"],
      ["SEA", "SLC"],
      ["DAL", "DEN"],
    ],
    description: "Severe winter advisory tracking east along the I-80 spine.",
    recommendation: "Hold dispatch ~35 min or reroute via I-70 south.",
  },
  {
    id: "C-WX-TX",
    type: "severe-weather",
    label: "N. Texas Severe Cell",
    short: "WX · N.TX",
    severity: "warn",
    waypoints: [
      [33.4, -98.5],
      [32.78, -96.8],
      [32.4, -94.0],
    ],
    widthKm: 140,
    affectedOD: [
      ["DAL", "DEN"],
      ["DAL", "CHI"],
      ["HOU", "ATL"],
      ["PHX", "HOU"],
    ],
    description: "Severe thunderstorms with hail risk through N. Texas.",
    recommendation: "Divert south of I-20 corridor.",
  },
  {
    id: "C-TR-I80",
    type: "traffic",
    label: "I-80 PA Congestion Band",
    short: "TR · I-80",
    severity: "warn",
    waypoints: [
      [41.5, -84.5],
      [40.9, -77.5],
      [40.71, -74.0],
    ],
    widthKm: 70,
    affectedOD: [["CHI", "NYC"]],
    description: "Construction zone producing 40-min delays Ohio → PA.",
    recommendation: "Stagger dispatch by 60 min; consider I-90 detour.",
  },
  {
    id: "C-EM-I10",
    type: "emergency",
    label: "I-10 Gulf Emergency Zone",
    short: "EM · I-10",
    severity: "critical",
    waypoints: [
      [29.76, -95.37],
      [30.0, -91.0],
      [30.7, -86.0],
      [33.75, -84.39],
    ],
    widthKm: 90,
    affectedOD: [["HOU", "ATL"]],
    description: "Active driver SOS — roadside response deployed near Beaumont.",
    recommendation: "Reroute downstream traffic via I-20.",
  },
  {
    id: "C-HOS-CHI",
    type: "hos-risk",
    label: "Chicago HOS Watch",
    short: "HOS · CHI",
    severity: "info",
    waypoints: [
      [41.5, -88.5],
      [41.88, -87.63],
      [42.0, -86.0],
    ],
    widthKm: 100,
    affectedOD: [
      ["CHI", "NYC"],
      ["DEN", "CHI"],
    ],
    description: "Multiple drivers approaching HOS thresholds inside corridor.",
    recommendation: "Schedule relay swaps at Gary / Joliet hubs.",
  },
  {
    id: "C-DLY-FL",
    type: "high-delay",
    label: "SE Florida Delay Zone",
    short: "DLY · SE.FL",
    severity: "warn",
    waypoints: [
      [28.5, -81.4],
      [27.0, -81.0],
      [25.76, -80.19],
    ],
    widthKm: 80,
    affectedOD: [["ATL", "MIA"]],
    description: "Tropical system cascading delays into Miami metro.",
    recommendation: "Pre-stage relief unit at Orlando.",
  },
  {
    id: "C-MX-PHX",
    type: "maintenance",
    label: "Phoenix Maintenance Watch",
    short: "MX · PHX",
    severity: "info",
    waypoints: [
      [33.45, -112.07],
      [32.2, -110.9],
    ],
    widthKm: 60,
    affectedOD: [
      ["PHX", "HOU"],
      ["LAX", "PHX"],
    ],
    description: "Multiple units flagged for brake / tire wear in PHX hub.",
    recommendation: "Schedule pre-trip inspection before next dispatch.",
  },
];

/** True if the two OD pairs match (either direction). */
export function odMatches(
  a: [string, string],
  b: [string, string]
): boolean {
  return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
}

/**
 * Resolve which shipments / drivers each corridor currently affects given
 * the live operational state. Returns the live CorridorEvent list.
 */
export function resolveCorridorEvents(
  shipments: { id: string; origin: string; destination: string }[],
  drivers: { id: string; shipmentId?: string }[] = []
): CorridorEvent[] {
  const driverByShipment = new Map<string, string>();
  for (const d of drivers) {
    if (d.shipmentId) driverByShipment.set(d.shipmentId, d.id);
  }
  return CORRIDORS.map((c) => {
    const affectedShipmentIds: string[] = [];
    const affectedDriverIds: string[] = [];
    for (const s of shipments) {
      const od: [string, string] = [s.origin, s.destination];
      const hits = c.affectedOD.some((pair) => odMatches(od, pair));
      if (hits) {
        affectedShipmentIds.push(s.id);
        const did = driverByShipment.get(s.id);
        if (did) affectedDriverIds.push(did);
      }
    }
    return { ...c, affectedShipmentIds, affectedDriverIds };
  });
}
