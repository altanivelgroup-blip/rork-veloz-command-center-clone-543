import { useMemo, useState, useCallback, useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  ShieldCheck,
  Radio,
  Cpu,
  Activity,
  Car,
  MapPin,
  CalendarClock,
  Phone,
  Image as ImageIcon,
  X,
  ChevronRight,
  Zap,
  Truck,
  CloudSnow,
  Sun,
  Wind,
  Gauge,
  Wallet,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  ScanLine,
  Route as RouteIcon,
  Layers,
  Crown,
  Snowflake,
  Fuel,
  Timer,
  Save,
  Eye,
  Rocket,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CITIES } from "@/lib/demoData";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Local types                                                        */
/* ------------------------------------------------------------------ */

type Priority = "standard" | "priority" | "expedited" | "white_glove";
type Transport = "open" | "enclosed";
type SellerType = "dealer" | "auction" | "private";

interface VehicleForm {
  vin: string;
  year: string;
  make: string;
  model: string;
  trim: string;
  color: string;
  vehicleType: string;
}

interface TransportForm {
  pickupCity: keyof typeof CITIES;
  deliveryCity: keyof typeof CITIES;
  earliestPickup: string;
  requiredDelivery: string;
  running: boolean;
  transport: Transport;
  inoperable: boolean;
  keysAvailable: boolean;
  seller: SellerType;
}

interface ContactForm {
  dealerName: string;
  contactPerson: string;
  phone: string;
  email: string;
  po: string;
  stock: string;
  notes: string;
}

interface PhotoTile {
  id: string;
  name: string;
  progress: number;
}

/* ------------------------------------------------------------------ */
/*  VIN intelligence (derived locally — no API)                        */
/* ------------------------------------------------------------------ */

type VinTier = "green" | "yellow" | "red" | "idle";

interface VinIntel {
  tier: VinTier;
  label: string;
  score: number; // 0-100
  confidence: number; // 0-100
  badges: { label: string; ok: boolean }[];
  notes: string;
}

const VIN_VALID = /^[A-HJ-NPR-Z0-9]+$/i;

function analyzeVin(vin: string): VinIntel {
  const raw = vin.trim().toUpperCase();
  if (!raw) {
    return {
      tier: "idle",
      label: "Awaiting VIN",
      score: 0,
      confidence: 0,
      badges: [],
      notes: "Enter a VIN to run intelligence scan.",
    };
  }
  const lengthOk = raw.length === 17;
  const charsOk = VIN_VALID.test(raw);
  const noIOQ = !/[IOQ]/.test(raw);

  // Deterministic pseudo-scores so the card animates predictably.
  const seed = [...raw].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const duplicate = seed % 23 === 0;
  const suspiciousRoute = seed % 31 === 0;
  const theftRisk = seed % 41 === 0;
  const salvage = seed % 37 === 0;

  const checks = [
    { label: "Structure Valid", ok: lengthOk },
    { label: "Format Verified", ok: charsOk && noIOQ },
    { label: "Duplicate Scan", ok: !duplicate },
    { label: "Route Clear", ok: !suspiciousRoute },
    { label: "Theft Cleared", ok: !theftRisk },
    { label: "Salvage Cleared", ok: !salvage },
  ];

  const passed = checks.filter((c) => c.ok).length;
  const score = Math.round((passed / checks.length) * 100);

  let tier: VinTier = "green";
  let label = "Verified";
  let notes = "All intelligence layers cleared. Shipment safe to dispatch.";
  if (score < 60) {
    tier = "red";
    label = "Potential Issue";
    notes = "Multiple intelligence layers flagged — manual review required.";
  } else if (score < 90) {
    tier = "yellow";
    label = "Needs Review";
    notes = "Soft anomaly detected — Veloz HQ will review on dispatch.";
  }

  // Progressive feedback even before completion
  const partial = Math.min(99, Math.round((raw.length / 17) * 60));
  const confidence = lengthOk ? score : partial;

  return { tier, label, score, confidence, badges: checks, notes };
}

/* ------------------------------------------------------------------ */
/*  Derived intelligence: pricing, route, trailer, health, backhaul    */
/* ------------------------------------------------------------------ */

const PRIORITY_META: Record<
  Priority,
  { label: string; multiplier: number; pickupHours: number; transitFactor: number; icon: typeof Zap }
> = {
  standard: { label: "Standard", multiplier: 1.0, pickupHours: 36, transitFactor: 1.0, icon: Truck },
  priority: { label: "Priority", multiplier: 1.18, pickupHours: 18, transitFactor: 0.92, icon: Zap },
  expedited: { label: "Expedited", multiplier: 1.34, pickupHours: 8, transitFactor: 0.84, icon: Rocket },
  white_glove: { label: "White Glove", multiplier: 1.62, pickupHours: 4, transitFactor: 0.8, icon: Crown },
};

function haversine(a: { x: number; y: number }, b: { x: number; y: number }): number {
  // SVG coordinates → approximate continental miles.
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.round(Math.sqrt(dx * dx + dy * dy) * 3.2);
}

function corridorName(o: string, d: string): string {
  return `${o} ↔ ${d}`;
}

interface PricingPreview {
  rate: number;
  marketConfidence: number;
  driverAvailability: "High" | "Moderate" | "Tight";
  pickupWindow: string;
  deliveryWindow: string;
  perMile: number;
}

