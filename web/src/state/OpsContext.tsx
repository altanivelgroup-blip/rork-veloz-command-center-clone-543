import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  EMERGENCIES,
  MAINTENANCE,
  type AlertItem,
  type Shipment,
  type Driver,
  type MaintenanceItem,
  type EmergencyEvent,
  type ShipmentStatus,
} from "@/lib/demoData";
import { useFirestoreOps } from "@/hooks/useFirestoreOps";
import { setShipmentStatus as fsSetShipmentStatus, batchPatchTelemetry } from "@/services/shipmentsService";
import { opsDebug } from "@/lib/opsDebug";
import { setDriverStatus as fsSetDriverStatus } from "@/services/driversService";
import { pushAlert } from "@/services/alertsService";
import { pushAiEvent, type AiEvent, type AiRecommendationType } from "@/services/aiEventsService";
import { resolveCorridorEvents, type CorridorEvent, type CorridorEventType } from "@/lib/corridors";
import { runIntegrityCheck, logIntegrityReport, integritySignature, type IntegrityReport } from "@/lib/integrity";

export interface FocusedRoute {
  origin: string;
  destination: string;
  shipmentId?: string;
  source: "card" | "alert" | "driver" | "map" | "emergency" | "ai" | "corridor";
}

interface OpsContextValue {
  shipments: Shipment[];
  alerts: AlertItem[];
  drivers: Driver[];
  maintenance: MaintenanceItem[];
  emergencies: EmergencyEvent[];
  aiInsights: string[];
  aiEvents: AiEvent[];
  /** id of currently selected shipment (drives the side drawer) */
  selectedShipmentId: string | null;
  setSelectedShipmentId: (id: string | null) => void;
  /** currently focused route on the map (highlighted with glow) */
  focusedRoute: FocusedRoute | null;
  setFocusedRoute: (r: FocusedRoute | null) => void;
  selectShipment: (id: string | null, source?: FocusedRoute["source"]) => void;
  focusDriver: (driver: Driver) => void;
  focusAlert: (alert: AlertItem) => void;
  focusEmergency: (e: EmergencyEvent) => void;
  focusAiEvent: (e: AiEvent) => void;
  /** Live corridor-level operational events derived from shipments. */
  corridorEvents: CorridorEvent[];
  /** Currently focused corridor id (highlight on map). */
  focusedCorridorId: string | null;
  focusCorridor: (id: string | null) => void;
  /** Lookup: shipment id → corridor events whose band it passes through. */
  corridorsByShipment: Record<string, CorridorEvent[]>;
  /** Mutations — write through Firestore; listeners reflect the change back. */
  updateShipmentStatus: (id: string, status: ShipmentStatus) => Promise<void>;
  updateDriverStatus: (id: string, status: Driver["status"]) => Promise<void>;
  /** Realtime connection status of the Firestore subscriptions. */
  liveStatus: "connecting" | "live" | "fallback" | "error";
}

const OpsContext = createContext<OpsContextValue | null>(null);

