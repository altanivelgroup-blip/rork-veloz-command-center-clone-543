import { useState } from "react";
import { Bell, Shield, Database, Cpu, Globe, KeyRound } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";

const Settings = () => {
  const [notif, setNotif] = useState({ emergency: true, weather: true, ai: true, maintenance: false });
  const [aiSensitivity, setAiSensitivity] = useState<number>(72);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeader
        eyebrow="Workspace · Configuration"
        title="Settings"
        description="Tenant configuration, AI model behavior, and integration credentials for Veloz Operations."
      />

      <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 xl:grid-cols-2">
        <Section title="Profile" Icon={Shield}>
          <Field label="Display name" value="Avery Quinn" />
          <Field label="Role" value="Operations Director" />
          <Field label="Workspace" value="Veloz Auto Group · HQ" />
          <Field label="Region" value="North America · UTC−07" />
        </Section>

        <Section title="Notifications" Icon={Bell}>
          {(
            [
              ["emergency", "Emergency SOS"],
              ["weather", "Severe weather corridors"],
              ["ai", "AI dispatch recommendations"],
              ["maintenance", "Maintenance windows"],
            ] as const
          ).map(([k, label]) => (
            <ToggleRow
              key={k}
              label={label}
              on={notif[k]}
              onToggle={() => setNotif((p) => ({ ...p, [k]: !p[k] }))}
            />
          ))}
        </Section>

        <Section title="AI Model" Icon={Cpu}>
          <div className="rounded-lg border border-white/5 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300/80">
                  Veloz Intelligence
                </div>
                <div className="text-sm font-semibold text-white">v4.2 · Composite</div>
              </div>
              <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-300 ring-1 ring-emerald-400/30">
                Online
              </span>
            </div>
            <div className="mt-3 text-[11px] font-mono uppercase tracking-[0.18em] text-white/45">
              Recommendation sensitivity
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={aiSensitivity}
              onChange={(e) => setAiSensitivity(parseInt(e.target.value, 10))}
              className="mt-2 w-full accent-cyan-400"
            />
            <div className="mt-1 flex justify-between text-[10px] font-mono text-white/40">
              <span>Conservative</span>
              <span className="text-cyan-300">{aiSensitivity}%</span>
              <span>Aggressive</span>
            </div>
          </div>
        </Section>

        <Section title="Integrations" Icon={Globe}>
          {[
            { n: "Firebase Operations", v: "Connected", ok: true },
            { n: "ELD / Telematics gateway", v: "Connected", ok: true },
            { n: "WeatherKit corridor feed", v: "Connected", ok: true },
            { n: "Customer CRM (Salesforce)", v: "Re-auth required", ok: false },
          ].map((i) => (
            <div
              key={i.n}
              className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] p-2.5 text-[12.5px]"
            >
              <span className="text-white/85">{i.n}</span>
              <span
                className={`flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] ${
                  i.ok ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    i.ok ? "bg-emerald-400 shadow-[0_0_8px_hsl(145_70%_50%)]" : "bg-amber-400 shadow-[0_0_8px_hsl(38_95%_58%)]"
                  }`}
                />
                {i.v}
              </span>
            </div>
          ))}
        </Section>

        <Section title="Data Retention" Icon={Database}>
          <Field label="Telemetry retention" value="180 days" />
          <Field label="Audit logs" value="365 days" />
          <Field label="Driver media" value="90 days" />
        </Section>

        <Section title="API Credentials" Icon={KeyRound}>
          <Field label="Workspace ID" value="veloz_hq_prod_482" mono />
          <Field label="Public key" value="pk_live_••••••••••_a92" mono />
          <Field label="Region endpoint" value="us-west-2" mono />
        </Section>
      </div>
    </div>
  );
};

function Section({ title, Icon, children }: { title: string; Icon: typeof Bell; children: React.ReactNode }) {
  return (
    <section className="glass rounded-2xl p-4">
      <div className="mb-3 flex items-center gap-2">
        <div className="grid h-7 w-7 place-items-center rounded-md bg-cyan-400/10 ring-1 ring-cyan-300/30">
          <Icon className="h-3.5 w-3.5 text-cyan-300" />
        </div>
        <div className="text-sm font-semibold text-white">{title}</div>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 text-[12.5px]">
      <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/45">{label}</span>
      <span className={mono ? "font-mono text-cyan-300" : "text-white"}>{value}</span>
    </div>
  );
}

function ToggleRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="flex w-full items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2 text-left text-[12.5px] transition hover:bg-white/[0.06]"
    >
      <span className="text-white/85">{label}</span>
      <span
        className={`relative h-5 w-9 rounded-full transition ${
          on ? "bg-cyan-400/70 shadow-[0_0_10px_hsl(188_95%_55%/0.6)]" : "bg-white/10"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export default Settings;