function derivePricing(
  miles: number,
  priority: Priority,
  transport: Transport,
  inoperable: boolean,
): PricingPreview {
  const base = miles * 0.78 + 220;
  const enclosed = transport === "enclosed" ? 1.32 : 1;
  const inop = inoperable ? 1.12 : 1;
  const pm = PRIORITY_META[priority];
  const rate = Math.round((base * enclosed * inop * pm.multiplier) / 5) * 5;
  const perMile = miles > 0 ? +(rate / miles).toFixed(2) : 0;

  // Confidence falls with longer distance, rises with standard priority.
  const dist = Math.max(0, Math.min(1, miles / 2200));
  const conf = Math.round(94 - dist * 18 - (pm.multiplier - 1) * 12);

  const availability: PricingPreview["driverAvailability"] =
    pm.multiplier >= 1.34 ? "Tight" : pm.multiplier >= 1.18 ? "Moderate" : "High";

  return {
    rate,
    marketConfidence: Math.max(48, Math.min(98, conf)),
    driverAvailability: availability,
    pickupWindow: `Within ${pm.pickupHours}h`,
    deliveryWindow: `${Math.max(1, Math.round((miles / 520) * pm.transitFactor))}–${Math.max(
      2,
      Math.round((miles / 420) * pm.transitFactor),
    )} days`,
    perMile,
  };
}

interface RouteIntel {
  corridor: string;
  pressure: number; // 0-100
  weather: { label: string; icon: typeof Sun; color: string };
  density: number; // 0-100
  traffic: "Light" | "Moderate" | "Heavy";
  popularity: number; // 0-100
}

function deriveRoute(o: keyof typeof CITIES, d: keyof typeof CITIES, miles: number): RouteIntel {
  const seed = (o.charCodeAt(0) + d.charCodeAt(0) + miles) % 100;
  const pressure = 35 + (seed % 55);
  const density = 40 + ((seed * 7) % 55);
  const popularity = 50 + ((seed * 13) % 50);
  const w =
    seed % 7 === 0
      ? { label: "Snow Belt", icon: Snowflake, color: "#a3e3ff" }
      : seed % 5 === 0
        ? { label: "Wind Advisory", icon: Wind, color: "#fcd34d" }
        : seed % 3 === 0
          ? { label: "Storm Cell", icon: CloudSnow, color: "#c4b5fd" }
          : { label: "Clear Skies", icon: Sun, color: "#fde68a" };
  const traffic: RouteIntel["traffic"] = pressure > 75 ? "Heavy" : pressure > 55 ? "Moderate" : "Light";
  return { corridor: corridorName(o, d), pressure, weather: w, density, traffic, popularity };
}

function deriveTrailer(vehicleType: string, transport: Transport, priority: Priority): { name: string; why: string } {
  const v = vehicleType.toLowerCase();
  if (transport === "enclosed" || priority === "white_glove")
    return {
      name: "Enclosed Trailer",
      why: "Recommended for white glove handling and weather-isolated transit.",
    };
  if (v.includes("lifted") || v.includes("truck") || v.includes("suv"))
    return { name: "Hotshot Wedge", why: "Optimal for tall clearance vehicles and short corridor runs." };
  if (v.includes("luxury") || v.includes("exotic"))
    return { name: "Low-Clearance Setup", why: "Bumper clearance and air-ride suspension required." };
  if (priority === "standard")
    return { name: "CDL Multi-Car", why: "Best per-vehicle economics on standard timing windows." };
  return { name: "3-Car Hauler", why: "Balanced speed, cost, and corridor coverage for this lane." };
}

function deriveHealth(
  vin: VinIntel,
  pricing: PricingPreview,
  route: RouteIntel,
  hasContact: boolean,
): { score: number; tier: "Strong" | "Operational" | "Watch"; readiness: number; dispatch: number; fluidity: number } {
  const vinPart = vin.tier === "idle" ? 60 : vin.score;
  const routePart = 100 - Math.abs(70 - route.pressure);
  const pricePart = pricing.marketConfidence;
  const contactPart = hasContact ? 100 : 65;
  const score = Math.round(vinPart * 0.3 + routePart * 0.25 + pricePart * 0.3 + contactPart * 0.15);
  const tier: "Strong" | "Operational" | "Watch" = score >= 80 ? "Strong" : score >= 60 ? "Operational" : "Watch";
  return {
    score,
    tier,
    readiness: Math.min(100, vinPart + 8),
    dispatch: Math.min(100, pricePart + (pricing.driverAvailability === "High" ? 6 : 0)),
    fluidity: Math.min(100, route.popularity + 5),
  };
}

/* ------------------------------------------------------------------ */
/*  Tiny reusable primitives                                           */
/* ------------------------------------------------------------------ */