export function OpsProvider({ children }: { children: ReactNode }) {
  const { shipments: fsShipments, drivers: fsDrivers, alerts: fsAlerts, aiEvents, status: liveStatus } = useFirestoreOps();
  opsDebug.rerender("OpsProvider");

  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(null);
  const [focusedRoute, setFocusedRoute] = useState<FocusedRoute | null>(null);
  const [focusedCorridorId, setFocusedCorridorId] = useState<string | null>(null);
  // liveTick stays as an internal-only counter so it never invalidates the
  // exported context value (which would re-render every consumer every tick).
  const liveTickRef = useRef<number>(0);

  // Stable signature of the OD topology used by corridor resolution. Corridors
  // only care about (id, origin, destination) — NOT progress/eta telemetry.
  // Without this, every 6s telemetry batch rebuilt corridorEvents from scratch,
  // creating a new reference for every consumer and cascading re-renders
  // through the entire dashboard.
  const corridorTopologySig = useMemo<string>(
    () => fsShipments.map((s) => `${s.id}:${s.origin}>${s.destination}`).sort().join("|"),
    [fsShipments]
  );
  const driverTopologySig = useMemo<string>(
    () => fsDrivers.map((d) => `${d.id}:${d.shipmentId ?? ""}`).sort().join("|"),
    [fsDrivers]
  );

  // Derive live corridor events from current shipments / drivers. Re-computes
  // ONLY when the topology signature actually changes, not on every telemetry
  // snapshot. (Internal lookups read the latest collections via refs below.)
  const corridorEvents = useMemo<CorridorEvent[]>(
    () => resolveCorridorEvents(fsShipments, fsDrivers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [corridorTopologySig, driverTopologySig]
  );

  // Reverse lookup: shipment id → corridors whose band it passes through.
  const corridorsByShipment = useMemo<Record<string, CorridorEvent[]>>(() => {
    const map: Record<string, CorridorEvent[]> = {};
    for (const c of corridorEvents) {
      for (const sid of c.affectedShipmentIds) {
        if (!map[sid]) map[sid] = [];
        map[sid].push(c);
      }
    }
    return map;
  }, [corridorEvents]);

  // Keep latest collections in refs so the periodic write loop can read
  // current state without re-subscribing on every Firestore snapshot. Without
  // this, each write triggers a snapshot → effect re-runs → another write,
  // creating a runaway loop that blanks the dashboard.
  const shipmentsRef = useRef<Shipment[]>(fsShipments);
  const driversRef = useRef<Driver[]>(fsDrivers);
  const corridorsByShipmentRef = useRef<Record<string, CorridorEvent[]>>({});
  const liveStatusRef = useRef(liveStatus);
  shipmentsRef.current = fsShipments;
  driversRef.current = fsDrivers;
  corridorsByShipmentRef.current = corridorsByShipment;
  liveStatusRef.current = liveStatus;

  // Single owner of the live-tick interval. All periodic work (telemetry +
  // AI synthesis) runs inside ONE interval; previously two effects could
  // overlap and amplify write/render volume.
  useEffect(() => {
    opsDebug.intervalStart("ops-tick");
    const id = setInterval(() => {
      liveTickRef.current += 1;
      const tick = liveTickRef.current;
      if (liveStatusRef.current !== "live") return;

      // Telemetry: batch one Firestore commit every 6.4s (every other tick).
      if (tick % 2 === 0) {
        const rolling = shipmentsRef.current.filter(
          (s) => s.status !== "delivered" && s.status !== "awaiting"
        );
        // Cap at 8 to keep the batch predictable on very large fleets.
        const slice = rolling.slice(0, 8);
        const patches = slice.map((s) => {
          const delta = 0.4 + Math.random() * 1.0;
          const nextProgress = Math.min(99, Math.round((s.progress + delta) * 10) / 10);
          const nextEta = Math.max(2, s.etaMinutes - 1);
          return { id: s.id, patch: { progress: nextProgress, etaMinutes: nextEta } };
        });
        opsDebug.write("telemetry-batch", patches.length);
        void batchPatchTelemetry(patches).catch((e) => {
          opsDebug.warn("telemetry-batch failed", e);
        });
      }

      // AI synthesis: at most one event every 5 ticks (~16s). Fire-and-forget;
      // the subscription is limited server-side so growth is bounded.
      if (tick % 5 === 0) {
        synthesizeAiEvent(
          shipmentsRef.current,
          driversRef.current,
          corridorsByShipmentRef.current
        );
      }
    }, 3200);
    return () => {
      clearInterval(id);
      opsDebug.intervalStop("ops-tick");
    };
  }, []);

  // (Inline helper to keep the interval body small.) Synthesizes ONE AI event.
  const synthesizeAiEvent = (
    ships: Shipment[],
    drvs: Driver[],
    byShip: Record<string, CorridorEvent[]>
  ) => {
    if (ships.length === 0) return;

    const candidates = ships.filter((s) => s.status !== "delivered");
    if (candidates.length === 0) return;
    const ship = candidates[Math.floor(Math.random() * candidates.length)];
    const driver = drvs.find((d) => d.shipmentId === ship.id);
    // Prefer a corridor-driven recommendation when the shipment intersects one.
    const shipCorridors = byShip[ship.id] ?? [];
    if (shipCorridors.length > 0 && Math.random() < 0.65) {
      const corridor = shipCorridors[Math.floor(Math.random() * shipCorridors.length)];
      const typeMap: Record<CorridorEventType, AiRecommendationType> = {
        "severe-weather": "weather_reroute",
        traffic: "route_optimization",
        "hos-risk": "hos_warning",
        emergency: "route_optimization",
        maintenance: "maintenance",
        "high-delay": "route_optimization",
      };
      opsDebug.aiEvent(typeMap[corridor.type]);
      void pushAiEvent({
        type: typeMap[corridor.type],
        message: `${corridor.label} intersects ${ship.id} (${ship.origin} → ${ship.destination})`,
        recommendation: corridor.recommendation,
        confidence: 0.8 + Math.random() * 0.17,
        affectedShipmentId: ship.id,
        affectedDriverId: driver?.id,
        affectedCorridor: [ship.origin, ship.destination] as AiEvent["affectedCorridor"],
      }).catch((e) => opsDebug.warn("pushAiEvent failed", e));
      return;
    }

    const pool: { type: AiRecommendationType; message: string; recommendation: string }[] = [
      {
        type: "route_optimization",
        message: `Re-route detected for ${ship.id} — ${ship.origin} → ${ship.destination}`,
        recommendation: "Apply optimized corridor; saves ~22 min.",
      },
      {
        type: "backhaul",
        message: `Profitable backhaul near ${ship.destination} for ${driver?.name ?? ship.driverId}`,
        recommendation: "Auto-bid recommended (margin +14%).",
      },
      {
        type: "weather_reroute",
        message: `Weather cell intersects ${ship.origin}–${ship.destination} corridor`,
        recommendation: "Hold dispatch 35 min or reroute south.",
      },
      {
        type: "hos_warning",
        message: `${driver?.name ?? "Driver"} approaching HOS threshold`,
        recommendation: "Schedule relay swap at next hub.",
      },
    ];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    opsDebug.aiEvent(pick.type);
    void pushAiEvent({
      type: pick.type,
      message: pick.message,
      recommendation: pick.recommendation,
      confidence: 0.78 + Math.random() * 0.2,
      affectedShipmentId: ship.id,
      affectedDriverId: driver?.id,
    }).catch((e) => opsDebug.warn("pushAiEvent failed", e));
  };

  const selectShipment = useCallback(
    (id: string | null, source: FocusedRoute["source"] = "card") => {
      setSelectedShipmentId(id);
      if (!id) {
        setFocusedRoute(null);
        return;
      }
      const ship = fsShipments.find((s) => s.id === id);
      if (ship) {
        setFocusedRoute({ origin: ship.origin, destination: ship.destination, shipmentId: ship.id, source });
      }
    },
    [fsShipments]
  );

  const focusDriver = useCallback(
    (driver: Driver) => {
      if (driver.shipmentId) {
        selectShipment(driver.shipmentId, "driver");
      } else {
        setFocusedRoute({ origin: driver.baseCity, destination: driver.baseCity, source: "driver" });
        setSelectedShipmentId(null);
      }
    },
    [selectShipment]
  );

  const focusAlert = useCallback(
    (alert: AlertItem) => {
      if (alert.shipmentId) {
        selectShipment(alert.shipmentId, "alert");
        return;
      }
      if (alert.corridor) {
        setFocusedRoute({ origin: alert.corridor[0], destination: alert.corridor[1], source: "alert" });
        setSelectedShipmentId(null);
      }
    },
    [selectShipment]
  );

  const focusEmergency = useCallback(
    (e: EmergencyEvent) => {
      selectShipment(e.shipmentId, "emergency");
    },
    [selectShipment]
  );

  const focusCorridor = useCallback(
    (id: string | null) => {
      setFocusedCorridorId(id);
      if (!id) return;
      const c = corridorEvents.find((x) => x.id === id);
      if (!c) return;
      // Focus the first affected shipment's route if any, otherwise the
      // corridor endpoints (waypoint pair → nearest cities is implicit on map).
      if (c.affectedShipmentIds.length > 0) {
        const ship = fsShipments.find((s) => s.id === c.affectedShipmentIds[0]);
        if (ship) {
          setSelectedShipmentId(null);
          setFocusedRoute({
            origin: ship.origin,
            destination: ship.destination,
            source: "corridor",
          });
          return;
        }
      }
      // No live shipments — clear route focus but keep corridor highlighted.
      setSelectedShipmentId(null);
      setFocusedRoute(null);
    },
    [corridorEvents, fsShipments]
  );

  const focusAiEvent = useCallback(
    (e: AiEvent) => {
      if (e.affectedShipmentId) {
        selectShipment(e.affectedShipmentId, "ai");
        return;
      }
      if (e.affectedCorridor) {
        setFocusedRoute({ origin: e.affectedCorridor[0], destination: e.affectedCorridor[1], source: "ai" });
        setSelectedShipmentId(null);
      }
    },
    [selectShipment]
  );

  const updateShipmentStatus = useCallback(
    async (id: string, status: ShipmentStatus) => {
      try {
        await fsSetShipmentStatus(id, status);
        // Emit a coupled alert + AI event when a status change is operationally relevant.
        if (status === "emergency") {
          await pushAlert({
            kind: "emergency",
            title: `Emergency declared on ${id}`,
            detail: "Operator-initiated emergency status. Dispatch + roadside notified.",
            time: "now",
            severity: "critical",
            shipmentId: id,
          });
          await pushAiEvent({
            type: "route_optimization",
            message: `Emergency response plan generated for ${id}`,
            recommendation: "Dispatch nearest relief unit; notify recipient.",
            confidence: 0.96,
            affectedShipmentId: id,
          });
        } else if (status === "delayed") {
          await pushAlert({
            kind: "delay",
            title: `Delay flagged on ${id}`,
            detail: "Shipment status moved to delayed. ETA recalculation in progress.",
            time: "now",
            severity: "warn",
            shipmentId: id,
          });
          await pushAiEvent({
            type: "route_optimization",
            message: `ETA recalculation in progress for ${id}`,
            recommendation: "Notify customer; consider expedited backhaul on return leg.",
            confidence: 0.84,
            affectedShipmentId: id,
          });
        }
      } catch (e) {
        console.warn("[OpsContext] updateShipmentStatus failed", e);
      }
    },
    []
  );

  const updateDriverStatus = useCallback(
    async (id: string, status: Driver["status"]) => {
      try {
        await fsSetDriverStatus(id, status);
        if (status === "emergency") {
          const driver = fsDrivers.find((d) => d.id === id);
          await pushAlert({
            kind: "emergency",
            title: `Driver SOS — ${driver?.name ?? id}`,
            detail: "Driver triggered emergency status. Dispatch notified.",
            time: "now",
            severity: "critical",
            driverId: id,
            shipmentId: driver?.shipmentId,
          });
        }
      } catch (e) {
        console.warn("[OpsContext] updateDriverStatus failed", e);
      }
    },
    [fsDrivers]
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Ecosystem integrity probe. Runs synchronously over the already-shared
  // state — opens no new listeners and starts no new intervals. Debounced by
  // a stable topology signature so it only fires when the cross-surface
  // graph actually changes.
  // ─────────────────────────────────────────────────────────────────────────
  const lastIntegritySigRef = useRef<string>("");
  useEffect(() => {
    if (liveStatus === "connecting") return;
    const input = {
      shipments: fsShipments,
      drivers: fsDrivers,
      alerts: fsAlerts,
      aiEvents,
      corridorEvents,
      liveStatus,
    };
    const sig = integritySignature(input);
    if (sig === lastIntegritySigRef.current) return;
    lastIntegritySigRef.current = sig;
    const report = runIntegrityCheck(input);
    logIntegrityReport(report);
    if (typeof window !== "undefined") {
      (window as unknown as { __veloz_integrity?: IntegrityReport }).__veloz_integrity = report;
    }
  }, [fsShipments, fsDrivers, fsAlerts, aiEvents, corridorEvents, liveStatus]);

  // Derive human-readable AI insights from live aiEvents. If no events yet,
  // synthesize soft operational observations from the current ecosystem state
  // (shipments + corridors) rather than falling back to hardcoded copy.
  const aiInsights = useMemo<string[]>(() => {
    if (aiEvents.length > 0) return aiEvents.slice(0, 6).map((e) => e.message);

    const lines: string[] = [];
    const delayed = fsShipments.filter((s) => s.status === "delayed");
    const weather = fsShipments.filter((s) => s.status === "weather");
    const sos = fsShipments.filter((s) => s.status === "emergency");
    const rolling = fsShipments.filter((s) => s.status === "ontime");

    if (sos.length > 0) {
      lines.push(`${sos.length} active emergency event${sos.length === 1 ? "" : "s"} — dispatch monitoring`);
    }
    if (weather.length > 0) {
      const sample = weather[0];
      lines.push(`${weather.length} shipment${weather.length === 1 ? "" : "s"} on weather-impacted lane (${sample.origin}→${sample.destination})`);
    }
    if (delayed.length > 0) {
      const mins = delayed.reduce((a, s) => a + (s.delayMinutes ?? 0), 0);
      lines.push(`${delayed.length} delayed shipment${delayed.length === 1 ? "" : "s"} · ~${mins} min cumulative slip`);
    }
    const critC = corridorEvents.filter((c) => c.severity === "critical");
    if (critC.length > 0) {
      lines.push(`${critC[0].label} — ${critC[0].recommendation}`);
    }
    if (rolling.length > 0) {
      lines.push(`${rolling.length} shipment${rolling.length === 1 ? "" : "s"} rolling on-time across the network`);
    }
    if (lines.length === 0) {
      lines.push("Network idle — awaiting dispatch activity");
    }
    return lines.slice(0, 6);
  }, [aiEvents, fsShipments, corridorEvents]);

  const value: OpsContextValue = useMemo(
    () => ({
      shipments: fsShipments,
      alerts: fsAlerts,
      drivers: fsDrivers,
      maintenance: MAINTENANCE,
      emergencies: EMERGENCIES,
      aiInsights,
      aiEvents,
      selectedShipmentId,
      setSelectedShipmentId,
      focusedRoute,
      setFocusedRoute,
      selectShipment,
      focusDriver,
      focusAlert,
      focusEmergency,
      focusAiEvent,
      corridorEvents,
      focusedCorridorId,
      focusCorridor,
      corridorsByShipment,
      updateShipmentStatus,
      updateDriverStatus,
      liveStatus,
    }),
    [
      fsShipments,
      fsAlerts,
      fsDrivers,
      aiInsights,
      aiEvents,
      selectedShipmentId,
      focusedRoute,
      liveStatus,
      selectShipment,
      focusDriver,
      focusAlert,
      focusEmergency,
      focusAiEvent,
      corridorEvents,
      focusedCorridorId,
      focusCorridor,
      corridorsByShipment,
      updateShipmentStatus,
      updateDriverStatus,
    ]
  );

  return <OpsContext.Provider value={value}>{children}</OpsContext.Provider>;
}

export function useOps(): OpsContextValue {
  const ctx = useContext(OpsContext);
  if (!ctx) throw new Error("useOps must be used inside OpsProvider");
  return ctx;
}

/** Convenience: hook to grab the live Shipment object for the currently selected id. */
export function useSelectedShipment(): Shipment | null {
  const { selectedShipmentId, shipments } = useOps();
  return useMemo(
    () => shipments.find((s) => s.id === selectedShipmentId) ?? null,
    [shipments, selectedShipmentId]
  );
}

export type { Shipment, Driver, AlertItem, MaintenanceItem, EmergencyEvent, ShipmentStatus };
