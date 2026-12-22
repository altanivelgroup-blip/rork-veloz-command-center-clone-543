import { useState } from "react";
import { Phone, MessageSquare, Radio, MapPin, Clock, Star } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CITIES, type Driver } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";

const STATUS_TONE: Record<Driver["status"], { dot: string; text: string; label: string }> = {
  rolling: { dot: "bg-cyan-400 shadow-[0_0_10px_hsl(188_95%_55%)]", text: "text-cyan-300", label: "Rolling" },
  resting: { dot: "bg-blue-400 shadow-[0_0_10px_hsl(218_95%_65%)]", text: "text-blue-300", label: "Resting" },
  loading: { dot: "bg-amber-400 shadow-[0_0_10px_hsl(38_95%_58%)]", text: "text-amber-300", label: "Loading" },
  "off-duty": { dot: "bg-white/40", text: "text-white/55", label: "Off Duty" },
  emergency: { dot: "bg-red-400 shadow-[0_0_12px_hsl(0_92%_60%)]", text: "text-red-300", label: "Emergency" },
};

const Drivers = () => {
  const { drivers, focusDriver, selectedShipmentId } = useOps();
  const [filter, setFilter] = useState<Driver["status"] | "all">("all");

  const visible = drivers.filter((d) => filter === "all" || d.status === filter);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Roster · Field"
        title="Driver Operations"
        description="Real-time driver telemetry, HOS clocks, and field status. Select a driver to focus their active route."
        right={
          <div className="flex gap-1">
            {(["all", "rolling", "resting", "loading", "off-duty", "emergency"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] transition ${
                  filter === f
                    ? "bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-300/40"
                    : "text-white/55 hover:bg-white/5 hover:text-white"
                }`}
              >
                {f === "all" ? "All" : STATUS_TONE[f].label}
              </button>
            ))}
          </div>
        }
      />

      <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((d) => {
          const tone = STATUS_TONE[d.status];
          const isLinked = d.shipmentId && d.shipmentId === selectedShipmentId;
          const hosPct = Math.min(100, (d.hosRemaining / 660) * 100);
          return (
            <button
              key={d.id}
              onClick={() => focusDriver(d)}
              className={`glass group relative overflow-hidden rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${
                isLinked ? "ring-1 ring-cyan-300/40" : "hover:ring-1 hover:ring-white/15"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-sm font-bold text-slate-900">
                  {d.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">{d.name}</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                    {d.id} · {d.yearsExp}yr · CDL-A
                  </div>
                </div>
                <span className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] ${tone.text}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                  {tone.label}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-white/65">
                <MapPin className="h-3.5 w-3.5 text-cyan-300/70" />
                Base · {CITIES[d.baseCity].name}, {CITIES[d.baseCity].state}
                {d.shipmentId && (
                  <span className="ml-auto font-mono text-cyan-300">{d.shipmentId}</span>
                )}
              </div>

              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" /> HOS Remaining
                  </span>
                  <span
                    className={
                      d.hosRemaining < 60
                        ? "text-red-400"
                        : d.hosRemaining < 180
                        ? "text-amber-300"
                        : "text-emerald-300"
                    }
                  >
                    {Math.floor(d.hosRemaining / 60)}h {d.hosRemaining % 60}m
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${hosPct}%`,
                      background:
                        d.hosRemaining < 60
                          ? "linear-gradient(90deg,hsl(0 92% 60%),hsl(0 92% 70%))"
                          : d.hosRemaining < 180
                          ? "linear-gradient(90deg,hsl(38 95% 58%),hsl(38 95% 70%))"
                          : "linear-gradient(90deg,hsl(188 95% 55%),hsl(145 70% 50%))",
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] text-white/70">
                  <Star className="h-3 w-3 text-amber-300" /> {d.rating.toFixed(1)}
                </span>
                <div className="flex gap-1.5">
                  <IconBtn Icon={Phone} />
                  <IconBtn Icon={MessageSquare} />
                  <IconBtn Icon={Radio} />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

function IconBtn({ Icon }: { Icon: typeof Phone }) {
  return (
    <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/70 transition hover:bg-cyan-400/15 hover:text-cyan-300">
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}

export default Drivers;