function MetaChip({
  icon: Icon,
  label,
  tone = "cyan",
  pulse = true,
}: {
  icon: typeof Activity;
  label: string;
  tone?: "cyan" | "emerald" | "violet" | "amber";
  pulse?: boolean;
}) {
  const tones = {
    cyan: "text-cyan-300 ring-cyan-300/30 bg-cyan-400/[0.06]",
    emerald: "text-emerald-300 ring-emerald-300/30 bg-emerald-400/[0.06]",
    violet: "text-violet-300 ring-violet-300/30 bg-violet-400/[0.06]",
    amber: "text-amber-300 ring-amber-300/30 bg-amber-400/[0.06]",
  } as const;
  const dot = {
    cyan: "bg-cyan-300 shadow-[0_0_10px_hsl(188_95%_55%/0.9)]",
    emerald: "bg-emerald-300 shadow-[0_0_10px_hsl(145_70%_50%/0.9)]",
    violet: "bg-violet-300 shadow-[0_0_10px_hsl(272_80%_65%/0.9)]",
    amber: "bg-amber-300 shadow-[0_0_10px_hsl(38_95%_58%/0.9)]",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] ring-1",
        tones[tone],
      )}
    >
      <span className="relative inline-flex h-1.5 w-1.5">
        {pulse && (
          <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-70", dot[tone])} />
        )}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dot[tone])} />
      </span>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function SectionCard({
  step,
  title,
  hint,
  icon: Icon,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  icon: typeof Car;
  children: ReactNode;
}) {
  return (
    <section className="glass relative rounded-2xl p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-cyan-400/20 to-blue-600/15 ring-1 ring-cyan-300/25">
          <Icon className="h-4 w-4 text-cyan-300" />
        </div>
        <div className="leading-tight">
          <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-300/70">{step}</div>
          <div className="text-[14px] font-semibold text-white">{title}</div>
          {hint && <div className="mt-0.5 text-[11px] text-white/50">{hint}</div>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[13px] text-white placeholder:text-white/30 outline-none transition focus:border-cyan-400/40 focus:bg-white/[0.05] focus:ring-1 focus:ring-cyan-400/20";

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string; icon?: typeof Zap }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            className={cn(
              "flex flex-1 min-w-[88px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-mono uppercase tracking-[0.16em] transition",
              active
                ? "bg-gradient-to-br from-cyan-400/20 to-blue-500/10 text-cyan-200 ring-1 ring-cyan-300/35 shadow-[0_0_18px_hsl(188_95%_55%/0.2)]"
                : "text-white/55 hover:bg-white/5 hover:text-white",
            )}
          >
            {o.icon && <o.icon className="h-3.5 w-3.5" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[12.5px] transition hover:bg-white/[0.04]",
      )}
    >
      <span className="text-white/80">{label}</span>
      <span
        className={cn(
          "relative h-5 w-9 rounded-full transition",
          checked ? "bg-gradient-to-r from-cyan-400 to-blue-500 shadow-[0_0_14px_hsl(188_95%_55%/0.55)]" : "bg-white/10",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
}

function ConfidenceBar({ value, color = "cyan" }: { value: number; color?: "cyan" | "emerald" | "amber" | "red" }) {
  const colors = {
    cyan: "from-cyan-400 to-blue-500",
    emerald: "from-emerald-400 to-teal-500",
    amber: "from-amber-300 to-orange-400",
    red: "from-rose-400 to-red-500",
  } as const;
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
      <div
        className={cn("relative h-full rounded-full bg-gradient-to-r", colors[color])}
        style={{ width: `${Math.max(2, Math.min(100, value))}%`, transition: "width 600ms cubic-bezier(.2,.9,.2,1)" }}
      >
        <div className="shimmer absolute inset-0" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  VIN Intelligence card                                              */
/* ------------------------------------------------------------------ */

function VinIntelligenceCard({ intel }: { intel: VinIntel }) {
  const tone =
    intel.tier === "green"
      ? { text: "text-emerald-300", ring: "ring-emerald-300/35", glow: "shadow-[0_0_28px_hsl(145_70%_50%/0.28)]", bar: "emerald" as const }
      : intel.tier === "yellow"
        ? { text: "text-amber-300", ring: "ring-amber-300/35", glow: "shadow-[0_0_28px_hsl(38_95%_58%/0.28)]", bar: "amber" as const }
        : intel.tier === "red"
          ? { text: "text-rose-300", ring: "ring-rose-300/35", glow: "shadow-[0_0_28px_hsl(0_92%_60%/0.28)]", bar: "red" as const }
          : { text: "text-white/60", ring: "ring-white/10", glow: "", bar: "cyan" as const };

  return (
    <div className={cn("relative mt-3 overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-white/[0.04] to-transparent p-4 ring-1", tone.ring, tone.glow)}>
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-300/80">
            <ScanLine className="h-3 w-3" /> VIN Intelligence
          </div>
          <div className={cn("mt-1 text-[18px] font-semibold tracking-tight", tone.text)}>{intel.label}</div>
          <div className="mt-1 max-w-[420px] text-[11.5px] leading-relaxed text-white/55">{intel.notes}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">Score</div>
          <div className={cn("font-mono text-[28px] leading-none", tone.text)}>{intel.score}</div>
        </div>
      </div>

      <div className="relative mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-white/40">
          <span>Confidence</span>
          <span className={tone.text}>{intel.confidence}%</span>
        </div>
        <ConfidenceBar value={intel.confidence} color={tone.bar} />
      </div>

      {intel.badges.length > 0 && (
        <div className="relative mt-4 flex flex-wrap gap-1.5">
          {intel.badges.map((b) => (
            <span
              key={b.label}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.16em] ring-1",
                b.ok
                  ? "bg-emerald-400/[0.07] text-emerald-300 ring-emerald-300/25"
                  : "bg-rose-400/[0.07] text-rose-300 ring-rose-300/30",
              )}
            >
              {b.ok ? <CheckCircle2 className="h-2.5 w-2.5" /> : <AlertTriangle className="h-2.5 w-2.5" />}
              {b.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Commercial route map (SVG)                                         */
/* ------------------------------------------------------------------ */

function RouteMap({
  origin,
  destination,
  miles,
  priority,
}: {
  origin: keyof typeof CITIES;
  destination: keyof typeof CITIES;
  miles: number;
  priority: Priority;
}) {
  const o = CITIES[origin];
  const d = CITIES[destination];
  const cx = (o.x + d.x) / 2;
  const cy = (o.y + d.y) / 2 - 60;
  const transit = Math.max(1, Math.round(miles / 520));
  const fuel = Math.round(miles * 0.42);
  const pm = PRIORITY_META[priority];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[hsl(220_50%_8%)] to-[hsl(220_45%_5%)] p-4">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-30" />
      <div className="pointer-events-none absolute -left-20 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-cyan-500/[0.08] blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-0 h-72 w-72 rounded-full bg-violet-500/[0.06] blur-3xl" />

      <div className="relative flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-300/80">Commercial Route Preview</div>
          <div className="mt-0.5 text-[14px] font-semibold text-white">
            {o.name} <span className="text-white/30">→</span> {d.name}
          </div>
        </div>
        <div className="flex items-center gap-4 text-right">
          <Stat label="Miles" value={miles.toLocaleString()} />
          <Stat label="Transit" value={`${transit}–${transit + 1}d`} />
          <Stat label="Fuel Est." value={`${fuel} gal`} />
        </div>
      </div>

      <svg viewBox="0 0 1000 560" className="relative mt-3 h-[260px] w-full">
        <defs>
          <linearGradient id="rt-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="hsl(188 95% 60%)" />
            <stop offset="100%" stopColor="hsl(210 100% 65%)" />
          </linearGradient>
          <radialGradient id="rt-pin" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="hsl(188 95% 70%)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="hsl(188 95% 50%)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* faint USA-ish backdrop terrain */}
        <rect x="0" y="0" width="1000" height="560" fill="transparent" />
        {Object.values(CITIES).map((c) => (
          <circle key={c.id} cx={c.x} cy={c.y} r={2} fill="hsl(210 60% 60% / 0.25)" />
        ))}

        {/* route curve */}
        <path
          d={`M ${o.x} ${o.y} Q ${cx} ${cy} ${d.x} ${d.y}`}
          fill="none"
          stroke="url(#rt-line)"
          strokeWidth={3}
          strokeLinecap="round"
          className="animate-dash"
          opacity={0.95}
        />
        <path
          d={`M ${o.x} ${o.y} Q ${cx} ${cy} ${d.x} ${d.y}`}
          fill="none"
          stroke="url(#rt-line)"
          strokeWidth={10}
          strokeLinecap="round"
          opacity={0.15}
        />

        {/* origin */}
        <g>
          <circle cx={o.x} cy={o.y} r={22} fill="url(#rt-pin)" />
          <circle cx={o.x} cy={o.y} r={6} fill="hsl(188 95% 55%)" />
          <text x={o.x + 12} y={o.y + 4} className="font-mono" fill="hsl(188 95% 80%)" fontSize="12">
            {o.id}
          </text>
        </g>
        {/* destination */}
        <g>
          <circle cx={d.x} cy={d.y} r={22} fill="url(#rt-pin)" />
          <circle cx={d.x} cy={d.y} r={6} fill="hsl(210 100% 65%)" />
          <text x={d.x + 12} y={d.y + 4} className="font-mono" fill="hsl(210 100% 80%)" fontSize="12">
            {d.id}
          </text>
        </g>

        {/* moving pulse */}
        <circle r={5} fill="hsl(188 95% 70%)">
          <animateMotion dur={`${Math.max(4, 12 - pm.multiplier * 4)}s`} repeatCount="indefinite" path={`M ${o.x} ${o.y} Q ${cx} ${cy} ${d.x} ${d.y}`} />
        </circle>
      </svg>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="leading-tight">
      <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/40">{label}</div>
      <div className="font-mono text-[13px] text-cyan-200">{value}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sidebar intelligence modules                                       */
/* ------------------------------------------------------------------ */

function SidePanel({
  title,
  eyebrow,
  icon: Icon,
  children,
  tone = "cyan",
}: {
  title: string;
  eyebrow: string;
  icon: typeof Cpu;
  children: ReactNode;
  tone?: "cyan" | "violet" | "emerald" | "amber";
}) {
  const accents = {
    cyan: "from-cyan-400/15 to-blue-500/5 ring-cyan-300/25 text-cyan-300",
    violet: "from-violet-400/15 to-fuchsia-500/5 ring-violet-300/25 text-violet-300",
    emerald: "from-emerald-400/15 to-teal-500/5 ring-emerald-300/25 text-emerald-300",
    amber: "from-amber-300/15 to-orange-500/5 ring-amber-300/25 text-amber-300",
  } as const;
  return (
    <div className="glass relative overflow-hidden rounded-2xl p-4">
      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-cyan-400/[0.08] blur-2xl" />
      <div className="flex items-center gap-3">
        <div className={cn("grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br ring-1", accents[tone])}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-[9.5px] font-mono uppercase tracking-[0.24em] text-white/40">{eyebrow}</div>
          <div className="text-[13.5px] font-semibold text-white">{title}</div>
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function PricingModule({ pricing, miles, priority }: { pricing: PricingPreview; miles: number; priority: Priority }) {
  return (
    <SidePanel eyebrow="AI Module" title="Pricing Preview" icon={Wallet}>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/40">Suggested Rate</div>
          <div className="font-mono text-[30px] leading-none text-glow-cyan text-cyan-200">
            ${pricing.rate.toLocaleString()}
          </div>
          <div className="mt-1 text-[10.5px] font-mono text-white/45">
            ${pricing.perMile}/mi · {miles.toLocaleString()} mi · {PRIORITY_META[priority].label}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/40">Confidence</div>
          <div className="font-mono text-[20px] text-emerald-300">{pricing.marketConfidence}%</div>
        </div>
      </div>

      <div className="mt-3">
        <ConfidenceBar value={pricing.marketConfidence} color="cyan" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
        <MiniStat icon={Truck} label="Driver Availability" value={pricing.driverAvailability} />
        <MiniStat icon={Timer} label="Pickup Window" value={pricing.pickupWindow} />
        <MiniStat icon={CalendarClock} label="Delivery" value={pricing.deliveryWindow} />
        <MiniStat icon={TrendingUp} label="Acceptance" value={`${Math.min(99, pricing.marketConfidence + 5)}%`} />
      </div>
    </SidePanel>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Truck; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[9.5px] font-mono uppercase tracking-[0.18em] text-white/40">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className="mt-0.5 text-[12.5px] text-white">{value}</div>
    </div>
  );
}

function RouteModule({ route, origin, destination }: { route: RouteIntel; origin: keyof typeof CITIES; destination: keyof typeof CITIES }) {
  const W = route.weather.icon;
  const trafficColor =
    route.traffic === "Heavy" ? "text-rose-300" : route.traffic === "Moderate" ? "text-amber-300" : "text-emerald-300";
  return (
    <SidePanel eyebrow="Live Corridor" title="Route Intelligence" icon={RouteIcon} tone="violet">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-mono text-white/55">{CITIES[origin].name} → {CITIES[destination].name}</span>
        <span className={cn("font-mono", trafficColor)}>{route.traffic}</span>
      </div>

      <div className="mt-3 space-y-2.5">
        <Meter label="Corridor Pressure" value={route.pressure} color={route.pressure > 70 ? "amber" : "cyan"} />
        <Meter label="Driver Density" value={route.density} color="cyan" />
        <Meter label="Lane Popularity" value={route.popularity} color="emerald" />
      </div>

      <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
        <div className="flex items-center gap-2">
          <W className="h-4 w-4" style={{ color: route.weather.color }} />
          <span className="text-[12px] text-white/80">{route.weather.label}</span>
        </div>
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">Live Feed</span>
      </div>
    </SidePanel>
  );
}

function Meter({ label, value, color }: { label: string; value: number; color: "cyan" | "emerald" | "amber" | "red" }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
        <span>{label}</span>
        <span className="text-white/75">{value}</span>
      </div>
      <ConfidenceBar value={value} color={color} />
    </div>
  );
}

function TrailerModule({ rec }: { rec: { name: string; why: string } }) {
  return (
    <SidePanel eyebrow="AI Recommendation" title="Trailer Match" icon={Layers} tone="emerald">
      <div className="rounded-xl border border-emerald-300/15 bg-emerald-400/[0.04] p-3">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-emerald-300" />
          <span className="font-semibold text-emerald-200">{rec.name}</span>
        </div>
        <div className="mt-1.5 text-[11.5px] leading-relaxed text-white/60">{rec.why}</div>
      </div>
    </SidePanel>
  );
}

function HealthModule({
  health,
}: {
  health: { score: number; tier: string; readiness: number; dispatch: number; fluidity: number };
}) {
  const tone = health.score >= 80 ? "emerald" : health.score >= 60 ? "cyan" : "amber";
  return (
    <SidePanel eyebrow="Composite Score" title="Shipment Health" icon={Gauge} tone={tone}>
      <div className="flex items-end justify-between">
        <div>
          <div className="font-mono text-[36px] leading-none text-white">{health.score}</div>
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">{health.tier}</div>
        </div>
        <div className="text-right text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
          Readiness · Dispatch · Fluidity
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <Meter label="Operational Readiness" value={health.readiness} color="emerald" />
        <Meter label="Dispatch Confidence" value={health.dispatch} color="cyan" />
        <Meter label="Market Fluidity" value={health.fluidity} color="amber" />
      </div>
    </SidePanel>
  );
}

function BackhaulModule({ destination }: { destination: keyof typeof CITIES }) {
  const name = CITIES[destination].name;
  return (
    <SidePanel eyebrow="Preview" title="Backhaul Outlook" icon={Sparkles} tone="violet">
      <ul className="space-y-2 text-[12px]">
        <li className="flex items-start gap-2">
          <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-violet-300" />
          <span className="text-white/75">Strong {name} outbound activity expected.</span>
        </li>
        <li className="flex items-start gap-2">
          <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-violet-300" />
          <span className="text-white/75">High probability of return loads within 24h.</span>
        </li>
        <li className="flex items-start gap-2">
          <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-violet-300" />
          <span className="text-white/75">Driver retention favorable on this lane.</span>
        </li>
      </ul>
      <div className="mt-3 rounded-lg border border-violet-300/15 bg-violet-400/[0.04] p-2.5 text-[10.5px] font-mono uppercase tracking-[0.18em] text-violet-200/80">
        AI Automation · Coming Soon
      </div>
    </SidePanel>
  );
}

/* ------------------------------------------------------------------ */
/*  Photo upload                                                       */
/* ------------------------------------------------------------------ */

function PhotoZone({
  photos,
  onAdd,
  onRemove,
}: {
  photos: PhotoTile[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
}) {
  const [drag, setDrag] = useState<boolean>(false);
  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          onAdd(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "relative overflow-hidden rounded-xl border-2 border-dashed p-6 text-center transition",
          drag
            ? "border-cyan-300/60 bg-cyan-400/[0.06] shadow-[0_0_30px_hsl(188_95%_55%/0.2)]"
            : "border-white/10 bg-white/[0.02] hover:border-cyan-300/30 hover:bg-white/[0.04]",
        )}
      >
        <div className="pointer-events-none absolute inset-0 grid-bg opacity-20" />
        <div className="relative flex flex-col items-center">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-400/25 to-blue-500/10 ring-1 ring-cyan-300/30">
            <ImageIcon className="h-5 w-5 text-cyan-300" />
          </div>
          <div className="mt-2 text-[13px] font-semibold text-white">Drop vehicle & condition photos</div>
          <div className="mt-0.5 text-[11.5px] text-white/50">PNG · JPG · HEIC — up to 24 photos</div>
          <label className="mt-3 cursor-pointer rounded-lg border border-cyan-300/30 bg-cyan-400/[0.08] px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-cyan-200 hover:bg-cyan-400/[0.14]">
            Browse Files
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) onAdd(Array.from(e.target.files));
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {photos.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => (
            <div
              key={p.id}
              className="group relative overflow-hidden rounded-xl border border-white/[0.07] bg-gradient-to-br from-white/[0.05] to-transparent p-3"
            >
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <ImageIcon className="h-4 w-4 text-white/60" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] text-white">{p.name}</div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(p.id)}
                  className="grid h-7 w-7 place-items-center rounded-md text-white/40 opacity-0 transition group-hover:opacity-100 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Success overlay                                                    */
/* ------------------------------------------------------------------ */

function SuccessOverlay({ shipmentId, onClose }: { shipmentId: string; onClose: () => void }) {
  const lines = [
    { label: "Shipment ID", value: shipmentId, tone: "cyan" as const },
    { label: "Market Monitoring", value: "Active", tone: "emerald" as const },
    { label: "HQ Synced", value: "Online", tone: "emerald" as const },
    { label: "Driver Matching", value: "Queued", tone: "amber" as const },
    { label: "Corridor Tracking", value: "Enabled", tone: "violet" as const },
  ];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 backdrop-blur-md animate-page-in">
      <div className="glass-strong relative w-full max-w-md overflow-hidden rounded-2xl p-6 ring-1 ring-cyan-300/30 shadow-[0_0_60px_hsl(188_95%_55%/0.25)]">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-48 w-48 rounded-full bg-violet-400/20 blur-3xl" />

        <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400/30 to-blue-500/20 ring-1 ring-cyan-300/40">
          <div className="absolute inset-0 animate-pulse-ring rounded-2xl bg-cyan-400/30" />
          <Sparkles className="relative h-6 w-6 text-cyan-200" />
        </div>
        <div className="relative mt-3 text-[10px] font-mono uppercase tracking-[0.28em] text-cyan-300/80">
          Veloz HQ
        </div>
        <h2 className="relative mt-1 text-[22px] font-semibold tracking-tight text-white text-glow-cyan">
          Shipment Intelligence Activated
        </h2>
        <p className="relative mt-1 text-[12.5px] text-white/55">
          Your shipment is now live across the Veloz operational ecosystem.
        </p>

        <ul className="relative mt-4 space-y-1.5">
          {lines.map((l, i) => (
            <li
              key={l.label}
              className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 animate-page-in"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/45">{l.label}</span>
              <span
                className={cn(
                  "font-mono text-[12px]",
                  l.tone === "cyan" && "text-cyan-300",
                  l.tone === "emerald" && "text-emerald-300",
                  l.tone === "amber" && "text-amber-300",
                  l.tone === "violet" && "text-violet-300",
                )}
              >
                {l.value}
              </span>
            </li>
          ))}
        </ul>

        <div className="relative mt-5 flex items-center gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-[12px] font-semibold text-white/80 hover:bg-white/[0.08]"
          >
            Create Another
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */

const CITY_OPTIONS = Object.values(CITIES);

const CreateShipment = () => {
  const navigate = useNavigate();

  const [vehicle, setVehicle] = useState<VehicleForm>({
    vin: "",
    year: "",
    make: "",
    model: "",
    trim: "",
    color: "",
    vehicleType: "Sedan",
  });
  const [transportForm, setTransportForm] = useState<TransportForm>({
    pickupCity: "LAX",
    deliveryCity: "DAL",
    earliestPickup: "",
    requiredDelivery: "",
    running: true,
    transport: "open",
    inoperable: false,
    keysAvailable: true,
    seller: "dealer",
  });
  const [priority, setPriority] = useState<Priority>("standard");
  const [contact, setContact] = useState<ContactForm>({
    dealerName: "",
    contactPerson: "",
    phone: "",
    email: "",
    po: "",
    stock: "",
    notes: "",
  });
  const [photos, setPhotos] = useState<PhotoTile[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  /* derived intelligence ------------------------------------------- */
  const vinIntel = useMemo(() => analyzeVin(vehicle.vin), [vehicle.vin]);
  const miles = useMemo(
    () => haversine(CITIES[transportForm.pickupCity], CITIES[transportForm.deliveryCity]),
    [transportForm.pickupCity, transportForm.deliveryCity],
  );
  const pricing = useMemo(
    () => derivePricing(miles, priority, transportForm.transport, transportForm.inoperable),
    [miles, priority, transportForm.transport, transportForm.inoperable],
  );
  const route = useMemo(
    () => deriveRoute(transportForm.pickupCity, transportForm.deliveryCity, miles),
    [transportForm.pickupCity, transportForm.deliveryCity, miles],
  );
  const trailer = useMemo(
    () => deriveTrailer(vehicle.vehicleType, transportForm.transport, priority),
    [vehicle.vehicleType, transportForm.transport, priority],
  );
  const hasContact = !!(contact.dealerName && contact.phone);
  const health = useMemo(
    () => deriveHealth(vinIntel, pricing, route, hasContact),
    [vinIntel, pricing, route, hasContact],
  );

  /* photo handlers ------------------------------------------------- */
  const handleAddPhotos = useCallback((files: File[]) => {
    const next: PhotoTile[] = files.slice(0, 24).map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: f.name,
      progress: 0,
    }));
    setPhotos((prev) => [...prev, ...next]);
  }, []);

  // simulate progress
  useEffect(() => {
    if (!photos.some((p) => p.progress < 100)) return;
    const id = window.setInterval(() => {
      setPhotos((prev) => {
        if (!prev.some((p) => p.progress < 100)) {
          window.clearInterval(id);
          return prev;
        }
        return prev.map((p) => (p.progress < 100 ? { ...p, progress: Math.min(100, p.progress + 9 + Math.random() * 12) } : p));
      });
    }, 240);
    return () => window.clearInterval(id);
  }, [photos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRemovePhoto = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  /* submit --------------------------------------------------------- */
  const dispatchLoad = useCallback(() => {
    if (submitting || createdId) return;
    setSubmitting(true);
    window.setTimeout(() => {
      const id = `VLZ-${Math.floor(48000 + Math.random() * 1500)}`;
      setSubmitting(false);
      setCreatedId(id);
    }, 1400);
  }, [submitting, createdId]);

  const closeSuccess = useCallback(() => {
    setCreatedId(null);
    setVehicle({ vin: "", year: "", make: "", model: "", trim: "", color: "", vehicleType: "Sedan" });
    setPhotos([]);
  }, []);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="VelozLoads · Shipper Command"
        title="Create Shipment"
        description="AI-assisted vehicle transport dispatch — every load is enriched with VIN intelligence, route awareness, and live market signal."
        right={
          <div className="flex flex-wrap items-center gap-1.5">
            <MetaChip icon={Activity} label="Live Market" tone="cyan" />
            <MetaChip icon={Radio} label="Route Intelligence" tone="violet" />
            <MetaChip icon={ShieldCheck} label="VIN Verification" tone="emerald" />
            <MetaChip icon={Cpu} label="HQ Synced" tone="amber" />
          </div>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* LEFT — FORM */}
        <div className="thin-scroll min-w-0 space-y-4 overflow-y-auto pr-1">
          <RouteMap
            origin={transportForm.pickupCity}
            destination={transportForm.deliveryCity}
            miles={miles}
            priority={priority}
          />

          {/* Vehicle */}
          <SectionCard step="Section 01" title="Vehicle Information" hint="VIN intelligence runs in realtime as you type." icon={Car}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Field label="VIN" className="col-span-2 md:col-span-3">
                <input
                  className={cn(inputCls, "font-mono uppercase tracking-[0.18em]")}
                  placeholder="17-digit VIN"
                  maxLength={17}
                  value={vehicle.vin}
                  onChange={(e) => setVehicle((v) => ({ ...v, vin: e.target.value.toUpperCase() }))}
                />
              </Field>
              <Field label="Year">
                <input className={inputCls} placeholder="2024" value={vehicle.year} onChange={(e) => setVehicle((v) => ({ ...v, year: e.target.value }))} />
              </Field>
              <Field label="Make">
                <input className={inputCls} placeholder="Tesla" value={vehicle.make} onChange={(e) => setVehicle((v) => ({ ...v, make: e.target.value }))} />
              </Field>
              <Field label="Model">
                <input className={inputCls} placeholder="Model S" value={vehicle.model} onChange={(e) => setVehicle((v) => ({ ...v, model: e.target.value }))} />
              </Field>
              <Field label="Trim">
                <input className={inputCls} placeholder="Plaid" value={vehicle.trim} onChange={(e) => setVehicle((v) => ({ ...v, trim: e.target.value }))} />
              </Field>
              <Field label="Color">
                <input className={inputCls} placeholder="Midnight Silver" value={vehicle.color} onChange={(e) => setVehicle((v) => ({ ...v, color: e.target.value }))} />
              </Field>
              <Field label="Vehicle Type">
                <select
                  className={inputCls}
                  value={vehicle.vehicleType}
                  onChange={(e) => setVehicle((v) => ({ ...v, vehicleType: e.target.value }))}
                >
                  <option>Sedan</option>
                  <option>SUV</option>
                  <option>Truck</option>
                  <option>Lifted Truck</option>
                  <option>Luxury</option>
                  <option>Exotic</option>
                  <option>Van</option>
                  <option>Motorcycle</option>
                </select>
              </Field>
            </div>
            <VinIntelligenceCard intel={vinIntel} />
          </SectionCard>

          {/* Transport */}
          <SectionCard step="Section 02" title="Transport Details" icon={MapPin}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Field label="Pickup City">
                <select
                  className={inputCls}
                  value={transportForm.pickupCity}
                  onChange={(e) =>
                    setTransportForm((t) => ({ ...t, pickupCity: e.target.value as keyof typeof CITIES }))
                  }
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.state}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Delivery City">
                <select
                  className={inputCls}
                  value={transportForm.deliveryCity}
                  onChange={(e) =>
                    setTransportForm((t) => ({ ...t, deliveryCity: e.target.value as keyof typeof CITIES }))
                  }
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.state}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Earliest Pickup">
                <input
                  type="date"
                  className={inputCls}
                  value={transportForm.earliestPickup}
                  onChange={(e) => setTransportForm((t) => ({ ...t, earliestPickup: e.target.value }))}
                />
              </Field>
              <Field label="Required Delivery">
                <input
                  type="date"
                  className={inputCls}
                  value={transportForm.requiredDelivery}
                  onChange={(e) => setTransportForm((t) => ({ ...t, requiredDelivery: e.target.value }))}
                />
              </Field>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <Field label="Transport Type">
                <Segmented<Transport>
                  value={transportForm.transport}
                  onChange={(v) => setTransportForm((t) => ({ ...t, transport: v }))}
                  options={[
                    { id: "open", label: "Open", icon: Truck },
                    { id: "enclosed", label: "Enclosed", icon: ShieldCheck },
                  ]}
                />
              </Field>
              <Field label="Seller Type">
                <Segmented<SellerType>
                  value={transportForm.seller}
                  onChange={(v) => setTransportForm((t) => ({ ...t, seller: v }))}
                  options={[
                    { id: "dealer", label: "Dealer" },
                    { id: "auction", label: "Auction" },
                    { id: "private", label: "Private" },
                  ]}
                />
              </Field>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-3">
              <Toggle
                label="Vehicle Running"
                checked={transportForm.running}
                onChange={(v) => setTransportForm((t) => ({ ...t, running: v }))}
              />
              <Toggle
                label="Inoperable"
                checked={transportForm.inoperable}
                onChange={(v) => setTransportForm((t) => ({ ...t, inoperable: v }))}
              />
              <Toggle
                label="Keys Available"
                checked={transportForm.keysAvailable}
                onChange={(v) => setTransportForm((t) => ({ ...t, keysAvailable: v }))}
              />
            </div>
          </SectionCard>

          {/* Priority */}
          <SectionCard step="Section 03" title="Priority & Timing" hint="Priority dynamically reshapes pricing and driver match probability." icon={Zap}>
            <Segmented<Priority>
              value={priority}
              onChange={setPriority}
              options={[
                { id: "standard", label: "Standard", icon: Truck },
                { id: "priority", label: "Priority", icon: Zap },
                { id: "expedited", label: "Expedited", icon: Rocket },
                { id: "white_glove", label: "White Glove", icon: Crown },
              ]}
            />

            <div className="mt-4 rounded-xl border border-white/[0.07] bg-gradient-to-br from-white/[0.03] to-transparent p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-cyan-300/70">
                    Delivery Pressure Index
                  </div>
                  <div className="mt-1 text-[20px] font-semibold text-white">
                    {Math.round(50 + PRIORITY_META[priority].multiplier * 22 + (route.pressure / 100) * 18)}
                  </div>
                </div>
                <div className="text-right text-[10.5px] font-mono uppercase tracking-[0.2em] text-white/45">
                  Urgency · Confidence
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <Meter label="Urgency Score" value={Math.round(PRIORITY_META[priority].multiplier * 55)} color="amber" />
                <Meter label="Route Confidence" value={pricing.marketConfidence} color="cyan" />
              </div>
            </div>
          </SectionCard>

          {/* Contact */}
          <SectionCard step="Section 04" title="Contact & Reference" icon={Phone}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Field label="Dealer Name">
                <input className={inputCls} value={contact.dealerName} onChange={(e) => setContact((c) => ({ ...c, dealerName: e.target.value }))} placeholder="Veloz Auto Group" />
              </Field>
              <Field label="Contact Person">
                <input className={inputCls} value={contact.contactPerson} onChange={(e) => setContact((c) => ({ ...c, contactPerson: e.target.value }))} placeholder="Alex Rivera" />
              </Field>
              <Field label="Phone">
                <input className={inputCls} value={contact.phone} onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))} placeholder="(555) 123-4567" />
              </Field>
              <Field label="Email">
                <input className={inputCls} value={contact.email} onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} placeholder="dispatch@veloz.com" />
              </Field>
              <Field label="PO Number">
                <input className={inputCls} value={contact.po} onChange={(e) => setContact((c) => ({ ...c, po: e.target.value }))} placeholder="PO-44821" />
              </Field>
              <Field label="Stock Number">
                <input className={inputCls} value={contact.stock} onChange={(e) => setContact((c) => ({ ...c, stock: e.target.value }))} placeholder="STK-991" />
              </Field>
              <Field label="Notes" className="md:col-span-2">
                <textarea
                  className={cn(inputCls, "min-h-[88px] resize-y")}
                  value={contact.notes}
                  onChange={(e) => setContact((c) => ({ ...c, notes: e.target.value }))}
                  placeholder="Gate codes, contact preferences, dispatch instructions…"
                />
              </Field>
            </div>
          </SectionCard>

          {/* Photos */}
          <SectionCard step="Section 05" title="Vehicle Photos" hint="Photos boost driver trust and dispatch acceptance probability." icon={ImageIcon}>
            <PhotoZone photos={photos} onAdd={handleAddPhotos} onRemove={handleRemovePhoto} />
          </SectionCard>
        </div>

        {/* RIGHT — INTELLIGENCE */}
        <div className="thin-scroll space-y-3 overflow-y-auto pr-1">
          <PricingModule pricing={pricing} miles={miles} priority={priority} />
          <RouteModule route={route} origin={transportForm.pickupCity} destination={transportForm.deliveryCity} />
          <TrailerModule rec={trailer} />
          <HealthModule health={health} />
          <BackhaulModule destination={transportForm.deliveryCity} />

          <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3 text-[11px] text-white/45">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">
              <Fuel className="h-3 w-3" /> Operational note
            </div>
            <div className="mt-1.5 leading-relaxed">
              All intelligence layers run locally on this device. Live dispatch sync activates after submission.
            </div>
          </div>
        </div>
      </div>

      {/* STICKY ACTION BAR */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4">
        <div className="pointer-events-auto glass-strong flex w-full max-w-4xl items-center gap-3 rounded-2xl border border-white/[0.08] px-4 py-3 shadow-[0_-10px_40px_-15px_hsl(195_100%_55%/0.35)]">
          <div className="hidden flex-1 items-center gap-3 sm:flex">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-cyan-400/25 to-blue-500/10 ring-1 ring-cyan-300/30">
              <Sparkles className="h-4 w-4 text-cyan-300" />
            </div>
            <div className="leading-tight">
              <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/45">Health · {health.tier}</div>
              <div className="text-[13px] font-semibold text-white">
                Composite Score <span className="text-cyan-200">{health.score}</span> · Suggested{" "}
                <span className="text-cyan-200">${pricing.rate.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate(-1)}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white/80 hover:bg-white/[0.08]"
          >
            <span className="flex items-center gap-1.5">
              <Save className="h-3.5 w-3.5" /> Save Draft
            </span>
          </button>
          <button className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white/80 hover:bg-white/[0.08]">
            <span className="flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> Preview
            </span>
          </button>
          <button
            onClick={dispatchLoad}
            disabled={submitting}
            className={cn(
              "group relative overflow-hidden rounded-lg px-4 py-2 text-[12.5px] font-semibold text-slate-900 transition",
              "bg-gradient-to-r from-cyan-300 to-blue-500 shadow-[0_0_24px_hsl(188_95%_55%/0.55)]",
              "hover:shadow-[0_0_36px_hsl(188_95%_55%/0.75)] hover:-translate-y-[1px]",
              submitting && "opacity-90",
            )}
          >
            <span className="relative z-10 flex items-center gap-1.5">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
              {submitting ? "Dispatching…" : "Dispatch Load"}
            </span>
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          </button>
        </div>
      </div>

      {createdId && <SuccessOverlay shipmentId={createdId} onClose={closeSuccess} />}
    </div>
  );
};

export default CreateShipment;
