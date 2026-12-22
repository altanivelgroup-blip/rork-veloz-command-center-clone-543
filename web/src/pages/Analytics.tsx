import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp, Truck, Gauge, Activity } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useOps } from "@/state/OpsContext";
import { useHqIntel } from "@/hooks/useHqIntel";

/**
 * Operations Analytics — fully derived from live OpsContext state.
 *
 * No hardcoded KPIs, no static 7-day arrays, no fake revenue. Every value
 * traces back to the realtime ecosystem (shipments / drivers / corridors /
 * alerts). Set `?trace=1` (or hover any KPI in dev) to see the derivation
 * source for each metric.
 */

const STATUS_COLOR: Record<string, string> = {
  ontime: "hsl(145 70% 50%)",
  delayed: "hsl(38 95% 58%)",
  weather: "hsl(272 80% 65%)",
  emergency: "hsl(0 92% 60%)",
  delivered: "hsl(188 95% 55%)",
  awaiting: "hsl(218 30% 55%)",
};

const STATUS_LABEL: Record<string, string> = {
  ontime: "On-Time",
  delayed: "Delayed",
  weather: "Weather",
  emergency: "SOS",
  delivered: "Delivered",
  awaiting: "Awaiting",
};

const Analytics = () => {
  const { shipments, drivers, corridorEvents, alerts } = useOps();
  const intel = useHqIntel();

  // ── KPI derivations ────────────────────────────────────────────────────
  const inFlight = useMemo(
    () => shipments.filter((s) => s.status !== "delivered" && s.status !== "awaiting"),
    [shipments]
  );
  const onTimeRate = useMemo(() => {
    if (inFlight.length === 0) return 0;
    const ot = inFlight.filter((s) => s.status === "ontime").length;
    return Math.round((ot / inFlight.length) * 1000) / 10;
  }, [inFlight]);
  const avgRisk = useMemo(() => {
    if (shipments.length === 0) return 0;
    return Math.round(shipments.reduce((s, x) => s + x.riskScore, 0) / shipments.length);
  }, [shipments]);
  const avgProgress = useMemo(() => {
    if (inFlight.length === 0) return 0;
    return Math.round(inFlight.reduce((s, x) => s + x.progress, 0) / inFlight.length);
  }, [inFlight]);

  // ── Chart derivations ──────────────────────────────────────────────────
  // Shipments grouped by current status — pure live distribution.
  const statusMix = useMemo(() => {
    const buckets: Record<string, number> = {};
    for (const s of shipments) {
      buckets[s.status] = (buckets[s.status] ?? 0) + 1;
    }
    return Object.entries(buckets).map(([status, count]) => ({
      status,
      label: STATUS_LABEL[status] ?? status,
      count,
      color: STATUS_COLOR[status] ?? "hsl(210 20% 60%)",
    }));
  }, [shipments]);

  // Corridor pressure across all live corridor events.
  const corridorPressure = useMemo(
    () =>
      intel.corridors.slice(0, 8).map((c) => ({
        name: c.short,
        pressure: c.pressure,
        density: c.density,
      })),
    [intel.corridors]
  );

  // Lane distribution — actual origin→destination counts across the fleet.
  const lanes = useMemo(() => {
    const pairs: Record<string, number> = {};
    for (const s of shipments) {
      const k = `${s.origin} → ${s.destination}`;
      pairs[k] = (pairs[k] ?? 0) + 1;
    }
    const ranked = Object.entries(pairs)
      .map(([lane, v]) => ({ lane, v }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 6);
    const max = ranked[0]?.v ?? 1;
    return ranked.map((l, i) => ({
      ...l,
      max,
      color: [
        "hsl(188 95% 55%)",
        "hsl(218 95% 65%)",
        "hsl(145 70% 50%)",
        "hsl(38 95% 58%)",
        "hsl(272 80% 65%)",
        "hsl(0 92% 60%)",
      ][i % 6],
    }));
  }, [shipments]);

  // Driver status mix — pure live derivation.
  const driverMix = useMemo(() => {
    const buckets: Record<string, number> = {};
    for (const d of drivers) {
      buckets[d.status] = (buckets[d.status] ?? 0) + 1;
    }
    return Object.entries(buckets).map(([status, count]) => ({ status, count }));
  }, [drivers]);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Performance · Live network snapshot"
        title="Operations Analytics"
        description="Every metric below is derived from the realtime ecosystem state — shipments, drivers, corridors, and alerts."
      />

      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi
          label="On-Time Rate"
          value={inFlight.length === 0 ? "—" : `${onTimeRate.toFixed(1)}%`}
          tone="emerald"
          Icon={TrendingUp}
          sub={`${inFlight.filter((s) => s.status === "ontime").length}/${inFlight.length} in-flight`}
          trace={`Derived from ${inFlight.length} in-flight shipment${inFlight.length === 1 ? "" : "s"} (status === ontime)`}
        />
        <Kpi
          label="Active Shipments"
          value={String(inFlight.length)}
          tone="cyan"
          Icon={Truck}
          sub={`${shipments.length} total · ${intel.ecosystem.deliveriesToday} delivered`}
          trace="shipments where status ∉ {delivered, awaiting}"
        />
        <Kpi
          label="Avg Risk Score"
          value={String(avgRisk)}
          tone="amber"
          Icon={Gauge}
          sub={`${shipments.filter((s) => s.riskScore >= 60).length} high-risk`}
          trace="mean of riskScore across all live shipments"
        />
        <Kpi
          label="Network Throughput"
          value={`${avgProgress}%`}
          tone="cyan"
          Icon={Activity}
          sub={`${alerts.length} signals · ${corridorEvents.length} corridors`}
          trace="mean progress % across in-flight shipments"
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-2">
        <Card
          title="Shipments by Status"
          eyebrow="Live distribution"
          trace={`${shipments.length} shipments grouped by current status`}
        >
          {statusMix.length === 0 ? (
            <EmptyChart label="No shipments in network" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusMix}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(210 40% 60% / 0.08)" />
                <XAxis dataKey="label" stroke="hsl(210 20% 70% / 0.5)" fontSize={10} />
                <YAxis stroke="hsl(210 20% 70% / 0.5)" fontSize={10} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(220 45% 8%)",
                    border: "1px solid hsl(210 40% 60% / 0.15)",
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {statusMix.map((s) => (
                    <Cell key={s.status} fill={s.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card
          title="Corridor Pressure"
          eyebrow={`${intel.corridors.length} live corridors`}
          trace="pressure = severity × 0.6 + density × 0.4 (per corridor event)"
        >
          {corridorPressure.length === 0 ? (
            <EmptyChart label="Corridors clear · no active pressure" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={corridorPressure}>
                <defs>
                  <linearGradient id="prsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(272 80% 65%)" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="hsl(272 80% 65%)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(210 40% 60% / 0.08)" />
                <XAxis dataKey="name" stroke="hsl(210 20% 70% / 0.5)" fontSize={10} />
                <YAxis domain={[0, 100]} stroke="hsl(210 20% 70% / 0.5)" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(220 45% 8%)",
                    border: "1px solid hsl(210 40% 60% / 0.15)",
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pressure"
                  stroke="hsl(272 80% 65%)"
                  strokeWidth={2}
                  fill="url(#prsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card
          title="Driver Status Mix"
          eyebrow={`${drivers.length} drivers`}
          trace="drivers grouped by current operational status"
        >
          {driverMix.length === 0 ? (
            <EmptyChart label="No drivers in scope" />
          ) : (
            <div className="h-full overflow-hidden p-4">
              <ul className="space-y-3">
                {driverMix.map((d) => {
                  const pct = drivers.length === 0 ? 0 : (d.count / drivers.length) * 100;
                  const color =
                    d.status === "rolling"
                      ? "hsl(188 95% 55%)"
                      : d.status === "loading"
                      ? "hsl(218 95% 65%)"
                      : d.status === "resting"
                      ? "hsl(272 80% 65%)"
                      : d.status === "emergency"
                      ? "hsl(0 92% 60%)"
                      : "hsl(210 20% 60%)";
                  return (
                    <li key={d.status}>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-white/80 capitalize">{d.status}</span>
                        <span className="font-mono text-white/55">
                          {d.count} · {pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: `linear-gradient(90deg, ${color}, hsl(0 0% 100% / 0.3))`,
                            boxShadow: `0 0 12px ${color}33`,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>

        <Card
          title="Lane Distribution"
          eyebrow="Top live lanes"
          trace="shipments grouped by origin → destination pair"
        >
          {lanes.length === 0 ? (
            <EmptyChart label="No active lanes" />
          ) : (
            <div className="h-full overflow-hidden p-4">
              <ul className="space-y-3">
                {lanes.map((l) => (
                  <li key={l.lane}>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-white/80">{l.lane}</span>
                      <span className="font-mono text-white/55">
                        {l.v} shipment{l.v === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(l.v / l.max) * 100}%`,
                          background: `linear-gradient(90deg, ${l.color}, hsl(0 0% 100% / 0.3))`,
                          boxShadow: `0 0 12px ${l.color}33`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

function Card({
  title,
  eyebrow,
  trace,
  children,
}: {
  title: string;
  eyebrow: string;
  trace?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass flex min-h-[260px] flex-col rounded-2xl">
      <div
        className="border-b border-white/5 px-4 py-3"
        title={trace}
      >
        <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-cyan-300/80">
          {eyebrow}
        </div>
        <div className="text-sm font-semibold text-white">{title}</div>
      </div>
      <div className="min-h-0 flex-1 p-2">{children}</div>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center px-6 text-center">
      <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/40">
        {label}
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  tone,
  sub,
  Icon,
  trace,
}: {
  label: string;
  value: string;
  tone: "emerald" | "cyan" | "amber";
  sub: string;
  Icon: typeof Truck;
  trace: string;
}) {
  const map = {
    emerald: "text-emerald-300 ring-emerald-400/25",
    cyan: "text-cyan-300 ring-cyan-400/25",
    amber: "text-amber-300 ring-amber-400/25",
  } as const;
  return (
    <div
      className={`glass group relative overflow-hidden rounded-xl p-3.5 ring-1 ${map[tone]}`}
      title={`Derived from: ${trace}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">
          {label}
        </span>
        <Icon className={`h-3.5 w-3.5 ${map[tone].split(" ")[0]}`} />
      </div>
      <div className={`mt-2 font-mono text-2xl font-semibold ${map[tone].split(" ")[0]}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
        {sub}
      </div>
    </div>
  );
}

export default Analytics;
