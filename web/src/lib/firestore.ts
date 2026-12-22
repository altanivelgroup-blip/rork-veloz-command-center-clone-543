import { getFirestore, type Firestore } from "firebase/firestore";
import { firebaseApp } from "./firebase";

/**
 * Centralized Firestore instance. All services should import `db` from here
 * so we never accidentally spin up multiple Firestore clients.
 */
export const db: Firestore = getFirestore(firebaseApp);

/** Top-level collection names — keep in one place to avoid string drift. */
export const COLLECTIONS = {
  users: "users",
  drivers: "drivers",
  shipments: "shipments",
  alerts: "alerts",
  aiEvents: "aiEvents",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
