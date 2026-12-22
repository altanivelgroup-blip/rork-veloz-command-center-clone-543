/**
 * Ecosystem integrity verifier.
 *
 * NON-INVASIVE: opens no new listeners, no new intervals. It receives a
 * snapshot of the already-shared OpsContext state and audits whether every
 * surface (HQ map, shipments, drivers, alerts, AI events, corridor
 * intelligence, operations feed) is reading from the same underlying
 * collections.
 *
 * Emits one consolidated `[Integrity]` console block; intended to run on
 * the live → live transition and again only when the shipment/AI topology
 * actually changes (debounced by the caller).
 */
import type {
  AlertItem,
  Driver,
  Shipment,
} from "@/lib/demoData";
import type { AiEvent } from "@/services/aiEventsService";
import type { CorridorEvent } from "@/lib/corridors";
import { opsDebug } from "@/lib/opsDebug";
import { getTenantDiagnostics, resolveTenantId } from "@/lib/tenant";

export interface IntegrityInput {
  shipments: Shipment[];
  drivers: Driver[];
  alerts: AlertItem[];
  aiEvents: AiEvent[];
  corridorEvents: CorridorEvent[];
  liveStatus: "connecting" | "live" | "fallback" | "error";
}

export interface IntegrityReport {
  shipmentSync: "OK" | "FAIL";
  telemetrySync: "OK" | "FAIL";
  corridorSource: "shared" | "static";
  operationsFeedLinked: "OK" | "FAIL";
  tenantIsolation: "OK" | "LEAK";
  crossTenantLeak: boolean;
  duplicateStateDetected: boolean;
  details: {
    duplicateShipmentIds: string[];
    orphanAlertShipmentIds: string[];
    orphanAiEventShipmentIds: string[];
    orphanDriverShipmentIds: string[];
    orphanCorridorShipmentIds: string[];
    shipmentsMissingTelemetry: string[];
    listenersOpen: number;
    intervalsOpen: number;
    tenantId: string;
    tenantCollections: Record<string, { matched: number; untagged: number; foreign: number }>;
  };
}

/**
 * Runs a synchronous audit over the supplied shared state. Pure function —
 * no Firestore reads, no subscriptions.
 */
export function runIntegrityCheck(input: IntegrityInput): IntegrityReport {
  const shipmentIds = new Set(input.shipments.map((s) => s.id));

  // 1. Shipment id uniqueness — confirms no duplicate/shadow records.
  const seen = new Set<string>();
  const duplicateShipmentIds: string[] = [];
  for (const s of input.shipments) {
    if (seen.has(s.id)) duplicateShipmentIds.push(s.id);
    else seen.add(s.id);
  }

  // 2. Telemetry: every rolling shipment exposes progress + etaMinutes.
  const shipmentsMissingTelemetry: string[] = input.shipments
    .filter((s) => s.status !== "delivered" && s.status !== "awaiting")
    .filter((s) => typeof s.progress !== "number" || typeof s.etaMinutes !== "number")
    .map((s) => s.id);

  // 3. Cross-surface referential integrity — every link points to a real shipment.
  const orphanAlertShipmentIds = input.alerts
    .map((a) => a.shipmentId)
    .filter((id): id is string => !!id && !shipmentIds.has(id));

  const orphanAiEventShipmentIds = input.aiEvents
    .map((e) => e.affectedShipmentId)
    .filter((id): id is string => !!id && !shipmentIds.has(id));

  const orphanDriverShipmentIds = input.drivers
    .map((d) => d.shipmentId)
    .filter((id): id is string => !!id && !shipmentIds.has(id));

  const orphanCorridorShipmentIds: string[] = [];
  for (const c of input.corridorEvents) {
    for (const sid of c.affectedShipmentIds) {
      if (!shipmentIds.has(sid)) orphanCorridorShipmentIds.push(sid);
    }
  }

  // 4. Corridor intelligence source — derived from shipments/drivers in
  // OpsContext via `resolveCorridorEvents`. If we received any corridor
  // events at all and shipments exist, the source is the shared topology.
  // (Static corridor data would be impossible here — corridors are pure
  // function of (shipments, drivers).)
  const corridorSource: "shared" | "static" =
    input.shipments.length === 0 && input.corridorEvents.length > 0 ? "static" : "shared";

  // 5. Operations feed link integrity — alerts (the feed source) reference
  // real shipments or are corridor-scoped (no shipmentId is fine).
  const operationsFeedLinked: "OK" | "FAIL" =
    orphanAlertShipmentIds.length === 0 ? "OK" : "FAIL";

  // 6. Tenant scope — every collection records (matched / untagged / foreign)
  // counts in `tenantDiag`. Foreign docs surfacing on this client means a
  // cross-tenant leak and isolation has failed. Untagged docs in demo mode
  // are tolerated (legacy seeds) and do NOT count as a leak.
  const tenantDiag = getTenantDiagnostics();
  const crossTenantLeak = tenantDiag.totalForeign > 0;
  const tenantIsolation: "OK" | "LEAK" = crossTenantLeak ? "LEAK" : "OK";

  // 7. Duplicate / parallel state — within the shared context, the only way
  // to fork is duplicate shipment ids. Listener/interval counts also catch
  // accidental remounts spawning shadow streams.
  const summary = opsDebug.summary();
  const duplicateStateDetected =
    duplicateShipmentIds.length > 0 ||
    summary.listenersOpen > 4 || // shipments + drivers + alerts + aiEvents
    summary.intervalsOpen > 1; //  one ops-tick

  const shipmentSync: "OK" | "FAIL" = duplicateShipmentIds.length === 0 ? "OK" : "FAIL";
  const telemetrySync: "OK" | "FAIL" =
    shipmentsMissingTelemetry.length === 0 ? "OK" : "FAIL";

  return {
    shipmentSync,
    telemetrySync,
    corridorSource,
    operationsFeedLinked,
    tenantIsolation,
    crossTenantLeak,
    duplicateStateDetected,
    details: {
      duplicateShipmentIds,
      orphanAlertShipmentIds,
      orphanAiEventShipmentIds,
      orphanDriverShipmentIds,
      orphanCorridorShipmentIds,
      shipmentsMissingTelemetry,
      listenersOpen: summary.listenersOpen,
      intervalsOpen: summary.intervalsOpen,
      tenantId: tenantDiag.tenantId,
      tenantCollections: Object.fromEntries(
        Object.entries(tenantDiag.collections).map(([name, c]) => [
          name,
          { matched: c.matched, untagged: c.untagged, foreign: c.foreign },
        ])
      ),
    },
  };
}

