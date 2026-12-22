import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { COLLECTIONS, db } from "@/lib/firestore";
import { normalizeAlertDoc } from "@/lib/firestoreMappers";
import type { AlertItem } from "@/lib/demoData";
import {
  classifyDocScope,
  isTenantDemoMode,
  recordCollectionScope,
  resolveTenantId,
  withTenant,
} from "@/lib/tenant";

/**
 * Firestore-shape alert. Adds a numeric `createdAt` so we can order by recency,
 * while keeping the legacy `time` field used by the UI ("1m", "4m"…).
 */
export interface AlertDoc extends AlertItem {
  createdAt: number;
}

export function subscribeAlerts(
  onChange: (alerts: AlertDoc[]) => void,
  onError?: (e: Error) => void
): Unsubscribe {
  const tenantId = resolveTenantId();
  const demo = isTenantDemoMode();
  // In demo mode we cannot use `where('tenantId')` AND `orderBy('createdAt')`
  // without a composite index, so we sort client-side. In production the
  // server-side filter is used and ordering is composed.
  const q = demo
    ? query(collection(db, COLLECTIONS.alerts), orderBy("createdAt", "desc"))
    : query(
        collection(db, COLLECTIONS.alerts),
        where("tenantId", "==", tenantId),
        orderBy("createdAt", "desc")
      );
  return onSnapshot(
    q,
    (snap) => {
      const raws = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      recordCollectionScope("alerts", raws.map((r) => r.data));
      const filtered = raws.filter((r) => {
        const scope = classifyDocScope(r.data, tenantId);
        return scope === "match" || (demo && scope === "untagged");
      });
      onChange(filtered.map((r, index) => normalizeAlertDoc(r.data, r.id, index)));
    },
    (err) => {
      console.warn("[alertsService] subscription error", err.message);
      onError?.(err);
    }
  );
}

export async function upsertAlert(a: AlertDoc): Promise<void> {
  await setDoc(doc(db, COLLECTIONS.alerts, a.id), withTenant({ ...a }), { merge: true });
}

export async function pushAlert(a: Omit<AlertDoc, "id" | "createdAt"> & { createdAt?: number }): Promise<void> {
  await addDoc(
    collection(db, COLLECTIONS.alerts),
    withTenant({ ...a, createdAt: a.createdAt ?? Date.now() })
  );
}
