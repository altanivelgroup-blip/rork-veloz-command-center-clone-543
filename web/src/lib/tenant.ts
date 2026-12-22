/**
 * Canonical tenant resolver + scoping helpers.
 *
 * Every operational document (shipments / drivers / alerts / aiEvents) carries
 * a `tenantId`. All reads scope to the resolved tenant; all writes stamp it.
 *
 * Backward compatibility:
 *   - In demo / dev mode we ALSO surface legacy docs that pre-date the
 *     tenantId migration (i.e. `tenantId` missing). This keeps the seeded
 *     demo dataset rendering while new writes are always scoped.
 *   - In production mode only docs whose `tenantId` exactly matches the
 *     resolved tenant are surfaced; foreign docs are filtered out and counted
 *     as a leak signal for the integrity probe.
 *
 * NO new Firestore listeners. NO new intervals. NO new collections.
 */

const RAW_TENANT_ID =
  (import.meta.env.VITE_TENANT_ID as string | undefined) ??
  (import.meta.env.VITE_COMPANY_ID as string | undefined) ??
  (import.meta.env.VITE_ORG_ID as string | undefined) ??
  "veloz-demo";

const TENANT_ID = RAW_TENANT_ID.trim();
const DEMO_MODE = Boolean(import.meta.env.DEV);

let resolvedLogged = false;

/**
 * Canonical resolver. Every write/read path MUST funnel through this.
 * Returns a stable string identifier for the current operational tenant.
 */
export function resolveTenantId(): string {
  if (!resolvedLogged) {
    resolvedLogged = true;
    // eslint-disable-next-line no-console
    console.log(`[TenantIsolation] tenantResolved: OK (${TENANT_ID})`);
  }
  return TENANT_ID;
}

/** Whether we're running in demo/dev mode (legacy untagged docs are tolerated). */
export function isTenantDemoMode(): boolean {
  return DEMO_MODE;
}

export type DocScope = "match" | "untagged" | "foreign";

/** Classify a raw Firestore doc payload against the resolved tenant. */
export function classifyDocScope(raw: unknown, tenantId: string = resolveTenantId()): DocScope {
  if (!raw || typeof raw !== "object") return "untagged";
  const value = (raw as Record<string, unknown>).tenantId
    ?? (raw as Record<string, unknown>).companyId
    ?? (raw as Record<string, unknown>).organizationId;
  if (typeof value !== "string" || value.trim().length === 0) return "untagged";
  return value.trim() === tenantId ? "match" : "foreign";
}

/** Stamps the resolved tenantId onto an outbound write payload. */
export function withTenant<T extends Record<string, unknown>>(data: T): T & { tenantId: string } {
  return { ...data, tenantId: resolveTenantId() };
}

// ───────────────────────────────────────────────────────────────────────────
// Lightweight in-memory diagnostics — read by the integrity probe so we can
// emit `[TenantIsolation]` logs and the `crossTenantLeak` signal without
// opening any additional listeners.
// ───────────────────────────────────────────────────────────────────────────

export interface TenantCollectionDiag {
  matched: number;
  untagged: number;
  foreign: number;
  lastUpdated: number;
}

export interface TenantDiagnostics {
  tenantId: string;
  demoMode: boolean;
  totalMatched: number;
  totalUntagged: number;
  totalForeign: number;
  collections: Record<string, TenantCollectionDiag>;
}

const diag: TenantDiagnostics = {
  tenantId: TENANT_ID,
  demoMode: DEMO_MODE,
  totalMatched: 0,
  totalUntagged: 0,
  totalForeign: 0,
  collections: {},
};

/**
 * Called by each subscribeXxx() with the raw doc payloads (BEFORE filtering).
 * Records counts so the integrity probe can detect cross-tenant leakage even
 * when filtering masks it.
 */
export function recordCollectionScope(name: string, rawDocs: unknown[]): void {
  const tenantId = resolveTenantId();
  let matched = 0;
  let untagged = 0;
  let foreign = 0;
  for (const raw of rawDocs) {
    const scope = classifyDocScope(raw, tenantId);
    if (scope === "match") matched++;
    else if (scope === "untagged") untagged++;
    else foreign++;
  }
  // Replace per-collection counters (snapshots are authoritative each tick).
  const prev = diag.collections[name];
  if (prev) {
    diag.totalMatched -= prev.matched;
    diag.totalUntagged -= prev.untagged;
    diag.totalForeign -= prev.foreign;
  }
  diag.collections[name] = { matched, untagged, foreign, lastUpdated: Date.now() };
  diag.totalMatched += matched;
  diag.totalUntagged += untagged;
  diag.totalForeign += foreign;
}

export function getTenantDiagnostics(): TenantDiagnostics {
  return diag;
}

if (typeof window !== "undefined") {
  (window as unknown as { __veloz_tenant?: () => TenantDiagnostics }).__veloz_tenant =
    () => getTenantDiagnostics();
}
