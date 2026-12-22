import { ArrowRight, Clock, CloudRain, AlertTriangle } from "lucide-react";
import { CITIES, STATUS_META, formatEta, type Shipment } from "@/lib/demoData";

interface Props {
  shipment: Shipment;
  onClick: () => void;
  active?: boolean;
}

export function ShipmentCard({ shipment, onClick, active }: Props) {
  const meta = STATUS_META[shipment.status];
  const origin = CITIES[shipment.origin];
  const dest = CITIES[shipment.destination];

  return (
    <button
      onClick={onClick}
      className={`group relative w-[300px] shrink-0 overflow-hidden rounded-2xl text-left transition-all duration-300 hover:-translate-y-0.5 ${
        active ? "ring-2 ring-cyan-300/40" : "ring-1 ring-white/5 hover:ring-white/15"
      }`}
      style={{ background: "linear-gradient(180deg, hsl(220 45% 12% / 0.9), hsl(220 45% 7% / 0.85))" }}
    >
      {/* Vehicle image header */}
      <div className="relative h-[110px] w-full overflow-hidden">
        <img
          src={shipment.vehicleImage}
          alt={shipment.vehicle}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(220_45%_8%)] via-[hsl(220_45%_8%)]/40 to-transparent" />
        <div
          className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.18em]"
          style={{
            background: meta.bg,
            color: meta.color,
            boxShadow: `0 0 0 1px ${meta.ring}, 0 0 14px ${meta.ring}`,
          }}
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
          />
          {meta.label}
        </div>
        <div className="absolute right-3 top-3 rounded-md border border-white/10 bg-black/40 px-1.5 py-0.5 text-[10px] font-mono text-white/80 backdrop-blur">
          {shipment.id}
        </div>
      </div>

      <div className="p-3.5">
        {/* Route */}
        <div className="flex items-center gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
              {origin.state}
            </div>
            <div className="text-[13px] font-semibold text-white">{origin.name}</div>
          </div>
          <div className="mx-1 flex flex-1 items-center">
            <span className="h-px flex-1 bg-gradient-to-r from-white/10 via-cyan-300/40 to-white/10" />
            <ArrowRight className="mx-1 h-3 w-3 text-cyan-300/70" />
            <span className="h-px flex-1 bg-gradient-to-r from-white/10 via-cyan-300/40 to-white/10" />
          </div>
          <div className="text-right">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
              {dest.state}
            </div>
            <div className="text-[13px] font-semibold text-white">{dest.name}</div>
          </div>
        </div>

        {/* Driver */}
        <div className="mt-3 flex items-center gap-2.5">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-[10px] font-bold text-slate-900">
            {shipment.driverInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-white">{shipment.driver}</div>
            <div className="truncate text-[10px] font-mono text-white/40">
              {shipment.vehicle}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/40">
              ETA
            </div>
            <div className="font-mono text-[12px] text-cyan-300">
              {formatEta(shipment.etaMinutes)}
            </div>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-white/40">
            <span>Progress</span>
            <span style={{ color: meta.color }}>{shipment.progress}%</span>
          </div>
          <div className="relative h-1.5 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${shipment.progress}%`,
                background: `linear-gradient(90deg, ${meta.color}, hsl(0 0% 100% / 0.4))`,
                boxShadow: `0 0 12px ${meta.ring}`,
              }}
            />
            {shipment.status !== "delivered" && shipment.status !== "awaiting" && (
              <div className="shimmer absolute inset-0" />
            )}
          </div>
        </div>

        {/* Footer signals */}
        <div className="mt-3 flex items-center gap-2 text-[11px]">
          {shipment.delayMinutes ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/10 px-1.5 py-0.5 text-amber-300 ring-1 ring-amber-400/25">
              <Clock className="h-3 w-3" />+{shipment.delayMinutes}m
            </span>
          ) : null}
          {shipment.weatherImpact ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-violet-400/10 px-1.5 py-0.5 text-violet-300 ring-1 ring-violet-400/25">
              <CloudRain className="h-3 w-3" />
              <span className="max-w-[120px] truncate">{shipment.weatherImpact}</span>
            </span>
          ) : null}
          <span className="ml-auto inline-flex items-center gap-1 text-white/45">
            <AlertTriangle className="h-3 w-3" /> Risk{" "}
            <span
              className={`font-mono ${
                shipment.riskScore > 70
                  ? "text-red-400"
                  : shipment.riskScore > 40
                  ? "text-amber-300"
                  : "text-emerald-300"
              }`}
            >
              {shipment.riskScore}
            </span>
          </span>
        </div>
      </div>
    </button>
  );
}
