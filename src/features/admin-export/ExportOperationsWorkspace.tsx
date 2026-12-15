import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, BadgePercent, Banknote, CarFront, Clock3, FileText, MoreHorizontal, Plus, RefreshCw, Ship, Trash2 } from "lucide-react";
import { useAuth } from "../auth/hooks";
import { ConfirmActionCard } from "../../components/common/ConfirmActionCard";
import { exportOperationsApi } from "./api";
import type { CapShipment, ExportOverview, ExportVehicle, ExportVehicleStatus, Payment, Promotion, QuoteOrder } from "./types";

export type ExportModule = "overview" | "inventory" | "add" | "quotes" | "payments" | "logistics" | "campaigns" | "regional" | "support";
type DialogKind = "vehicle" | "order" | "payment" | "shipment" | "promotion";
type FormValues = Record<string, string | number | boolean>;
type DeleteKind = "vehicle" | "order" | "payment" | "shipment" | "promotion";
type PendingDelete = { kind: DeleteKind; id: string; label: string };

const STATUSES: ExportVehicleStatus[] = ["Available", "Reserved", "Sold", "Inspection", "Clearance"];
const CAP_STAGES = ["Order Confirmed", "Payment Verified", "Export Inspection", "Vessel Departed", "Port Arrival", "Local Delivery"];
const emptyOverview: ExportOverview = { vehicles: { total: 0, active: 0, added_today: 0 }, pendingQuotes: 0, awaitingPayments: 0, vesselsInTransit: 0 };
const baseInput = "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100";

