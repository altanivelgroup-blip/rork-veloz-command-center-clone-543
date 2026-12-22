export type ShipmentStatus =
  | "ontime"
  | "delayed"
  | "emergency"
  | "delivered"
  | "weather"
  | "awaiting";

export interface City {
  id: string;
  name: string;
  state: string;
  /** Normalized SVG coordinates inside 1000x560 viewBox */
  x: number;
  y: number;
}

export const CITIES: Record<string, City> = {
  LAX: { id: "LAX", name: "Los Angeles", state: "CA", x: 130, y: 305 },
  LAS: { id: "LAS", name: "Las Vegas", state: "NV", x: 195, y: 270 },
  PHX: { id: "PHX", name: "Phoenix", state: "AZ", x: 235, y: 355 },
  SEA: { id: "SEA", name: "Seattle", state: "WA", x: 175, y: 80 },
  DEN: { id: "DEN", name: "Denver", state: "CO", x: 405, y: 250 },
  DAL: { id: "DAL", name: "Dallas", state: "TX", x: 525, y: 395 },
  CHI: { id: "CHI", name: "Chicago", state: "IL", x: 640, y: 215 },
  ATL: { id: "ATL", name: "Atlanta", state: "GA", x: 730, y: 380 },
  MIA: { id: "MIA", name: "Miami", state: "FL", x: 805, y: 475 },
  NYC: { id: "NYC", name: "New York", state: "NY", x: 855, y: 195 },
  SLC: { id: "SLC", name: "Salt Lake City", state: "UT", x: 320, y: 215 },
  HOU: { id: "HOU", name: "Houston", state: "TX", x: 555, y: 445 },
};

export interface Shipment {
  id: string;
  status: ShipmentStatus;
  driver: string;
  driverInitials: string;
  vehicle: string;
  vin: string;
  vehicleImage: string;
  origin: keyof typeof CITIES;
  destination: keyof typeof CITIES;
  progress: number; // 0-100
  etaMinutes: number;
  miles: number;
  weatherImpact?: string;
  delayMinutes?: number;
  riskScore: number; // 0-100
  load: string;
}

