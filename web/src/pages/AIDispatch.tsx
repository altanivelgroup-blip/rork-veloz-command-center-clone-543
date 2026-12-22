import { Brain, Sparkles, TrendingUp, Route, Zap, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { UsaMap } from "@/components/dashboard/UsaMap";
import { useOps } from "@/state/OpsContext";

interface Recommendation {
  id: string;
  title: string;
  impact: string;
  detail: string;
  confidence: number;
  shipmentId?: string;
  kind: "reroute" | "backhaul" | "consolidate" | "predictive";
}

const RECS: Recommendation[] = [
  {
    id: "R-1",
    kind: "reroute",
    title: "Re-route VLZ-48217 via US-287",
    impact: "-47 min · -$112 fuel",
    detail: "Avoid crosswind corridor near Amarillo; shifts ETA inside SLA buffer.",
    confidence: 94,
    shipmentId: "VLZ-48217",
  },
  {
    id: "R-2",
    kind: "backhaul",
    title: "Backhaul match — Phoenix → LAX",
    impact: "+$2,840 revenue",
    detail: "Capacity opens at PHX 14:20; pairs with Marcus Reyes return leg.",
    confidence: 87,
    shipmentId: "VLZ-48201",
  },
  {
    id: "R-3",
    kind: "consolidate",
    title: "Consolidate Atlanta departures",
    impact: "-1 dispatch · +12% load",
    detail: "VLZ-48261 and pending Nashville lane share 78% of route.",
    confidence: 81,
  },
  {
    id: "R-4",
    kind: "predictive",
    title: "Pre-stage HOU recovery unit",
    impact: "Eta to SOS ~22 min",
    detail: "Mechanical fault VLZ-48230 — closest recovery rig dispatched.",
    confidence: 96,
    shipmentId: "VLZ-48230",
  },
  {
    id: "R-5",
    kind: "reroute",
    title: "Bypass I-80 Nebraska weather cell",
    impact: "-2h delay risk",
    detail: "Severe winter system intersects 3 active routes through Friday.",
    confidence: 89,
    shipmentId: "VLZ-48224",
  },
];

const KIND_META: Record<Recommendation["kind"], { Icon: typeof Brain; tint: string; label: string }> = {
  reroute: { Icon: Route, tint: "text-cyan-300", label: "Re-route" },
  backhaul: { Icon: TrendingUp, tint: "text-emerald-300", label: "Backhaul" },
  consolidate: { Icon: Zap, tint: "text-amber-300", label: "Consolidate" },
  predictive: { Icon: Sparkles, tint: "text-violet-300", label: "Predictive" },
};

const AIDispatch = () => {
  const { selectShipment, selectedShipmentId } = useOps();
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Veloz Intelligence · v4.2"
        title="AI Dispatch Console"
        description="Composite optimization stream. Accept a recommendation to deploy to live operations."
        right={
          <span className="flex items-center gap-2 rounded-lg bg-cyan-400/10 px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-200 ring-1 ring-cyan-300/30">
            <Brain className="h-3.5 w-3.5" /> Inference 78% · 12ms
          </span>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[1fr_420px]">
        <div className="relative min-h-[320px]">
          <UsaMap />
        </div>

        <div className="thin-scroll min-h-0 overflow-y-auto pr-1">
          <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">
            <span>Live Recommendations · {RECS.length}</span>
            <span className="flex items-center gap-1.5 text-emerald-300">
              <span className="h-1.5 w-1.5 animate-blink rounded-full bg-emerald-400 shadow-[0_0_10px_hsl(145_70%_50%)]" />
              Streaming
            </span>
          </div>
          <ul className="space-y-2.5">
            {RECS.map((r) => {
              const meta = KIND_META[r.kind];
              const isLinked = r.shipmentId && r.shipmentId === selectedShipmentId;
              return (
                <li
                  key={r.id}
                  onClick={() => r.shipmentId && selectShipment(r.shipmentId, "alert")}
                  className={`glass group relative cursor-pointer overflow-hidden rounded-xl p-3.5 transition hover:-translate-y-0.5 ${
                    isLinked ? "ring-1 ring-cyan-300/40" : "hover:ring-1 hover:ring-white/15"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.04] ring-1 ring-white/10 ${meta.tint}`}>
                      <meta.Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${meta.tint}`}>
                          {meta.label}
                        </span>
                        <span className="font-mono text-[10px] text-white/40">
                          Conf {r.confidence}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-[13.5px] font-medium text-white">{r.title}</div>
                      <div className="mt-0.5 text-[12px] leading-snug text-white/60">{r.detail}</div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="rounded-md bg-emerald-400/10 px-1.5 py-0.5 text-[11px] font-mono text-emerald-300 ring-1 ring-emerald-400/25">
                          {r.impact}
                        </span>
                        <button className="flex items-center gap-1 rounded-md bg-cyan-400/15 px-2 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-200 ring-1 ring-cyan-300/30 transition hover:bg-cyan-400/25">
                          <CheckCircle2 className="h-3 w-3" /> Deploy
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default AIDispatch;