function money(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—";
}
function localDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
function statusClass(status: string) {
  if (["Available", "Verified", "Payment Verified", "Local Delivery"].includes(status)) return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (["Reserved", "Pending", "Quote", "Order Confirmed", "Export Inspection"].includes(status)) return "bg-amber-50 text-amber-700 ring-amber-200";
  if (["Sold", "Failed", "Cancelled"].includes(status)) return "bg-slate-100 text-slate-600 ring-slate-200";
  if (["Inspection", "Vessel Departed", "Port Arrival"].includes(status)) return "bg-sky-50 text-sky-700 ring-sky-200";
  return "bg-orange-50 text-orange-700 ring-orange-200";
}
function Status({ value }: { value: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold ring-1 ring-inset ${statusClass(value)}`}>{value}</span>;
}
function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return <div role="alert" className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"><span>{message}</span>{onDismiss && <button onClick={onDismiss} className="font-semibold underline">Dismiss</button>}</div>;
}
function ActionButton({ children, onClick, disabled = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50">{children}</button>;
}
function SecondaryButton({ children, onClick, disabled = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">{children}</button>;
}
function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,.03)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3"><div><h2 className="text-sm font-bold text-slate-900">{title}</h2>{subtitle && <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>}</div>{action}</div>{children}</section>;
}
function EmptyState({ loading, error, onRetry }: { loading: boolean; error: string; onRetry: () => void }) {
  if (loading) return <div className="p-12 text-center text-xs text-slate-500"><RefreshCw className="mx-auto mb-2 animate-spin" size={16} />Loading records from PostgreSQL…</div>;
  if (error) return <div className="p-5"><ErrorBanner message={error} /><button onClick={onRetry} className="text-xs font-semibold text-orange-700">Retry request</button></div>;
  return <div className="p-10 text-center text-xs text-slate-400">No database records to display.</div>;
}

export function ExportOperationsWorkspace({ module, query, onNavigate }: { module: ExportModule; query: string; onNavigate: (module: ExportModule) => void }) {
  const { accessToken } = useAuth();
  const [overview, setOverview] = useState<ExportOverview>(emptyOverview);
  const [vehicles, setVehicles] = useState<ExportVehicle[]>([]);
  const [orders, setOrders] = useState<QuoteOrder[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [shipments, setShipments] = useState<CapShipment[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [editing, setEditing] = useState<ExportVehicle | Promotion | null>(null);
  const [inspected, setInspected] = useState<ExportVehicle | null>(null);
  const [formError, setFormError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const loadRecords = useCallback(async () => {
    if (!accessToken) { setLoading(false); setError("Your admin session is missing an access token. Sign in again to load export records."); return; }
    setLoading(true); setError("");
    try {
      const [nextOverview, nextVehicles, nextOrders, nextPayments, nextShipments, nextPromotions] = await Promise.all([
        exportOperationsApi.overview(accessToken), exportOperationsApi.vehicles(accessToken, query.trim()),
        exportOperationsApi.orders(accessToken), exportOperationsApi.payments(accessToken),
        exportOperationsApi.shipments(accessToken), exportOperationsApi.promotions(accessToken),
      ]);
      setOverview(nextOverview); setVehicles(nextVehicles); setOrders(nextOrders); setPayments(nextPayments); setShipments(nextShipments); setPromotions(nextPromotions);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load export records from PostgreSQL.");
      setOverview(emptyOverview); setVehicles([]); setOrders([]); setPayments([]); setShipments([]); setPromotions([]);
    } finally { setLoading(false); }
  }, [accessToken, query]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadRecords(), query.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadRecords, query]);

  const filteredVehicles = useMemo(() => vehicles, [vehicles]);
  const activeOrders = useMemo(() => orders.filter((order) => order.status === "Quote" || order.status === "Confirmed"), [orders]);
  const selectedShipment = inspected ? shipments.find((shipment) => shipment.vehicleId === inspected.id) : undefined;

  const mutate = async (work: () => Promise<unknown>) => {
    setBusy(true); setError("");
    try { await work(); await loadRecords(); }
    catch (mutationError) { setError(mutationError instanceof Error ? mutationError.message : "The database change could not be saved."); }
    finally { setBusy(false); }
  };
  const openDialog = (kind: DialogKind, record: ExportVehicle | Promotion | null = null) => { setEditing(record); setDialog(kind); setFormError(""); };
  const closeDialog = () => { setDialog(null); setEditing(null); setFormError(""); };
  const remove = (kind: DeleteKind, id: string, label: string) => {
    setPendingDelete({ kind, id, label });
  };
  const confirmRemove = async () => {
    if (!accessToken || !pendingDelete) return;
    const { kind, id } = pendingDelete;
    const deletion = {
      vehicle: () => exportOperationsApi.deleteVehicle(accessToken, id), order: () => exportOperationsApi.deleteOrder(accessToken, id),
      payment: () => exportOperationsApi.deletePayment(accessToken, id), shipment: () => exportOperationsApi.deleteShipment(accessToken, id),
      promotion: () => exportOperationsApi.deletePromotion(accessToken, id),
    }[kind];
    setPendingDelete(null);
    await mutate(deletion);
  };

  const save = async (values: FormValues, photoFiles: File[] = []) => {
    if (!accessToken || !dialog) return;
    setBusy(true); setFormError(""); setError("");
    try {
      const editingVehicle = dialog === "vehicle" && editing && "refNo" in editing ? editing : null;
      const editingPromotion = dialog === "promotion" && editing && "promoType" in editing ? editing : null;
      if (dialog === "vehicle") {
        const body = { ...values, year: Number(values.year), mileageKm: Number(values.mileageKm || 0), engineCc: values.engineCc ? Number(values.engineCc) : null, isFeatured: Boolean(values.isFeatured), priceUsd: Number(values.priceUsd), discountPct: Number(values.discountPct || 0), pmPoints: Number(values.pmPoints || 0), photoUrls: String(values.photoUrls ?? "").split(/\n|,/).map((url) => url.trim()).filter(Boolean) };
        let savedVehicle = editingVehicle
          ? await exportOperationsApi.updateVehicle(accessToken, editingVehicle.id, body as Partial<ExportVehicle>)
          : await exportOperationsApi.createVehicle(accessToken, body as Partial<ExportVehicle>);
        if (photoFiles.length) {
          try {
            savedVehicle = await exportOperationsApi.uploadVehiclePhotos(accessToken, savedVehicle.id, photoFiles);
          } catch (uploadError) {
            closeDialog();
            await loadRecords();
            setError(`${savedVehicle.refNo} was saved, but its photos were not uploaded. Edit the vehicle to try again. ${uploadError instanceof Error ? uploadError.message : ""}`.trim());
            return;
          }
        }
      } else if (dialog === "order") {
        const vehicle = vehicles.find((item) => item.id === String(values.vehicleId));
        if (!vehicle) throw new Error("Choose a vehicle from the loaded PostgreSQL inventory.");
        await exportOperationsApi.createOrder(accessToken, { ...values, vehicleId: vehicle.id, cifUsd: Number(values.cifUsd), totalUsd: Number(values.totalUsd) } as Partial<QuoteOrder>);
      } else if (dialog === "payment") {
        await exportOperationsApi.createPayment(accessToken, { ...values, quoteOrderId: String(values.quoteOrderId), amountUsd: Number(values.amountUsd) } as Partial<Payment>);
      } else if (dialog === "shipment") {
        const order = orders.find((item) => item.id === String(values.quoteOrderId));
        if (!order) throw new Error("Choose an order from PostgreSQL before creating a shipment.");
        await exportOperationsApi.createShipment(accessToken, { ...values, quoteOrderId: order.id, vehicleId: order.vehicleId } as Partial<CapShipment>);
      } else {
        const body = { ...values, pointsOrPct: Number(values.pointsOrPct), startsAt: new Date(String(values.startsAt)).toISOString(), endsAt: values.endsAt ? new Date(String(values.endsAt)).toISOString() : null, isActive: Boolean(values.isActive) } as Partial<Promotion>;
        if (editingPromotion) await exportOperationsApi.updatePromotion(accessToken, editingPromotion.id, body);
        else await exportOperationsApi.createPromotion(accessToken, body);
      }
      closeDialog(); await loadRecords();
    } catch (saveError) { setFormError(saveError instanceof Error ? saveError.message : "The record could not be saved."); }
    finally { setBusy(false); }
  };

  const changeVehicleStatus = (vehicle: ExportVehicle, status: ExportVehicleStatus) => {
    if (!accessToken) return;
    void mutate(() => exportOperationsApi.updateVehicle(accessToken, vehicle.id, { status }));
  };
  const changeOrderStatus = (order: QuoteOrder, status: string) => {
    if (!accessToken) return;
    void mutate(() => exportOperationsApi.updateOrder(accessToken, order.id, status));
  };
  const changePaymentStatus = (payment: Payment, status: Payment["status"]) => {
    if (!accessToken) return;
    void mutate(() => exportOperationsApi.updatePayment(accessToken, payment.id, status));
  };
  const changeShipmentStage = (shipment: CapShipment, currentStage: string) => {
    if (!accessToken) return;
    void mutate(() => exportOperationsApi.updateShipment(accessToken, shipment.id, { currentStage }));
  };
  const togglePromotion = (promotion: Promotion) => {
    if (!accessToken) return;
    void mutate(() => exportOperationsApi.updatePromotion(accessToken, promotion.id, { isActive: !promotion.isActive }));
  };

  if (loading && !vehicles.length && !error) return <div className="grid min-h-48 place-items-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500"><RefreshCw size={16} className="mr-2 inline animate-spin" />Loading export data from PostgreSQL…</div>;
  if (error && !vehicles.length && !orders.length && !payments.length && !shipments.length && !promotions.length) return <div className="rounded-xl border border-slate-200 bg-white p-4"><EmptyState loading={loading} error={error} onRetry={() => void loadRecords()} /></div>;

  return <div className="space-y-4">
    {error && <ErrorBanner message={error} onDismiss={() => setError("")} />}
    {pendingDelete && <ConfirmActionCard title="Confirm deletion" description={`Delete ${pendingDelete.label}? This action cannot be undone.`} confirmLabel="Delete" busy={busy} onCancel={() => setPendingDelete(null)} onConfirm={() => void confirmRemove()} />}
    {module === "overview" && <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Metric title="Active stock" value={overview.vehicles.active} note={`${overview.vehicles.total.toLocaleString()} database vehicles`} icon={CarFront} tone="orange" />
        <Metric title="Added today" value={overview.vehicles.added_today} note="Created since database day start" icon={Plus} tone="green" />
        <Metric title="Pending price quotes" value={overview.pendingQuotes} note="Quote records awaiting order confirmation" icon={FileText} tone="blue" />
        <Metric title="Awaiting TT confirmation" value={overview.awaitingPayments} note="Pending payment records" icon={Banknote} tone="amber" />
        <Metric title="Vessels in transit" value={overview.vesselsInTransit} note="CAP stage: Vessel Departed" icon={Ship} tone="indigo" />
      </div>
      <VehicleTable vehicles={filteredVehicles.slice(0, 8)} busy={busy} onSelect={setInspected} onStatus={changeVehicleStatus} onAdd={() => openDialog("vehicle")} onEdit={(vehicle) => openDialog("vehicle", vehicle)} onDelete={(vehicle) => remove("vehicle", vehicle.id, `${vehicle.refNo} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`)} onViewAll={() => onNavigate("inventory")} />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.25fr]">
        <PromotionPanel promotions={promotions.slice(0, 3)} onManage={() => onNavigate("campaigns")} />
        <QuotePanel orders={activeOrders.slice(0, 4)} onOpen={() => onNavigate("quotes")} />
      </div>
    </>}
    {module === "inventory" && <VehicleTable vehicles={filteredVehicles} busy={busy} onSelect={setInspected} onStatus={changeVehicleStatus} onAdd={() => openDialog("vehicle")} onEdit={(vehicle) => openDialog("vehicle", vehicle)} onDelete={(vehicle) => remove("vehicle", vehicle.id, `${vehicle.refNo} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`)} />}
    {module === "add" && <Panel title="Create export vehicle" subtitle="New vehicle records are saved to PostgreSQL." action={<ActionButton onClick={() => openDialog("vehicle")}><Plus size={14} />Add vehicle</ActionButton>}><p className="p-5 text-xs text-slate-500">Enter stock, price, campaign points and vehicle photos in the vehicle form.</p></Panel>}
    {module === "quotes" && <OrderTable orders={orders} vehicles={vehicles} busy={busy} onCreate={() => openDialog("order")} onStatus={changeOrderStatus} onDelete={(order) => remove("order", order.id, `order #${order.id}`)} />}
    {module === "payments" && <PaymentTable payments={payments} orders={orders} busy={busy} onCreate={() => openDialog("payment")} onStatus={changePaymentStatus} onDelete={(payment) => remove("payment", payment.id, `payment #${payment.id}`)} />}
    {module === "logistics" && <ShipmentTable shipments={shipments} orders={orders} busy={busy} onCreate={() => openDialog("shipment")} onStage={changeShipmentStage} onDelete={(shipment) => remove("shipment", shipment.id, `shipment for ${shipment.refNo}`)} />}
    {module === "campaigns" && <PromotionTable promotions={promotions} busy={busy} onCreate={() => openDialog("promotion")} onEdit={(promotion) => openDialog("promotion", promotion)} onToggle={togglePromotion} onDelete={(promotion) => remove("promotion", promotion.id, `promotion “${promotion.title}”`)} />}
    {module === "regional" && <RegionalView vehicles={vehicles} />}
    {module === "support" && <Panel title="Buyer quote support" subtitle="Buyer records are loaded from PostgreSQL orders."><QuotePanel orders={orders.slice(0, 20)} onOpen={() => onNavigate("quotes")} /></Panel>}

    {inspected && <VehicleInspector vehicle={inspected} shipment={selectedShipment} orders={orders.filter((order) => order.vehicleId === inspected.id)} onClose={() => setInspected(null)} onCreateQuote={() => openDialog("order")} />}
    {dialog && <RecordDialog kind={dialog} editing={editing} vehicles={vehicles} orders={orders} busy={busy} error={formError} onClose={closeDialog} onSave={save} />}
  </div>;
}

function Metric({ title, value, note, icon: Icon, tone }: { title: string; value: number; note: string; icon: typeof CarFront; tone: string }) {
  const colors: Record<string, string> = { orange: "bg-orange-50 text-orange-700", green: "bg-emerald-50 text-emerald-700", blue: "bg-blue-50 text-blue-700", amber: "bg-amber-50 text-amber-700", indigo: "bg-indigo-50 text-indigo-700" };
  return <div className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,.03)]"><div className="flex items-start justify-between gap-3"><p className="text-[10px] font-semibold uppercase tracking-[.08em] text-slate-500">{title}</p><span className={`rounded-lg p-2 ${colors[tone]}`}><Icon size={15} /></span></div><p className="mt-2 font-mono text-[25px] font-bold leading-none tracking-tight text-slate-900">{value.toLocaleString()}</p><p className="mt-1.5 truncate text-[10px] text-slate-500">{note}</p></div>;
}

