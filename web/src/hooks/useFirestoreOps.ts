import { useEffect, useState } from "react";
import {
  ALERTS as FALLBACK_ALERTS,
  DRIVERS as FALLBACK_DRIVERS,
  SHIPMENTS as FALLBACK_SHIPMENTS,
  type AlertItem,
  type Driver,
  type Shipment,
} from "@/lib/demoData";
import { subscribeShipments } from "@/services/shipmentsService";
import { subscribeDrivers } from "@/services/driversService";
import { subscribeAlerts, type AlertDoc } from "@/services/alertsService";
import { subscribeAiEvents, type AiEvent } from "@/services/aiEventsService";
import { seedFirestoreIfEmpty } from "@/services/seedFirestore";
import { opsDebug } from "@/lib/opsDebug";

export interface FirestoreOpsState {
  shipments: Shipment[];
  drivers: Driver[];
  alerts: AlertItem[];
  aiEvents: AiEvent[];
  /**
   * connecting — initial state, waiting for first snapshot
   * live       — at least one realtime snapshot has arrived with data
   * fallback   — no Firestore data after grace window, dashboard is running on bundled mock
   * error      — a subscription failed (rules / network / quota)
   */
  status: "connecting" | "live" | "fallback" | "error";
  error: string | null;
}

/**
 * Single hook that owns all realtime Firestore subscriptions for the
 * operational dataset. Components read from `useOps()`; that context is
 * powered by this hook. Falls back to bundled mock data when Firestore
 * is unreachable so the dashboard never goes blank.
 */
// Module-scoped guard so React StrictMode (or accidental remounts) can never
// open a second set of Firestore listeners. The first mount owns the
// subscriptions for the lifetime of the page.
let listenersInitialized = false;

export function useFirestoreOps(): FirestoreOpsState {
  const [shipments, setShipments] = useState<Shipment[]>(FALLBACK_SHIPMENTS);
  const [drivers, setDrivers] = useState<Driver[]>(FALLBACK_DRIVERS);
  const [alerts, setAlerts] = useState<AlertItem[]>(FALLBACK_ALERTS);
  const [aiEvents, setAiEvents] = useState<AiEvent[]>([]);
  const [status, setStatus] = useState<FirestoreOpsState["status"]>("connecting");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (listenersInitialized) {
      opsDebug.warn("useFirestoreOps mounted twice — reusing existing listeners (no-op)");
      return;
    }
    listenersInitialized = true;
    let cancelled = false;
    let hasLiveData = false;
    let hasError = false;

    const markLive = (hadData: boolean) => {
      if (cancelled || hasError) return;
      if (hadData && !hasLiveData) {
        hasLiveData = true;
        setStatus("live");
      }
    };

    const handleError = (e: Error) => {
      if (cancelled) return;
      hasError = true;
      setStatus("error");
      setError(e.message);
    };

    // If no live data and no error within a grace window, surface that we're
    // running on bundled mock data so operators know what they're looking at.
    const fallbackTimer = setTimeout(() => {
      if (cancelled || hasLiveData || hasError) return;
      setStatus("fallback");
    }, 6000);

    // Seed (idempotent). If this fails we still attempt to subscribe — the
    // fallback mock data will continue to drive the UI in that case.
    seedFirestoreIfEmpty().catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn("[useFirestoreOps] seed failed", msg);
    });

    opsDebug.listenerOpen("shipments");
    const unsubShipments = subscribeShipments((list) => {
      if (cancelled) return;
      opsDebug.snapshot("shipments");
      if (list.length > 0) setShipments(list);
      markLive(list.length > 0);
    }, handleError);

    opsDebug.listenerOpen("drivers");
    const unsubDrivers = subscribeDrivers((list) => {
      if (cancelled) return;
      opsDebug.snapshot("drivers");
      if (list.length > 0) setDrivers(list);
      markLive(list.length > 0);
    }, handleError);

    opsDebug.listenerOpen("alerts");
    const unsubAlerts = subscribeAlerts((list) => {
      if (cancelled) return;
      opsDebug.snapshot("alerts");
      if (list.length > 0) setAlerts(list);
      markLive(list.length > 0);
    }, handleError);

    opsDebug.listenerOpen("aiEvents");
    const unsubAiEvents = subscribeAiEvents((list) => {
      if (cancelled) return;
      opsDebug.snapshot("aiEvents");
      setAiEvents(list);
      markLive(list.length > 0);
    }, handleError);

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      unsubShipments();
      opsDebug.listenerClose("shipments");
      unsubDrivers();
      opsDebug.listenerClose("drivers");
      unsubAlerts();
      opsDebug.listenerClose("alerts");
      unsubAiEvents();
      opsDebug.listenerClose("aiEvents");
      listenersInitialized = false;
    };
  }, []);

  return { shipments, drivers, alerts, aiEvents, status, error };
}
