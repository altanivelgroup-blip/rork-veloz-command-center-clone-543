import { useMemo } from "react";
import { useOps } from "@/state/OpsContext";
import {
  type AlertItem,
  type Driver,
  type Shipment,
  type MaintenanceItem,
  type ShipmentStatus,
} from "@/lib/demoData";
import type { CorridorEvent, CorridorEventType } from "@/lib/corridors";
import type { AiEvent } from "@/services/aiEventsService";

/**
 * HQ-LEVEL OPERATIONAL INTELLIGENCE
 *
 * Pure selector hook. Reads the live realtime state already owned by
 * OpsContext (shipments, drivers, alerts, aiEvents, corridorEvents) and
 * rolls it up into five HQ-facing aggregates:
 *
 *  1. Corridor Intelligence — active logistics corridors with live
 *     shipment density + route pressure + severity.
 *  2. Driver Operations    — counts by status, SOS, HOS-at-risk,
 *     idle-too-long anomalies.
 *  3. AI Backhaul Flow     — strongest return-corridor opportunities
 *     surfaced from live AI events.
 *  4. Operational Health   — delayed PODs, overdue inspections, upload
 *     anomalies, maintenance-risk units, unread escalations.
 *  5. Ecosystem Activity   — rolling cadence of uploads, inspections,
 *     telemetry ticks, route updates, alerts, deliveries across the
 *     synchronized Veloz-os simulation.
 *
 * All values are memoized on the underlying inputs so they don't cause
 * additional re-renders beyond what OpsContext already produces. The
 * hook does NOT subscribe to any new listener.
 */

export interface CorridorSummary {
  id: string;
  label: string;
  short: string;
  type: CorridorEventType;
  severity: "info" | "warn" | "critical";
  /** Live shipment count routed through this corridor band. */
  density: number;
  /** Route-pressure score 0..100 (density + severity weighting). */
  pressure: number;
  recommendation: string;
}

export interface DriverOpsSummary {
  total: number;
  rolling: number;
  resting: number;
  loading: number;
  offDuty: number;
  emergency: number;
  /** HOS at-risk drivers (rolling drivers with <60min remaining). */
  hosAtRisk: number;
  /** Drivers off-duty with no shipment assigned — idle pool. */
  idlePool: number;
  /** Drivers in SOS/escalation state. */
  escalations: Driver[];
}

export interface BackhaulOpportunity {
  id: string;
  message: string;
  recommendation: string;
  confidence: number;
  corridor?: [string, string];
  shipmentId?: string;
  driverId?: string;
  ageMs: number;
}

export interface BackhaulSummary {
  /** Most recent / strongest opportunities (cap 5). */
  opportunities: BackhaulOpportunity[];
  /** Counts per region keyed by destination state — flow imbalance signal. */
  regionFlow: Record<string, number>;
  /** Total active opportunities in the last 10 min window. */
  activeCount: number;
}

export interface HealthIssue {
  id: string;
  label: string;
  detail: string;
  severity: "info" | "warn" | "critical";
}

export interface OperationalHealthSummary {
  /** Delivered shipments still awaiting POD upload confirmation. */
  delayedPods: number;
  /** Maintenance items overdue (dueInDays <= 1). */
  overdueInspections: number;
  /** Critical/warn maintenance units flagged for risk. */
  maintenanceRisk: number;
  /** Critical alerts not yet acted on (proxy for unread escalations). */
  unreadEscalations: number;
  /** VIN / upload anomaly count from alert stream. */
  uploadAnomalies: number;
  /** Composite ecosystem health score 0..100 (higher = healthier). */
  healthScore: number;
  /** Top issues for compact display. */
  topIssues: HealthIssue[];
}

export interface EcosystemActivity {
  /** Active rolling shipments — uploads + telemetry cadence source. */
  telemetryActive: number;
  /** Shipments with status mutations within the live window. */
  routeUpdates: number;
  /** AI events generated in the last minute. */
  aiEventsLastMin: number;
  /** Alerts surfaced (operational signal volume). */
  alertVolume: number;
  /** Deliveries completed today (terminal-state shipments). */
  deliveriesToday: number;
  /** Inspections / uploads pending (proxy: awaiting + maintenance items). */
  inspectionsPending: number;
}

