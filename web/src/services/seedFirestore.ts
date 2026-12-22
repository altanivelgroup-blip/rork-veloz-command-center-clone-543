import { collection, getDocs, limit, query, writeBatch, doc } from "firebase/firestore";
import { COLLECTIONS, db } from "@/lib/firestore";
import {
  ALERTS as MOCK_ALERTS,
  DRIVERS as MOCK_DRIVERS,
  SHIPMENTS as MOCK_SHIPMENTS,
} from "@/lib/demoData";
import { withTenant } from "@/lib/tenant";
import type { AiEvent } from "./aiEventsService";
import type { AlertDoc } from "./alertsService";

const SEED_AI_EVENTS: AiEvent[] = [
  {
    id: "ai-1001",
    type: "backhaul",
    message: "Profitable backhaul matched near Phoenix",
    recommendation: "Re-route VLZ-48201 via PHX → LAX return leg • +$2,840 est. revenue",
    confidence: 0.92,
    affectedShipmentId: "VLZ-48201",
    affectedCorridor: ["PHX", "LAX"],
    createdAt: Date.now() - 60_000 * 7,
  },
  {
    id: "ai-1002",
    type: "weather_reroute",
    message: "Severe winter system impacting I-80 corridor",
    recommendation: "Reroute VLZ-48224 via I-70 → save ~94 min and reduce risk by 38%",
    confidence: 0.87,
    affectedShipmentId: "VLZ-48224",
    affectedCorridor: ["DEN", "CHI"],
    createdAt: Date.now() - 60_000 * 4,
  },
  {
    id: "ai-1003",
    type: "hos_warning",
    message: "Driver Daniel Okafor approaching HOS threshold",
    recommendation: "Schedule mandatory rest at next service plaza within 38 min",
    confidence: 0.99,
    affectedShipmentId: "VLZ-48269",
    affectedDriverId: "D-08",
    createdAt: Date.now() - 60_000 * 22,
  },
  {
    id: "ai-1004",
    type: "vin_check",
    message: "VIN mismatch risk detected on VLZ-48269",
    recommendation: "Driver should re-scan unit VIN before next checkpoint",
    confidence: 0.74,
    affectedShipmentId: "VLZ-48269",
    createdAt: Date.now() - 60_000 * 18,
  },
  {
    id: "ai-1005",
    type: "route_optimization",
    message: "Network re-optimization available",
    recommendation: "Cross-fleet re-route saves 47 min across 4 active shipments",
    confidence: 0.81,
    createdAt: Date.now() - 60_000 * 11,
  },
];

const SEED_ALERTS: AlertDoc[] = MOCK_ALERTS.map((a, idx) => ({
  ...a,
  createdAt: Date.now() - (idx + 1) * 60_000,
}));

async function isCollectionEmpty(name: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, name), limit(1)));
  return snap.empty;
}

/**
 * Idempotent seed. Only writes when a collection is empty.
 * Returns true if any seeding actually happened.
 */
export async function seedFirestoreIfEmpty(): Promise<boolean> {
  let seeded = false;

  if (await isCollectionEmpty(COLLECTIONS.shipments)) {
    const batch = writeBatch(db);
    MOCK_SHIPMENTS.forEach((s) => {
      batch.set(doc(db, COLLECTIONS.shipments, s.id), withTenant({ ...s }));
    });
    await batch.commit();
    seeded = true;
  }

  if (await isCollectionEmpty(COLLECTIONS.drivers)) {
    const batch = writeBatch(db);
    MOCK_DRIVERS.forEach((d) => {
      batch.set(doc(db, COLLECTIONS.drivers, d.id), withTenant({ ...d }));
    });
    await batch.commit();
    seeded = true;
  }

  if (await isCollectionEmpty(COLLECTIONS.alerts)) {
    const batch = writeBatch(db);
    SEED_ALERTS.forEach((a) => {
      batch.set(doc(db, COLLECTIONS.alerts, a.id), withTenant({ ...a }));
    });
    await batch.commit();
    seeded = true;
  }

  if (await isCollectionEmpty(COLLECTIONS.aiEvents)) {
    const batch = writeBatch(db);
    SEED_AI_EVENTS.forEach((e) => {
      batch.set(doc(db, COLLECTIONS.aiEvents, e.id), withTenant({ ...e }));
    });
    await batch.commit();
    seeded = true;
  }

  return seeded;
}
