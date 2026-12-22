import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CloudLightning,
  Gauge,
  HeartPulse,
  Radio,
  Siren,
  TrendingUp,
  Truck,
  Wrench,
} from "lucide-react";
import { useHqIntel, type CorridorSummary } from "@/hooks/useHqIntel";
import { CORRIDOR_COLOR } from "@/lib/corridors";
import { useOps } from "@/state/OpsContext";

/**
 * HQ Intelligence rollup panel.
 *
 * Aggregates the realtime operational signals already flowing through
 * OpsContext into five compact HQ-facing surfaces. Designed to slot into
 * the existing right rail (replacing the static AI insights block) and
 * match the dashboard's existing glass + monospace aesthetic — no new
 * visual language is introduced.
 */
export function HqIntelligence() {
  const intel = useHqIntel();
  const { focusCorridor, focusDriver, focusAiEvent, aiEvents } = useOps();

  const topCorridors = useMemo<CorridorSummary[]>(
    () => intel.corridors.slice(0, 4),
    [intel.corridors]
  );

  return (
    <section className="glass rounded-2xl p-3.5">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative grid h-7 w-7 place-items-center rounded-md bg-cyan-400/15 ring-1 ring-cyan-300/30">
            <Brain className="h-3.5 w-3.5 text-cyan-300" />
            <span className="absolute inset-0 animate-pulse-ring rounded-md ring-1 ring-cyan-300/40" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300/80">
              Veloz HQ Intelligence
            </div>
            <div className="text-sm font-semibold text-white">Ecosystem Rollup</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-300/90">
          <span className="h-1.5 w-1.5 animate-blink rounded-full bg-emerald-400 shadow-[0_0_8px_hsl(145_70%_50%)]" />
          Synchronized
        </div>
      </div>

      {/* Corridor Intelligence */}
      <Block
        Icon={CloudLightning}
        title="Corridor Pressure"
        meta={`${intel.corridors.length} active · ${intel.corridors.reduce((a, c) => a + c.density, 0)} shipments`}
        tint="text-violet-300"
      >
        <ul className="space-y-1.5">
          {topCorridors.map((c) => (
            <li
              key={c.id}
              onClick={() => focusCorridor(c.id)}
              className="group flex cursor-pointer items-center gap-2 rounded-lg border border-white/5 bg-white/[0.025] p-2 transition hover:border-cyan-300/20 hover:bg-white/[0.05]"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: CORRIDOR_COLOR[c.type],
                  boxShadow: `0 0 8px ${CORRIDOR_COLOR[c.type]}`,
                }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11.5px] font-medium text-white/85">
                    {c.label}
                  </span>
                  <span className="font-mono text-[10px] text-white/45">
                    {c.density} ship
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <PressureBar value={c.pressure} severity={c.severity} />
                  <span
                    className={`font-mono text-[10px] ${
                      c.severity === "critical"
                        ? "text-red-300"
                        : c.severity === "warn"
                        ? "text-amber-300"
                        : "text-cyan-300"
                    }`}
                  >
                    {c.pressure}
                  </span>
                </div>
              </div>
            </li>
          ))}
          {topCorridors.length === 0 && (
            <li className="rounded-lg border border-dashed border-white/5 px-2 py-3 text-center text-[11px] text-white/40">
              No active corridor pressure
            </li>
          )}
        </ul>
      </Block>

      {/* Driver Operations */}
      <Block
        Icon={Truck}
        title="Driver Operations"
        meta={`${intel.drivers.total} fleet · ${intel.drivers.rolling} rolling`}
        tint="text-blue-300"
      >
        <div className="grid grid-cols-4 gap-1.5">
          <Pill label="Rolling" value={intel.drivers.rolling} tone="cyan" />
          <Pill label="Loading" value={intel.drivers.loading} tone="blue" />
          <Pill label="Resting" value={intel.drivers.resting} tone="violet" />
          <Pill label="Off-duty" value={intel.drivers.offDuty} tone="slate" />
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          <Pill label="HOS Risk" value={intel.drivers.hosAtRisk} tone="amber" />
          <Pill label="Idle Pool" value={intel.drivers.idlePool} tone="blue" />
          <Pill label="SOS" value={intel.drivers.emergency} tone="red" />
        </div>
        {intel.drivers.escalations.length > 0 && (
          <ul className="mt-2 space-y-1">
            {intel.drivers.escalations.slice(0, 2).map((d) => (
              <li
                key={d.id}
                onClick={() => focusDriver(d)}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-red-400/20 bg-red-500/[0.05] px-2 py-1.5 transition hover:bg-red-500/[0.09]"
              >
                <Siren className="h-3 w-3 text-red-300" />
                <span className="truncate text-[11.5px] text-white/85">
                  {d.name}
                </span>
                <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.18em] text-red-300">
                  Escalation
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {/* AI Backhaul Flow */}
      <Block
        Icon={TrendingUp}
        title="AI Backhaul Flow"
        meta={`${intel.backhaul.activeCount} active · ${intel.backhaul.opportunities.length} matched`}
        tint="text-emerald-300"
      >
        {intel.backhaul.opportunities.length > 0 ? (
          <ul className="space-y-1.5">
            {intel.backhaul.opportunities.slice(0, 3).map((o) => {
              const ev = aiEvents.find((x) => x.id === o.id);
              return (
                <li
                  key={o.id}
                  onClick={() => ev && focusAiEvent(ev)}
                  className="group cursor-pointer rounded-lg border border-white/5 bg-emerald-400/[0.03] p-2 transition hover:border-emerald-300/25 hover:bg-emerald-400/[0.07]"
                >
                  <div className="flex items-start gap-2">
                    <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[11.5px] font-medium text-white/85">
                        {o.message}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="line-clamp-1 text-[10.5px] text-white/50">
                          {o.recommendation}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                          {Math.round(o.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-lg border border-dashed border-white/5 px-2 py-3 text-center text-[11px] text-white/40">
            Scanning return corridors…
          </div>
        )}
        {/* Region flow imbalance — top 4 destinations */}
        {Object.keys(intel.backhaul.regionFlow).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {Object.entries(intel.backhaul.regionFlow)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4)
              .map(([region, count]) => (
                <span
                  key={region}
                  className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.16em] text-white/60 ring-1 ring-white/10"
                >
                  {region}
                  <span className="text-emerald-300">·{count}</span>
                </span>
              ))}
          </div>
        )}
      </Block>

      {/* Operational Health */}
      <Block
        Icon={HeartPulse}
        title="Operational Health"
        meta={`Score ${intel.health.healthScore}/100`}
        tint={
          intel.health.healthScore >= 80
            ? "text-emerald-300"
            : intel.health.healthScore >= 60
            ? "text-amber-300"
            : "text-red-300"
        }
      >
        <HealthBar score={intel.health.healthScore} />
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Pill label="POD pend" value={intel.health.delayedPods} tone="cyan" />
          <Pill
            label="Overdue"
            value={intel.health.overdueInspections}
            tone={intel.health.overdueInspections > 0 ? "amber" : "slate"}
          />
          <Pill
            label="MX Risk"
            value={intel.health.maintenanceRisk}
            tone={intel.health.maintenanceRisk > 2 ? "amber" : "blue"}
          />
          <Pill
            label="Escal."
            value={intel.health.unreadEscalations}
            tone={intel.health.unreadEscalations > 0 ? "red" : "slate"}
          />
          <Pill
            label="VIN Anom"
            value={intel.health.uploadAnomalies}
            tone={intel.health.uploadAnomalies > 0 ? "amber" : "slate"}
          />
          <Pill
            label="Units"
            value={intel.drivers.total}
            tone="blue"
          />
        </div>
        {intel.health.topIssues.length > 0 && (
          <ul className="mt-2 space-y-1">
            {intel.health.topIssues.map((i) => (
              <li
                key={i.id}
                className="flex items-start gap-2 rounded-md border border-white/5 bg-white/[0.025] px-2 py-1.5"
              >
                {i.severity === "critical" ? (
                  <Siren className="mt-0.5 h-3 w-3 shrink-0 text-red-300" />
                ) : i.severity === "warn" ? (
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                ) : (
                  <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-blue-300" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-medium text-white/85">
                    {i.label}
                  </div>
                  <div className="truncate text-[10.5px] text-white/50">
                    {i.detail}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {/* Ecosystem Activity */}
      <Block
        Icon={Activity}
        title="Ecosystem Activity"
        meta="Veloz Loads · Drive · Fleet · Command"
        tint="text-cyan-300"
        last
      >
        <div className="grid grid-cols-3 gap-1.5">
          <ActivityTile
            Icon={Radio}
            label="Telemetry"
            value={intel.ecosystem.telemetryActive}
            unit="active"
          />
          <ActivityTile
            Icon={ArrowRight}
            label="Route Δ"
            value={intel.ecosystem.routeUpdates}
            unit="updates"
          />
          <ActivityTile
            Icon={Brain}
            label="AI Events"
            value={intel.ecosystem.aiEventsLastMin}
            unit="/min"
          />
          <ActivityTile
            Icon={AlertTriangle}
            label="Alerts"
            value={intel.ecosystem.alertVolume}
            unit="signals"
          />
          <ActivityTile
            Icon={Truck}
            label="Delivered"
            value={intel.ecosystem.deliveriesToday}
            unit="today"
          />
          <ActivityTile
            Icon={Gauge}
            label="Pending"
            value={intel.ecosystem.inspectionsPending}
            unit="ops"
          />
        </div>
      </Block>
    </section>
  );
}

/** Section block with consistent spacing & header. */
function Block({
  Icon,
  title,
  meta,
  tint,
  children,
  last,
}: {
  Icon: typeof Activity;
  title: string;
  meta: string;
  tint: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`${
        last ? "" : "mb-3 border-b border-white/5 pb-3"
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className={`h-3 w-3 ${tint}`} />
          <span className={`text-[10px] font-mono uppercase tracking-[0.22em] ${tint}`}>
            {title}
          </span>
        </div>
        <span className="font-mono text-[10px] text-white/40">{meta}</span>
      </div>
      {children}
    </div>
  );
}

function PressureBar({
  value,
  severity,
}: {
  value: number;
  severity: "info" | "warn" | "critical";
}) {
  const color =
    severity === "critical"
      ? "hsl(0 92% 60%)"
      : severity === "warn"
      ? "hsl(38 95% 58%)"
      : "hsl(188 95% 55%)";
  return (
    <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/5">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${Math.min(100, value)}%`,
          background: `linear-gradient(90deg, ${color}, hsl(0 0% 100% / 0.35))`,
          boxShadow: `0 0 10px ${color}80`,
        }}
      />
    </div>
  );
}

function HealthBar({ score }: { score: number }) {
  const color =
    score >= 80
      ? "hsl(145 70% 50%)"
      : score >= 60
      ? "hsl(38 95% 58%)"
      : "hsl(0 92% 60%)";
  return (
    <div className="relative h-1.5 overflow-hidden rounded-full bg-white/5">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{
          width: `${score}%`,
          background: `linear-gradient(90deg, ${color}, hsl(0 0% 100% / 0.45))`,
          boxShadow: `0 0 14px ${color}66`,
        }}
      />
    </div>
  );
}

const PILL_TONE: Record<
  "cyan" | "amber" | "red" | "blue" | "violet" | "slate",
  { text: string; ring: string; bg: string }
> = {
  cyan: { text: "text-cyan-300", ring: "ring-cyan-400/25", bg: "bg-cyan-400/[0.06]" },
  amber: { text: "text-amber-300", ring: "ring-amber-400/25", bg: "bg-amber-400/[0.06]" },
  red: { text: "text-red-300", ring: "ring-red-400/30", bg: "bg-red-500/[0.08]" },
  blue: { text: "text-blue-300", ring: "ring-blue-400/25", bg: "bg-blue-400/[0.06]" },
  violet: { text: "text-violet-300", ring: "ring-violet-400/25", bg: "bg-violet-400/[0.06]" },
  slate: { text: "text-white/55", ring: "ring-white/10", bg: "bg-white/[0.03]" },
};

function Pill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: keyof typeof PILL_TONE;
}) {
  const t = PILL_TONE[tone];
  return (
    <div
      className={`rounded-md ${t.bg} px-2 py-1.5 ring-1 ${t.ring}`}
    >
      <div className={`font-mono text-sm font-semibold ${t.text}`}>
        {String(value).padStart(2, "0")}
      </div>
      <div className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/45">
        {label}
      </div>
    </div>
  );
}

function ActivityTile({
  Icon,
  label,
  value,
  unit,
}: {
  Icon: typeof Activity;
  label: string;
  value: number;
  unit: string;
}) {
  return (
    <div className="rounded-md border border-white/5 bg-white/[0.025] p-2">
      <div className="flex items-center justify-between">
        <Icon className="h-3 w-3 text-cyan-300/80" />
        <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/40">
          {unit}
        </span>
      </div>
      <div className="mt-1 font-mono text-base font-semibold text-white">
        {String(value).padStart(2, "0")}
      </div>
      <div className="text-[10px] text-white/55">{label}</div>
    </div>
  );
}
