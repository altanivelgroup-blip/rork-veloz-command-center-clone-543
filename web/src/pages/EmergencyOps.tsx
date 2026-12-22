import { Siren, MapPin, Clock, Phone, Radio, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { UsaMap } from "@/components/dashboard/UsaMap";
import { useOps } from "@/state/OpsContext";

const KIND_TONE: Record<string, { tint: string; label: string }> = {
  mechanical: { tint: "text-amber-300", label: "Mechanical" },
  medical: { tint: "text-red-300", label: "Medical" },
  weather: { tint: "text-violet-300", label: "Weather" },
  security: { tint: "text-cyan-300", label: "Security" },
};

const STATUS_TONE: Record<string, string> = {
  active: "text-red-300 ring-red-400/40 bg-red-400/10",
  responding: "text-amber-300 ring-amber-400/40 bg-amber-400/10",
  resolved: "text-emerald-300 ring-emerald-400/30 bg-emerald-400/10",
};

const EmergencyOps = () => {
  const { emergencies, focusEmergency, drivers, selectedShipmentId } = useOps();
  const driverById = (id: string) => drivers.find((d) => d.id === id);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Emergency · Response Console"
        title="Emergency Operations"
        description="Active SOS events, dispatch state, and roadside response coordination."
        right={
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-2 rounded-lg bg-red-400/10 px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-red-300 ring-1 ring-red-400/40">
              <Siren className="h-3.5 w-3.5 animate-blink" /> {emergencies.length} Active
            </span>
            <button className="rounded-lg bg-gradient-to-r from-red-500 to-red-600 px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white shadow-[0_0_18px_hsl(0_92%_60%/0.45)]">
              Broadcast Alert
            </button>
          </div>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[420px_1fr]">
        <div className="thin-scroll min-h-0 overflow-y-auto pr-1">
          <ul className="space-y-3">
            {emergencies.map((e) => {
              const tone = KIND_TONE[e.kind];
              const driver = driverById(e.driverId);
              const isSel = selectedShipmentId === e.shipmentId;
              return (
                <li
                  key={e.id}
                  onClick={() => focusEmergency(e)}
                  className={`glass cursor-pointer rounded-2xl p-4 transition hover:-translate-y-0.5 ${
                    isSel ? "ring-1 ring-cyan-300/40" : ""
                  } ${e.status === "active" ? "glow-red" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="grid h-10 w-10 place-items-center rounded-lg bg-red-400/10 ring-1 ring-red-400/40">
                        <Siren className="h-5 w-5 text-red-300" />
                      </div>
                      <div>
                        <div className={`text-[10px] font-mono uppercase tracking-[0.2em] ${tone.tint}`}>
                          {tone.label} · {e.id}
                        </div>
                        <div className="text-sm font-semibold text-white">{e.shipmentId}</div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.18em] ring-1 ${STATUS_TONE[e.status]}`}
                    >
                      {e.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5 text-[11.5px] text-white/75">
                    <MapPin className="h-3.5 w-3.5 text-cyan-300/70" /> {e.location}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/50">
                    <Clock className="h-3 w-3" /> Triggered {e.triggeredMinutesAgo}m ago
                  </div>

                  <div className="mt-3 rounded-lg border border-white/5 bg-white/[0.03] p-2.5 text-[12px] text-white/80">
                    {e.detail}
                  </div>

                  {driver && (
                    <div className="mt-3 flex items-center gap-2.5">
                      <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-[10px] font-bold text-slate-900">
                        {driver.initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-medium text-white">{driver.name}</div>
                        <div className="font-mono text-[10px] text-white/45">{driver.phone}</div>
                      </div>
                      <button className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/75 hover:bg-cyan-400/15 hover:text-cyan-300">
                        <Phone className="h-3.5 w-3.5" />
                      </button>
                      <button className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/75 hover:bg-cyan-400/15 hover:text-cyan-300">
                        <Radio className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="glass mt-3 rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-cyan-300" />
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-cyan-300/80">
                  Response Playbook
                </div>
                <div className="text-sm font-semibold text-white">3-step protocol active</div>
              </div>
            </div>
            <ol className="mt-3 space-y-1.5 text-[12px] text-white/80">
              <li>1. Driver welfare verification · 2-way radio confirmed</li>
              <li>2. Recovery dispatch from nearest service plaza</li>
              <li>3. Customer notification + ETA recompute</li>
            </ol>
          </div>
        </div>

        <div className="relative min-h-[420px]">
          <UsaMap />
        </div>
      </div>
    </div>
  );
};

export default EmergencyOps;