export interface HqIntel {
  corridors: CorridorSummary[];
  drivers: DriverOpsSummary;
  backhaul: BackhaulSummary;
  health: OperationalHealthSummary;
  ecosystem: EcosystemActivity;
}

const SEVERITY_WEIGHT: Record<"info" | "warn" | "critical", number> = {
  info: 22,
  warn: 55,
  critical: 92,
};

function computeCorridors(corridorEvents: CorridorEvent[]): CorridorSummary[] {
  return corridorEvents
    .map((c): CorridorSummary => {
      const density = c.affectedShipmentIds.length;
      const sevScore = SEVERITY_WEIGHT[c.severity];
      // Pressure: blend live density (cap 6) with severity weighting.
      const densityScore = Math.min(100, density * 16);
      const pressure = Math.round(sevScore * 0.6 + densityScore * 0.4);
      return {
        id: c.id,
        label: c.label,
        short: c.short,
        type: c.type,
        severity: c.severity,
        density,
        pressure,
        recommendation: c.recommendation,
      };
    })
    .sort((a, b) => b.pressure - a.pressure);
}

function computeDriverOps(drivers: Driver[]): DriverOpsSummary {
  let rolling = 0;
  let resting = 0;
  let loading = 0;
  let offDuty = 0;
  let emergency = 0;
  let hosAtRisk = 0;
  let idlePool = 0;
  const escalations: Driver[] = [];

  for (const d of drivers) {
    switch (d.status) {
      case "rolling":
        rolling += 1;
        if (d.hosRemaining < 60) hosAtRisk += 1;
        break;
      case "resting":
        resting += 1;
        break;
      case "loading":
        loading += 1;
        break;
      case "off-duty":
        offDuty += 1;
        if (!d.shipmentId) idlePool += 1;
        break;
      case "emergency":
        emergency += 1;
        escalations.push(d);
        break;
    }
  }

  return {
    total: drivers.length,
    rolling,
    resting,
    loading,
    offDuty,
    emergency,
    hosAtRisk,
    idlePool,
    escalations,
  };
}

function computeBackhaul(
  aiEvents: AiEvent[],
  shipments: Shipment[]
): BackhaulSummary {
  const now = Date.now();
  const tenMinAgo = now - 10 * 60 * 1000;

  const backhaulEvents = aiEvents.filter((e) => e.type === "backhaul");
  const opportunities: BackhaulOpportunity[] = backhaulEvents
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      message: e.message,
      recommendation: e.recommendation,
      confidence: e.confidence,
      corridor: e.affectedCorridor as [string, string] | undefined,
      shipmentId: e.affectedShipmentId,
      driverId: e.affectedDriverId,
      ageMs: now - e.createdAt,
    }));

  // Regional flow imbalance — count outbound shipments per destination region.
  const regionFlow: Record<string, number> = {};
  for (const s of shipments) {
    if (s.status === "delivered" || s.status === "awaiting") continue;
    regionFlow[s.destination] = (regionFlow[s.destination] ?? 0) + 1;
  }

  const activeCount = backhaulEvents.filter((e) => e.createdAt >= tenMinAgo).length;

  return { opportunities, regionFlow, activeCount };
}

