import { UsaMap } from "@/components/dashboard/UsaMap";
import { OpsFeed } from "@/components/dashboard/OpsFeed";
import { ShipmentCard } from "@/components/dashboard/ShipmentCard";
import { StatsRow } from "@/components/dashboard/StatsRow";
import { useOps } from "@/state/OpsContext";

const Index = () => {
  const { shipments, selectedShipmentId, selectShipment } = useOps();

  return (
    <div className="flex min-w-0 flex-1 gap-4">
      {/* Center column */}
      <section className="flex min-w-0 flex-1 flex-col gap-4">
        <StatsRow />

        {/* Map centerpiece */}
        <div className="relative min-h-0 flex-1">
          <UsaMap />
        </div>

        {/* Shipment cards rail */}
        <div className="relative">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-cyan-300/80">
                Active Shipments
              </span>
              <span className="font-mono text-[11px] text-white/40">
                · {shipments.length} of 27
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/45">
              <span className="h-1 w-1 rounded-full bg-cyan-300 animate-blink" />
              Live telemetry
            </div>
          </div>
          <div className="thin-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {shipments.map((s) => (
              <ShipmentCard
                key={s.id}
                shipment={s}
                active={selectedShipmentId === s.id}
                onClick={() => selectShipment(s.id, "card")}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Right ops panel */}
      <aside className="hidden w-[360px] shrink-0 xl:flex xl:flex-col">
        <OpsFeed />
      </aside>
    </div>
  );
};

export default Index;
