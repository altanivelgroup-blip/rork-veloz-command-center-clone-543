import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { COLLECTIONS, db } from "@/lib/firestore";
import { normalizeDriverDoc } from "@/lib/firestoreMappers";
import type { Driver } from "@/lib/demoData";
import {
  classifyDocScope,
  isTenantDemoMode,
  recordCollectionScope,
  resolveTenantId,
  withTenant,
} from "@/lib/tenant";

export function subscribeDrivers(
  onChange: (drivers: Driver[]) => void,
  onError?: (e: Error) => void
): Unsubscribe {
  const tenantId = resolveTenantId();
  const demo = isTenantDemoMode();
  const ref = demo
    ? collection(db, COLLECTIONS.drivers)
    : query(collection(db, COLLECTIONS.drivers), where("tenantId", "==", tenantId));
  return onSnapshot(
    ref,
    (snap) => {
      const raws = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      recordCollectionScope("drivers", raws.map((r) => r.data));
      const filtered = raws.filter((r) => {
        const scope = classifyDocScope(r.data, tenantId);
        return scope === "match" || (demo && scope === "untagged");
      });
      onChange(filtered.map((r, index) => normalizeDriverDoc(r.data, r.id, index)));
    },
    (err) => {
      console.warn("[driversService] subscription error", err.message);
      onError?.(err);
    }
  );
}

export async function upsertDriver(d: Driver): Promise<void> {
  await setDoc(doc(db, COLLECTIONS.drivers, d.id), withTenant({ ...d }), { merge: true });
}

export async function setDriverStatus(
  id: string,
  status: Driver["status"]
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.drivers, id), withTenant({ status }));
}
