import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, CheckCircle2, Clock3, Globe2, ShieldCheck, Ship, Truck } from "lucide-react";
import { CURRENCIES, CURRENCY_LABELS, type Currency } from "../currency/exchangeRates";
import { useCurrency } from "../currency/CurrencyContext";
import { useAuth } from "../auth/hooks";
import { ProfileAccountLink } from "../auth/components/ProfileAccountLink";
import { AdminDashboardLink } from "../auth/components/AdminDashboardLink";
import { LogoutButton } from "../auth/components/LogoutButton";
import { storefrontApi, type StorefrontVehicle } from "./api";

const destinations: Record<string, string[]> = {
  Kenya: ["Mombasa"], Tanzania: ["Dar es Salaam", "Zanzibar"], Uganda: ["Mombasa · onward to Kampala", "Dar es Salaam · onward to Kampala"],
  Rwanda: ["Dar es Salaam · onward to Kigali", "Mombasa · onward to Kigali"], Burundi: ["Dar es Salaam · onward to Bujumbura"],
  Zambia: ["Dar es Salaam", "Durban"], Malawi: ["Dar es Salaam", "Beira"], "South Sudan": ["Mombasa · onward to Juba"],
};

function formatPrice(vehicle: StorefrontVehicle, currency: Currency, rates: Partial<Record<Currency, number>> | undefined) {
  const usd = Number(vehicle.priceUsd) * (1 - Number(vehicle.discountPct) / 100);
  if (currency === "USD") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd);
  const usdRate = rates?.USD;
  const destinationRate = currency === "UGX" ? 1 : rates?.[currency];
  if (!usdRate || !destinationRate) return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd);
  return new Intl.NumberFormat(currency === "UGX" ? "en-UG" : "en", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 0 }).format(usd * destinationRate / usdRate);
}

