import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { COLLECTIONS, db } from "@/lib/firestore";
import { normalizeShipmentDoc } from "@/lib/firestoreMappers";
import type { Shipment, ShipmentStatus } from "@/lib/demoData";
import {
  classifyDocScope,
  isTenantDemoMode,
  recordCollectionScope,
  resolveTenantId,
  withTenant,
} from "@/lib/tenant";

/**
 * Realtime subscription to the `shipments` collection, scoped to the
 * currently resolved tenant. In production we use a server-side `where`
 * filter; in demo mode we scan the collection so legacy untagged docs can
 * still hydrate the UI (and the tenant diagnostics still count any foreign
 * leakage as a hard failure signal).
 */
export function subscribeShipments(
  onChange: (shipments: Shipment[]) => void,
  onError?: (e: Error) => void
): Unsubscribe {
  const tenantId = resolveTenantId();
  const demo = isTenantDemoMode();
  const ref = demo
    ? collection(db, COLLECTIONS.shipments)
    : query(collection(db, COLLECTIONS.shipments), where("tenantId", "==", tenantId));
  return onSnapshot(
    ref,
    (snap) => {
      const raws = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      recordCollectionScope("shipments", raws.map((r) => r.data));
      const filtered = raws.filter((r) => {
        const scope = classifyDocScope(r.data, tenantId);
        return scope === "match" || (demo && scope === "untagged");
      });
      const list: Shipment[] = filtered.map((r, index) =>
        normalizeShipmentDoc(r.data, r.id, index)
      );
      onChange(list);
    },
    (err) => {
      console.warn("[shipmentsService] subscription error", err.message);
      onError?.(err);
    }
  );
}

/** Upsert a shipment (used by seeding + status mutations). Stamps tenantId. */
export async function upsertShipment(s: Shipment): Promise<void> {
  await setDoc(doc(db, COLLECTIONS.shipments, s.id), withTenant({ ...s }), { merge: true });
}

/** Update only the status of a shipment — drives map color + alert sync. */
export async function setShipmentStatus(
  id: string,
  status: ShipmentStatus
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.shipments, id), withTenant({ status }));
}

/** Bump progress / eta for an in-flight shipment. */
export async function patchShipmentTelemetry(
  id: string,
  patch: Partial<Pick<Shipment, "progress" | "etaMinutes" | "weatherImpact" | "riskScore">>
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.shipments, id), withTenant({ ...patch }));
}

/**
 * Batched telemetry write — applies all rolling shipment patches in a single
 * Firestore commit, so the collection emits ONE snapshot per cycle instead of
 * N (which previously caused cascading re-render storms in the dashboard).
 */
export async function batchPatchTelemetry(
  patches: { id: string; patch: Partial<Pick<Shipment, "progress" | "etaMinutes" | "weatherImpact" | "riskScore">> }[]
): Promise<void> {
  if (patches.length === 0) return;
  const batch = writeBatch(db);
  for (const { id, patch } of patches) {
    batch.update(doc(db, COLLECTIONS.shipments, id), withTenant({ ...patch }));
  }
  await batch.commit();
}
