import { useEffect } from "react";
import {
  X,
  Truck,
  MapPin,
  Clock,
  CloudRain,
  ShieldAlert,
  MessageSquare,
  Radio,
  Phone,
  Navigation,
  CheckCircle2,
} from "lucide-react";
import { CITIES, STATUS_META, formatEta, type Shipment } from "@/lib/demoData";

interface Props {
  shipment: Shipment | null;
  onClose: () => void;
}

const TIMELINE_TEMPLATE = (s: Shipment) => {
  const o = CITIES[s.origin].name;
  const d = CITIES[s.destination].name;
  const events: { time: string; label: string; detail: string; done: boolean; alert?: boolean }[] = [
    { time: "06:12", label: "Manifest accepted", detail: "Dispatch AI confirmed VIN match", done: true },
    { time: "06:48", label: "Pickup @ " + o, detail: `${s.load} loaded`, done: s.status !== "awaiting" },
    {
      time: "08:24",
      label: "Departed origin",
      detail: "Route 47 selected by AI dispatch",
      done: s.status !== "awaiting",
    },
    {
      time: "11:02",
      label: "Checkpoint A",
      detail: `Cleared inspection station`,
      done: s.progress > 30,
    },
    {
      time: "13:15",
      label: s.status === "emergency" ? "Driver SOS triggered" : "AI risk recalculated",
      detail:
        s.status === "emergency"
          ? "Mechanical fault — support dispatched"
          : "Re-route generated saving 18 min",
      done: s.progress > 50,
      alert: s.status === "emergency",
    },
    { time: "ETA", label: "Arrival @ " + d, detail: formatEta(s.etaMinutes), done: s.progress === 100 },
  ];
  return events;
};