export const SHIPMENTS: Shipment[] = [
  {
    id: "VLZ-48201",
    status: "ontime",
    driver: "Marcus Reyes",
    driverInitials: "MR",
    vehicle: "2024 Freightliner Cascadia",
    vin: "1FUJGLDR8KLAA1029",
    vehicleImage:
      "https://images.unsplash.com/photo-1591768793355-74d04bb6608f?auto=format&fit=crop&w=900&q=80",
    origin: "LAX",
    destination: "PHX",
    progress: 62,
    etaMinutes: 184,
    miles: 372,
    riskScore: 18,
    load: "3x Sedans — Veloz Auto Group",
  },
  {
    id: "VLZ-48217",
    status: "delayed",
    driver: "Priya Natarajan",
    driverInitials: "PN",
    vehicle: "2023 Peterbilt 579",
    vin: "1XPBD49X1ND740512",
    vehicleImage:
      "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=900&q=80",
    origin: "DAL",
    destination: "DEN",
    progress: 41,
    etaMinutes: 322,
    miles: 781,
    delayMinutes: 95,
    weatherImpact: "Crosswinds near Amarillo",
    riskScore: 54,
    load: "5x SUV — Premier Motors",
  },
  {
    id: "VLZ-48224",
    status: "weather",
    driver: "Jordan Whitfield",
    driverInitials: "JW",
    vehicle: "2024 Kenworth T680",
    vin: "1XKYD49X8PJ112233",
    vehicleImage:
      "https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=900&q=80",
    origin: "DEN",
    destination: "CHI",
    progress: 28,
    etaMinutes: 612,
    miles: 1003,
    weatherImpact: "Severe winter advisory — I-80 Nebraska",
    riskScore: 71,
    load: "6x EV — Highland Dealerships",
  },
  {
    id: "VLZ-48230",
    status: "emergency",
    driver: "Elena Kowalski",
    driverInitials: "EK",
    vehicle: "2022 Volvo VNL 860",
    vin: "4V4NC9EH9NN299104",
    vehicleImage:
      "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80",
    origin: "HOU",
    destination: "ATL",
    progress: 55,
    etaMinutes: 240,
    miles: 789,
    riskScore: 88,
    weatherImpact: "Driver reported mechanical fault — I-10",
    load: "4x Trucks — Gulf Coast Auto",
  },
  {
    id: "VLZ-48242",
    status: "ontime",
    driver: "Sahil Bhandari",
    driverInitials: "SB",
    vehicle: "2024 Freightliner Cascadia",
    vin: "1FUJGLDR2KLB52234",
    vehicleImage:
      "https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=900&q=80",
    origin: "SEA",
    destination: "SLC",
    progress: 78,
    etaMinutes: 96,
    miles: 829,
    riskScore: 12,
    load: "2x Luxury Sedans — Pacific Imports",
  },
  {
    id: "VLZ-48255",
    status: "awaiting",
    driver: "Tariq Johnson",
    driverInitials: "TJ",
    vehicle: "2023 Mack Anthem",
    vin: "1M1AN4GY9PM029105",
    vehicleImage:
      "https://images.unsplash.com/photo-1592838064575-70ed626d3a0e?auto=format&fit=crop&w=900&q=80",
    origin: "LAS",
    destination: "DAL",
    progress: 0,
    etaMinutes: 1080,
    miles: 1224,
    riskScore: 22,
    load: "7x SUV — Sunbelt Auto Network",
  },
  {
    id: "VLZ-48261",
    status: "delivered",
    driver: "Camille Dubois",
    driverInitials: "CD",
    vehicle: "2024 Peterbilt 389",
    vin: "1XPXDP9X1RD420015",
    vehicleImage:
      "https://images.unsplash.com/photo-1601158935942-52255782d322?auto=format&fit=crop&w=900&q=80",
    origin: "ATL",
    destination: "MIA",
    progress: 100,
    etaMinutes: 0,
    miles: 663,
    riskScore: 4,
    load: "3x EV — Coastal Motors",
  },
  {
    id: "VLZ-48269",
    status: "delayed",
    driver: "Daniel Okafor",
    driverInitials: "DO",
    vehicle: "2023 Kenworth W990",
    vin: "1NKW49X2PN910213",
    vehicleImage:
      "https://images.unsplash.com/photo-1494412519320-aa613dfb7738?auto=format&fit=crop&w=900&q=80",
    origin: "CHI",
    destination: "NYC",
    progress: 67,
    etaMinutes: 215,
    miles: 790,
    delayMinutes: 42,
    weatherImpact: "Heavy traffic — I-80 Pennsylvania",
    riskScore: 36,
    load: "5x Sedans — East Coast Auto",
  },
  {
    id: "VLZ-48275",
    status: "ontime",
    driver: "Yuki Tanaka",
    driverInitials: "YT",
    vehicle: "2024 Volvo VNL 760",
    vin: "4V4NC9EH4RN201557",
    vehicleImage:
      "https://images.unsplash.com/photo-1571086291540-b137111fc1ec?auto=format&fit=crop&w=900&q=80",
    origin: "PHX",
    destination: "HOU",
    progress: 34,
    etaMinutes: 540,
    miles: 1175,
    riskScore: 19,
    load: "4x Crossover — Desert Auto",
  },
];

export interface AlertItem {
  id: string;
  kind: "weather" | "delay" | "vin" | "emergency" | "backhaul" | "ai" | "risk" | "maintenance";
  title: string;
  detail: string;
  time: string;
  severity: "info" | "warn" | "critical" | "success";
  shipmentId?: string;
  driverId?: string;
  corridor?: [keyof typeof CITIES, keyof typeof CITIES];
}

export const ALERTS: AlertItem[] = [
  {
    id: "a1",
    kind: "emergency",
    title: "Driver SOS — Elena Kowalski",
    detail: "Mechanical fault reported on I-10 W, 14mi outside Beaumont, TX.",
    time: "1m",
    severity: "critical",
    shipmentId: "VLZ-48230",
    driverId: "D-04",
  },
  {
    id: "a2",
    kind: "weather",
    title: "Severe winter advisory",
    detail: "3 shipments at weather risk on I-80 corridor through Colorado.",
    time: "4m",
    severity: "warn",
    shipmentId: "VLZ-48224",
    corridor: ["DEN", "CHI"],
  },
  {
    id: "a3",
    kind: "ai",
    title: "AI Dispatch — Backhaul match",
    detail: "Profitable backhaul identified near Phoenix • $2,840 est. revenue.",
    time: "7m",
    severity: "success",
    shipmentId: "VLZ-48201",
    corridor: ["PHX", "LAX"],
  },
  {
    id: "a4",
    kind: "delay",
    title: "Delay forecast — Dallas route",
    detail: "Severe weather may delay VLZ-48217 by ~95 min.",
    time: "12m",
    severity: "warn",
    shipmentId: "VLZ-48217",
  },
  {
    id: "a5",
    kind: "vin",
    title: "VIN mismatch risk",
    detail: "VLZ-48269 manifest VIN differs from scanned VIN by 1 character.",
    time: "18m",
    severity: "warn",
    shipmentId: "VLZ-48269",
  },
  {
    id: "a6",
    kind: "risk",
    title: "HOS threshold approaching",
    detail: "Driver Daniel Okafor — 38 minutes remaining on 11-hour clock.",
    time: "22m",
    severity: "info",
    shipmentId: "VLZ-48269",
    driverId: "D-08",
  },
  {
    id: "a7",
    kind: "maintenance",
    title: "Predictive maintenance",
    detail: "Unit #482 brake pad wear at 82% — schedule within 5 days.",
    time: "31m",
    severity: "info",
  },
  {
    id: "a8",
    kind: "backhaul",
    title: "Open lane — Atlanta → Nashville",
    detail: "AI matched 2 capacity slots • margin score 87/100.",
    time: "44m",
    severity: "success",
    corridor: ["ATL", "CHI"],
  },
];