function computeHealth(
  shipments: Shipment[],
  alerts: AlertItem[],
  maintenance: MaintenanceItem[]
): OperationalHealthSummary {
  // Treat "delivered" shipments as POD-pending demo signal proxy.
  const delayedPods = shipments.filter((s) => s.status === "delivered").length;
  const overdueInspections = maintenance.filter((m) => m.dueInDays <= 1).length;
  const maintenanceRisk = maintenance.filter(
    (m) => m.severity === "warn" || m.severity === "critical"
  ).length;
  const unreadEscalations = alerts.filter((a) => a.severity === "critical").length;
  const uploadAnomalies = alerts.filter((a) => a.kind === "vin").length;

  // Composite score — start at 100 then deduct.
  const deductions =
    delayedPods * 3 +
    overdueInspections * 8 +
    maintenanceRisk * 4 +
    unreadEscalations * 10 +
    uploadAnomalies * 5;
  const healthScore = Math.max(20, Math.min(100, 100 - deductions));

  const topIssues: HealthIssue[] = [];
  if (unreadEscalations > 0) {
    topIssues.push({
      id: "escalations",
      label: "Unread escalations",
      detail: `${unreadEscalations} critical alert${unreadEscalations === 1 ? "" : "s"} awaiting ack`,
      severity: "critical",
    });
  }
  if (overdueInspections > 0) {
    topIssues.push({
      id: "inspections",
      label: "Overdue inspections",
      detail: `${overdueInspections} unit${overdueInspections === 1 ? "" : "s"} past inspection window`,
      severity: "warn",
    });
  }
  if (maintenanceRisk > 0) {
    topIssues.push({
      id: "maintenance",
      label: "Maintenance risk",
      detail: `${maintenanceRisk} unit${maintenanceRisk === 1 ? "" : "s"} flagged for service`,
      severity: maintenanceRisk >= 3 ? "warn" : "info",
    });
  }
  if (uploadAnomalies > 0) {
    topIssues.push({
      id: "uploads",
      label: "Upload anomalies",
      detail: `${uploadAnomalies} VIN/upload mismatch${uploadAnomalies === 1 ? "" : "es"} detected`,
      severity: "warn",
    });
  }
  if (delayedPods > 0) {
    topIssues.push({
      id: "pods",
      label: "POD confirmations pending",
      detail: `${delayedPods} delivery POD${delayedPods === 1 ? "" : "s"} awaiting upload`,
      severity: "info",
    });
  }

  return {
    delayedPods,
    overdueInspections,
    maintenanceRisk,
    unreadEscalations,
    uploadAnomalies,
    healthScore,
    topIssues: topIssues.slice(0, 3),
  };
}

const TERMINAL: ShipmentStatus[] = ["delivered"];

function computeEcosystem(
  shipments: Shipment[],
  alerts: AlertItem[],
  aiEvents: AiEvent[],
  maintenance: MaintenanceItem[]
): EcosystemActivity {
  const now = Date.now();
  const oneMinAgo = now - 60_000;
  const telemetryActive = shipments.filter(
    (s) => s.status !== "delivered" && s.status !== "awaiting"
  ).length;
  // Route updates proxy: rolling shipments in non-stable states.
  const routeUpdates = shipments.filter(
    (s) => s.status === "delayed" || s.status === "weather" || s.status === "emergency"
  ).length;
  const aiEventsLastMin = aiEvents.filter((e) => e.createdAt >= oneMinAgo).length;
  const alertVolume = alerts.length;
  const deliveriesToday = shipments.filter((s) => TERMINAL.includes(s.status)).length;
  const inspectionsPending =
    maintenance.length + shipments.filter((s) => s.status === "awaiting").length;

  return {
    telemetryActive,
    routeUpdates,
    aiEventsLastMin,
    alertVolume,
    deliveriesToday,
    inspectionsPending,
  };
}

export function useHqIntel(): HqIntel {
  const { shipments, drivers, alerts, aiEvents, corridorEvents, maintenance } = useOps();

  const corridors = useMemo(() => computeCorridors(corridorEvents), [corridorEvents]);
  const driverOps = useMemo(() => computeDriverOps(drivers), [drivers]);
  const backhaul = useMemo(
    () => computeBackhaul(aiEvents, shipments),
    [aiEvents, shipments]
  );
  const health = useMemo(
    () => computeHealth(shipments, alerts, maintenance),
    [shipments, alerts, maintenance]
  );
  const ecosystem = useMemo(
    () => computeEcosystem(shipments, alerts, aiEvents, maintenance),
    [shipments, alerts, aiEvents, maintenance]
  );

  return { corridors, drivers: driverOps, backhaul, health, ecosystem };
}
