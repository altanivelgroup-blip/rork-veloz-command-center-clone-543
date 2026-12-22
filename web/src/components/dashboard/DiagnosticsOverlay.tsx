import { useEffect, useState } from "react";
import { Activity, X } from "lucide-react";
import { opsDebug, type OpsDebugSummary } from "@/lib/opsDebug";

/**
 * Hidden developer diagnostics overlay.
 *
 * - Visible only when debug is enabled (dev default, or `window.__veloz_debug = true`).
 * - Toggle with Ctrl+Shift+D (or Cmd+Shift+D on macOS).
 * - Polls counters every 2s; no Firestore impact.
 * - Subtle, bottom-right, draggable feel — never blocks UI.
 */
export function DiagnosticsOverlay() {
  const [enabled, setEnabled] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<OpsDebugSummary | null>(null);

  useEffect(() => {
    setEnabled(opsDebug.isEnabled());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isToggle =
        (e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "D" || e.key === "d");
      if (isToggle) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const tick = () => {
      if (!alive) return;
      setSnapshot(opsDebug.summary());
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [open]);

  if (!enabled) return null;

  if (!open) {
    return (
      <button
        type="button"
        aria-label="Open diagnostics"
        onClick={() => setOpen(true)}
        className="fixed bottom-3 right-3 z-50 flex h-8 w-8 items-center justify-center rounded-md border border-emerald-500/30 bg-black/60 text-emerald-300/80 shadow-[0_0_18px_rgba(16,185,129,0.18)] backdrop-blur transition hover:border-emerald-400/60 hover:text-emerald-200"
        title="Diagnostics (Ctrl+Shift+D)"
      >
        <Activity className="h-4 w-4" />
      </button>
    );
  }

  const s = snapshot;
  const writeHot = (s?.writesPerSec ?? 0) > 4;
  const snapHot = (s?.snapshotsPerSec ?? 0) > 6;
  const intervalsHot = (s?.intervalsOpen ?? 0) > 3;
  const listenersHot = (s?.listenersOpen ?? 0) > 6;

  return (
    <div
      className="fixed bottom-3 right-3 z-50 w-[320px] rounded-lg border border-emerald-500/25 bg-black/85 p-3 text-[11px] text-emerald-100/90 shadow-[0_0_28px_rgba(16,185,129,0.18)] backdrop-blur-md"
      role="dialog"
      aria-label="Ops diagnostics overlay"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-emerald-300">
          <Activity className="h-3.5 w-3.5" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
            ops · diagnostics
          </span>
        </div>
        <button
          type="button"
          aria-label="Close diagnostics"
          onClick={() => setOpen(false)}
          className="text-emerald-300/60 hover:text-emerald-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!s ? (
        <div className="font-mono text-emerald-200/60">collecting…</div>
      ) : (
        <div className="space-y-2 font-mono">
          <Row
            label="listeners"
            value={`${s.listenersOpen} open · ${s.listenersOpened}↑ ${s.listenersClosed}↓`}
            hot={listenersHot}
          />
          <Row
            label="intervals"
            value={`${s.intervalsOpen} active`}
            hot={intervalsHot}
          />
          <Row
            label="writes"
            value={`${s.writesPerSec}/s · ${s.writesTotal} total`}
            hot={writeHot}
          />
          <Row
            label="snapshots"
            value={`${s.snapshotsPerSec}/s · ${s.snapshotsTotal} total`}
            hot={snapHot}
          />
          <Row
            label="ai events"
            value={`${s.aiEventsPerMin}/min · ${s.aiEventsTotal} total`}
          />
          {Object.keys(s.rerendersPerMin).length > 0 && (
            <div className="border-t border-emerald-500/15 pt-2">
              <div className="mb-1 text-[9px] uppercase tracking-[0.18em] text-emerald-300/60">
                rerenders / min
              </div>
              {Object.entries(s.rerendersPerMin).map(([k, v]) => (
                <Row
                  key={k}
                  label={k}
                  value={`${v}/min · ${s.rerendersByComponent[k] ?? 0} total`}
                  hot={v > 60}
                />
              ))}
            </div>
          )}
          {Object.keys(s.snapshotsByCollection).length > 0 && (
            <div className="border-t border-emerald-500/15 pt-2">
              <div className="mb-1 text-[9px] uppercase tracking-[0.18em] text-emerald-300/60">
                snapshots by collection
              </div>
              {Object.entries(s.snapshotsByCollection).map(([k, v]) => (
                <Row key={k} label={k} value={`${v}`} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-2 border-t border-emerald-500/15 pt-2 text-[9px] uppercase tracking-[0.18em] text-emerald-300/40">
        Ctrl+Shift+D to toggle
      </div>
    </div>
  );
}

function Row({ label, value, hot }: { label: string; value: string; hot?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-emerald-300/55">{label}</span>
      <span className={hot ? "text-amber-300" : "text-emerald-100"}>{value}</span>
    </div>
  );
}
