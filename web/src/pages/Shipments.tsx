import { useMemo, useState } from "react";
import { Filter, Search, Download, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CITIES, STATUS_META, formatEta, type ShipmentStatus } from "@/lib/demoData";
import { useOps } from "@/state/OpsContext";

const FILTERS: { id: ShipmentStatus | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ontime", label: "On Time" },
  { id: "delayed", label: "Delayed" },
  { id: "weather", label: "Weather" },
  { id: "emergency", label: "Emergency" },
  { id: "awaiting", label: "Awaiting" },
  { id: "delivered", label: "Delivered" },
];

const Shipments = () => {
  const { shipments, selectShipment, selectedShipmentId } = useOps();
  const [filter, setFilter] = useState<ShipmentStatus | "all">("all");
  const [q, setQ] = useState<string>("");

  const filtered = useMemo(
    () =>
      shipments.filter((s) => {
        if (filter !== "all" && s.status !== filter) return false;
        if (q && !(`${s.id} ${s.driver} ${s.vin} ${s.load}`.toLowerCase().includes(q.toLowerCase())))
          return false;
        return true;
      }),
    [shipments, filter, q]
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Operations · Fleet"
        title="Shipment Manager"
        description="Live operational view of all dispatched units. Click a row to open the operations drawer and focus the map."
        right={
          <>
            <button className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/75 hover:bg-white/[0.08]">
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <Link
              to="/shipper/create-shipment"
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-[0_0_18px_hsl(195_100%_55%/0.35)] hover:shadow-[0_0_24px_hsl(195_100%_55%/0.55)] transition-shadow"
            >
              <Plus className="h-3.5 w-3.5" /> New Shipment
            </Link>
          </>
        }
      />

      <div className="glass mb-3 flex flex-wrap items-center gap-2 rounded-xl p-2">
        <div className="relative flex w-[280px] items-center">
          <Search className="absolute left-2.5 h-3.5 w-3.5 text-white/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search VIN, driver, lane, ID…"
            className="w-full rounded-md border border-white/5 bg-white/[0.04] py-1.5 pl-8 pr-2 text-xs text-white placeholder:text-white/35 outline-none focus:border-cyan-400/40"
          />
        </div>
        <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">
          <Filter className="h-3.5 w-3.5" /> Status
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.18em] transition ${
                filter === f.id
                  ? "bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-300/40"
                  : "text-white/55 hover:bg-white/5 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">
          {filtered.length} of {shipments.length}
        </div>
      </div>

      <div className="glass min-h-0 flex-1 overflow-hidden rounded-2xl">
        <div className="thin-scroll h-full overflow-y-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="sticky top-0 z-10 bg-[hsl(220_45%_8%)]/95 backdrop-blur">
              <tr className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">
                <th className="px-4 py-3">Shipment</th>
                <th className="px-4 py-3">Lane</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">ETA</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const meta = STATUS_META[s.status];
                const isSel = selectedShipmentId === s.id;
                return (
                  <tr
                    key={s.id}
                    onClick={() => selectShipment(s.id, "card")}
                    className={`cursor-pointer border-t border-white/5 transition hover:bg-white/[0.03] ${
                      isSel ? "bg-cyan-400/[0.06]" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-cyan-300">{s.id}</td>
                    <td className="px-4 py-3 text-white/85">
                      {CITIES[s.origin].name}
                      <span className="mx-1.5 text-white/30">→</span>
                      {CITIES[s.destination].name}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-[9px] font-bold text-slate-900">
                          {s.driverInitials}
                        </span>
                        <span className="text-white/85">{s.driver}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-cyan-300">{formatEta(s.etaMinutes)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="relative h-1.5 w-[120px] overflow-hidden rounded-full bg-white/5">
                          <div
                            className="h-full"
                            style={{
                              width: `${s.progress}%`,
                              background: `linear-gradient(90deg, ${meta.color}, hsl(0 0% 100% / 0.4))`,
                              boxShadow: `0 0 12px ${meta.ring}`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-white/70">
                          {Math.round(s.progress)}%
                        </span>
                      </div>
                    </td>
                    <td
                      className={`px-4 py-3 font-mono ${
                        s.riskScore > 70
                          ? "text-red-400"
                          : s.riskScore > 40
                          ? "text-amber-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {s.riskScore}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.18em]"
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          boxShadow: `0 0 0 1px ${meta.ring}`,
                        }}
                      >
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                        />
                        {meta.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Shipments;
