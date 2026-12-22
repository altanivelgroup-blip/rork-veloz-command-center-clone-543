import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { COLLECTIONS, db } from "@/lib/firestore";
import { normalizeAiEventDoc } from "@/lib/firestoreMappers";
import type { CITIES } from "@/lib/demoData";
import {
  classifyDocScope,
  isTenantDemoMode,
  recordCollectionScope,
  resolveTenantId,
  withTenant,
} from "@/lib/tenant";

export type AiRecommendationType =
  | "backhaul"
  | "route_optimization"
  | "weather_reroute"
  | "hos_warning"
  | "vin_check"
  | "maintenance";

export interface AiEvent {
  id: string;
  type: AiRecommendationType;
  message: string;
  recommendation: string;
  confidence: number; // 0..1
  affectedShipmentId?: string;
  affectedDriverId?: string;
  affectedCorridor?: [keyof typeof CITIES, keyof typeof CITIES];
  createdAt: number;
}

export function subscribeAiEvents(
  onChange: (events: AiEvent[]) => void,
  onError?: (e: Error) => void
): Unsubscribe {
  const tenantId = resolveTenantId();
  const demo = isTenantDemoMode();
  // Cap at 50 — prevents unbounded growth from runaway synthesizers and keeps
  // snapshot payload predictable for the live AI feed.
  const q = demo
    ? query(collection(db, COLLECTIONS.aiEvents), orderBy("createdAt", "desc"), limit(50))
    : query(
        collection(db, COLLECTIONS.aiEvents),
        where("tenantId", "==", tenantId),
        orderBy("createdAt", "desc"),
        limit(50)
      );
  return onSnapshot(
    q,
    (snap) => {
      const raws = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      recordCollectionScope("aiEvents", raws.map((r) => r.data));
      const filtered = raws.filter((r) => {
        const scope = classifyDocScope(r.data, tenantId);
        return scope === "match" || (demo && scope === "untagged");
      });
      onChange(filtered.map((r, index) => normalizeAiEventDoc(r.data, r.id, index)));
    },
    (err) => {
      console.warn("[aiEventsService] subscription error", err.message);
      onError?.(err);
    }
  );
}

export async function upsertAiEvent(e: AiEvent): Promise<void> {
  await setDoc(doc(db, COLLECTIONS.aiEvents, e.id), withTenant({ ...e }), { merge: true });
}

export async function pushAiEvent(
  e: Omit<AiEvent, "id" | "createdAt"> & { createdAt?: number }
): Promise<void> {
  await addDoc(
    collection(db, COLLECTIONS.aiEvents),
    withTenant({ ...e, createdAt: e.createdAt ?? Date.now() })
  );
}