export function ShipmentDrawer({ shipment, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const open = !!shipment;

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-[460px] flex-col border-l border-white/10 bg-[hsl(220_45%_7%)]/95 backdrop-blur-2xl transition-transform duration-500 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {shipment && (
          <>
            <DrawerHeader shipment={shipment} onClose={onClose} />
            <div className="thin-scroll flex-1 overflow-y-auto px-5 pb-6">
              <RiskScoring shipment={shipment} />
              <Section title="Vehicle">
                <div className="overflow-hidden rounded-xl border border-white/5">
                  <div className="relative h-[140px]">
                    <img
                      src={shipment.vehicleImage}
                      alt={shipment.vehicle}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[hsl(220_45%_7%)] via-transparent to-transparent" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 p-3 text-[12px]">
                    <Field label="Make/Model" value={shipment.vehicle} />
                    <Field label="VIN" value={shipment.vin} mono />
                    <Field label="Load" value={shipment.load} />
                    <Field label="Total Miles" value={`${shipment.miles.toLocaleString()} mi`} mono />
                  </div>
                </div>
              </Section>

              <Section title="Driver">
                <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-sm font-bold text-slate-900">
                    {shipment.driverInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white">{shipment.driver}</div>
                    <div className="text-[11px] font-mono text-white/45">CDL-A · 7yr exp · 4.9 rating</div>
                  </div>
                  <div className="flex gap-1.5">
                    <IconBtn Icon={Phone} />
                    <IconBtn Icon={MessageSquare} />
                    <IconBtn Icon={Radio} />
                  </div>
                </div>
              </Section>

              <Section title="Route Timeline">
                <Timeline shipment={shipment} />
              </Section>

              <Section title="Weather Impact">
                <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
                  <div className="flex items-center gap-2 text-violet-300">
                    <CloudRain className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {shipment.weatherImpact ?? "No active weather impact on route"}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    {[
                      { l: "Wind", v: "32 mph NW" },
                      { l: "Visibility", v: "6.4 mi" },
                      { l: "Precip", v: "Light" },
                    ].map((c) => (
                      <div key={c.l} className="rounded-lg bg-white/[0.03] p-2 text-center">
                        <div className="font-mono uppercase tracking-[0.18em] text-white/40">
                          {c.l}
                        </div>
                        <div className="mt-0.5 font-medium text-white">{c.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </Section>

              <Section title="Communication Log">
                <ul className="space-y-2">
                  {[
                    { who: "Driver", msg: "Picked up load, heading out.", time: "08:21" },
                    { who: "AI Dispatch", msg: "Re-route applied (saves 18 min).", time: "11:42" },
                    {
                      who: shipment.status === "emergency" ? "Driver" : "Ops",
                      msg:
                        shipment.status === "emergency"
                          ? "Pulling over — engine warning lit."
                          : "Checkpoint confirmed.",
                      time: "13:14",
                    },
                  ].map((m, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-lg border border-white/5 bg-white/[0.03] p-2.5 text-[12.5px]"
                    >
                      <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-300/80">
                        {m.who}
                      </div>
                      <div className="flex-1 text-white/85">{m.msg}</div>
                      <div className="text-[10px] font-mono text-white/40">{m.time}</div>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>

            <div className="border-t border-white/10 p-4">
              <button className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-[0_0_28px_hsl(195_100%_55%/0.45)] transition hover:from-cyan-300 hover:to-blue-400">
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <Navigation className="h-4 w-4" /> Open in Operations Map
                </span>
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function DrawerHeader({ shipment, onClose }: { shipment: Shipment; onClose: () => void }) {
  const meta = STATUS_META[shipment.status];
  return (
    <div className="relative border-b border-white/10 px-5 pb-4 pt-5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-300/80">
              Shipment
            </span>
            <span className="font-mono text-[11px] text-white/40">·</span>
            <span className="font-mono text-[11px] text-white/70">{shipment.id}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Truck className="h-4 w-4 text-cyan-300" />
            <h2 className="text-lg font-semibold text-white">
              {CITIES[shipment.origin].name} → {CITIES[shipment.destination].name}
            </h2>
          </div>
          <div
            className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.18em]"
            style={{
              background: meta.bg,
              color: meta.color,
              boxShadow: `0 0 0 1px ${meta.ring}`,
            }}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: meta.color, boxShadow: `0 0 10px ${meta.color}` }}
            />
            {meta.label}
          </div>
        </div>
        <button
          onClick={onClose}
          className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
        <KPI label="ETA" value={formatEta(shipment.etaMinutes)} Icon={Clock} />
        <KPI label="Progress" value={`${shipment.progress}%`} Icon={MapPin} />
        <KPI label="Risk" value={String(shipment.riskScore)} Icon={ShieldAlert} />
      </div>
    </div>
  );
}

function KPI({
  label,
  value,
  Icon,
}: {
  label: string;
  value: string;
  Icon: typeof Clock;
}) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2.5">
      <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.22em] text-white/40">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="mt-1 font-mono text-sm font-medium text-cyan-300">{value}</div>
    </div>
  );
}

function RiskScoring({ shipment }: { shipment: Shipment }) {
  const segments = [
    { label: "Weather", v: shipment.status === "weather" ? 82 : 28 },
    { label: "Traffic", v: shipment.status === "delayed" ? 64 : 22 },
    { label: "Driver HOS", v: 41 },
    { label: "Vehicle", v: shipment.status === "emergency" ? 92 : 18 },
  ];
  return (
    <div className="mt-5 rounded-xl border border-white/5 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-cyan-300/80">
            AI Risk Scoring
          </div>
          <div className="text-sm font-semibold text-white">Composite {shipment.riskScore}/100</div>
        </div>
        <div
          className={`font-mono text-2xl font-semibold ${
            shipment.riskScore > 70
              ? "text-red-400"
              : shipment.riskScore > 40
              ? "text-amber-300"
              : "text-emerald-300"
          }`}
        >
          {shipment.riskScore}
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {segments.map((s) => (
          <div key={s.label}>
            <div className="mb-1 flex justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
              <span>{s.label}</span>
              <span>{s.v}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${s.v}%`,
                  background:
                    s.v > 70
                      ? "linear-gradient(90deg,hsl(0 92% 60%),hsl(0 92% 70%))"
                      : s.v > 40
                      ? "linear-gradient(90deg,hsl(38 95% 58%),hsl(38 95% 70%))"
                      : "linear-gradient(90deg,hsl(188 95% 55%),hsl(145 70% 50%))",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.24em] text-white/45">
        {title}
      </div>
      {children}
    </section>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/40">{label}</div>
      <div className={`mt-0.5 ${mono ? "font-mono text-[12px]" : ""} text-white`}>{value}</div>
    </div>
  );
}

function IconBtn({ Icon }: { Icon: typeof Phone }) {
  return (
    <button className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/75 transition hover:bg-cyan-400/15 hover:text-cyan-300">
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function Timeline({ shipment }: { shipment: Shipment }) {
  const events = TIMELINE_TEMPLATE(shipment);
  return (
    <ol className="relative ml-2 border-l border-white/10">
      {events.map((e, i) => (
        <li key={i} className="relative pl-5 pb-4 last:pb-0">
          <span
            className={`absolute -left-[7px] top-1 grid h-3.5 w-3.5 place-items-center rounded-full ${
              e.alert
                ? "bg-red-500 shadow-[0_0_12px_hsl(0_92%_60%)]"
                : e.done
                ? "bg-cyan-400 shadow-[0_0_10px_hsl(188_95%_55%)]"
                : "bg-white/15"
            }`}
          >
            {e.done && !e.alert && <CheckCircle2 className="h-2.5 w-2.5 text-slate-900" />}
          </span>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[13px] font-medium text-white">{e.label}</div>
            <div className="font-mono text-[10px] text-white/40">{e.time}</div>
          </div>
          <div className="mt-0.5 text-[11.5px] text-white/55">{e.detail}</div>
        </li>
      ))}
    </ol>
  );
}
