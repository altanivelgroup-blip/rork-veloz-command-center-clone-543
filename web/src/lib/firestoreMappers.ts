import {
  ALERTS as FALLBACK_ALERTS,
  CITIES,
  DRIVERS as FALLBACK_DRIVERS,
  SHIPMENTS as FALLBACK_SHIPMENTS,
  type AlertItem,
  type Driver,
  type Shipment,
  type ShipmentStatus,
} from "@/lib/demoData";
import type { AlertDoc } from "@/services/alertsService";
import type { AiEvent, AiRecommendationType } from "@/services/aiEventsService";

const VALID_SHIPMENT_STATUSES: readonly ShipmentStatus[] = [
  "ontime",
  "delayed",
  "emergency",
  "delivered",
  "weather",
  "awaiting",
];

const CITY_ALIASES: Record<string, keyof typeof CITIES> = {
  lax: "LAX",
  losangeles: "LAX",
  la: "LAX",
  las: "LAS",
  lasvegas: "LAS",
  phx: "PHX",
  phoenix: "PHX",
  sea: "SEA",
  seattle: "SEA",
  den: "DEN",
  denver: "DEN",
  dal: "DAL",
  dallas: "DAL",
  chi: "CHI",
  chicago: "CHI",
  atl: "ATL",
  atlanta: "ATL",
  mia: "MIA",
  miami: "MIA",
  nyc: "NYC",
  newyork: "NYC",
  newyorkcity: "NYC",
  slc: "SLC",
  saltlakecity: "SLC",
  hou: "HOU",
  houston: "HOU",
};

const ALERT_KINDS: readonly AlertItem["kind"][] = [
  "weather",
  "delay",
  "vin",
  "emergency",
  "backhaul",
  "ai",
  "risk",
  "maintenance",
];

const ALERT_SEVERITIES: readonly AlertItem["severity"][] = ["info", "warn", "critical", "success"];
const DRIVER_STATUSES: readonly Driver["status"][] = ["rolling", "resting", "loading", "off-duty", "emergency"];
const AI_TYPES: readonly AiRecommendationType[] = [
  "backhaul",
  "route_optimization",
  "weather_reroute",
  "hos_warning",
  "vin_check",
  "maintenance",
];

type Dict = Record<string, unknown>;

function asDict(value: unknown): Dict {
  return value && typeof value === "object" ? (value as Dict) : {};
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeCity(value: unknown): keyof typeof CITIES | undefined {
  if (typeof value === "string") {
    const direct = value.toUpperCase() as keyof typeof CITIES;
    if (CITIES[direct]) return direct;
    const key = value.toLowerCase().replace(/[^a-z]/g, "");
    return CITY_ALIASES[key];
  }
  const obj = asDict(value);
  return normalizeCity(obj.id ?? obj.code ?? obj.city ?? obj.name);
}

function initialsFromName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "VL";
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "VL";
}

function normalizeShipmentStatus(value: unknown, fallback: ShipmentStatus): ShipmentStatus {
  const raw = text(value)?.toLowerCase().replace(/[\s_-]+/g, "");
  if (!raw) return fallback;
  const exact = VALID_SHIPMENT_STATUSES.find((s) => s.replace(/[\s_-]+/g, "") === raw);
  if (exact) return exact;
  if (["active", "intransit", "rolling", "enroute", "onroute"].includes(raw)) return "ontime";
  if (["late", "delay"].includes(raw)) return "delayed";
  if (["sos", "critical"].includes(raw)) return "emergency";
  if (["complete", "completed"].includes(raw)) return "delivered";
  if (["pending", "pickup", "ready"].includes(raw)) return "awaiting";
  return fallback;
}

function normalizeAlertKind(value: unknown, fallback: AlertItem["kind"]): AlertItem["kind"] {
  const raw = text(value)?.toLowerCase().replace(/[\s_-]+/g, "");
  if (!raw) return fallback;
  const exact = ALERT_KINDS.find((k) => k.replace(/[\s_-]+/g, "") === raw);
  if (exact) return exact;
  if (raw.includes("storm") || raw.includes("weather")) return "weather";
  if (raw.includes("traffic") || raw.includes("delay")) return "delay";
  if (raw.includes("hos") || raw.includes("risk")) return "risk";
  if (raw.includes("service") || raw.includes("repair")) return "maintenance";
  if (raw.includes("sos")) return "emergency";
  return fallback;
}

