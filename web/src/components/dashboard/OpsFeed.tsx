import {
  AlertTriangle,
  CloudLightning,
  ScanLine,
  Siren,
  TrendingUp,
  Brain,
  Route,
  Wrench,
} from "lucide-react";
import { type AlertItem } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";
import { HqIntelligence } from "@/components/dashboard/HqIntelligence";

const KIND_META: Record<
  AlertItem["kind"],
  { Icon: typeof AlertTriangle; tint: string; ring: string; label: string }
> = {
  emergency: { Icon: Siren, tint: "text-red-300", ring: "ring-red-400/30", label: "SOS" },
  weather: { Icon: CloudLightning, tint: "text-violet-300", ring: "ring-violet-400/30", label: "Weather" },
  delay: { Icon: AlertTriangle, tint: "text-amber-300", ring: "ring-amber-400/30", label: "Delay" },
  vin: { Icon: ScanLine, tint: "text-cyan-300", ring: "ring-cyan-400/25", label: "VIN" },
  backhaul: { Icon: TrendingUp, tint: "text-emerald-300", ring: "ring-emerald-400/30", label: "Backhaul" },
  ai: { Icon: Brain, tint: "text-cyan-300", ring: "ring-cyan-400/30", label: "AI Dispatch" },
  risk: { Icon: Route, tint: "text-amber-300", ring: "ring-amber-400/25", label: "Risk" },
  maintenance: { Icon: Wrench, tint: "text-blue-300", ring: "ring-blue-400/25", label: "Maintenance" },
};

export function OpsFeed() {
  const { alerts, focusAlert, selectedShipmentId } = useOps();
  return (
    <div className="thin-scroll flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-1">
      {/* HQ Intelligence — aggregated ecosystem rollup */}
      <HqIntelligence />

      {/* Live Ops Feed */}
      <section className="flex min-h-[320px] flex-1 flex-col glass rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">
              Live Ops Feed
            </div>
            <div className="text-sm font-semibold text-white">AI Alert Stream</div>
          </div>
          <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-300">
            <span className="h-1.5 w-1.5 animate-blink rounded-full bg-emerald-400 shadow-[0_0_10px_hsl(145_70%_50%)]" />
            Streaming
          </span>
        </div>

        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-2">
            {alerts.map((a) => {
              const meta = KIND_META[a.kind];
              const sevRing =
                a.severity === "critical"
                  ? "ring-red-400/40 glow-red"
                  : a.severity === "warn"
                  ? "ring-amber-400/30"
                  : a.severity === "success"
                  ? "ring-emerald-400/30"
                  : "ring-white/10";
              const isLinked = !!a.shipmentId && a.shipmentId === selectedShipmentId;
              return (
                <li
                  key={a.id}
                  onClick={() => focusAlert(a)}
                  className={`group relative cursor-pointer overflow-hidden rounded-xl border border-white/5 bg-white/[0.03] p-3 ring-1 transition hover:-translate-y-0.5 hover:bg-white/[0.06] ${sevRing} ${isLinked ? "bg-cyan-400/[0.07] ring-cyan-300/40" : ""}`}
                >
                  {a.severity === "critical" && (
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-red-500 to-red-700 shadow-[0_0_18px_hsl(0_92%_60%)]" />
                  )}
                  <div className="flex items-start gap-3">
                    <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.04] ring-1 ${meta.ring}`}>
                      <meta.Icon className={`h-4 w-4 ${meta.tint}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-mono uppercase tracking-[0.18em] ${meta.tint}`}>
                          {meta.label}
                        </span>
                        <span className="text-[10px] font-mono text-white/40">{a.time}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[13px] font-medium text-white">
                        {a.title}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-white/60">
                        {a.detail}
                      </div>
                    </div>
                  </div>
                  {a.shipmentId && (
                    <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-2 text-[10px] font-mono uppercase tracking-[0.18em]">
                      <span className="text-white/40">Linked Shipment</span>
                      <span className="text-cyan-300">{a.shipmentId}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
