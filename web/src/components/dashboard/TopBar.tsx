import { useEffect, useState } from "react";
import { Search, Bell, CloudSun, Activity, ShieldCheck } from "lucide-react";
import { LiveStatusIndicator } from "./LiveStatusIndicator";

function useClock() {
  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function TopBar() {
  const now = useClock();
  const time = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const date = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
  });

  return (
    <header className="glass z-20 flex h-[60px] min-w-0 items-center gap-4 px-5">
      {/* Search */}
      <div className="group relative hidden min-w-0 flex-shrink items-center md:flex md:w-[260px] lg:w-[320px] xl:w-[360px]">
        <Search className="absolute left-3 h-4 w-4 text-white/40" />
        <input
          placeholder="Search shipments, drivers, VINs, lanes…"
          className="w-full rounded-lg border border-white/5 bg-white/[0.04] py-2 pl-9 pr-16 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-cyan-400/40 focus:bg-white/[0.06] focus:ring-2 focus:ring-cyan-400/15"
        />
        <kbd className="absolute right-2.5 hidden rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-white/50 sm:block">
          ⌘K
        </kbd>
      </div>

      <div className="ml-2 flex min-w-0 flex-shrink items-center gap-3 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Pill
          tone="cyan"
          icon={<Activity className="h-3.5 w-3.5" />}
          label="Live"
          value="27 active"
          pulse
        />
        <Pill
          tone="emerald"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          label="AI Core"
          value="OPTIMAL"
        />
        <Pill
          tone="amber"
          icon={<CloudSun className="h-3.5 w-3.5" />}
          label="Weather"
          value="3 alerts"
        />
        <LiveStatusIndicator />
      </div>

      <div className="ml-auto flex flex-shrink-0 items-center gap-3">
        <div className="hidden text-right font-mono text-[11px] leading-tight text-white/70 md:block">
          <div className="text-cyan-300/90 text-[13px] tracking-[0.15em]">{time}</div>
          <div className="uppercase tracking-[0.25em] text-white/40">{date} · UTC−07</div>
        </div>

        <button className="relative grid h-9 w-9 place-items-center rounded-lg border border-white/5 bg-white/[0.04] text-white/70 transition hover:bg-white/[0.08] hover:text-white">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
        </button>

        <div className="flex items-center gap-2.5 rounded-lg border border-white/5 bg-white/[0.04] px-2 py-1.5">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-cyan-400 to-blue-600 text-[11px] font-bold text-slate-900">
            AV
          </div>
          <div className="hidden text-left leading-tight md:block">
            <div className="text-xs font-medium text-white">Avery Quinn</div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
              Ops Director
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Pill({
  tone,
  icon,
  label,
  value,
  pulse,
}: {
  tone: "cyan" | "amber" | "emerald";
  icon: React.ReactNode;
  label: string;
  value: string;
  pulse?: boolean;
}) {
  const toneMap = {
    cyan: { dot: "bg-cyan-400 shadow-[0_0_12px_hsl(188_95%_55%)]", text: "text-cyan-300", ring: "ring-cyan-400/20" },
    amber: { dot: "bg-amber-400 shadow-[0_0_12px_hsl(38_95%_58%)]", text: "text-amber-300", ring: "ring-amber-400/20" },
    emerald: { dot: "bg-emerald-400 shadow-[0_0_12px_hsl(145_70%_50%)]", text: "text-emerald-300", ring: "ring-emerald-400/20" },
  }[tone];
  return (
    <div className={`flex flex-shrink-0 items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5 ring-1 ${toneMap.ring}`}>
      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${toneMap.dot}`}>
        {pulse && <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" />}
      </span>
      <span className={`hidden ${toneMap.text} sm:inline`}>{icon}</span>
      <div className="hidden text-left leading-tight sm:block">
        <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/45">{label}</div>
        <div className={`text-[11px] font-medium ${toneMap.text}`}>{value}</div>
      </div>
    </div>
  );
}