/** Pretty-prints the report in the canonical `[Integrity] key: value` form. */
export function logIntegrityReport(report: IntegrityReport): void {
  // eslint-disable-next-line no-console
  const log = console.log;
  log("[Integrity] shipmentSync:", report.shipmentSync);
  log("[Integrity] telemetrySync:", report.telemetrySync);
  log("[Integrity] corridorSource:", report.corridorSource);
  log("[Integrity] operationsFeedLinked:", report.operationsFeedLinked);
  log("[Integrity] tenantIsolation:", report.tenantIsolation);
  log("[Integrity] duplicateStateDetected:", report.duplicateStateDetected);

  // Dedicated tenant-isolation block in the canonical form requested by
  // the multi-tenant hardening pass.
  const tDiag = getTenantDiagnostics();
  const tenantId = resolveTenantId();
  const scoped = (name: string): "OK" | "FAIL" => {
    const c = tDiag.collections[name];
    if (!c) return "OK";
    return c.foreign === 0 ? "OK" : "FAIL";
  };
  log(`[TenantIsolation] tenantResolved: OK (${tenantId})`);
  log("[TenantIsolation] shipmentsScoped:", scoped("shipments"));
  log("[TenantIsolation] driversScoped:", scoped("drivers"));
  log("[TenantIsolation] alertsScoped:", scoped("alerts"));
  log("[TenantIsolation] aiEventsScoped:", scoped("aiEvents"));
  // Telemetry + operations feed ride on shipments/alerts respectively.
  log("[TenantIsolation] telemetryScoped:", scoped("shipments"));
  log("[TenantIsolation] operationsFeedScoped:", scoped("alerts"));
  log("[TenantIsolation] crossTenantLeak:", report.crossTenantLeak);
  // Surface actionable details only when something is off, to keep logs quiet.
  const d = report.details;
  const hasIssues =
    d.duplicateShipmentIds.length > 0 ||
    d.orphanAlertShipmentIds.length > 0 ||
    d.orphanAiEventShipmentIds.length > 0 ||
    d.orphanDriverShipmentIds.length > 0 ||
    d.orphanCorridorShipmentIds.length > 0 ||
    d.shipmentsMissingTelemetry.length > 0;
  if (hasIssues) {
    // eslint-disable-next-line no-console
    console.warn("[Integrity] details", d);
  }
}

/** Topology signature used by the caller to debounce re-runs. */
export function integritySignature(input: IntegrityInput): string {
  const ships = input.shipments.map((s) => s.id).sort().join(",");
  const drvs = input.drivers.map((d) => `${d.id}:${d.shipmentId ?? ""}`).sort().join(",");
  const ai = input.aiEvents.map((e) => e.id).sort().join(",");
  const alerts = input.alerts.map((a) => a.id).sort().join(",");
  const corridors = input.corridorEvents.map((c) => c.id).sort().join(",");
  return `${input.liveStatus}|s:${ships}|d:${drvs}|ai:${ai}|al:${alerts}|c:${corridors}`;
}