function VehicleTable({ vehicles, busy, onSelect, onStatus, onAdd, onEdit, onDelete, onViewAll }: { vehicles: ExportVehicle[]; busy: boolean; onSelect: (vehicle: ExportVehicle) => void; onStatus: (vehicle: ExportVehicle, status: ExportVehicleStatus) => void; onAdd: () => void; onEdit: (vehicle: ExportVehicle) => void; onDelete: (vehicle: ExportVehicle) => void; onViewAll?: () => void }) {
  return <Panel title="Vehicle inventory & export queue" subtitle={`${vehicles.length.toLocaleString()} PostgreSQL vehicle records`} action={<ActionButton onClick={onAdd} disabled={busy}><Plus size={14} />Add vehicle</ActionButton>}>
    {!vehicles.length ? <p className="p-10 text-center text-xs text-slate-400">No vehicle records found. Use Add vehicle to create the first PostgreSQL record.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] border-collapse text-left"><thead><tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[.07em] text-slate-500">{["Ref. no.", "Vehicle", "Stock country", "Seller", "Price USD", "PM points", "Discount", "Status", "Actions"].map((label) => <th key={label} className="px-3 py-2.5">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{vehicles.map((vehicle) => <tr key={vehicle.id} onClick={() => onSelect(vehicle)} className="cursor-pointer text-xs hover:bg-orange-50/40"><td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-slate-800">{vehicle.refNo}<div className="mt-0.5 text-[9px] font-normal text-slate-400">{vehicle.vinChassis || "No chassis/VIN"}</div></td><td className="min-w-[220px] px-3 py-2.5"><div className="flex items-center gap-2.5"><div className="grid h-10 w-[58px] shrink-0 place-items-center overflow-hidden rounded-md bg-slate-100 text-slate-400">{vehicle.photoUrls[0] ? <img src={vehicle.photoUrls[0]} alt="" className="h-full w-full object-cover" /> : <CarFront size={19} />}</div><span className="font-semibold text-slate-800">{vehicle.year} {vehicle.make} {vehicle.model}</span></div></td><td className="px-3 py-2.5 text-slate-600">{vehicle.stockCountry}</td><td className="px-3 py-2.5 text-slate-600">{vehicle.sellerType}</td><td className="px-3 py-2.5 text-right font-mono font-semibold">{money(vehicle.priceUsd)}</td><td className="px-3 py-2.5"><span className="rounded-md bg-orange-50 px-1.5 py-1 font-semibold text-orange-700">{vehicle.pmPoints} pts</span></td><td className="px-3 py-2.5 font-mono text-slate-600">{vehicle.discountPct}%</td><td className="px-3 py-2.5" onClick={(event) => event.stopPropagation()}><select aria-label={`Update ${vehicle.refNo} status`} disabled={busy} value={vehicle.status} onChange={(event) => onStatus(vehicle, event.target.value as ExportVehicleStatus)} className={`${baseInput} h-7 min-w-[112px] py-0`}><option value="Available">Available</option><option value="Reserved">Reserved</option><option value="Sold">Sold</option><option value="Inspection">Inspection</option><option value="Clearance">Clearance</option></select></td><td className="whitespace-nowrap px-3 py-2.5" onClick={(event) => event.stopPropagation()}><div className="flex items-center gap-1"><button onClick={() => onEdit(vehicle)} className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold hover:bg-slate-50">Edit</button><button onClick={() => onDelete(vehicle)} aria-label={`Delete ${vehicle.refNo}`} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={13} /></button></div></td></tr>)}</tbody></table></div>}
    {onViewAll && <div className="flex justify-end border-t border-slate-200 px-4 py-2.5"><button onClick={onViewAll} className="text-[11px] font-semibold text-orange-700">Open full inventory <ArrowRight className="ml-1 inline" size={12} /></button></div>}
  </Panel>;
}

function PromotionPanel({ promotions, onManage }: { promotions: Promotion[]; onManage: () => void }) {
  return <Panel title="Discount & PM Points campaigns" subtitle="Active rules stored in PostgreSQL" action={<button onClick={onManage} className="text-[10px] font-semibold text-orange-700">Manage rules <ArrowRight className="ml-1 inline" size={12} /></button>}><div className="divide-y divide-slate-100">{promotions.map((promotion) => <div key={promotion.id} className="flex items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><p className="truncate text-[11px] font-semibold text-slate-700">{promotion.title}</p><p className="mt-0.5 text-[9px] text-slate-400">{promotion.promoType} · Ends {localDateTime(promotion.endsAt)}</p></div><div className="flex items-center gap-2"><span className="font-mono text-xs font-bold text-slate-800">{promotion.pointsOrPct}{promotion.promoType === "Discount" ? "%" : " pts"}</span><Status value={promotion.isActive ? "Active" : "Inactive"} /></div></div>)}{!promotions.length && <p className="p-5 text-xs text-slate-400">No promotion records in PostgreSQL.</p>}</div></Panel>;
}

function QuotePanel({ orders, onOpen }: { orders: QuoteOrder[]; onOpen: () => void }) {
  return <Panel title="Buyer quotes & orders" subtitle="Recent buyer records from PostgreSQL" action={<button onClick={onOpen} className="text-[10px] font-semibold text-orange-700">Open orders <ArrowRight className="ml-1 inline" size={12} /></button>}><div className="divide-y divide-slate-100">{orders.map((order) => <div key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-[10px] font-bold text-blue-800">{order.buyerName.slice(0, 2).toUpperCase()}</div><div className="min-w-[160px] flex-1"><p className="text-[11px] font-semibold text-slate-800">{order.buyerName} <span className="ml-1 text-slate-300">·</span> <span className="font-mono text-[9px] text-slate-500">{order.refNo}</span></p><p className="mt-0.5 text-[9px] text-slate-500">{order.destinationPort} · {order.make} {order.model}</p></div><span className="font-mono text-[11px] font-semibold text-slate-700">{money(order.totalUsd)}</span><Status value={order.status} /></div>)}{!orders.length && <p className="p-5 text-xs text-slate-400">No quote or order records in PostgreSQL.</p>}</div></Panel>;
}

function OrderTable({ orders, vehicles, busy, onCreate, onStatus, onDelete }: { orders: QuoteOrder[]; vehicles: ExportVehicle[]; busy: boolean; onCreate: () => void; onStatus: (order: QuoteOrder, status: string) => void; onDelete: (order: QuoteOrder) => void }) {
  return <Panel title="Quotes & orders" subtitle="Create buyer quotes and confirm orders in PostgreSQL" action={<ActionButton onClick={onCreate} disabled={!vehicles.length || busy}><Plus size={14} />Create quote</ActionButton>}><RecordsTable headers={["Vehicle", "Buyer", "Destination", "CIF USD", "Total USD", "Status", "Actions"]} rows={orders.map((order) => <tr key={order.id} className="text-xs"><td className="px-3 py-3 font-semibold">{order.refNo} · {order.make} {order.model}</td><td className="px-3 py-3">{order.buyerName}<div className="text-[9px] text-slate-400">{order.buyerEmail}</div></td><td className="px-3 py-3">{order.destinationPort}</td><td className="px-3 py-3 font-mono">{money(order.cifUsd)}</td><td className="px-3 py-3 font-mono font-semibold">{money(order.totalUsd)}</td><td className="px-3 py-3"><select disabled={busy} value={order.status} onChange={(event) => onStatus(order, event.target.value)} className={`${baseInput} h-7 min-w-[140px] py-0`}><option>Quote</option><option>Confirmed</option><option>Cancelled</option></select></td><td className="px-3 py-3"><button onClick={() => onDelete(order)} aria-label={`Delete order ${order.id}`} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14} /></button></td></tr>)}/>{!orders.length && <EmptyParagraph label="No quotes or orders in PostgreSQL." />}</Panel>;
}

function PaymentTable({ payments, orders, busy, onCreate, onStatus, onDelete }: { payments: Payment[]; orders: QuoteOrder[]; busy: boolean; onCreate: () => void; onStatus: (payment: Payment, status: Payment["status"]) => void; onDelete: (payment: Payment) => void }) {
  return <Panel title="Payments & invoices" subtitle="Verify or reconcile buyer payment records" action={<ActionButton onClick={onCreate} disabled={!orders.length || busy}><Plus size={14} />Record payment</ActionButton>}><RecordsTable headers={["Order / vehicle", "Buyer", "Method", "Reference", "Amount USD", "Status", "Verified at", "Actions"]} rows={payments.map((payment) => <tr key={payment.id} className="text-xs"><td className="px-3 py-3 font-mono font-semibold">{payment.refNo} · #{payment.quoteOrderId}</td><td className="px-3 py-3">{payment.buyerName}</td><td className="px-3 py-3">{payment.method}</td><td className="px-3 py-3 font-mono">{payment.referenceCode}</td><td className="px-3 py-3 font-mono font-semibold">{money(payment.amountUsd)}</td><td className="px-3 py-3"><select disabled={busy} value={payment.status} onChange={(event) => onStatus(payment, event.target.value as Payment["status"])} className={`${baseInput} h-7 min-w-[100px] py-0`}><option>Pending</option><option>Verified</option><option>Failed</option></select></td><td className="whitespace-nowrap px-3 py-3 text-[10px] text-slate-500">{localDateTime(payment.verifiedAt)}</td><td className="px-3 py-3"><button onClick={() => onDelete(payment)} aria-label={`Delete payment ${payment.id}`} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14} /></button></td></tr>)}/>{!payments.length && <EmptyParagraph label="No payment records in PostgreSQL." />}</Panel>;
}

function ShipmentTable({ shipments, orders, busy, onCreate, onStage, onDelete }: { shipments: CapShipment[]; orders: QuoteOrder[]; busy: boolean; onCreate: () => void; onStage: (shipment: CapShipment, stage: string) => void; onDelete: (shipment: CapShipment) => void }) {
  return <Panel title="Logistics & car arrival progress" subtitle="Update CAP milestones on persistent shipment records" action={<ActionButton onClick={onCreate} disabled={!orders.length || busy}><Plus size={14} />Create shipment</ActionButton>}><RecordsTable headers={["Vehicle", "Buyer / port", "Vessel", "B/L number", "Current milestone", "Updated", "Actions"]} rows={shipments.map((shipment) => <tr key={shipment.id} className="text-xs"><td className="px-3 py-3 font-semibold">{shipment.refNo} · {shipment.make} {shipment.model}</td><td className="px-3 py-3">{shipment.buyerName}<div className="text-[9px] text-slate-400">{shipment.destinationPort}</div></td><td className="px-3 py-3">{shipment.vesselName || "—"}</td><td className="px-3 py-3 font-mono">{shipment.bolNumber || "—"}</td><td className="px-3 py-3"><select disabled={busy} value={shipment.currentStage} onChange={(event) => onStage(shipment, event.target.value)} className={`${baseInput} h-7 min-w-[160px] py-0`}>{CAP_STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></td><td className="whitespace-nowrap px-3 py-3 text-[10px] text-slate-500">{localDateTime(shipment.stageUpdatedAt)}</td><td className="px-3 py-3"><button onClick={() => onDelete(shipment)} aria-label={`Delete shipment ${shipment.id}`} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14} /></button></td></tr>)}/>{!shipments.length && <EmptyParagraph label="No CAP shipment records in PostgreSQL." />}</Panel>;
}

function PromotionTable({ promotions, busy, onCreate, onEdit, onToggle, onDelete }: { promotions: Promotion[]; busy: boolean; onCreate: () => void; onEdit: (promotion: Promotion) => void; onToggle: (promotion: Promotion) => void; onDelete: (promotion: Promotion) => void }) {
  return <Panel title="Promotions & PM Points" subtitle="Rules persisted in the PostgreSQL promotions table" action={<ActionButton onClick={onCreate} disabled={busy}><Plus size={14} />Create campaign</ActionButton>}><RecordsTable headers={["Campaign", "Type", "Points / discount", "Starts", "Ends", "Active", "Actions"]} rows={promotions.map((promotion) => <tr key={promotion.id} className="text-xs"><td className="px-3 py-3 font-semibold">{promotion.title}</td><td className="px-3 py-3">{promotion.promoType}</td><td className="px-3 py-3 font-mono">{promotion.pointsOrPct}{promotion.promoType === "Discount" ? "%" : " pts"}</td><td className="whitespace-nowrap px-3 py-3">{localDateTime(promotion.startsAt)}</td><td className="whitespace-nowrap px-3 py-3">{localDateTime(promotion.endsAt)}</td><td className="px-3 py-3"><button disabled={busy} onClick={() => onToggle(promotion)}><Status value={promotion.isActive ? "Active" : "Inactive"} /></button></td><td className="px-3 py-3"><div className="flex gap-1"><button onClick={() => onEdit(promotion)} className="rounded border border-slate-200 px-2 py-1 text-[10px]">Edit</button><button onClick={() => onDelete(promotion)} aria-label={`Delete ${promotion.title}`} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14} /></button></div></td></tr>)}/>{!promotions.length && <EmptyParagraph label="No promotion records in PostgreSQL." />}</Panel>;
}

function RecordsTable({ headers, rows }: { headers: string[]; rows: React.ReactNode[] }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left"><thead><tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{headers.map((header) => <th key={header} className="px-3 py-2.5">{header}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows}</tbody></table></div>;
}
function EmptyParagraph({ label }: { label: string }) { return <p className="p-10 text-center text-xs text-slate-400">{label}</p>; }

function RegionalView({ vehicles }: { vehicles: ExportVehicle[] }) {
  const countries = [...new Set(vehicles.map((vehicle) => vehicle.stockCountry))].sort();
  return <Panel title="Regional stock portals" subtitle="Stock country totals calculated from persisted vehicle records"><div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">{countries.map((country) => <div key={country} className="rounded-lg border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-700">{country}</p><p className="mt-2 font-mono text-2xl font-bold text-slate-900">{vehicles.filter((vehicle) => vehicle.stockCountry === country).length.toLocaleString()}</p><p className="mt-1 text-[10px] text-slate-400">Loaded database records</p></div>)}{!countries.length && <EmptyParagraph label="No regional stock records in PostgreSQL." />}</div></Panel>;
}

function VehicleInspector({ vehicle, shipment, orders, onClose, onCreateQuote }: { vehicle: ExportVehicle; shipment?: CapShipment; orders: QuoteOrder[]; onClose: () => void; onCreateQuote: () => void }) {
  return <><button onClick={onClose} aria-label="Close vehicle details" className="fixed inset-0 z-20 bg-slate-950/15"/><aside aria-label={`Vehicle and shipment detail for ${vehicle.refNo}`} className="fixed bottom-0 right-0 top-0 z-30 flex w-full max-w-[420px] flex-col border-l border-slate-200 bg-white shadow-2xl"><div className="flex h-[62px] shrink-0 items-center justify-between border-b border-slate-200 px-5"><div><h2 className="text-xs font-bold text-slate-900">Vehicle & shipment detail</h2><p className="font-mono text-[9px] text-slate-400">{vehicle.refNo}</p></div><button onClick={onClose} className="rounded border border-slate-200 px-2 py-1 text-xs">Close</button></div><div className="flex-1 space-y-4 overflow-y-auto p-4"><div className="grid grid-cols-3 gap-1.5">{vehicle.photoUrls.slice(0, 3).map((url, index) => <img key={url} src={url} alt={`${vehicle.refNo} photo ${index + 1}`} className="h-20 w-full rounded-md bg-slate-100 object-cover"/>)}{!vehicle.photoUrls.length && <div className="col-span-3 grid h-24 place-items-center rounded-lg bg-slate-50 text-xs text-slate-400">No vehicle photos saved</div>}</div><div><div className="flex items-start justify-between"><div><h3 className="text-sm font-bold text-slate-900">{vehicle.year} {vehicle.make} {vehicle.model}</h3><p className="mt-1 font-mono text-[10px] text-slate-500">{vehicle.vinChassis || "No VIN/chassis saved"}</p></div><Status value={vehicle.status}/></div><div className="mt-3 grid grid-cols-2 gap-2 text-[10px]"><Detail label="Price" value={money(vehicle.priceUsd)}/><Detail label="Stock country" value={vehicle.stockCountry}/><Detail label="Seller" value={vehicle.sellerType}/><Detail label="PM Points" value={`${vehicle.pmPoints} pts`}/></div></div><section className="rounded-xl border border-slate-200 p-3"><h3 className="text-xs font-bold text-slate-800">CIF quote calculator</h3><p className="mt-1 text-[10px] text-slate-500">CIF and total values are recorded on each buyer quote.</p>{orders.length ? orders.map((order) => <div key={order.id} className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px]"><span>{order.destinationPort} · order #{order.id}</span><span className="font-mono font-semibold">CIF {money(order.cifUsd)}</span></div>) : <p className="mt-2 text-[10px] text-slate-400">No CIF quote stored for this vehicle.</p>}<button onClick={onCreateQuote} className="mt-3 text-[10px] font-semibold text-orange-700">Create persisted quote <ArrowRight className="ml-1 inline" size={11}/></button></section><section className="rounded-xl border border-slate-200 p-3"><div className="flex items-center justify-between"><h3 className="text-xs font-bold text-slate-800">Payment status</h3><Status value={orders.some((order) => order.status === "Payment Verified") ? "Verified" : orders.length ? orders[0].status : "No order"}/></div><p className="mt-2 text-[10px] text-slate-500">Payment status is maintained in the Payments workspace.</p></section><section className="rounded-xl border border-slate-200 p-3"><div className="mb-3 flex items-center justify-between"><div><h3 className="text-xs font-bold text-slate-800">Car Arrival Progress</h3><p className="mt-0.5 text-[9px] text-slate-400">CAP milestone stored in PostgreSQL</p></div><Ship size={14} className="text-slate-400"/></div>{shipment ? <><div className="mb-2 flex justify-between text-[10px]"><span className="font-semibold text-slate-700">{shipment.currentStage}</span><span className="text-slate-400">{localDateTime(shipment.stageUpdatedAt)}</span></div><div className="ml-1.5 border-l border-slate-200 pl-4">{CAP_STAGES.map((stage) => { const done = CAP_STAGES.indexOf(stage) < CAP_STAGES.indexOf(shipment.currentStage); const current = stage === shipment.currentStage; return <div key={stage} className="relative pb-3 last:pb-0"><span className={`absolute -left-[21px] top-0.5 h-3 w-3 rounded-full ring-2 ring-white ${done ? "bg-emerald-500" : current ? "bg-orange-500" : "bg-slate-200"}`}/><p className={`text-[10px] ${done || current ? "font-semibold text-slate-700" : "text-slate-400"}`}>{stage}</p></div>;})}</div><p className="mt-2 text-[10px] text-slate-500">Vessel: {shipment.vesselName || "Not assigned"} · B/L: {shipment.bolNumber || "Not assigned"}</p></> : <p className="text-[10px] text-slate-400">No CAP shipment saved for this vehicle.</p>}</section></div><div className="border-t border-slate-200 p-4"><button onClick={onCreateQuote} className="w-full rounded-lg bg-orange-600 px-3 py-2.5 text-xs font-semibold text-white">Create buyer quote</button></div></aside></>;
}
function Detail({ label, value }: { label: string; value: string }) { return <div className="rounded-lg bg-slate-50 p-2"><p className="text-[8px] font-semibold uppercase text-slate-400">{label}</p><p className="mt-1 text-[10px] font-semibold text-slate-700">{value}</p></div>; }

function RecordDialog({ kind, editing, vehicles, orders, busy, error, onClose, onSave }: {
  kind: DialogKind;
  editing: ExportVehicle | Promotion | null;
  vehicles: ExportVehicle[];
  orders: QuoteOrder[];
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: (values: FormValues, photoFiles: File[]) => Promise<void>;
}) {
  const vehicle = editing && "refNo" in editing ? editing : null;
  const promotion = editing && "promoType" in editing ? editing : null;
  const defaultValues: FormValues = kind === "vehicle"
    ? {
        refNo: vehicle?.refNo ?? "", vinChassis: vehicle?.vinChassis ?? "", make: vehicle?.make ?? "", model: vehicle?.model ?? "",
        year: vehicle?.year ?? new Date().getFullYear(), bodyType: vehicle?.bodyType ?? "", steering: vehicle?.steering ?? "",
        mileageKm: vehicle?.mileageKm ?? 0, engineCc: vehicle?.engineCc ?? "", transmission: vehicle?.transmission ?? "", fuelType: vehicle?.fuelType ?? "", isFeatured: vehicle?.isFeatured ?? false,
        stockCountry: vehicle?.stockCountry ?? "Japan", sellerType: vehicle?.sellerType ?? "PM Stock", priceUsd: vehicle?.priceUsd ?? "",
        discountPct: vehicle?.discountPct ?? "0", pmPoints: vehicle?.pmPoints ?? "0", status: vehicle?.status ?? "Available",
        photoUrls: vehicle?.photoUrls?.join("\n") ?? "",
      }
    : kind === "order"
      ? { vehicleId: vehicles[0]?.id ?? "", buyerName: "", buyerEmail: "", destinationPort: "Mombasa, Kenya", cifUsd: "", totalUsd: "", status: "Quote" }
      : kind === "payment"
        ? { quoteOrderId: orders[0]?.id ?? "", method: "Bank Transfer", referenceCode: "", amountUsd: orders[0]?.totalUsd ?? "" }
        : kind === "shipment"
          ? { quoteOrderId: orders.find((order) => order.status === "Confirmed")?.id ?? orders[0]?.id ?? "", vesselName: "", bolNumber: "", currentStage: "Order Confirmed", notes: "" }
          : {
              title: promotion?.title ?? "", promoType: promotion?.promoType ?? "PM Points Campaign", pointsOrPct: promotion?.pointsOrPct ?? "40",
              startsAt: promotion?.startsAt ? new Date(promotion.startsAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
              endsAt: promotion?.endsAt ? new Date(promotion.endsAt).toISOString().slice(0, 16) : "", isActive: promotion?.isActive ?? true,
            };
  const [values, setValues] = useState<FormValues>(defaultValues);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState("");
  const retainedPhotoUrls = String(values.photoUrls ?? "").split("\n").map((url) => url.trim()).filter(Boolean);

  useEffect(() => {
    const previews = photoFiles.map((file) => URL.createObjectURL(file));
    setPhotoPreviews(previews);
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [photoFiles]);

  const set = (key: string, value: string | number | boolean) => setValues((current) => ({ ...current, [key]: value }));
  const handlePhotoSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!chosen.length) return;
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (chosen.some((file) => !allowed.has(file.type))) {
      setPhotoError("Choose JPEG, PNG, or WebP image files.");
      return;
    }
    if (chosen.some((file) => file.size <= 0 || file.size > 5 * 1024 * 1024)) {
      setPhotoError("Each image must be no larger than 5 MB.");
      return;
    }
    const combined = [...photoFiles, ...chosen];
    if (combined.length > 10) {
      setPhotoError("Upload no more than 10 new images at a time.");
      return;
    }
    if (retainedPhotoUrls.length + combined.length > 20) {
      setPhotoError("A vehicle can have no more than 20 photos.");
      return;
    }
    setPhotoError("");
    setPhotoFiles(combined);
  };

  const field = (key: string, label: string, options?: string[]) => (
    <label key={key} className="space-y-1 text-[10px] font-semibold text-slate-600">
      <span>{label}</span>
      {options
        ? <select value={String(values[key] ?? "")} onChange={(event) => set(key, event.target.value)} className={baseInput}>{options.map((option) => <option key={option}>{option}</option>)}</select>
        : <input required={!['vinChassis', 'bodyType', 'steering', 'engineCc', 'transmission', 'fuelType', 'endsAt'].includes(key)} type={key === "year" || key === "pmPoints" || key === "discountPct" || key === "mileageKm" || key === "engineCc" || key === "pointsOrPct" ? "number" : ["priceUsd", "cifUsd", "totalUsd", "amountUsd"].includes(key) ? "number" : ["startsAt", "endsAt"].includes(key) ? "datetime-local" : "text"} min={key === "discountPct" ? 0 : undefined} max={key === "discountPct" ? 100 : undefined} step={key.includes("Usd") || key === "priceUsd" || key === "pointsOrPct" ? "0.01" : "1"} value={String(values[key] ?? "")} onChange={(event) => set(key, event.target.value)} className={baseInput} />}
    </label>
  );

  const title = { vehicle: vehicle ? "Edit vehicle record" : "Add vehicle", order: "Create quote / order", payment: "Record payment", shipment: "Create CAP shipment", promotion: promotion ? "Edit promotion" : "Create promotion" }[kind];
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/35 p-3">
      <form onSubmit={(event) => { event.preventDefault(); void onSave(values, photoFiles); }} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4"><div><h2 className="text-sm font-bold text-slate-900">{title}</h2><p className="mt-1 text-[10px] text-slate-500">Changes are written directly to PostgreSQL.</p></div><button type="button" onClick={onClose} className="text-xs text-slate-500">Close</button></div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          {error && <div className="sm:col-span-2"><ErrorBanner message={error} /></div>}
          {kind === "vehicle" && <>
            {field("refNo", "Reference number")}{field("vinChassis", "VIN / chassis")}{field("make", "Make")}{field("model", "Model")}{field("year", "Year")}{field("bodyType", "Body type")}{field("steering", "Steering", ["Right", "Left"])}{field("stockCountry", "Stock country")}{field("sellerType", "Seller type", ["PM Stock", "3rd Party Seller", "Prime Seller"])}{field("mileageKm", "Mileage (km)")}{field("engineCc", "Engine (cc)")}{field("transmission", "Transmission")}{field("fuelType", "Fuel type")}{field("priceUsd", "Price USD")}{field("discountPct", "Discount %")}{field("pmPoints", "PM points")}{field("status", "Status", STATUSES)}<label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600"><input type="checkbox" checked={Boolean(values.isFeatured)} onChange={(event) => set("isFeatured", event.target.checked)} />Feature on storefront</label>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="export-vehicle-photos" className="block text-[10px] font-semibold text-slate-600">Vehicle photos <span className="font-normal text-slate-400">Choose files from your device; they will be uploaded to Cloudinary.</span></label>
              <input id="export-vehicle-photos" type="file" multiple accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handlePhotoSelection} disabled={busy} className="block w-full rounded-lg border border-slate-200 p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-orange-50 file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-orange-700" />
              <p className="text-[10px] text-slate-500">JPEG, PNG, or WebP; up to 5 MB each; 20 saved photos per vehicle.</p>
              {photoError && <p role="alert" className="text-[10px] text-rose-700">{photoError}</p>}
              {photoFiles.length > 0 && <p className="text-[10px] font-medium text-orange-700">{photoFiles.length} new photo{photoFiles.length === 1 ? "" : "s"} will upload when you save.</p>}
              {(retainedPhotoUrls.length > 0 || photoFiles.length > 0) && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {retainedPhotoUrls.map((url, index) => <div key={`${url}-${index}`} className="relative overflow-hidden rounded-lg border border-slate-200"><img src={url} alt={`Saved vehicle photo ${index + 1}`} className="h-24 w-full object-cover" /><button type="button" aria-label={`Remove saved photo ${index + 1}`} onClick={() => set("photoUrls", retainedPhotoUrls.filter((_, itemIndex) => itemIndex !== index).join("\n"))} className="absolute right-1 top-1 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-rose-700 shadow">Remove</button><span className="block truncate px-2 py-1 text-[9px] text-slate-500">Saved photo</span></div>)}
                {photoFiles.map((file, index) => <div key={`${file.name}-${file.lastModified}-${index}`} className="relative overflow-hidden rounded-lg border border-orange-200"><img src={photoPreviews[index]} alt={`New vehicle photo ${index + 1}`} className="h-24 w-full object-cover" /><button type="button" aria-label={`Remove selected photo ${index + 1}`} onClick={() => setPhotoFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-1 top-1 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-rose-700 shadow">Remove</button><span className="block truncate px-2 py-1 text-[9px] text-slate-500">{file.name}</span></div>)}
              </div>}
            </div>
          </>}
          {kind === "order" && <>{field("vehicleId", "Vehicle", vehicles.map((item) => `${item.id} · ${item.refNo} · ${item.make} ${item.model}`))}<label className="space-y-1 text-[10px] font-semibold text-slate-600"><span>Vehicle record</span><select value={String(values.vehicleId)} onChange={(event) => set("vehicleId", event.target.value)} className={baseInput}>{vehicles.map((item) => <option key={item.id} value={item.id}>{item.refNo} · {item.year} {item.make} {item.model} · {item.status}</option>)}</select></label>{field("buyerName", "Buyer name")}{field("buyerEmail", "Buyer email")}{field("destinationPort", "Destination port")}{field("cifUsd", "CIF USD")}{field("totalUsd", "Total USD")}{field("status", "Initial status", ["Quote", "Confirmed"])}</>}
          {kind === "payment" && <><label className="space-y-1 text-[10px] font-semibold text-slate-600 sm:col-span-2"><span>Quote / order</span><select value={String(values.quoteOrderId)} onChange={(event) => { const order = orders.find((item) => item.id === event.target.value); set("quoteOrderId", event.target.value); if (order) set("amountUsd", order.totalUsd); }} className={baseInput}>{orders.map((order) => <option key={order.id} value={order.id}>#{order.id} · {order.refNo} · {order.buyerName} · {money(order.totalUsd)}</option>)}</select></label>{field("method", "Payment method", ["Bank Transfer", "Card", "PayPal"])}{field("referenceCode", "Reference code")}{field("amountUsd", "Amount USD")}</>}
          {kind === "shipment" && <><label className="space-y-1 text-[10px] font-semibold text-slate-600 sm:col-span-2"><span>Confirmed order</span><select value={String(values.quoteOrderId)} onChange={(event) => set("quoteOrderId", event.target.value)} className={baseInput}>{orders.map((order) => <option key={order.id} value={order.id}>#{order.id} · {order.refNo} · {order.buyerName} · {order.status}</option>)}</select></label>{field("vesselName", "Vessel name")}{field("bolNumber", "Bill of lading")}{field("currentStage", "CAP milestone", CAP_STAGES)}<label className="space-y-1 text-[10px] font-semibold text-slate-600 sm:col-span-2"><span>Notes</span><textarea value={String(values.notes)} onChange={(event) => set("notes", event.target.value)} className="min-h-16 w-full rounded-lg border border-slate-200 p-2 text-xs outline-none focus:border-orange-400" /></label></>}
          {kind === "promotion" && <>{field("title", "Campaign title")}{field("promoType", "Campaign type", ["Discount", "PM Points Campaign", "Clearance"])}{field("pointsOrPct", "Points / discount amount")}{field("startsAt", "Starts at")}{field("endsAt", "Ends at (optional)")}<label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={Boolean(values.isActive)} onChange={(event) => set("isActive", event.target.checked)} />Active campaign</label></>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3"><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">Cancel</button><button disabled={busy} type="submit" className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save to PostgreSQL"}</button></div>
      </form>
    </div>
  );
}
