import { useEffect, useMemo, useState } from "react";
import { Truck, AlertTriangle, Users, CloudRain, Siren, ShieldAlert } from "lucide-react";
import { useOps } from "@/state/OpsContext";
import { useHqIntel } from "@/hooks/useHqIntel";

const TONE_MAP: Record<string, { text: string; ring: string; glow: string }> = {
  cyan: { text: "text-cyan-300", ring: "ring-cyan-400/25", glow: "shadow-[0_0_24px_hsl(188_95%_55%/0.18)]" },
  amber: { text: "text-amber-300", ring: "ring-amber-400/25", glow: "shadow-[0_0_24px_hsl(38_95%_58%/0.18)]" },
  blue: { text: "text-blue-300", ring: "ring-blue-400/25", glow: "shadow-[0_0_24px_hsl(218_95%_65%/0.18)]" },
  violet: { text: "text-violet-300", ring: "ring-violet-400/25", glow: "shadow-[0_0_24px_hsl(272_80%_65%/0.18)]" },
  red: { text: "text-red-300", ring: "ring-red-400/30", glow: "shadow-[0_0_24px_hsl(0_92%_60%/0.22)]" },
};

function useCountUp(target: number, duration = 900) {
  const [val, setVal] = useState<number>(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setVal(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

/**
 * StatsRow is now driven by the live realtime ecosystem state instead of
 * the static demo constants — it reflects whatever shipments/drivers/
 * corridors are currently flowing through OpsContext.
 */
export function StatsRow() {
  const { shipments, drivers, corridorEvents, emergencies } = useOps();
  const intel = useHqIntel();

  const tiles = useMemo(() => {
    const active = shipments.filter(
      (s) => s.status !== "delivered" && s.status !== "awaiting"
    ).length;
    const delayed = shipments.filter(
      (s) => s.status === "delayed" || s.status === "weather"
    ).length;
    const rollingDrivers = drivers.filter((d) => d.status === "rolling").length;
    const weatherCorridors = corridorEvents.filter(
      (c) => c.type === "severe-weather"
    ).length;
    const emergencyActive =
      emergencies.filter((e) => e.status !== "resolved").length +
      intel.drivers.emergency;
    const highRisk = shipments.filter((s) => s.riskScore >= 60).length;

    return [
      {
        key: "active",
        label: "Active Shipments",
        value: active,
        Icon: Truck,
        tone: "cyan",
        trend: `${shipments.length} total`,
      },
      {
        key: "delayed",
        label: "Delayed",
        value: delayed,
        Icon: AlertTriangle,
        tone: "amber",
        trend: delayed > 0 ? "Live" : "Clear",
      },
      {
        key: "drivers",
        label: "Active Drivers",
        value: rollingDrivers,
        Icon: Users,
        tone: "blue",
        trend: `${drivers.length} fleet`,
      },
      {
        key: "weather",
        label: "Weather Alerts",
        value: weatherCorridors,
        Icon: CloudRain,
        tone: "violet",
        trend: `${corridorEvents.length} corridors`,
      },
      {
        key: "emergency",
        label: "Emergency Events",
        value: emergencyActive,
        Icon: Siren,
        tone: "red",
        trend: emergencyActive > 0 ? "SOS active" : "Stable",
      },
      {
        key: "highrisk",
        label: "High-Risk Routes",
        value: highRisk,
        Icon: ShieldAlert,
        tone: "amber",
        trend: "AI flagged",
      },
    ];
  }, [shipments, drivers, corridorEvents, emergencies, intel.drivers.emergency]);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {tiles.map((t) => (
        <Tile key={t.key} {...t} />
      ))}
    </div>
  );
}

function Tile({
  label,
  value,
  Icon,
  tone,
  trend,
}: {
  label: string;
  value: number;
  Icon: typeof Truck;
  tone: string;
  trend: string;
}) {
  const v = useCountUp(value);
  const T = TONE_MAP[tone];
  return (
    <div className={`glass relative overflow-hidden rounded-xl p-3.5 ring-1 ${T.ring} ${T.glow}`}>
      <div className="flex items-center justify-between">
        <div className={`grid h-7 w-7 place-items-center rounded-md bg-white/[0.04] ring-1 ${T.ring}`}>
          <Icon className={`h-3.5 w-3.5 ${T.text}`} />
        </div>
        <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/40">
          {trend}
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className={`font-mono text-3xl font-semibold tracking-tight ${T.text}`}>
          {String(v).padStart(2, "0")}
        </span>
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/35">
          live
        </span>
      </div>
      <div className="mt-0.5 text-[11px] font-medium text-white/65">{label}</div>
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full"
        style={{ background: `radial-gradient(circle, ${T.text.includes("cyan") ? "hsl(188 95% 55% / 0.18)" : T.text.includes("amber") ? "hsl(38 95% 58% / 0.18)" : T.text.includes("red") ? "hsl(0 92% 60% / 0.20)" : T.text.includes("violet") ? "hsl(272 80% 65% / 0.18)" : "hsl(218 95% 65% / 0.18)"}, transparent 70%)` }}
      />
    </div>
  );
}
