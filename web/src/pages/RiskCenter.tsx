import { ShieldAlert, AlertTriangle, CloudRain, ScanLine } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CITIES, STATUS_META } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";

const RiskCenter = () => {
  const { shipments, alerts, focusAlert, selectShipment, selectedShipmentId } = useOps();
  const highRisk = [...shipments].sort((a, b) => b.riskScore - a.riskScore).slice(0, 6);
  const riskAlerts = alerts.filter((a) => a.severity === "warn" || a.severity === "critical");

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Composite Risk · AI Scoring"
        title="Risk Center"
        description="Cross-system risk fusion across weather, traffic, driver fatigue, vehicle telemetry, and VIN integrity."
        right={
          <div className="flex gap-2">
            <Kpi label="Composite Risk" value="64" tone="amber" />
            <Kpi label="Critical Routes" value="4" tone="red" />
            <Kpi label="VIN Flags" value="2" tone="cyan" />
          </div>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="glass min-h-0 flex flex-col rounded-2xl">
          <header className="flex items-center justify-between border-b border-white/5 px-4 py-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">
                High-Risk Shipments
              </div>
              <div className="text-sm font-semibold text-white">Composite ≥ 35</div>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300/80">
              {highRisk.length} flagged
            </span>
          </header>
          <ul className="thin-scroll flex-1 overflow-y-auto p-3">
            {highRisk.map((s) => {
              const meta = STATUS_META[s.status];
              const isSel = selectedShipmentId === s.id;
              return (
                <li
                  key={s.id}
                  onClick={() => selectShipment(s.id, "alert")}
                  className={`mb-2 cursor-pointer rounded-xl border border-white/5 bg-white/[0.03] p-3 transition hover:-translate-y-0.5 hover:bg-white/[0.06] ${
                    isSel ? "ring-1 ring-cyan-300/40" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`grid h-10 w-10 place-items-center rounded-lg ring-1 ${
                        s.riskScore > 70
                          ? "ring-red-400/40 text-red-300"
                          : s.riskScore > 40
                          ? "ring-amber-400/40 text-amber-300"
                          : "ring-emerald-400/30 text-emerald-300"
                      }`}
                    >
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-cyan-300">{s.id}</span>
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-[0.18em]"
                          style={{
                            background: meta.bg,
                            color: meta.color,
                            boxShadow: `0 0 0 1px ${meta.ring}`,
                          }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[13px] text-white/90">
                        {CITIES[s.origin].name} → {CITIES[s.destination].name}
                      </div>
                      <div className="font-mono text-[10px] text-white/45">
                        {s.driver} · {s.vehicle}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/40">
                        Composite
                      </div>
                      <div
                        className={`font-mono text-2xl font-semibold ${
                          s.riskScore > 70
                            ? "text-red-400"
                            : s.riskScore > 40
                            ? "text-amber-300"
                            : "text-emerald-300"
                        }`}
                      >
                        {s.riskScore}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex min-h-0 flex-col gap-3">
          <div className="glass rounded-2xl p-4">
            <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">
              Risk Surface · Last 24h
            </div>
            <div className="space-y-2">
              {[
                { l: "Weather corridors", v: 62, Icon: CloudRain, tint: "text-violet-300" },
                { l: "Traffic + ETA risk", v: 48, Icon: AlertTriangle, tint: "text-amber-300" },
                { l: "Driver HOS proximity", v: 31, Icon: ShieldAlert, tint: "text-cyan-300" },
                { l: "VIN/manifest integrity", v: 18, Icon: ScanLine, tint: "text-cyan-300" },
              ].map((r) => (
                <div key={r.l}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-white/70">
                      <r.Icon className={`h-3.5 w-3.5 ${r.tint}`} /> {r.l}
                    </span>
                    <span className="font-mono text-white/60">{r.v}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${r.v}%`,
                        background:
                          r.v > 60
                            ? "linear-gradient(90deg,hsl(0 92% 60%),hsl(38 95% 60%))"
                            : r.v > 35
                            ? "linear-gradient(90deg,hsl(38 95% 58%),hsl(38 95% 70%))"
                            : "linear-gradient(90deg,hsl(188 95% 55%),hsl(145 70% 50%))",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass min-h-0 flex flex-1 flex-col rounded-2xl">
            <header className="border-b border-white/5 px-4 py-3 text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">
              Active Risk Signals
            </header>
            <ul className="thin-scroll flex-1 space-y-2 overflow-y-auto p-3">
              {riskAlerts.map((a) => (
                <li
                  key={a.id}
                  onClick={() => focusAlert(a)}
                  className="cursor-pointer rounded-lg border border-white/5 bg-white/[0.03] p-2.5 transition hover:bg-white/[0.06]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300">
                      {a.severity === "critical" ? "Critical" : "Warning"}
                    </span>
                    <span className="font-mono text-[10px] text-white/40">{a.time}</span>
                  </div>
                  <div className="text-[12.5px] text-white">{a.title}</div>
                  <div className="text-[11px] text-white/55">{a.detail}</div>
                </li>
              ))}
            </ul>
          </div>
        </section>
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

export default RiskCenter;
