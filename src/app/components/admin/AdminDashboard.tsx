import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgePercent,
  Banknote,
  CarFront,
  FileText,
  Globe2,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Search,
  Ship,
} from "lucide-react";
import { LogoutButton } from "../../../features/auth/components/LogoutButton";
import {
  ExportOperationsWorkspace,
  type ExportModule,
} from "../../../features/admin-export/ExportOperationsWorkspace";

const modules: { key: ExportModule; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Operations overview", icon: LayoutDashboard },
  { key: "inventory", label: "Vehicle inventory", icon: CarFront },
  { key: "add", label: "Add a vehicle", icon: Plus },
  { key: "quotes", label: "Quotes & orders", icon: FileText },
  { key: "payments", label: "Payments", icon: Banknote },
  { key: "logistics", label: "Logistics & CAP", icon: Ship },
  { key: "campaigns", label: "Promotions & PM Points", icon: BadgePercent },
  { key: "regional", label: "Regional portals", icon: Globe2 },
  { key: "support", label: "Buyer support", icon: MessageCircle },
];

export function AdminDashboard() {
  const [activeModule, setActiveModule] = useState<ExportModule>("overview");
  const [query, setQuery] = useState("");
  const active = modules.find((item) => item.key === activeModule) ?? modules[0];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white p-4 lg:block">
          <Link to="/Admin" className="mb-8 flex items-center gap-2 px-2 text-sm font-extrabold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-orange-600 text-white">PM</span>
            Export operations
          </Link>
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">Workspace</p>
          <nav aria-label="Export operations" className="space-y-1">
            {modules.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-current={activeModule === key ? "page" : undefined}
                onClick={() => setActiveModule(key)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold ${activeModule === key ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-50"}`}
              >
                <Icon size={15} />{label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-orange-700">Admin workspace</p>
                <h1 className="mt-0.5 text-lg font-bold">{active.label}</h1>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex h-9 min-w-[220px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-400 sm:w-72">
                  <Search size={15} />
                  <input
                    aria-label="Search export vehicle inventory"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search vehicle inventory"
                    className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
                  />
                </label>
                <LogoutButton className="shrink-0 text-xs text-slate-600 hover:text-orange-700" />
              </div>
            </div>
            <nav aria-label="Export operations sections" className="mt-3 flex gap-1 overflow-x-auto lg:hidden">
              {modules.map(({ key, label }) => (
                <button key={key} type="button" onClick={() => setActiveModule(key)} className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${activeModule === key ? "bg-orange-50 text-orange-700" : "text-slate-500 hover:bg-slate-50"}`}>
                  {label}
                </button>
              ))}
            </nav>
          </header>

          <section className="space-y-4 p-4 sm:p-6">
            <ExportOperationsWorkspace module={activeModule} query={query} onNavigate={setActiveModule} />
          </section>
        </div>
      </div>
    </main>
  );
}