export function StorefrontVehiclePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isAuthReady, user } = useAuth();
  const { currency, setCurrency, snapshot, activate } = useCurrency();
  const [vehicle, setVehicle] = useState<StorefrontVehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [requestType, setRequestType] = useState<"Quote" | "Buy Now">("Quote");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [destinationCountry, setDestinationCountry] = useState("Kenya");
  const [destinationPort, setDestinationPort] = useState("Mombasa");
  const [shippingMethod, setShippingMethod] = useState<"RORO" | "Container">("RORO");
  const [sending, setSending] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => activate(true), [activate]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    void storefrontApi.vehicle(id).then((response) => { if (active) { setVehicle(response.record); try { let key = window.localStorage.getItem("panda-storefront-client-key"); if (!key) { key = window.crypto.randomUUID(); window.localStorage.setItem("panda-storefront-client-key", key); } void storefrontApi.recordViewed(key, response.record.id); } catch { /* Recently viewed is optional when browser storage is unavailable. */ } } })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : "Vehicle details could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!vehicle) return;
    setSending(true); setFormError(""); setConfirmation("");
    try {
      const response = await storefrontApi.inquire({ vehicleId: vehicle.id, requestType, buyerName, buyerEmail, buyerPhone, destinationCountry, destinationPort, shippingMethod });
      setConfirmation(`${response.message} Reference #${response.record.id}.`);
      setBuyerName(""); setBuyerEmail(""); setBuyerPhone("");
    } catch (submitError) { setFormError(submitError instanceof Error ? submitError.message : "Your request could not be sent."); }
    finally { setSending(false); }
  };

  const ports = destinations[destinationCountry] ?? ["Mombasa", "Dar es Salaam"];
  return (
    <div className="min-h-screen bg-[#0b0c0e] text-white">
      <header className="border-b border-white/10 bg-black px-4 py-3 sm:px-6"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4"><Link to="/" className="text-sm font-black tracking-[0.16em]">PANDA <span className="text-[#d4af37]">MOTORS</span></Link><div className="flex items-center gap-4"><label className="flex items-center gap-1.5 text-[10px] text-white/60"><Globe2 size={13} /><select aria-label="Display currency" value={currency} onChange={(event) => setCurrency(event.target.value as Currency)} className="bg-transparent text-[10px] text-white outline-none">{CURRENCIES.map((code) => <option key={code} value={code} className="bg-[#151619]">{code} · {CURRENCY_LABELS[code]}</option>)}</select></label>{!isAuthReady ? <span aria-label="Loading account" className="h-4 w-16 animate-pulse rounded bg-white/10" /> : isAuthenticated ? <><AdminDashboardLink className="text-[10px] text-white/75" /><ProfileAccountLink name={user?.name} className="text-[10px] text-white/75" /><LogoutButton className="text-[10px] text-white/75" /></> : <Link to="/login" className="text-[10px] font-bold text-white/60 hover:text-white">SIGN IN</Link>}</div></div></header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <button onClick={() => navigate(-1)} className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-white/55 hover:text-[#e5c65a]"><ArrowLeft size={14} />Back to inventory</button>
        {loading && <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]"><div className="aspect-4/3 animate-pulse rounded-2xl bg-white/5" /><div className="h-96 animate-pulse rounded-2xl bg-white/5" /></div>}
        {!loading && !vehicle && <div role="alert" className="rounded-2xl border border-white/10 bg-[#151619] p-8 text-center"><h1 className="text-xl font-bold">Vehicle unavailable</h1><p className="mt-2 text-sm text-white/50">{error || "This vehicle is no longer available."}</p><Link to="/" className="mt-5 inline-flex rounded-lg bg-[#d4af37] px-4 py-2.5 text-xs font-bold text-black">Browse available stock</Link></div>}
        {!loading && vehicle && <>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">AVAILABLE FOR EXPORT · REF {vehicle.refNo}</p><h1 className="mt-2 text-2xl font-black sm:text-4xl">{vehicle.year} {vehicle.make} {vehicle.model}</h1><p className="mt-2 text-xs text-white/45">Stocked in {vehicle.stockCountry} · {vehicle.sellerType}</p></div>{Number(vehicle.discountPct) > 0 && <span className="rounded-full bg-[#d4af37] px-3 py-1.5 text-xs font-extrabold text-black">{vehicle.discountPct}% OFF</span>}</div>
          <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4"><div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151619]">{vehicle.photoUrls.length ? <img src={vehicle.photoUrls[selectedPhoto] ?? vehicle.photoUrls[0]} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} className="aspect-4/3 w-full object-cover" /> : <div className="grid aspect-4/3 place-items-center text-white/20"><Truck size={56} /></div>}</div>{vehicle.photoUrls.length > 1 && <div className="flex gap-2 overflow-x-auto">{vehicle.photoUrls.map((url, index) => <button key={`${url}-${index}`} onClick={() => setSelectedPhoto(index)} aria-label={`Show vehicle photo ${index + 1}`} aria-pressed={selectedPhoto === index} className={`h-20 w-28 shrink-0 overflow-hidden rounded-lg border ${selectedPhoto === index ? "border-[#d4af37]" : "border-white/10"}`}><img src={url} alt="" className="h-full w-full object-cover" /></button>)}</div>}
              <section className="rounded-2xl border border-white/10 bg-[#151619] p-5"><h2 className="text-sm font-bold">Vehicle specifications</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{[{ title: "Mileage", value: `${Number(vehicle.mileageKm).toLocaleString()} km` }, { title: "Engine", value: vehicle.engineCc ? `${Number(vehicle.engineCc).toLocaleString()} cc` : "Ask us" }, { title: "Transmission", value: vehicle.transmission || "Ask us" }, { title: "Fuel", value: vehicle.fuelType || "Ask us" }, { title: "Body type", value: vehicle.bodyType || "Ask us" }, { title: "Stock country", value: vehicle.stockCountry }].map((item) => <div key={item.title} className="rounded-xl bg-black/25 p-3"><p className="text-[9px] font-bold uppercase tracking-widest text-white/40">{item.title}</p><p className="mt-1 text-xs font-semibold text-white/85">{item.value}</p></div>)}</div></section>
              <div className="grid gap-3 sm:grid-cols-3">{[{ icon: ShieldCheck, text: "Inspection support" }, { icon: Ship, text: "Export assistance" }, { icon: BadgeCheck, text: "Buyer support" }].map(({ icon: Icon, text }) => <div key={text} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-3 text-[10px] font-semibold text-white/60"><Icon size={15} className="text-[#d4af37]" />{text}</div>)}</div>
            </div>

            <aside className="rounded-2xl border border-white/10 bg-[#151619] p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">EXPORT PRICE</p><p className="mt-1 text-3xl font-black text-[#e5c65a]">{formatPrice(vehicle, currency, snapshot?.rates)}</p>{Number(vehicle.discountPct) > 0 && <p className="mt-1 text-xs text-white/40">Was {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(vehicle.priceUsd))} · PM Points reward {vehicle.pmPoints}</p>}
              <div className="my-5 rounded-xl border border-[#d4af37]/20 bg-[#d4af37]/5 p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-[#e5c65a]">C&F price to your port</p><p className="mt-1 text-xs text-white/65">Request a destination quote and our team will confirm the shipping cost.</p></div>
              <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
                <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setRequestType("Quote")} className={`rounded-lg border px-3 py-2.5 text-xs font-bold ${requestType === "Quote" ? "border-[#d4af37] bg-[#d4af37]/10 text-[#e5c65a]" : "border-white/10 text-white/55"}`}>Price quote</button><button type="button" onClick={() => setRequestType("Buy Now")} className={`rounded-lg border px-3 py-2.5 text-xs font-bold ${requestType === "Buy Now" ? "border-[#d4af37] bg-[#d4af37]/10 text-[#e5c65a]" : "border-white/10 text-white/55"}`}>Buy now</button></div>
                <div className="grid grid-cols-2 gap-2"><label className="col-span-2"><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/45">Your name</span><input required maxLength={180} value={buyerName} onChange={(event) => setBuyerName(event.target.value)} className="h-10 w-full rounded-lg border border-white/10 bg-black/25 px-3 text-xs outline-none focus:border-[#d4af37]/60" /></label><label><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/45">Email</span><input required type="email" maxLength={254} value={buyerEmail} onChange={(event) => setBuyerEmail(event.target.value)} className="h-10 w-full rounded-lg border border-white/10 bg-black/25 px-3 text-xs outline-none focus:border-[#d4af37]/60" /></label><label><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/45">Phone / WhatsApp</span><input required type="tel" maxLength={40} value={buyerPhone} onChange={(event) => setBuyerPhone(event.target.value)} className="h-10 w-full rounded-lg border border-white/10 bg-black/25 px-3 text-xs outline-none focus:border-[#d4af37]/60" /></label>
                  <label><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/45">Destination country</span><select value={destinationCountry} onChange={(event) => { setDestinationCountry(event.target.value); setDestinationPort((destinations[event.target.value] ?? ["Mombasa"])[0]); }} className="h-10 w-full rounded-lg border border-white/10 bg-[#0b0c0e] px-2 text-xs outline-none focus:border-[#d4af37]/60">{Object.keys(destinations).map((country) => <option key={country} value={country}>{country}</option>)}</select></label><label><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/45">Destination port</span><select value={destinationPort} onChange={(event) => setDestinationPort(event.target.value)} className="h-10 w-full rounded-lg border border-white/10 bg-[#0b0c0e] px-2 text-xs outline-none focus:border-[#d4af37]/60">{(destinations[destinationCountry] ?? ["Mombasa"]).map((port) => <option key={port}>{port}</option>)}</select></label>
                </div>
                <fieldset><legend className="mb-1 text-[9px] font-bold uppercase tracking-wider text-white/45">Shipping method</legend><div className="grid grid-cols-2 gap-2">{["RORO", "Container"].map((method) => <button key={method} type="button" aria-pressed={shippingMethod === method} onClick={() => setShippingMethod(method as "RORO" | "Container")} className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold ${shippingMethod === method ? "border-[#d4af37]/60 bg-[#d4af37]/10 text-[#e5c65a]" : "border-white/10 text-white/55"}`}><Ship size={14} />{method}</button>)}</div></fieldset>
                {formError && <p role="alert" className="rounded-lg bg-rose-500/10 p-3 text-[11px] text-rose-200">{formError}</p>}{confirmation && <div role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-[11px] text-emerald-200"><CheckCircle2 size={14} className="mr-1 inline" />{confirmation}</div>}
                <button type="submit" disabled={sending} className="h-12 w-full rounded-lg bg-[#d4af37] text-xs font-extrabold tracking-widest text-black hover:bg-[#e5c65a] disabled:opacity-60">{sending ? "SENDING REQUEST…" : requestType === "Quote" ? "REQUEST PRICE QUOTE" : "SEND BUY NOW INQUIRY"}</button>
                <p className="text-center text-[9px] leading-4 text-white/35">Your details are shared with Panda Motors to respond to this vehicle inquiry.</p>
              </form>
            </aside>
          </div>
        </>}
      </main>
      <footer className="mt-12 border-t border-white/10 bg-black px-4 py-7 text-center text-[10px] text-white/40"><Link to="/" className="font-bold tracking-widest text-white">PANDA <span className="text-[#d4af37]">MOTORS</span></Link><p className="mt-2">Global exports · Kampala, Uganda · <Clock3 className="mx-1 inline" size={11} />Vehicle details may change as stock is updated.</p><Link to="/" className="mt-3 inline-block text-[#e5c65a]">Browse more stock</Link></footer>
    </div>
  );
}
