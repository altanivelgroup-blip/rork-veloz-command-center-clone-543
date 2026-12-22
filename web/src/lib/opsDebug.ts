/**
 * Lightweight debug instrumentation for the realtime ops layer.
 *
 * In Vite dev (`import.meta.env.DEV`) this is ON by default so we get
 * console summaries automatically. In production it's OFF unless the
 * operator flips `window.__veloz_debug = true` or sets
 * `VITE_DEBUG_OPS=1` at build time. When disabled, all calls are
 * cheap counter increments (no console output, no listeners).
 *
 * Counters track lifetime totals AND rolling 1-minute rates so we can
 * surface writes/sec, snapshots/sec, AI events/min, and map
 * rerenders/min without keeping unbounded history.
 */

type CountMap = Record<string, number>;

interface Counters {
  listenersOpen: number;
  listenersOpened: number;
  listenersClosed: number;
  intervalsOpen: number;
  writes: CountMap;
  aiEvents: number;
  snapshots: CountMap;
  rerenders: CountMap;
}

interface RateBucket {
  // ring buffer of (timestampMs, value) — small, bounded.
  samples: { t: number; v: number }[];
}

const counters: Counters = {
  listenersOpen: 0,
  listenersOpened: 0,
  listenersClosed: 0,
  intervalsOpen: 0,
  writes: {},
  aiEvents: 0,
  snapshots: {},
  rerenders: {},
};

const rateBuckets: Record<string, RateBucket> = {};
const RATE_WINDOW_MS = 60_000;

function pushRate(key: string, v = 1): void {
  const b = rateBuckets[key] ?? (rateBuckets[key] = { samples: [] });
  const now = Date.now();
  b.samples.push({ t: now, v });
  // trim
  const cutoff = now - RATE_WINDOW_MS;
  while (b.samples.length > 0 && b.samples[0].t < cutoff) b.samples.shift();
  // hard cap to avoid pathological growth if clock jumps
  if (b.samples.length > 5_000) b.samples.splice(0, b.samples.length - 5_000);
}

/** Sum over the rolling window. */
function ratePerMinute(key: string): number {
  const b = rateBuckets[key];
  if (!b || b.samples.length === 0) return 0;
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  let sum = 0;
  for (const s of b.samples) if (s.t >= cutoff) sum += s.v;
  return sum;
}

function ratePerSecond(key: string): number {
  return Math.round((ratePerMinute(key) / 60) * 100) / 100;
}

function isEnabled(): boolean {
  try {
    if (typeof window !== "undefined") {
      const w = window as unknown as { __veloz_debug?: boolean };
      if (w.__veloz_debug === false) return false;
      if (w.__veloz_debug === true) return true;
    }
    if (typeof import.meta !== "undefined") {
      if (import.meta.env?.VITE_DEBUG_OPS === "1") return true;
      if (import.meta.env?.DEV) return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

let summaryTimer: ReturnType<typeof setInterval> | null = null;
function ensureSummaryLoop(): void {
  if (summaryTimer || !isEnabled()) return;
  summaryTimer = setInterval(() => {
    // eslint-disable-next-line no-console
    console.log("[ops-debug]", opsDebug.summary());
  }, 15_000);
}

// Auto-start the summary loop on module load when enabled (dev default).
if (typeof window !== "undefined" && isEnabled()) {
  ensureSummaryLoop();
}

export interface OpsDebugSummary {
  listenersOpen: number;
  listenersOpened: number;
  listenersClosed: number;
  intervalsOpen: number;
  writesTotal: number;
  writesPerSec: number;
  writesByKind: CountMap;
  snapshotsTotal: number;
  snapshotsPerSec: number;
  snapshotsByCollection: CountMap;
  aiEventsTotal: number;
  aiEventsPerMin: number;
  rerendersByComponent: CountMap;
  rerendersPerMin: CountMap;
}

export const opsDebug = {
  isEnabled,
  listenerOpen(name: string): void {
    counters.listenersOpen += 1;
    counters.listenersOpened += 1;
    if (isEnabled()) {
      ensureSummaryLoop();
      // eslint-disable-next-line no-console
      console.log("[ops-debug] listener+", name, "open=", counters.listenersOpen);
    }
  },
  listenerClose(name: string): void {
    counters.listenersOpen = Math.max(0, counters.listenersOpen - 1);
    counters.listenersClosed += 1;
    if (isEnabled()) {
      // eslint-disable-next-line no-console
      console.log("[ops-debug] listener-", name, "open=", counters.listenersOpen);
    }
  },
  snapshot(name: string): void {
    counters.snapshots[name] = (counters.snapshots[name] ?? 0) + 1;
    pushRate(`snapshot:${name}`);
    pushRate("snapshot:all");
  },
  intervalStart(name: string): void {
    counters.intervalsOpen += 1;
    if (isEnabled()) {
      // eslint-disable-next-line no-console
      console.log("[ops-debug] interval+", name, "open=", counters.intervalsOpen);
    }
  },
  intervalStop(name: string): void {
    counters.intervalsOpen = Math.max(0, counters.intervalsOpen - 1);
    if (isEnabled()) {
      // eslint-disable-next-line no-console
      console.log("[ops-debug] interval-", name, "open=", counters.intervalsOpen);
    }
  },
  write(kind: string, count = 1): void {
    counters.writes[kind] = (counters.writes[kind] ?? 0) + count;
    pushRate(`write:${kind}`, count);
    pushRate("write:all", count);
  },
  aiEvent(_type: string): void {
    counters.aiEvents += 1;
    pushRate("ai:all");
  },
  rerender(component: string): void {
    counters.rerenders[component] = (counters.rerenders[component] ?? 0) + 1;
    pushRate(`rerender:${component}`);
  },
  warn(msg: string, err?: unknown): void {
    // eslint-disable-next-line no-console
    console.warn("[ops]", msg, err ?? "");
  },
  summary(): OpsDebugSummary {
    const writesTotal = Object.values(counters.writes).reduce((a, b) => a + b, 0);
    const snapshotsTotal = Object.values(counters.snapshots).reduce((a, b) => a + b, 0);
    const rerendersPerMin: CountMap = {};
    for (const k of Object.keys(counters.rerenders)) {
      rerendersPerMin[k] = ratePerMinute(`rerender:${k}`);
    }
    return {
      listenersOpen: counters.listenersOpen,
      listenersOpened: counters.listenersOpened,
      listenersClosed: counters.listenersClosed,
      intervalsOpen: counters.intervalsOpen,
      writesTotal,
      writesPerSec: ratePerSecond("write:all"),
      writesByKind: { ...counters.writes },
      snapshotsTotal,
      snapshotsPerSec: ratePerSecond("snapshot:all"),
      snapshotsByCollection: { ...counters.snapshots },
      aiEventsTotal: counters.aiEvents,
      aiEventsPerMin: ratePerMinute("ai:all"),
      rerendersByComponent: { ...counters.rerenders },
      rerendersPerMin,
    };
  },
};

// Expose for one-off console inspection (dev only).
if (typeof window !== "undefined" && isEnabled()) {
  (window as unknown as { __veloz_ops_debug?: typeof opsDebug }).__veloz_ops_debug = opsDebug;
}
