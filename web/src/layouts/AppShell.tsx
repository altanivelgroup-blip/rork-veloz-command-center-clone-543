import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { ShipmentDrawer } from "@/components/dashboard/ShipmentDrawer";
import { DiagnosticsOverlay } from "@/components/dashboard/DiagnosticsOverlay";
import { useOps, useSelectedShipment } from "@/state/OpsContext";

export function AppShell() {
  const location = useLocation();
  const { setSelectedShipmentId } = useOps();
  const selected = useSelectedShipment();

  return (
    <div className="flex h-screen w-screen overflow-hidden text-white">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />

        <main className="flex min-h-0 flex-1 flex-col px-4 py-4">
          <div
            key={location.pathname}
            className="flex min-h-0 flex-1 animate-page-in"
          >
            <Outlet />
          </div>
        </main>
      </div>

      <ShipmentDrawer shipment={selected} onClose={() => setSelectedShipmentId(null)} />
      <DiagnosticsOverlay />
    </div>
  );
}