export interface Driver {
  id: string;
  name: string;
  initials: string;
  status: "rolling" | "resting" | "loading" | "off-duty" | "emergency";
  shipmentId?: string;
  hosRemaining: number; // minutes
  rating: number;
  yearsExp: number;
  phone: string;
  baseCity: keyof typeof CITIES;
}

export const DRIVERS: Driver[] = [
  { id: "D-01", name: "Marcus Reyes", initials: "MR", status: "rolling", shipmentId: "VLZ-48201", hosRemaining: 312, rating: 4.9, yearsExp: 8, phone: "+1 555-0142", baseCity: "LAX" },
  { id: "D-02", name: "Priya Natarajan", initials: "PN", status: "rolling", shipmentId: "VLZ-48217", hosRemaining: 184, rating: 4.8, yearsExp: 6, phone: "+1 555-0291", baseCity: "DAL" },
  { id: "D-03", name: "Jordan Whitfield", initials: "JW", status: "rolling", shipmentId: "VLZ-48224", hosRemaining: 96, rating: 4.7, yearsExp: 5, phone: "+1 555-0319", baseCity: "DEN" },
  { id: "D-04", name: "Elena Kowalski", initials: "EK", status: "emergency", shipmentId: "VLZ-48230", hosRemaining: 220, rating: 4.9, yearsExp: 11, phone: "+1 555-0457", baseCity: "HOU" },
  { id: "D-05", name: "Sahil Bhandari", initials: "SB", status: "rolling", shipmentId: "VLZ-48242", hosRemaining: 412, rating: 4.9, yearsExp: 9, phone: "+1 555-0518", baseCity: "SEA" },
  { id: "D-06", name: "Tariq Johnson", initials: "TJ", status: "loading", shipmentId: "VLZ-48255", hosRemaining: 660, rating: 4.6, yearsExp: 4, phone: "+1 555-0622", baseCity: "LAS" },
  { id: "D-07", name: "Camille Dubois", initials: "CD", status: "resting", shipmentId: "VLZ-48261", hosRemaining: 540, rating: 5.0, yearsExp: 12, phone: "+1 555-0701", baseCity: "ATL" },
  { id: "D-08", name: "Daniel Okafor", initials: "DO", status: "rolling", shipmentId: "VLZ-48269", hosRemaining: 38, rating: 4.8, yearsExp: 7, phone: "+1 555-0833", baseCity: "CHI" },
  { id: "D-09", name: "Yuki Tanaka", initials: "YT", status: "rolling", shipmentId: "VLZ-48275", hosRemaining: 295, rating: 4.9, yearsExp: 10, phone: "+1 555-0944", baseCity: "PHX" },
  { id: "D-10", name: "Beatriz Mendes", initials: "BM", status: "off-duty", hosRemaining: 660, rating: 4.7, yearsExp: 6, phone: "+1 555-1024", baseCity: "MIA" },
  { id: "D-11", name: "Ravi Sundaram", initials: "RS", status: "off-duty", hosRemaining: 660, rating: 4.8, yearsExp: 8, phone: "+1 555-1175", baseCity: "NYC" },
  { id: "D-12", name: "Olivia Park", initials: "OP", status: "loading", hosRemaining: 620, rating: 4.9, yearsExp: 5, phone: "+1 555-1209", baseCity: "SLC" },
  { id: "D-13", name: "Hector Velazquez", initials: "HV", status: "off-duty", hosRemaining: 660, rating: 4.6, yearsExp: 3, phone: "+1 555-1342", baseCity: "LAX" },
  { id: "D-14", name: "Naomi Klein", initials: "NK", status: "resting", hosRemaining: 540, rating: 4.9, yearsExp: 9, phone: "+1 555-1488", baseCity: "DEN" },
];