function normalizeSeverity(value: unknown, fallback: AlertItem["severity"]): AlertItem["severity"] {
  const raw = text(value)?.toLowerCase();
  if (!raw) return fallback;
  const exact = ALERT_SEVERITIES.find((s) => s === raw);
  if (exact) return exact;
  if (["high", "severe", "critical", "emergency"].includes(raw)) return "critical";
  if (["medium", "moderate", "warning"].includes(raw)) return "warn";
  if (["ok", "resolved", "success"].includes(raw)) return "success";
  return "info";
}

function normalizeDriverStatus(value: unknown, fallback: Driver["status"]): Driver["status"] {
  const raw = text(value)?.toLowerCase().replace(/[\s_-]+/g, "");
  if (!raw) return fallback;
  const exact = DRIVER_STATUSES.find((s) => s.replace(/[\s_-]+/g, "") === raw);
  if (exact) return exact;
  if (["active", "available", "driving", "enroute"].includes(raw)) return "rolling";
  if (["break", "rest"].includes(raw)) return "resting";
  if (["sos", "critical"].includes(raw)) return "emergency";
  return fallback;
}

function normalizeAiType(value: unknown, fallback: AiRecommendationType): AiRecommendationType {
  const raw = text(value)?.toLowerCase().replace(/[\s_-]+/g, "");
  if (!raw) return fallback;
  const exact = AI_TYPES.find((t) => t.replace(/[\s_-]+/g, "") === raw);
  if (exact) return exact;
  if (raw.includes("weather")) return "weather_reroute";
  if (raw.includes("hos")) return "hos_warning";
  if (raw.includes("vin")) return "vin_check";
  if (raw.includes("backhaul")) return "backhaul";
  if (raw.includes("maint")) return "maintenance";
  return "route_optimization";
}

function parseEtaMinutes(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.round(value));
  const raw = text(value);
  if (!raw) return fallback;
  const hours = raw.match(/(\d+(?:\.\d+)?)\s*h/i)?.[1];
  const minutes = raw.match(/(\d+(?:\.\d+)?)\s*m/i)?.[1];
  if (hours || minutes) {
    return Math.max(0, Math.round((Number(hours ?? 0) * 60) + Number(minutes ?? 0)));
  }
  const parsed = num(raw);
  return parsed === undefined ? fallback : Math.max(0, Math.round(parsed));
}

function normalizeRisk(value: unknown, fallback: number): number {
  const numeric = num(value);
  if (numeric !== undefined) return clamp(Math.round(numeric <= 1 ? numeric * 100 : numeric), 0, 100);
  const raw = text(value)?.toLowerCase();
  if (raw === "critical" || raw === "high") return 86;
  if (raw === "warn" || raw === "medium" || raw === "moderate") return 58;
  if (raw === "low" || raw === "info") return 22;
  return fallback;
}

/** Converts loose Firestore shipment docs into the stable UI shipment shape. */
export function normalizeShipmentDoc(value: unknown, docId: string, index: number): Shipment {
  const raw = asDict(value);
  const fallback = FALLBACK_SHIPMENTS[index % FALLBACK_SHIPMENTS.length];
  const driverName = text(raw.driver) ?? text(raw.driverName) ?? text(raw.driverId) ?? fallback.driver;
  const id = text(raw.id) ?? text(raw.shipmentId) ?? docId ?? fallback.id;
  return {
    ...fallback,
    id,
    status: normalizeShipmentStatus(raw.status, fallback.status),
    driver: driverName,
    driverInitials: text(raw.driverInitials) ?? initialsFromName(driverName),
    vehicle: text(raw.vehicle) ?? text(raw.vehicleType) ?? fallback.vehicle,
    vin: text(raw.vin) ?? fallback.vin,
    vehicleImage: text(raw.vehicleImage) ?? fallback.vehicleImage,
    origin: normalizeCity(raw.origin) ?? normalizeCity(raw.originCity) ?? fallback.origin,
    destination: normalizeCity(raw.destination) ?? normalizeCity(raw.destinationCity) ?? fallback.destination,
    progress: clamp(Math.round((num(raw.progress) ?? num(raw.progressPct) ?? fallback.progress) * 10) / 10, 0, 100),
    etaMinutes: parseEtaMinutes(raw.etaMinutes ?? raw.eta, fallback.etaMinutes),
    miles: Math.max(0, Math.round(num(raw.miles) ?? fallback.miles)),
    weatherImpact: text(raw.weatherImpact) ?? text(raw.weather) ?? fallback.weatherImpact,
    delayMinutes: num(raw.delayMinutes) === undefined ? fallback.delayMinutes : Math.max(0, Math.round(num(raw.delayMinutes) ?? 0)),
    riskScore: normalizeRisk(raw.riskScore ?? raw.routeRisk, fallback.riskScore),
    load: text(raw.load) ?? text(raw.cargo) ?? fallback.load,
  };
}

