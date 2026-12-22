import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";

import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { OpsProvider } from "@/state/OpsContext";
import { AppShell } from "@/layouts/AppShell";

import Index from "./pages/Index";
import Shipments from "./pages/Shipments";
import CreateShipment from "./pages/CreateShipment";
import Drivers from "./pages/Drivers";
import AIDispatch from "./pages/AIDispatch";
import RiskCenter from "./pages/RiskCenter";
import Maintenance from "./pages/Maintenance";
import Analytics from "./pages/Analytics";
import EmergencyOps from "./pages/EmergencyOps";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <HashRouter>
        <OpsProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<Index />} />
              <Route path="/shipments" element={<Shipments />} />
              <Route path="/shipper/create-shipment" element={<CreateShipment />} />
              <Route path="/drivers" element={<Drivers />} />
              <Route path="/ai-dispatch" element={<AIDispatch />} />
              <Route path="/risk" element={<RiskCenter />} />
              <Route path="/maintenance" element={<Maintenance />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/emergency" element={<EmergencyOps />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </OpsProvider>
      </HashRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