export interface MaintenanceItem {
  id: string;
  unit: string;
  vehicle: string;
  component: string;
  wearPct: number;
  dueInDays: number;
  severity: "info" | "warn" | "critical";
  location: keyof typeof CITIES;
}

export const MAINTENANCE: MaintenanceItem[] = [
  { id: "M-101", unit: "#482", vehicle: "2024 Freightliner Cascadia", component: "Brake pads — front", wearPct: 82, dueInDays: 5, severity: "warn", location: "DAL" },
  { id: "M-102", unit: "#510", vehicle: "2023 Peterbilt 579", component: "Tire tread — drive axle", wearPct: 71, dueInDays: 9, severity: "warn", location: "DEN" },
  { id: "M-103", unit: "#298", vehicle: "2022 Volvo VNL 860", component: "Coolant system pressure", wearPct: 94, dueInDays: 1, severity: "critical", location: "HOU" },
  { id: "M-104", unit: "#367", vehicle: "2024 Kenworth T680", component: "DEF injector", wearPct: 58, dueInDays: 14, severity: "info", location: "CHI" },
  { id: "M-105", unit: "#621", vehicle: "2024 Volvo VNL 760", component: "Air filter", wearPct: 63, dueInDays: 11, severity: "info", location: "PHX" },
  { id: "M-106", unit: "#445", vehicle: "2023 Mack Anthem", component: "Trailer brake actuator", wearPct: 77, dueInDays: 6, severity: "warn", location: "LAS" },
];

export interface EmergencyEvent {
  id: string;
  kind: "mechanical" | "medical" | "weather" | "security";
  shipmentId: string;
  driverId: string;
  location: string;
  city: keyof typeof CITIES;
  status: "active" | "responding" | "resolved";
  triggeredMinutesAgo: number;
  detail: string;
}

export const EMERGENCIES: EmergencyEvent[] = [
  {
    id: "E-9001",
    kind: "mechanical",
    shipmentId: "VLZ-48230",
    driverId: "D-04",
    location: "I-10 W · 14mi outside Beaumont, TX",
    city: "HOU",
    status: "active",
    triggeredMinutesAgo: 1,
    detail: "Driver SOS — engine warning, pulled to shoulder. Roadside dispatch en route.",
  },
  {
    id: "E-9002",
    kind: "weather",
    shipmentId: "VLZ-48224",
    driverId: "D-03",
    location: "I-80 · Nebraska corridor",
    city: "DEN",
    status: "responding",
    triggeredMinutesAgo: 14,
    detail: "Severe winter advisory — convoy advised to hold at next service plaza.",
  },
];

export const AI_INSIGHTS = [
  "3 shipments at weather risk in Colorado corridor",
  "AI identified profitable backhaul near Phoenix • +$2,840 est.",
  "Driver Daniel O. approaching HOS threshold in 38 min",
  "VIN mismatch risk detected on VLZ-48269 manifest",
  "Severe weather may delay Dallas route by ~2 hours",
  "Optimal re-route saves 47 min across 4 active shipments",
];

export const STATS = {
  active: 27,
  delayed: 8,
  drivers: 14,
  weather: 3,
  emergency: 2,
  highRisk: 4,
};

export const STATUS_META: Record<
  ShipmentStatus,
  { label: string; color: string; ring: string; bg: string }
> = {
  ontime: { label: "On Time", color: "hsl(188 95% 55%)", ring: "hsl(188 95% 55% / 0.35)", bg: "hsl(188 95% 55% / 0.12)" },
  delayed: { label: "Delayed", color: "hsl(38 95% 58%)", ring: "hsl(38 95% 58% / 0.4)", bg: "hsl(38 95% 58% / 0.12)" },
  emergency: { label: "Emergency", color: "hsl(0 92% 60%)", ring: "hsl(0 92% 60% / 0.45)", bg: "hsl(0 92% 60% / 0.14)" },
  delivered: { label: "Delivered", color: "hsl(145 70% 50%)", ring: "hsl(145 70% 50% / 0.35)", bg: "hsl(145 70% 50% / 0.12)" },
  weather: { label: "Weather Risk", color: "hsl(272 80% 68%)", ring: "hsl(272 80% 68% / 0.4)", bg: "hsl(272 80% 68% / 0.14)" },
  awaiting: { label: "Awaiting Pickup", color: "hsl(218 95% 65%)", ring: "hsl(218 95% 65% / 0.35)", bg: "hsl(218 95% 65% / 0.12)" },
};

export function formatEta(minutes: number): string {
  if (minutes <= 0) return "Delivered";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}