/** Converts loose Firestore driver docs into the stable UI driver shape. */
export function normalizeDriverDoc(value: unknown, docId: string, index: number): Driver {
  const raw = asDict(value);
  const fallback = FALLBACK_DRIVERS[index % FALLBACK_DRIVERS.length];
  const name = text(raw.name) ?? text(raw.driverName) ?? fallback.name;
  return {
    ...fallback,
    id: text(raw.id) ?? text(raw.driverId) ?? docId ?? fallback.id,
    name,
    initials: text(raw.initials) ?? initialsFromName(name),
    status: normalizeDriverStatus(raw.status, fallback.status),
    shipmentId: text(raw.shipmentId) ?? text(raw.activeShipment) ?? text(raw.activeShipmentId) ?? fallback.shipmentId,
    hosRemaining: Math.max(0, Math.round(num(raw.hosRemaining) ?? num(raw.hosMinutes) ?? fallback.hosRemaining)),
    rating: clamp(num(raw.rating) ?? fallback.rating, 0, 5),
    yearsExp: Math.max(0, Math.round(num(raw.yearsExp) ?? fallback.yearsExp)),
    phone: text(raw.phone) ?? fallback.phone,
    baseCity: normalizeCity(raw.baseCity) ?? normalizeCity(raw.location) ?? fallback.baseCity,
  };
}

/** Converts loose Firestore alert docs into the stable UI alert shape. */
export function normalizeAlertDoc(value: unknown, docId: string, index: number): AlertDoc {
  const raw = asDict(value);
  const fallback = FALLBACK_ALERTS[index % FALLBACK_ALERTS.length];
  const createdAt = num(raw.createdAt) ?? Date.now() - index * 60_000;
  const kind = normalizeAlertKind(raw.kind ?? raw.alertType ?? raw.type, fallback.kind);
  const shipmentId = text(raw.shipmentId) ?? text(raw.relatedShipment) ?? text(raw.relatedShipmentId) ?? fallback.shipmentId;
  return {
    ...fallback,
    id: text(raw.id) ?? docId ?? fallback.id,
    kind,
    title: text(raw.title) ?? `${kind.toUpperCase()} alert`,
    detail: text(raw.detail) ?? text(raw.aiRecommendation) ?? text(raw.recommendation) ?? fallback.detail,
    time: text(raw.time) ?? "now",
    severity: normalizeSeverity(raw.severity, fallback.severity),
    shipmentId,
    driverId: text(raw.driverId) ?? fallback.driverId,
    corridor: fallback.corridor,
    createdAt,
  };
}

/** Converts loose Firestore AI event docs into the stable UI AI event shape. */
export function normalizeAiEventDoc(value: unknown, docId: string, index: number): AiEvent {
  const raw = asDict(value);
  const fallbackType: AiRecommendationType = index % 3 === 0 ? "route_optimization" : index % 3 === 1 ? "weather_reroute" : "hos_warning";
  const type = normalizeAiType(raw.type ?? raw.recommendationType, fallbackType);
  const confidenceRaw = num(raw.confidence) ?? num(raw.confidenceScore) ?? 0.82;
  const affectedCorridor = Array.isArray(raw.affectedCorridor)
    ? raw.affectedCorridor
    : Array.isArray(raw.affectedRoute)
      ? raw.affectedRoute
      : undefined;
  return {
    id: text(raw.id) ?? docId ?? `ai-${Date.now()}-${index}`,
    type,
    message: text(raw.message) ?? text(raw.recommendationType) ?? `${type.replace(/_/g, " ")} generated`,
    recommendation: text(raw.recommendation) ?? text(raw.dispatchRecommendation) ?? "Review route and dispatch plan.",
    confidence: clamp(confidenceRaw <= 1 ? confidenceRaw : confidenceRaw / 100, 0, 1),
    affectedShipmentId: text(raw.affectedShipmentId) ?? text(raw.shipmentId),
    affectedDriverId: text(raw.affectedDriverId) ?? text(raw.driverId),
    affectedCorridor: affectedCorridor as AiEvent["affectedCorridor"],
    createdAt: num(raw.createdAt) ?? Date.now() - index * 60_000,
  };
}
