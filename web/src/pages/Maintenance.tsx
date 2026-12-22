import { Wrench, AlertOctagon, CalendarClock, MapPin } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CITIES } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";

const SEV_TONE = {
  info: { ring: "ring-cyan-400/25", text: "text-cyan-300", label: "Scheduled" },
  warn: { ring: "ring-amber-400/30", text: "text-amber-300", label: "Due Soon" },
  critical: { ring: "ring-red-400/40", text: "text-red-300", label: "Immediate" },
} as const;

const Maintenance = () => {
  const { maintenance } = useOps();
  const critical = maintenance.filter((m) => m.severity === "critical").length;
  const warn = maintenance.filter((m) => m.severity === "warn").length;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Predictive · Fleet Health"
        title="Maintenance Tracking"
        description="Component wear projections and AI-prioritized service windows across the active fleet."
        right={
          <div className="flex gap-2">
            <Kpi label="Immediate" value={String(critical)} tone="red" />
            <Kpi label="Due Soon" value={String(warn)} tone="amber" />
            <Kpi label="Tracked Units" value="42" tone="cyan" />
          </div>
        }
      />

      <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
        {maintenance.map((m) => {
          const tone = SEV_TONE[m.severity];
          return (
            <div
              key={m.id}
              className={`glass relative overflow-hidden rounded-2xl p-4 ring-1 ${tone.ring}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className={`grid h-9 w-9 place-items-center rounded-lg bg-white/[0.04] ring-1 ${tone.ring}`}>
                    {m.severity === "critical" ? (
                      <AlertOctagon className={`h-4 w-4 ${tone.text}`} />
                    ) : (
                      <Wrench className={`h-4 w-4 ${tone.text}`} />
                    )}
                  </div>
                  <div>
                    <div className={`text-[10px] font-mono uppercase tracking-[0.2em] ${tone.text}`}>
                      {tone.label}
                    </div>
                    <div className="text-sm font-semibold text-white">{m.component}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] text-white/45">{m.id}</span>
              </div>

              <div className="mt-3 text-[12.5px] text-white/85">
                Unit {m.unit} · <span className="text-white/60">{m.vehicle}</span>
              </div>

              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
                  <span>Component Wear</span>
                  <span className={tone.text}>{m.wearPct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${m.wearPct}%`,
                      background:
                        m.severity === "critical"
                          ? "linear-gradient(90deg,hsl(0 92% 60%),hsl(0 92% 70%))"
                          : m.severity === "warn"
                          ? "linear-gradient(90deg,hsl(38 95% 58%),hsl(38 95% 70%))"
                          : "linear-gradient(90deg,hsl(188 95% 55%),hsl(145 70% 50%))",
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-white/65">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-cyan-300/70" /> {CITIES[m.location].name}
                </span>
                <span className="flex items-center gap-1">
                  <CalendarClock className="h-3 w-3 text-cyan-300/70" /> Due in {m.dueInDays}d
                </span>
              </div>

              <button className="mt-3 w-full rounded-md bg-cyan-400/15 py-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-200 ring-1 ring-cyan-300/30 transition hover:bg-cyan-400/25">
                Schedule Service
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

function Kpi({ label, value, tone }: { label: string; value: string; tone: "amber" | "red" | "cyan" }) {
  const map = {
    amber: "text-amber-300 ring-amber-400/25",
    red: "text-red-300 ring-red-400/30",
    cyan: "text-cyan-300 ring-cyan-400/25",
  } as const;
  return (
    <div className={`rounded-lg bg-white/[0.04] px-3 py-1.5 ring-1 ${map[tone]}`}>
      <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/45">{label}</div>
      <div className="font-mono text-base font-semibold">{value}</div>
    </div>
  );
}

export default Maintenance;
