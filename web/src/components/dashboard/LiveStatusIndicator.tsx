import { useOps } from "@/state/OpsContext";
import { Radio, Loader2, Database, AlertTriangle } from "lucide-react";

type Tone = {
  ring: string;
  dot: string;
  dotPing: string;
  text: string;
  glow: string;
};

const TONES: Record<"live" | "connecting" | "fallback" | "error", Tone> = {
  live: {
    ring: "ring-emerald-400/25",
    dot: "bg-emerald-400 shadow-[0_0_10px_hsl(145_70%_50%)]",
    dotPing: "bg-emerald-400",
    text: "text-emerald-300",
    glow: "shadow-[0_0_24px_-8px_hsl(145_70%_50%/0.6)]",
  },
  connecting: {
    ring: "ring-cyan-400/25",
    dot: "bg-cyan-400 shadow-[0_0_10px_hsl(188_95%_55%)]",
    dotPing: "bg-cyan-400",
    text: "text-cyan-300",
    glow: "shadow-[0_0_24px_-8px_hsl(188_95%_55%/0.5)]",
  },
  fallback: {
    ring: "ring-amber-400/25",
    dot: "bg-amber-400 shadow-[0_0_10px_hsl(38_95%_58%)]",
    dotPing: "bg-amber-400",
    text: "text-amber-300",
    glow: "shadow-[0_0_24px_-8px_hsl(38_95%_58%/0.5)]",
  },
  error: {
    ring: "ring-red-400/30",
    dot: "bg-red-500 shadow-[0_0_10px_hsl(0_90%_60%)]",
    dotPing: "bg-red-500",
    text: "text-red-300",
    glow: "shadow-[0_0_24px_-8px_hsl(0_90%_60%/0.6)]",
  },
};

const LABELS: Record<"live" | "connecting" | "fallback" | "error", { title: string; sub: string; icon: React.ReactNode }> = {
  live: { title: "Live Sync", sub: "ACTIVE", icon: <Radio className="h-3.5 w-3.5" /> },
  connecting: { title: "Firestore", sub: "CONNECTING", icon: <Loader2 className="h-3.5 w-3.5 animate-spin" /> },
  fallback: { title: "Mock Data", sub: "FALLBACK", icon: <Database className="h-3.5 w-3.5" /> },
  error: { title: "Sync", sub: "ERROR", icon: <AlertTriangle className="h-3.5 w-3.5" /> },
};

export function LiveStatusIndicator() {
  const { liveStatus } = useOps();
  const tone = TONES[liveStatus];
  const meta = LABELS[liveStatus];
  const pulse = liveStatus === "live" || liveStatus === "connecting";

  return (
    <div
      title={`Firestore: ${meta.title} \u00b7 ${meta.sub}`}
      className={`flex flex-shrink-0 items-center gap-2 rounded-lg bg-white/[0.035] px-2.5 py-1.5 ring-1 transition-colors ${tone.ring} ${tone.glow}`}
    >
      <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${tone.dot}`}>
        {pulse && (
          <span className={`absolute inset-0 -m-1 animate-ping rounded-full opacity-60 ${tone.dotPing}`} />
        )}
      </span>
      <span className={`hidden ${tone.text} sm:inline`}>{meta.icon}</span>
      <div className="hidden text-left leading-tight sm:block">
        <div className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/45">{meta.title}</div>
        <div className={`text-[11px] font-medium ${tone.text}`}>{meta.sub}</div>
      </div>
    </div>
  );
}
