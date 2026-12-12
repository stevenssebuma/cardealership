import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BadgePercent,
  Banknote, Bell, Boxes, CarFront, ChevronDown, CircleHelp, Clock3,
  FileText, Filter, Globe2, LayoutDashboard, MapPin, MessageCircle, MoreHorizontal,
  PanelLeftClose, Plus, Search, Settings2, Ship, ShieldCheck,
  SlidersHorizontal, Sparkles, Wallet, X,
} from "lucide-react";
import { useAuth } from "../../../features/auth/hooks";
import { AdminListingsTable } from "./AdminListingsTable";
import { AddNewCarForm } from "./AddNewCarForm";
import { DispatchBoard } from "../../../features/admin-dispatch/components";
import { AdminFinancingLeads } from "../../../features/financing/components/AdminFinancingLeads";

type ModuleKey = "overview" | "inventory" | "add" | "quotes" | "payments" | "logistics" | "campaigns" | "regional" | "support";

type QueueVehicle = {
  ref: string; year: number; make: string; model: string; country: string;
  seller: "BF Stock" | "3rd Party"; price: string; points: string;
  tag?: string; status: "Available" | "Reserved" | "Sold" | "Inspection";
  color: string; destination: string; buyer: string; photo: string;
};

const inventory: QueueVehicle[] = [
  { ref: "CF521262", year: 2018, make: "Ford", model: "Raptor", country: "Japan", seller: "BF Stock", price: "$38,450", points: "280 pts", tag: "CLEARANCE", status: "Available", color: "#dce5ef", destination: "Mombasa, Kenya", buyer: "KJ-20481", photo: "https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=180&q=80" },
  { ref: "CF838553", year: 2016, make: "Toyota", model: "Corolla Axio", country: "Japan", seller: "BF Stock", price: "$8,920", points: "40 pts", status: "Reserved", color: "#e6e3dc", destination: "Dar es Salaam, TZ", buyer: "TZ-11804", photo: "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=180&q=80" },
  { ref: "KR190047", year: 2020, make: "Hyundai", model: "Tucson", country: "Korea", seller: "3rd Party", price: "$17,600", points: "40 pts", status: "Inspection", color: "#dce9e7", destination: "Kampala, Uganda", buyer: "UG-09212", photo: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=180&q=80" },
  { ref: "TH447190", year: 2019, make: "Toyota", model: "Hilux Revo", country: "Thailand", seller: "BF Stock", price: "$24,300", points: "280 pts", tag: "CAMPAIGN", status: "Available", color: "#e9e1d9", destination: "Nairobi, Kenya", buyer: "—", photo: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=180&q=80" },
  { ref: "UK076318", year: 2017, make: "Land Rover", model: "Discovery Sport", country: "UK", seller: "3rd Party", price: "$19,750", points: "40 pts", status: "Reserved", color: "#e3e5e9", destination: "Mombasa, Kenya", buyer: "KE-44876", photo: "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=180&q=80" },
];

const modules: { key: ModuleKey; label: string; icon: typeof Boxes; count?: string }[] = [
  { key: "overview", label: "Operations overview", icon: LayoutDashboard },
  { key: "inventory", label: "Vehicle inventory", icon: CarFront, count: "540k" },
  { key: "add", label: "Add a vehicle", icon: Plus },
  { key: "quotes", label: "Quotes & orders", icon: FileText, count: "28" },
  { key: "payments", label: "Payments & invoices", icon: Wallet, count: "12" },
  { key: "logistics", label: "Logistics & CAP", icon: Ship, count: "08" },
  { key: "campaigns", label: "Promotions & BF Points", icon: BadgePercent },
  { key: "regional", label: "Regional portals", icon: Globe2 },
  { key: "support", label: "Reviews & support", icon: MessageCircle, count: "6" },
];

const hubOptions = ["Japan", "Korea", "Thailand", "United Kingdom", "UAE", "Singapore"];

function StatusPill({ status }: { status: QueueVehicle["status"] }) {
  const style: Record<QueueVehicle["status"], string> = {
    Available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    Reserved: "bg-amber-50 text-amber-700 ring-amber-200",
    Sold: "bg-slate-100 text-slate-600 ring-slate-200",
    Inspection: "bg-sky-50 text-sky-700 ring-sky-200",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold ring-1 ring-inset ${style[status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{status}</span>;
}

function MetricCard({ title, value, caption, icon: Icon, accent, trend }: { title: string; value: string; caption: string; icon: typeof Boxes; accent: string; trend?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,.03)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[.08em] text-slate-500">{title}</p>
        <span className={`rounded-lg p-2 ${accent}`}><Icon size={16} /></span>
      </div>
      <div className="mt-2 flex items-baseline gap-2"><p className="font-mono text-[25px] font-bold leading-none tracking-tight text-slate-900">{value}</p>{trend && <span className="text-[11px] font-semibold text-emerald-700">{trend}</span>}</div>
      <p className="mt-1.5 truncate text-[11px] text-slate-500">{caption}</p>
    </div>
  );
}

export function AdminDashboard() {
  const [activeModule, setActiveModule] = useState<ModuleKey>("overview");
  const [hub, setHub] = useState("Japan");
  const [globalSearch, setGlobalSearch] = useState("");
  const [tableFilter, setTableFilter] = useState("All stock");
  const [selectedRef, setSelectedRef] = useState("CF521262");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [japanTime, setJapanTime] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const { user, isAuthenticated, isAuthReady } = useAuth();

  useEffect(() => {
    const update = () => setJapanTime(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const filteredInventory = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    return inventory.filter((car) => {
      const matchesQuery = !query || [car.ref, car.make, car.model, car.buyer, car.country].some((value) => value.toLowerCase().includes(query));
      const matchesFilter = tableFilter === "All stock" || (tableFilter === "Available" ? car.status === "Available" : car.seller === tableFilter);
      return matchesQuery && matchesFilter;
    });
  }, [globalSearch, tableFilter]);
  const selectedVehicle = inventory.find((vehicle) => vehicle.ref === selectedRef) ?? inventory[0];

  if (!isAuthReady) return <section className="min-h-screen bg-slate-100 p-12 text-sm text-slate-600" aria-busy="true">Verifying administrator access…</section>;
  if (!isAuthenticated || user?.role !== "admin") return <section className="min-h-screen bg-slate-100 p-12"><div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center"><ShieldCheck className="mx-auto mb-4 text-orange-600" size={32} /><h1 className="text-2xl font-bold text-slate-900">Administrator access required</h1><p className="mt-2 text-sm text-slate-500">A verified administrator session is required to view operations.</p></div></section>;

  const renderContent = () => {
    if (activeModule === "inventory") return <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-base font-bold text-slate-900">Live inventory manager</h2><p className="mt-1 text-xs text-slate-500">Connected vehicle records from the Panda Motors API</p></div><button onClick={() => setActiveModule("overview")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Back to operations</button></div><AdminListingsTable /></div>;
    if (activeModule === "add") return <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="mb-5"><h2 className="text-base font-bold text-slate-900">Create inventory listing</h2><p className="mt-1 text-xs text-slate-500">Add a vehicle and its export record details.</p></div><AddNewCarForm onPublishSuccess={() => setActiveModule("inventory")} /></div>;
    if (activeModule === "logistics") return <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="mb-5"><h2 className="text-base font-bold text-slate-900">Logistics & car arrival progress</h2><p className="mt-1 text-xs text-slate-500">Monitor dispatch status and upcoming milestones.</p></div><DispatchBoard /></div>;
    if (activeModule === "payments") return <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="mb-5"><h2 className="text-base font-bold text-slate-900">Payments & financing queue</h2><p className="mt-1 text-xs text-slate-500">Review buyer finance requests and payment follow-up.</p></div><AdminFinancingLeads /></div>;
    if (activeModule !== "overview") return <ModuleWorkspace module={activeModule} onReturn={() => setActiveModule("overview")} />;

    return (
      <>
        <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-5">
          <MetricCard title="Active stock" value="540,050" caption="Across 6 stock hubs" icon={CarFront} accent="bg-orange-50 text-orange-700" trend="↑ 2.8%" />
          <MetricCard title="Added today" value="18,601" caption="New vehicle listings" icon={ArrowUpRight} accent="bg-emerald-50 text-emerald-700" trend="+12.4%" />
          <MetricCard title="Pending price quotes" value="248" caption="36 need a response today" icon={FileText} accent="bg-blue-50 text-blue-700" />
          <MetricCard title="Awaiting TT confirmation" value="72" caption="Payments to reconcile" icon={Banknote} accent="bg-amber-50 text-amber-700" />
          <MetricCard title="Vessels in transit" value="19" caption="11,482 vehicles onboard" icon={Ship} accent="bg-indigo-50 text-indigo-700" />
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
            <div><div className="flex items-center gap-2"><h2 className="text-sm font-bold text-slate-900">Vehicle inventory & export queue</h2><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{filteredInventory.length} records</span></div><p className="mt-1 text-[11px] text-slate-500">Prioritized stock across hubs and buyer destinations</p></div>
            <div className="flex items-center gap-2"><div className="relative"><Search className="absolute left-2.5 top-2 text-slate-400" size={14} /><input value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} aria-label="Search inventory" placeholder="Ref no., vehicle or buyer" className="h-8 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-xs outline-none placeholder:text-slate-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-100" /></div><select value={tableFilter} onChange={(event) => setTableFilter(event.target.value)} aria-label="Filter inventory" className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 outline-none"><option>All stock</option><option>Available</option><option>BF Stock</option><option>3rd Party</option></select><button onClick={() => { setGlobalSearch(""); setTableFilter("All stock"); }} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><SlidersHorizontal size={13} />Filter</button><button onClick={() => setActiveModule("add")} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700"><Plus size={14} />Add stock</button></div>
          </div>
          {selectedRows.length > 0 && <div className="flex items-center gap-3 border-b border-orange-100 bg-orange-50 px-4 py-2 text-xs text-orange-900"><span className="font-semibold">{selectedRows.length} selected</span><button className="font-semibold hover:underline">Set availability</button><button className="font-semibold hover:underline">Export selection</button><button aria-label="Clear selected vehicles" onClick={() => setSelectedRows([])} className="ml-auto"><X size={14} /></button></div>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead><tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[.07em] text-slate-500"><th className="w-9 px-4 py-2.5"><input type="checkbox" aria-label="Select all visible inventory" checked={filteredInventory.length > 0 && filteredInventory.every((item) => selectedRows.includes(item.ref))} onChange={(event) => setSelectedRows(event.target.checked ? filteredInventory.map((item) => item.ref) : [])} className="accent-orange-600" /></th><th className="px-2 py-2.5">Ref. no.</th><th className="px-2 py-2.5">Vehicle</th><th className="px-2 py-2.5">Stock hub</th><th className="px-2 py-2.5">Seller</th><th className="px-2 py-2.5 text-right">Price USD</th><th className="px-2 py-2.5">BF points</th><th className="px-2 py-2.5">Campaign</th><th className="px-2 py-2.5">Destination / buyer</th><th className="px-3 py-2.5">Status</th><th className="w-8 px-2 py-2.5" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInventory.map((car) => <tr key={car.ref} onClick={() => { setSelectedRef(car.ref); setInspectorOpen(true); }} className={`cursor-pointer text-xs transition-colors hover:bg-orange-50/40 ${selectedRef === car.ref ? "bg-orange-50/50" : "bg-white"}`}>
                  <td className="px-4 py-2.5" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label={`Select ${car.ref}`} checked={selectedRows.includes(car.ref)} onChange={(event) => setSelectedRows((current) => event.target.checked ? [...current, car.ref] : current.filter((ref) => ref !== car.ref))} className="accent-orange-600" /></td>
                  <td className="whitespace-nowrap px-2 py-2.5"><span className="font-mono font-semibold text-slate-800">{car.ref}</span><div className="mt-0.5 text-[10px] text-slate-400">VIN …{car.ref.slice(-4)}</div></td>
                  <td className="min-w-[205px] px-2 py-2.5"><div className="flex items-center gap-2.5"><div className="h-10 w-[58px] shrink-0 overflow-hidden rounded-md bg-slate-100"><img src={car.photo} alt="" className="h-full w-full object-cover" /></div><div><p className="whitespace-nowrap font-semibold text-slate-800">{car.year} {car.make} {car.model}</p><p className="mt-0.5 text-[10px] text-slate-400">Export grade 4.5 · {car.color === "#dce5ef" ? "Blue" : "Silver"}</p></div></div></td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-slate-600"><span className="inline-flex items-center gap-1"><MapPin size={12} className="text-slate-400" />{car.country}</span></td><td className="px-2 py-2.5"><span className={`whitespace-nowrap rounded px-1.5 py-1 text-[10px] font-semibold ${car.seller === "BF Stock" ? "bg-slate-100 text-slate-700" : "bg-violet-50 text-violet-700"}`}>{car.seller}</span></td><td className="whitespace-nowrap px-2 py-2.5 text-right font-mono font-semibold text-slate-800">{car.price}</td><td className="px-2 py-2.5"><span className="whitespace-nowrap rounded-md border border-orange-100 bg-orange-50 px-1.5 py-1 text-[10px] font-semibold text-orange-700">✦ {car.points}</span></td><td className="px-2 py-2.5">{car.tag ? <span className={`rounded px-1.5 py-1 text-[9px] font-bold tracking-wide ${car.tag === "CLEARANCE" ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}>{car.tag}</span> : <span className="text-slate-300">—</span>}</td><td className="whitespace-nowrap px-2 py-2.5"><p className="text-[11px] font-medium text-slate-700">{car.destination}</p><p className="mt-0.5 font-mono text-[10px] text-slate-400">Buyer {car.buyer}</p></td><td className="px-3 py-2.5"><StatusPill status={car.status} /></td><td className="px-2 py-2.5 text-slate-400"><button aria-label={`More actions for ${car.ref}`}><MoreHorizontal size={16} /></button></td>
                </tr>)}
                {filteredInventory.length === 0 && <tr><td colSpan={11} className="px-4 py-12 text-center text-sm text-slate-500">No stock matches this search.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5"><p className="text-[11px] text-slate-500">Showing <span className="font-semibold text-slate-700">{filteredInventory.length ? 1 : 0}–{filteredInventory.length}</span> of <span className="font-semibold text-slate-700">540,050</span> vehicles</p><div className="flex items-center gap-3"><button onClick={() => setActiveModule("inventory")} className="text-[11px] font-semibold text-orange-700 hover:text-orange-800">Open full inventory manager <ArrowRight size={12} className="ml-1 inline" /></button><button className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600">View all stock</button></div></div>
        </section>

        <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.25fr]">
          <CampaignPanel />
          <BuyerQueue />
        </div>
        {inspectorOpen && selectedVehicle && <VehicleInspector vehicle={selectedVehicle} onClose={() => setInspectorOpen(false)} />}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#f3f5f8] text-slate-800">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[236px] flex-col border-r border-slate-200 bg-[#101d30] text-slate-300 xl:flex">
        <div className="flex h-[62px] items-center gap-3 border-b border-white/10 px-5"><div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500 text-white"><CarFront size={19} /></div><div><p className="text-[13px] font-bold tracking-wide text-white">PANDA MOTORS</p><p className="text-[9px] font-semibold uppercase tracking-[.18em] text-slate-400">Export operations</p></div><button className="ml-auto text-slate-500" aria-label="Collapse sidebar"><PanelLeftClose size={15} /></button></div>
        <div className="px-3 pt-5"><p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Workspace</p>{modules.slice(0, 3).map((item) => <SideNavItem key={item.key} {...item} active={activeModule === item.key} onClick={() => setActiveModule(item.key)} />)}</div>
        <div className="px-3 pt-5"><p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Commercial</p>{modules.slice(3, 7).map((item) => <SideNavItem key={item.key} {...item} active={activeModule === item.key} onClick={() => setActiveModule(item.key)} />)}</div>
        <div className="px-3 pt-5"><p className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Customer network</p>{modules.slice(7).map((item) => <SideNavItem key={item.key} {...item} active={activeModule === item.key} onClick={() => setActiveModule(item.key)} />)}</div>
        <div className="mx-3 mt-auto mb-3 rounded-lg border border-white/10 bg-white/[.04] p-3"><div className="flex items-center gap-2 text-[11px] font-semibold text-white"><Activity size={14} className="text-emerald-400" />System status <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400" /></div><p className="mt-1.5 text-[10px] text-slate-400">All services operational</p></div>
        <button className="flex items-center gap-2 border-t border-white/10 px-5 py-3.5 text-left text-xs text-slate-400 hover:text-white"><Settings2 size={15} />Workspace settings</button>
      </aside>

      <div className="xl:pl-[236px]">
        <header className="sticky top-0 z-10 flex min-h-[62px] flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-[240px] flex-1 items-center gap-3"><button className="xl:hidden text-slate-500" aria-label="Open navigation"><PanelLeftClose size={18} /></button><div className="relative w-full max-w-[410px]"><Search className="absolute left-3 top-[10px] text-slate-400" size={15} /><input value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder="Search Ref No., chassis / VIN or buyer ID" aria-label="Global vehicle and buyer search" className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs outline-none transition focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-100" /><kbd className="absolute right-2.5 top-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] text-slate-400">⌘ K</kbd></div></div>
          <div className="flex items-center gap-2.5"><label className="sr-only" htmlFor="stock-hub">Stock hub</label><div className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5"><Globe2 size={14} className="text-orange-600" /><select id="stock-hub" value={hub} onChange={(event) => setHub(event.target.value)} className="max-w-[126px] bg-transparent text-xs font-semibold text-slate-700 outline-none">{hubOptions.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={12} className="text-slate-400" /></div><div className="hidden items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-600 sm:flex"><Clock3 size={14} className="text-slate-400" /><span className="font-mono font-semibold">{japanTime || "--:--:--"}</span><span className="text-[9px] font-bold text-slate-400">JST</span></div><span className="hidden rounded-md bg-[#122540] px-2.5 py-2 text-[10px] font-semibold text-white md:inline-flex">Export Ops / Sales</span><div className="relative"><button onClick={() => setNotificationOpen((open) => !open)} aria-label="Notifications" className="relative grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><Bell size={16} /><span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-orange-500 ring-2 ring-white" /></button>{notificationOpen && <div className="absolute right-0 top-11 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"><p className="text-xs font-bold text-slate-800">Notifications</p><p className="mt-2 text-[11px] leading-5 text-slate-500">12 transfer confirmations and 8 export milestones need review.</p></div>}</div><div className="hidden h-8 w-8 place-items-center rounded-full bg-orange-100 text-xs font-bold text-orange-800 sm:grid">{(user?.name ?? "OP").slice(0, 1).toUpperCase()}</div></div>
        </header>

        <main className="mx-auto max-w-[1680px] px-4 py-5 md:px-6 md:py-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold text-slate-400"><span>Operations</span><span>/</span><span className="text-slate-600">{modules.find((item) => item.key === activeModule)?.label}</span><span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">LIVE</span></div><h1 className="text-[21px] font-bold tracking-tight text-slate-900">{activeModule === "overview" ? "Vehicle inventory & export operations" : modules.find((item) => item.key === activeModule)?.label}</h1><p className="mt-1 text-xs text-slate-500">Global stock oversight <span className="mx-1.5 text-slate-300">·</span> Updated just now <span className="mx-1.5 text-slate-300">·</span> <span className="font-medium text-slate-700">{hub} hub</span></p></div><div className="flex gap-2"><button className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Filter size={13} />Today <ChevronDown size={12} /></button><button className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"><ArrowDownRight size={13} />Export report</button></div></div>
          {renderContent()}
          <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[10px] text-slate-400"><span>Marketplace operations console <span className="mx-1">·</span> Stock data shown for dashboard preview</span><span className="inline-flex items-center gap-1"><CircleHelp size={12} /> Operations handbook <span className="mx-1">·</span> API status healthy</span></footer>
        </main>
      </div>
    </div>
  );
}

function SideNavItem({ label, icon: Icon, count, active, onClick }: { label: string; icon: typeof Boxes; count?: string; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`mb-0.5 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[11px] font-medium transition ${active ? "bg-orange-500/15 text-white ring-1 ring-inset ring-orange-400/20" : "text-slate-400 hover:bg-white/[.06] hover:text-slate-100"}`}><Icon size={15} className={active ? "text-orange-400" : "text-slate-500"} /><span className="flex-1">{label}</span>{count && <span className={`text-[9px] ${active ? "text-orange-300" : "text-slate-500"}`}>{count}</span>}</button>;
}

function CampaignPanel() {
  return <section className="rounded-xl border border-slate-200 bg-white p-4"><div className="mb-3 flex items-start justify-between"><div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-orange-50 text-orange-700"><BadgePercent size={15} /></span><h2 className="text-xs font-bold text-slate-900">Discount & BF Points rules</h2></div><p className="mt-1 pl-9 text-[10px] text-slate-500">Active buyer incentives across selected hubs</p></div><button className="text-slate-400"><MoreHorizontal size={17} /></button></div><div className="space-y-2"><div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-orange-500" /><div><p className="text-[11px] font-semibold text-slate-700">East Africa Summer Drive</p><p className="text-[9px] text-slate-400">Kenya · Uganda · Tanzania</p></div></div><div className="text-right"><p className="font-mono text-xs font-bold text-slate-800">280 pts</p><p className="text-[9px] text-emerald-700">1,240 vehicles</p></div></div><div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-500" /><div><p className="text-[11px] font-semibold text-slate-700">Standard BF Points</p><p className="text-[9px] text-slate-400">All buyers · All hubs</p></div></div><div className="text-right"><p className="font-mono text-xs font-bold text-slate-800">40 pts</p><p className="text-[9px] text-slate-400">No end date</p></div></div></div><button className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-orange-700 hover:text-orange-800">Manage campaign rules <ArrowRight size={12} /></button></section>;
}

function BuyerQueue() {
  const quotes = [{ initials: "KM", name: "Kato Motors Ltd.", country: "🇺🇬", vehicle: "2018 Ford Raptor · CF521262", amount: "$38,450", time: "02:14", color: "bg-blue-100 text-blue-800" }, { initials: "JM", name: "Juma Auto Imports", country: "🇰🇪", vehicle: "2016 Corolla Axio · CF838553", amount: "$8,920", time: "06:38", color: "bg-emerald-100 text-emerald-800" }, { initials: "ST", name: "Safari Traders", country: "🇹🇿", vehicle: "2020 Hyundai Tucson · KR190047", amount: "$17,600", time: "11:02", color: "bg-violet-100 text-violet-800" }];
  return <section className="rounded-xl border border-slate-200 bg-white p-4"><div className="mb-3 flex items-center justify-between"><div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-700"><MessageCircle size={15} /></span><h2 className="text-xs font-bold text-slate-900">Live buyer quotes & chat queue</h2><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /></div><p className="mt-1 pl-9 text-[10px] text-slate-500">Buyer conversations needing a response</p></div><button className="text-[10px] font-semibold text-orange-700">Open inbox <ArrowRight size={11} className="ml-1 inline" /></button></div><div className="divide-y divide-slate-100">{quotes.map((quote) => <div key={quote.initials} className="flex items-center gap-2.5 py-2"><div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[10px] font-bold ${quote.color}`}>{quote.initials}</div><div className="min-w-0 flex-1"><div className="flex items-center gap-1.5"><p className="truncate text-[11px] font-semibold text-slate-800">{quote.name}</p><span className="text-xs">{quote.country}</span></div><p className="truncate text-[9px] text-slate-500">{quote.vehicle}</p></div><div className="text-right"><p className="font-mono text-[11px] font-semibold text-slate-700">{quote.amount}</p><p className="mt-0.5 inline-flex items-center gap-1 text-[9px] font-semibold text-orange-700"><Clock3 size={10} />{quote.time} to SLA</p></div><button aria-label={`Reply to ${quote.name}`} className="ml-1 rounded-md border border-slate-200 px-2 py-1 text-[9px] font-semibold text-slate-600 hover:border-orange-200 hover:text-orange-700">Reply</button></div>)}</div></section>;
}

function VehicleInspector({ vehicle, onClose }: { vehicle: QueueVehicle; onClose: () => void }) {
  const [destination, setDestination] = useState(vehicle.destination.includes("Dar es Salaam") ? "Dar es Salaam" : vehicle.destination.includes("Kampala") ? "Kampala" : "Mombasa");
  const price = Number(vehicle.price.replace(/[$,]/g, ""));
  const freight = destination === "Mombasa" ? 1840 : destination === "Dar es Salaam" ? 1920 : 2380;
  const milestones = ["Order confirmed", "Payment verified", "Export inspection", "Vessel departed", "Port arrival", "Local delivery"];
  const completed = vehicle.status === "Available" ? 0 : vehicle.status === "Inspection" ? 2 : 1;
  return (
    <>
      <button aria-label="Close vehicle details" onClick={onClose} className="fixed inset-0 z-20 cursor-default bg-slate-950/15" />
      <aside aria-label={`Vehicle and shipment details for ${vehicle.ref}`} className="fixed bottom-0 right-0 top-0 z-30 flex w-full max-w-[420px] flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex h-[62px] shrink-0 items-center justify-between border-b border-slate-200 px-5"><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-orange-50 text-orange-700"><CarFront size={15} /></span><div><p className="text-xs font-bold text-slate-900">Vehicle & shipment detail</p><p className="font-mono text-[9px] text-slate-400">{vehicle.ref}</p></div></div><button onClick={onClose} aria-label="Close detail panel" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><X size={15} /></button></div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><img src={vehicle.photo} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} className="h-40 w-full object-cover" /><div className="grid grid-cols-3 gap-1.5 p-2">{[0, 1, 2].map((index) => <div key={index} className="h-14 overflow-hidden rounded-md bg-slate-200"><img src={vehicle.photo} alt={`Vehicle view ${index + 2}`} className={`h-full w-full object-cover ${index === 1 ? "object-left" : index === 2 ? "object-right" : ""}`} /></div>)}</div></div>
          <div><div className="flex items-start justify-between gap-3"><div><h2 className="text-[15px] font-bold text-slate-900">{vehicle.year} {vehicle.make} {vehicle.model}</h2><p className="mt-1 font-mono text-[10px] text-slate-500">Ref {vehicle.ref} <span className="mx-1 text-slate-300">·</span> VIN …{vehicle.ref.slice(-4)}</p></div><StatusPill status={vehicle.status} /></div><div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[9px] font-semibold uppercase text-slate-400">Stock hub</p><p className="mt-1 text-xs font-semibold text-slate-700">{vehicle.country} <span className="font-normal text-slate-400">· {vehicle.seller}</span></p></div><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[9px] font-semibold uppercase text-slate-400">Buyer ID</p><p className="mt-1 font-mono text-xs font-semibold text-slate-700">{vehicle.buyer}</p></div></div></div>
          <section className="rounded-xl border border-slate-200 p-3"><div className="mb-3 flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-800">CIF quote calculator</h3><p className="mt-0.5 text-[9px] text-slate-400">Estimate landed cost by destination</p></div><CalculatorIcon /></div><label className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-slate-400" htmlFor="cif-destination">Destination port</label><select id="cif-destination" value={destination} onChange={(event) => setDestination(event.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-orange-400"><option>Mombasa</option><option>Dar es Salaam</option><option>Kampala</option></select><div className="mt-3 space-y-1.5 text-[11px]"><div className="flex justify-between text-slate-500"><span>Vehicle price</span><span className="font-mono text-slate-700">{vehicle.price}</span></div><div className="flex justify-between text-slate-500"><span>Freight & insurance est.</span><span className="font-mono text-slate-700">${freight.toLocaleString()}</span></div><div className="mt-2 flex justify-between border-t border-dashed border-slate-200 pt-2 font-semibold text-slate-800"><span>Estimated CIF</span><span className="font-mono text-sm">${(price + freight).toLocaleString()}</span></div></div></section>
          <section className="rounded-xl border border-slate-200 p-3"><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-bold text-slate-800">Payment status</h3><span className={`rounded-md px-2 py-1 text-[9px] font-semibold ${vehicle.status === "Available" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"}`}>{vehicle.status === "Available" ? "Not invoiced" : "Awaiting TT confirmation"}</span></div><div className="flex items-center justify-between text-[10px] text-slate-500"><span>Bank transfer (TT)</span><span className="font-mono">{vehicle.status === "Available" ? "—" : "INV-2026-0841"}</span></div></section>
          <section className="rounded-xl border border-slate-200 p-3"><div className="mb-3 flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-800">Car Arrival Progress</h3><p className="mt-0.5 text-[9px] text-slate-400">Shipment milestone tracker</p></div><span className="text-[9px] font-semibold text-slate-400">CAP</span></div><div className="ml-1.5 border-l border-slate-200 pl-4">{milestones.map((milestone, index) => { const done = index < completed; const current = index === completed && vehicle.status !== "Available"; return <div key={milestone} className="relative pb-3 last:pb-0"><span className={`absolute -left-[21px] top-0.5 grid h-3 w-3 place-items-center rounded-full ring-2 ring-white ${done ? "bg-emerald-500" : current ? "bg-orange-500" : "bg-slate-200"}`}>{done && <span className="h-1 w-1 rounded-full bg-white" />}</span><div className="flex items-center justify-between"><p className={`text-[10px] ${done || current ? "font-semibold text-slate-700" : "text-slate-400"}`}>{milestone}</p>{current && <span className="text-[8px] font-bold uppercase tracking-wide text-orange-700">In progress</span>}{done && <span className="text-[8px] font-semibold text-emerald-700">Complete</span>}</div></div>; })}</div></section>
        </div>
        <div className="flex shrink-0 gap-2 border-t border-slate-200 bg-white p-4"><button className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Open vehicle record</button><button className="flex-1 rounded-lg bg-orange-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-orange-700">Create CIF quote</button></div>
      </aside>
    </>
  );
}

function CalculatorIcon() {
  return <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-700"><Banknote size={15} /></span>;
}

function ModuleWorkspace({ module, onReturn }: { module: ModuleKey; onReturn: () => void }) {
  const title = modules.find((item) => item.key === module)?.label ?? "Operations";
  const descriptions: Partial<Record<ModuleKey, string>> = { quotes: "Open buyer quotes, confirm order details and coordinate sales follow-up.", campaigns: "Review active promotions and BF Points programs by regional market.", regional: "Monitor local marketplace portals and stock visibility across East Africa.", support: "Review buyer conversations, service requests and marketplace feedback." };
  return <section className="rounded-xl border border-slate-200 bg-white p-8"><div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700"><Sparkles size={19} /></div><h2 className="text-lg font-bold text-slate-900">{title}</h2><p className="mt-1 max-w-xl text-sm text-slate-500">{descriptions[module] ?? "This workspace is ready for your operations team."}</p><div className="mt-6 grid gap-3 sm:grid-cols-3">{(module === "regional" ? ["🇺🇬 Uganda", "🇰🇪 Kenya", "🇹🇿 Tanzania"] : ["Needs review", "In progress", "Completed today"]).map((item, index) => <div key={item} className="rounded-lg border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-600">{item}</p><p className="mt-2 font-mono text-2xl font-bold text-slate-900">{[28, 16, 94][index]}</p><p className="mt-1 text-[10px] text-slate-400">Updated recently</p></div>)}</div><button onClick={onReturn} className="mt-6 rounded-lg bg-[#13243b] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">Return to overview</button></section>;
}
