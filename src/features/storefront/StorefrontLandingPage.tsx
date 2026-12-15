import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, BadgePercent, CarFront, Clock3, Cog, Fuel, Gauge, Globe2, Heart, Menu, Search, ShieldCheck, Ship, Star, Truck, X } from "lucide-react";
import { CURRENCIES, CURRENCY_LABELS, type Currency } from "../currency/exchangeRates";
import { useCurrency } from "../currency/CurrencyContext";
import { CURRENCY_PREFERENCE_KEY } from "../currency/exchangeRates";
import { useAuth } from "../auth/hooks";
import { ProfileAccountLink } from "../auth/components/ProfileAccountLink";
import { AdminDashboardLink } from "../auth/components/AdminDashboardLink";
import { LogoutButton } from "../auth/components/LogoutButton";
import { storefrontApi, type StorefrontOverview, type StorefrontSearch, type StorefrontVehicle } from "./api";

const dark = "#0b0c0e";
const emptySearch: StorefrontSearch = { query: "", make: "", bodyType: "", yearFrom: "", yearTo: "", priceFrom: "", priceTo: "", discountMin: "", stockCountry: "" };
function getClientKey() {
  const storageKey = "panda-storefront-client-key";
  try { const existing = window.localStorage.getItem(storageKey); if (existing) return existing; const created = window.crypto.randomUUID(); window.localStorage.setItem(storageKey, created); return created; }
  catch { return "00000000-0000-4000-8000-000000000001"; }
}

function useJapanTime() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date()));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);
  return time;
}

function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => { void storefrontApi.favorites(getClientKey()).then(({ ids }) => setFavorites(ids)).catch(() => setFavorites([])); }, []);
  const toggle = (id: string) => {
    const favorite = !favorites.includes(id);
    setFavorites((current) => favorite ? [...current, id] : current.filter((value) => value !== id));
    void storefrontApi.setFavorite(getClientKey(), id, favorite).catch(() => storefrontApi.favorites(getClientKey()).then(({ ids }) => setFavorites(ids)).catch(() => undefined));
  };
  return { favorites, toggle };
}

function displayPrice(amountValue: string | number, currency: Currency, fxRates: Partial<Record<Currency, number>> | undefined) {
  const usd = Number(amountValue);
  if (!Number.isFinite(usd) || usd <= 0) return "Price on request";
  const usdRate = fxRates?.USD;
  const displayRate = currency === "UGX" ? 1 : fxRates?.[currency];
  if (currency === "USD") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd);
  if (!usdRate || !displayRate) return `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd)} · ${currency}`;
  return new Intl.NumberFormat(currency === "UGX" ? "en-UG" : "en", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 0 }).format(usd * displayRate / usdRate);
}

function VehicleCard({ vehicle, currency, rates, favorite, onFavorite }: { vehicle: StorefrontVehicle; currency: Currency; rates?: Partial<Record<Currency, number>>; favorite: boolean; onFavorite: () => void }) {
  const price = Number(vehicle.priceUsd);
  const discount = Number(vehicle.discountPct);
  const display = displayPrice(price * (1 - discount / 100), currency, rates);
  return (
    <article className="group overflow-hidden rounded-2xl border border-white/10 bg-[#151619] transition hover:-translate-y-1 hover:border-[#d4af37]/50 hover:shadow-2xl hover:shadow-black/30">
      <div className="relative aspect-16/10 overflow-hidden bg-[#202125]">
        {vehicle.photoUrls[0] ? <img src={vehicle.photoUrls[0]} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="grid h-full place-items-center text-white/20"><CarFront size={52} strokeWidth={1} /></div>}
        <span className="absolute left-3 top-3 rounded-full bg-black/75 px-3 py-1 text-[10px] font-bold tracking-widest text-white">{vehicle.sellerType}</span>
        {discount > 0 && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#d4af37] px-2.5 py-1 text-[10px] font-bold text-black"><BadgePercent size={12} />{discount}% OFF</span>}
        <button type="button" aria-label={favorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={favorite} onClick={onFavorite} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white transition hover:bg-black"><Heart size={16} className={favorite ? "fill-rose-500 text-rose-500" : ""} /></button>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-white/40"><span>Ref. {vehicle.refNo}</span><span>{vehicle.stockCountry}</span></div>
        <h3 className="mt-2 min-h-12 text-base font-bold leading-6 text-white">{vehicle.year} {vehicle.make} {vehicle.model}</h3>
        <div className="mt-3 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-[10px] text-white/60">
          <span className="flex items-center gap-1"><Gauge size={13} className="text-[#d4af37]" />{Number(vehicle.mileageKm).toLocaleString()} km</span>
          <span className="flex items-center gap-1"><Cog size={13} className="text-[#d4af37]" />{vehicle.engineCc ? `${Number(vehicle.engineCc).toLocaleString()} cc` : "—"}</span>
          <span className="flex items-center gap-1"><Fuel size={13} className="text-[#d4af37]" />{vehicle.transmission || "—"}</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <div><p className="text-[9px] font-semibold uppercase tracking-widest text-white/40">{discount > 0 ? "Special price" : "Export price"}</p><p className="mt-1 text-xl font-extrabold text-[#e5c65a]">{display}</p>{discount > 0 && <p className="text-[10px] text-white/40 line-through">{displayPrice(price, currency, rates)}</p>}</div>
          {vehicle.pmPoints > 0 && <span className="rounded-lg bg-[#d4af37]/10 px-2 py-1 text-[10px] font-bold text-[#e5c65a]">{vehicle.pmPoints} PM pts</span>}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-[10px] text-white/50">C&F to Mombasa <span className="text-white">on request</span></span>
          <Link to={`/vehicles/${vehicle.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e5c65a] hover:text-white">View details <ArrowRight size={13} /></Link>
        </div>
      </div>
    </article>
  );
}

export function StorefrontLandingPage() {
  const japanTime = useJapanTime();
  const { isAuthenticated, isAuthReady, user } = useAuth();
  const { favorites, toggle } = useFavorites();
  const { currency, setCurrency, snapshot, activate } = useCurrency();
  const [overview, setOverview] = useState<StorefrontOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [filters, setFilters] = useState<StorefrontSearch>(emptySearch);
  const [results, setResults] = useState<StorefrontVehicle[] | null>(null);
  const [resultCount, setResultCount] = useState(0);
  const [favoritesView, setFavoritesView] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("");
  const [recentlyViewed, setRecentlyViewed] = useState<StorefrontVehicle[]>([]);

  const loadOverview = useCallback(async () => {
    try { setOverview(await storefrontApi.overview()); setOverviewError(""); }
    catch (error) { setOverviewError(error instanceof Error ? error.message : "Inventory could not be loaded."); }
  }, []);
  useEffect(() => {
    void loadOverview();
    const interval = window.setInterval(() => void loadOverview(), 60_000);
    return () => window.clearInterval(interval);
  }, [loadOverview]);
  useEffect(() => { activate(true); try { if (!window.localStorage.getItem(CURRENCY_PREFERENCE_KEY)) setCurrency("USD"); } catch { setCurrency("USD"); } }, [activate, setCurrency]);
  useEffect(() => { void storefrontApi.recentlyViewed(getClientKey()).then(({ records }) => setRecentlyViewed(records)).catch(() => setRecentlyViewed([])); }, []);

  const vehicles = results ?? overview?.featured ?? [];
  const featuredPromotion = overview?.promotions[0];
  const heroVehicle = overview?.featured.find((vehicle) => vehicle.photoUrls.length > 0) ?? overview?.featured[0];
  const years = useMemo(() => {
    const min = overview?.facets.minYear ?? new Date().getFullYear();
    const max = overview?.facets.maxYear ?? min;
    return Array.from({ length: Math.max(1, Math.min(40, max - min + 1)) }, (_, index) => max - index);
  }, [overview?.facets.maxYear, overview?.facets.minYear]);

  const runSearch = async (event?: FormEvent, quickFilters: StorefrontSearch = filters) => {
    event?.preventDefault();
    setSearching(true); setSearchError("");
    try {
      const response = await storefrontApi.search(quickFilters);
      setResults(response.records); setResultCount(response.resultCount); setFavoritesView(false);
      window.setTimeout(() => document.getElementById("inventory")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } catch (error) { setSearchError(error instanceof Error ? error.message : "Search could not be completed."); }
    finally { setSearching(false); }
  };

  const setFilter = (key: keyof StorefrontSearch, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const browseFilters = (next: StorefrontSearch) => {
    setFilters(next); setResults(null); setFavoritesView(false); void runSearch(undefined, next);
  };
  const browseBy = (key: keyof StorefrontSearch, value: string) => browseFilters({ ...emptySearch, [key]: value });
  const showFavorites = async () => {
    setSearching(true); setSearchError(""); setFavoritesView(true);
    try {
      const saved = await Promise.all(favorites.map((id) => storefrontApi.vehicle(id).then((response) => response.record).catch(() => null)));
      const records = saved.filter((record): record is StorefrontVehicle => record !== null);
      setResults(records); setResultCount(records.length);
      window.setTimeout(() => document.getElementById("inventory")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } catch { setSearchError("Saved vehicles could not be loaded."); }
    finally { setSearching(false); }
  };
  const handleNewsletter = async (event: FormEvent) => {
    event.preventDefault(); setNewsletterBusy(true); setNewsletterMessage("");
    try { const response = await storefrontApi.subscribe(newsletterEmail); setNewsletterMessage(response.message); setNewsletterEmail(""); }
    catch (error) { setNewsletterMessage(error instanceof Error ? error.message : "Subscription could not be saved."); }
    finally { setNewsletterBusy(false); }
  };

  const selectedCurrency = currency;
  const fxRates = snapshot?.rates;
  return (
    <div className="min-h-screen bg-[#0b0c0e] text-white" style={{ backgroundColor: dark }}>
      <div className="border-b border-white/10 bg-black px-4 py-2 text-[10px] text-white/60 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1"><span className="inline-flex items-center gap-1.5 text-emerald-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />LIVE STOCK</span><span>{overview ? `${overview.metrics.activeVehicles.toLocaleString()} vehicles available` : "Loading live stock…"}</span><span>{overview ? `${overview.metrics.addedToday.toLocaleString()} added today` : ""}</span><span className="inline-flex items-center gap-1"><Clock3 size={12} />Japan {japanTime || "--:--:--"} JST</span></div>
          <div className="flex items-center gap-3"><label className="flex items-center gap-1.5"><Globe2 size={12} /><select aria-label="Language" defaultValue="English" className="bg-transparent text-[10px] text-white outline-none"><option className="bg-[#151619]">English</option><option className="bg-[#151619]">Français</option><option className="bg-[#151619]">العربية</option></select></label><label className="flex items-center gap-1.5"><select aria-label="Display currency" value={selectedCurrency} onChange={(event) => setCurrency(event.target.value as Currency)} className="bg-transparent text-[10px] text-white outline-none">{CURRENCIES.map((code) => <option key={code} value={code} className="bg-[#151619]">{code} · {CURRENCY_LABELS[code]}</option>)}</select></label><label className="hidden items-center gap-1.5 sm:flex"><select aria-label="Destination country" defaultValue="Uganda" className="bg-transparent text-[10px] text-white outline-none">{["Uganda", "Kenya", "Tanzania", "Rwanda", "South Sudan"].map((country) => <option key={country} className="bg-[#151619]">{country}</option>)}</select></label>{!isAuthReady ? <span aria-label="Loading account" className="h-4 w-16 animate-pulse rounded bg-white/10" /> : isAuthenticated ? <><AdminDashboardLink className="text-[10px] text-white/75" /><ProfileAccountLink name={user?.name} className="text-[10px] text-white/75" /><LogoutButton className="text-[10px] text-white/75" /></> : <><Link to="/login" className="hover:text-white">Login</Link><Link to="/register" className="hidden hover:text-white sm:inline">Create Account</Link></>}<button type="button" onClick={() => void showFavorites()} className="inline-flex items-center gap-1 hover:text-white"><Heart size={12} />Favorites {favorites.length || ""}</button></div>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0c0e]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl border border-[#d4af37]/60 text-[#e5c65a]"><span className="text-xs font-black">PM</span></span><span className="text-base font-black tracking-[0.16em]">PANDA <span className="text-[#d4af37]">MOTORS</span><span className="mt-0.5 block text-[8px] font-semibold tracking-[0.28em] text-white/40">GLOBAL VEHICLE EXPORTS</span></span></Link>
          <nav className={`${mobileMenuOpen ? "absolute left-0 right-0 top-[70px] flex flex-col border-b border-white/10 bg-[#0b0c0e] p-4" : "hidden"} items-start gap-5 text-[10px] font-bold tracking-widest text-white/65 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0`}>
            <a href="#inventory" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#e5c65a]">USED CARS</a><a href="#parts" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#e5c65a]">AUTO PARTS</a><a href="#destinations" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#e5c65a]">LOCAL SERVICES</a><a href="#trust" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#e5c65a]">REVIEWS</a><a href="#faq" onClick={() => setMobileMenuOpen(false)} className="hover:text-[#e5c65a]">HELP</a>
            {isAuthReady && !isAuthenticated && <Link to="/register" className="rounded-full bg-[#d4af37] px-4 py-2.5 text-[10px] font-extrabold tracking-wider text-black hover:bg-[#e5c65a]">CREATE ACCOUNT</Link>}
          </nav>
          <button type="button" aria-label={mobileMenuOpen ? "Close menu" : "Open menu"} onClick={() => setMobileMenuOpen((value) => !value)} className="rounded-md border border-white/15 p-2 text-white md:hidden">{mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </header>

        {overview?.announcement && <div role="status" className="border-b border-[#d4af37]/20 bg-[#d4af37]/10 px-4 py-2.5 text-center text-xs text-[#f2dc89]"><span className="mr-2 font-bold uppercase tracking-widest">{overview.announcement.title}</span>{overview.announcement.message}</div>}
        <div className="border-b border-white/10 bg-[#18191b] px-4 py-2 text-center text-[10px] text-white/55">PANDA MOTORS shipping & inspection updates · View export notices and verified payment guidance in <a href="#trust" className="font-bold text-[#e5c65a]">Buyer Help</a></div>

      <main>
        {featuredPromotion && <div className="border-b border-[#d4af37]/25 bg-[#d4af37] px-4 py-2 text-center text-[11px] font-extrabold tracking-wide text-black">{featuredPromotion.title} · {featuredPromotion.promoType === "Discount" ? `${featuredPromotion.pointsOrPct}% OFF selected vehicles` : `${featuredPromotion.pointsOrPct} bonus points on eligible vehicles`}</div>}
        <section className="relative isolate overflow-hidden border-b border-white/5">
          <div className="absolute inset-0 -z-20 bg-black" />
          <img src="https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=2000&q=85" alt="Premium vehicle on the road" className="absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-45" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#08090b]/95 via-[#0b0c0e]/75 to-[#0b0c0e]/40" />
          <div className="mx-auto grid min-h-[550px] max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_0.72fr] lg:py-20">
            <div className="max-w-2xl">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5c65a]"><Globe2 size={13} /> JAPAN · KOREA · UK · UAE · THAILAND</p>
              <h1 className="max-w-2xl text-4xl font-black leading-[1.03] tracking-tight text-white sm:text-6xl">DRIVE THE<br /><span className="text-[#d4af37]">PEARL OF</span><br />AFRICA</h1>
              <p className="mt-5 max-w-xl text-sm leading-6 text-white/75 sm:text-base">Uganda’s premier destination for export vehicles. Shop inspected stock from trusted global hubs and ship to East Africa with PANDA MOTORS.</p>
              <div className="mt-6 flex flex-wrap gap-3"><a href="#inventory" className="inline-flex items-center rounded-lg bg-[#d4af37] px-5 py-3 text-[10px] font-extrabold tracking-widest text-black hover:bg-[#e5c65a]">EXPLORE STOCK <ArrowRight size={14} className="ml-2" /></a><a href="mailto:exports@pandamotors.ug?subject=Vehicle%20Quote" className="inline-flex items-center rounded-lg border border-[#d4af37]/70 px-5 py-3 text-[10px] font-extrabold tracking-widest text-[#e5c65a] hover:bg-[#d4af37]/10">GET A QUOTE</a></div>
              {featuredPromotion && <div className="mt-6 inline-flex max-w-full items-center gap-3 rounded-xl border border-[#d4af37]/30 bg-black/50 px-4 py-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#d4af37] text-black"><BadgePercent size={18} /></span><div className="min-w-0"><p className="truncate text-xs font-bold text-white">{featuredPromotion.title}</p><p className="mt-0.5 text-[10px] text-[#e5c65a]">{featuredPromotion.promoType === "Discount" ? `${featuredPromotion.pointsOrPct}% off selected vehicles` : `${featuredPromotion.pointsOrPct} ${featuredPromotion.promoType === "Clearance" ? "clearance offer" : "PM Points per eligible purchase"}`}</p></div></div>}
            </div>
            <form onSubmit={(event) => void runSearch(event)} className="rounded-2xl border border-[#f0ae25] bg-[#d98a14] p-4 text-black shadow-2xl shadow-black/40 sm:p-5">
              <div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-bold">Find your vehicle</h2><p className="mt-1 text-[10px] text-white/40">Search live export inventory</p></div><span className="rounded-md border border-emerald-500/25 bg-emerald-400/10 px-2 py-1 text-[9px] font-bold tracking-wider text-emerald-300">POSTGRES LIVE</span></div>
              <label className="mb-3 block"><span className="sr-only">Keyword or reference number</span><div className="flex h-11 items-center gap-2 rounded-lg border border-white/10 bg-black/35 px-3 focus-within:border-[#d4af37]/70"><Search size={16} className="text-[#d4af37]" /><input value={String(filters.query ?? "")} onChange={(event) => setFilter("query", event.target.value)} placeholder="Keyword or Ref No. e.g. CF737475" className="w-full bg-transparent text-xs text-white outline-none placeholder:text-white/35" /></div></label>
              <div className="mb-3 flex flex-wrap gap-3 text-[10px] font-semibold text-black/75">{["Special Offer", "Clearance", "Prime Seller"].map((deal) => <label key={deal} className="flex items-center gap-1.5"><input type="checkbox" checked={filters.deal === deal} onChange={(event) => setFilter("deal", event.target.checked ? deal : "")} />{deal === "Special Offer" ? "Today Special Offer" : deal}</label>)}</div>
              <div className="grid grid-cols-2 gap-2.5">
                <SelectField label="Make" value={String(filters.make ?? "")} onChange={(value) => setFilter("make", value)} options={overview?.facets.makes ?? []} placeholder="All makes" />
                <label className="min-w-0"><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-black/65">Model</span><input value={String(filters.model ?? "")} onChange={(event) => setFilter("model", event.target.value)} placeholder="Any model" className="h-10 w-full rounded-lg border border-black/10 bg-white px-2.5 text-[11px] outline-none" /></label>
                <SelectField label="Body type" value={String(filters.bodyType ?? "")} onChange={(value) => setFilter("bodyType", value)} options={overview?.facets.bodyTypes ?? []} placeholder="All types" />
                <SelectField label="Steering" value={String(filters.steering ?? "")} onChange={(value) => setFilter("steering", value)} options={["Right", "Left"]} optionLabels={["Right Hand Drive", "Left Hand Drive"]} placeholder="Any side" />
                <SelectField label="Year from" value={String(filters.yearFrom ?? "")} onChange={(value) => setFilter("yearFrom", value)} options={years.map(String)} placeholder="Any year" />
                <SelectField label="Stock country" value={String(filters.stockCountry ?? "")} onChange={(value) => setFilter("stockCountry", value)} options={overview?.facets.stockCountries ?? []} placeholder="All countries" />
                <SelectField label="Price from · USD" value={String(filters.priceFrom ?? "")} onChange={(value) => setFilter("priceFrom", value)} options={["5000", "10000", "15000", "25000", "40000"]} optionLabels={["$5,000", "$10,000", "$15,000", "$25,000", "$40,000"]} placeholder="No minimum" />
                <SelectField label="Price to · USD" value={String(filters.priceTo ?? "")} onChange={(value) => setFilter("priceTo", value)} options={["10000", "15000", "25000", "40000", "60000", "100000"]} optionLabels={["$10,000", "$15,000", "$25,000", "$40,000", "$60,000", "$100,000"]} placeholder="No maximum" />
              </div>
              {searchError && <p role="alert" className="mt-3 rounded-lg bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">{searchError}</p>}
              {resultCount > 0 && <p className="mt-3 text-center text-[10px] font-bold text-black/70">{resultCount.toLocaleString()} matching vehicle{resultCount === 1 ? "" : "s"} in live stock</p>}
              <button disabled={searching} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-black text-xs font-extrabold tracking-widest text-white transition hover:bg-[#252525] disabled:opacity-60"><Search size={15} />{searching ? "SEARCHING STOCK…" : "SEARCH FOR CARS"}</button>
              <button type="button" onClick={() => { setFilters(emptySearch); void runSearch(undefined, emptySearch); }} className="mt-3 w-full text-center text-[10px] font-semibold text-white/45 hover:text-[#e5c65a]">Reset all filters</button>
            </form>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-5 px-4 py-7 sm:px-6 lg:grid-cols-[250px_1fr]">
          <aside className="rounded-xl border border-white/10 bg-[#141518] p-4" aria-label="Browse vehicles">
            <h2 className="mb-3 text-xs font-extrabold uppercase tracking-widest text-[#e5c65a]">Browse vehicles</h2>
            <details open className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Shop by make</summary><div className="mt-2 grid gap-1">{(overview?.facets.makeCounts ?? []).slice(0, 12).map(({ label, count }) => <button key={label} onClick={() => browseBy("make", label)} className="flex justify-between text-left text-[10px] text-white/60 hover:text-[#e5c65a]"><span>{label}</span><span>{count.toLocaleString()}</span></button>)}</div></details>
            <details className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Shop by price</summary><div className="mt-2 grid grid-cols-2 gap-2">{[500,1000,1500,2000,2500,3000,3500,4000].map((amount, index) => <button key={amount} onClick={() => browseFilters({ ...emptySearch, ...(index === 0 ? { priceTo: String(amount) } : index === 7 ? { priceFrom: String(amount) } : { priceFrom: String(amount - 500), priceTo: String(amount) }) })} className="text-left text-[10px] text-white/60 hover:text-[#e5c65a]">{index === 0 ? "Under $500" : index === 7 ? "Over $4,000" : `$${(amount - 500).toLocaleString()}–$${amount.toLocaleString()}`}</button>)}</div></details>
            <details className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Shop by discount</summary><div className="mt-2 grid grid-cols-2 gap-2">{[70,50,30,1].map((discount) => <button key={discount} onClick={() => browseBy("discountMin", String(discount))} className="text-left text-[10px] text-white/60 hover:text-[#e5c65a]">{discount === 1 ? "1–30%" : `${discount}%+`} off</button>)}</div></details>
            <details className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Shop by type</summary><div className="mt-2 grid grid-cols-2 gap-2">{[...(overview?.facets.bodyTypes ?? []), "Pick up", "Mini Bus", "Machinery", "Forklift", "Tractor", "Motorcycle"].map((type) => <button key={type} onClick={() => browseBy("bodyType", type)} className="text-left text-[10px] text-white/60 hover:text-[#e5c65a]">{type}</button>)}</div></details>
            <details className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Other categories</summary><div className="mt-2 grid gap-2">{["Left Hand Drive", "Fuel Efficient Vehicles", "Hybrid", "Electric", "Diesel", "Manual", "Salvage Cars"].map((label) => <button key={label} onClick={() => browseFilters({ ...emptySearch, ...(label === "Left Hand Drive" ? { steering: "Left" } : { query: label }) })} className="text-left text-[10px] text-white/60 hover:text-[#e5c65a]">{label}</button>)}</div></details>
            <details className="border-t border-white/10 py-2"><summary className="cursor-pointer text-[11px] font-bold">Vehicles in stock by country</summary><div className="mt-2 grid gap-2">{(overview?.facets.countryCounts ?? []).map(({ label, count }) => <button key={label} onClick={() => browseBy("stockCountry", label)} className="flex justify-between text-left text-[10px] text-white/60 hover:text-[#e5c65a]"><span>{label}</span><span>{count.toLocaleString()}</span></button>)}</div></details>
            <a id="parts" href="mailto:exports@pandamotors.ug?subject=Auto%20Parts" className="mt-3 block rounded-lg bg-[#d4af37]/10 p-3 text-[10px] font-bold text-[#e5c65a]">Explore new & used auto parts →</a>
          </aside>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#d4af37]/25 bg-gradient-to-br from-[#211d12] to-[#141518] p-5"><p className="text-[9px] font-bold uppercase tracking-widest text-[#e5c65a]">RECOMMENDED FROM LIVE STOCK</p><h2 className="mt-1 text-lg font-extrabold">Recommended for you</h2><div className="mt-4 grid gap-2">{(overview?.featured ?? []).slice(0, 3).map((vehicle) => <Link key={vehicle.id} to={`/vehicles/${vehicle.id}`} className="flex items-center justify-between gap-3 border-t border-white/10 pt-2 text-[11px] hover:text-[#e5c65a]"><span><span className="mr-2 text-white/40">{vehicle.refNo}</span>{vehicle.year} {vehicle.make} {vehicle.model}</span><strong>${Number(vehicle.priceUsd).toLocaleString()}</strong></Link>)}{overview?.featured.length === 0 && <p className="text-xs text-white/50">No recommended vehicles are currently available.</p>}</div></div>
            <div className="grid grid-cols-2 gap-2">{overview?.promotions.slice(0, 4).map((promo) => <div key={promo.id} className="flex min-h-24 flex-col justify-between rounded-xl border border-white/10 bg-[#151619] p-3"><span className="text-[9px] font-bold uppercase tracking-wider text-[#e5c65a]">PANDA MOTORS OFFER</span><span className="text-xs font-bold">{promo.title}</span></div>)}</div>
          </div>
        </section>

        {recentlyViewed.length > 0 && <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6"><p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">YOUR BROWSING</p><h2 className="mb-4 mt-1 text-xl font-extrabold">Recently Checked</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{recentlyViewed.slice(0, 4).map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} currency={selectedCurrency} rates={fxRates} favorite={favorites.includes(vehicle.id)} onFavorite={() => toggle(vehicle.id)} />)}</div></section>}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="mb-5 flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">POINTS REWARDS</p><h2 className="mt-1 text-xl font-extrabold">Vehicles with Points Reward</h2></div><Link to="#inventory" className="text-[10px] font-bold text-[#e5c65a]">Browse stock →</Link></div>
          {overview?.featured.some((vehicle) => vehicle.pmPoints > 0) ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{overview.featured.filter((vehicle) => vehicle.pmPoints > 0).slice(0, 4).map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} currency={selectedCurrency} rates={fxRates} favorite={favorites.includes(vehicle.id)} onFavorite={() => toggle(vehicle.id)} />)}</div> : <p className="rounded-xl border border-white/10 p-5 text-xs text-white/45">No points reward vehicles are currently published.</p>}
          <div className="mt-8 grid gap-4 rounded-xl border border-white/10 bg-[#151619] p-5 md:grid-cols-3"><div><p className="text-[9px] font-bold uppercase tracking-widest text-[#e5c65a]">UGANDA SPOTLIGHT</p><h3 className="mt-1 font-bold">Top sellers for Uganda</h3><p className="mt-1 text-[10px] text-white/45">Explore available export stock from our live catalog.</p><button onClick={() => browseBy("stockCountry", "Japan")} className="mt-2 text-[10px] font-bold text-[#e5c65a]">Popular Japanese used cars →</button></div><div><h3 className="font-bold">Popular Left Hand Drive Models</h3><p className="mt-1 text-[10px] text-white/45">Browse verified listings by steering configuration.</p><button onClick={() => browseFilters({ ...emptySearch, steering: "Left" })} className="mt-2 text-[10px] font-bold text-[#e5c65a]">View left hand drive vehicles →</button></div><div><h3 className="font-bold">Best sellers by type</h3><div className="mt-2 flex flex-wrap gap-2">{(overview?.facets.typeCounts ?? []).slice(0, 8).map(({ label, count }) => <button key={label} onClick={() => browseBy("bodyType", label)} className="rounded-full bg-white/5 px-2.5 py-1 text-[9px] text-white/65">{label} · {count}</button>)}</div></div></div>
        </section>

        <section id="how-it-works" className="border-b border-white/10 bg-[#111214]">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
            {[{ icon: Search, label: "01 · ORDER", detail: "Buy Now or request a price quote" }, { icon: BadgeCheck, label: "02 · PAYMENT", detail: "Visa · Mastercard · Amex · PayPal · Bank" }, { icon: Ship, label: "03 · SHIPMENT", detail: "RORO or container shipping" }, { icon: Truck, label: "04 · DELIVERY", detail: "Delivered to your destination port" }].map(({ icon: Icon, label, detail }, index) => <div key={label} className="flex items-center gap-3 md:border-r md:border-white/10 md:px-5 first:md:pl-0 last:md:border-0"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#d4af37]/10 text-[#e5c65a]"><Icon size={17} /></span><div><p className="text-[10px] font-extrabold tracking-widest text-white">{label}</p><p className="mt-1 text-[10px] text-white/45">{detail}</p></div>{index < 3 && <ArrowRight className="ml-auto hidden text-white/20 md:block" size={14} />}</div>)}
          </div>
        </section>

        <section id="inventory" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4af37]">PANDA MOTORS · AVAILABLE STOCK</p><h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{favoritesView ? "Your favorites" : results ? "Search results" : "Featured vehicles"}</h2><p className="mt-2 text-xs text-white/45">{results ? `${resultCount} available ${favoritesView ? "favorite" : "match"}${resultCount === 1 ? "" : "es"}` : "Hand-picked from live inventory · Updated automatically"}</p></div>{isAuthenticated ? <ProfileAccountLink name={user?.name} className="text-xs text-[#e5c65a]" /> : <Link to="/register" className="inline-flex items-center gap-2 text-xs font-bold text-[#e5c65a] hover:text-white">Get buying support <ArrowRight size={14} /></Link>}</div>
          {!favoritesView && !results && <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Vehicle stock categories">{["New Arrivals", "Clearance", "Premium Class", "3rd Party Seller"].map((tab) => <button key={tab} role="tab" aria-selected={activeTab === tab} onClick={() => { setActiveTab(tab); void runSearch(undefined, { ...emptySearch, tab }); }} className={`rounded-full border px-4 py-2 text-[10px] font-bold ${activeTab === tab ? "border-[#d4af37] bg-[#d4af37] text-black" : "border-white/15 text-white/60 hover:text-white"}`}>{tab}</button>)}</div>}
          {!favoritesView && !results && <div className="mb-5 flex flex-wrap gap-2">{["All", "Japan", "Singapore", "UK", "UAE", "Thailand", "Korea", "China", "Taiwan", "Australia", "Belgium", "Philippines"].map((country) => <button key={country} onClick={() => browseFilters({ ...emptySearch, ...(country === "All" ? {} : { stockCountry: country }) })} className="rounded-full bg-white/5 px-3 py-1.5 text-[9px] font-semibold text-white/55 hover:bg-[#d4af37]/15 hover:text-[#e5c65a]">{country}</button>)}</div>}
          {overviewError && <div role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-xs text-rose-200">{overviewError}</div>}
          {searchError && results && <div role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-xs text-rose-200">{searchError}</div>}
          {!overview && !overviewError && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-[350px] animate-pulse rounded-2xl bg-white/5" />)}</div>}
          {overview && vehicles.length === 0 && <div className="rounded-2xl border border-white/10 bg-[#151619] p-10 text-center"><CarFront className="mx-auto text-[#d4af37]" /><h3 className="mt-3 font-bold">{favoritesView ? "No saved vehicles yet" : "No vehicles match these filters"}</h3><p className="mt-2 text-xs text-white/45">{favoritesView ? "Tap the heart on a vehicle to save it here." : "Try another make, year or stock country."}</p></div>}
          {vehicles.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{vehicles.slice(0, 8).map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} currency={selectedCurrency} rates={fxRates} favorite={favorites.includes(vehicle.id)} onFavorite={() => toggle(vehicle.id)} />)}</div>}
        </section>

        <section className="border-y border-white/10 bg-[#111214]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-16">
            <BrowseGroup title="Browse by make" items={overview?.facets.makes ?? []} onChoose={(value) => browseBy("make", value)} />
            <BrowseGroup title="Browse by body type" items={overview?.facets.bodyTypes ?? []} onChoose={(value) => browseBy("bodyType", value)} />
            <div id="destinations" className="scroll-mt-28"><BrowseGroup title="Stock hubs around the world" items={overview?.facets.stockCountries ?? []} onChoose={(value) => browseBy("stockCountry", value)} /></div>
            <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">YOUR DESTINATION</p><h2 className="mt-2 text-xl font-extrabold">Shipping across East Africa</h2><div className="mt-5 grid grid-cols-2 gap-2">{["Mombasa · Kenya", "Dar es Salaam · Tanzania", "Kampala · Uganda", "Kigali · Rwanda"].map((port) => <div key={port} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-white/75"><Globe2 size={14} className="text-[#d4af37]" />{port}</div>)}</div><p className="mt-7 text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">BROWSE PRICE & OFFER TIERS</p><div className="mt-3 flex flex-wrap gap-2">{[{ label: "Under $10,000", filters: { priceTo: "10000" } }, { label: "$10,000–$25,000", filters: { priceFrom: "10000", priceTo: "25000" } }, { label: "$25,000+", filters: { priceFrom: "25000" } }, { label: "10%+ off", filters: { discountMin: "10" } }, { label: "20%+ off", filters: { discountMin: "20" } }].map((tier) => <button key={tier.label} onClick={() => browseFilters({ ...emptySearch, ...tier.filters })} className="rounded-full border border-white/10 px-3 py-2 text-[10px] font-semibold text-white/65 hover:border-[#d4af37]/50 hover:text-[#e5c65a]">{tier.label}</button>)}</div></div>
          </div>
        </section>

        <section id="trust" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid gap-9 lg:grid-cols-[0.8fr_1.2fr]">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">BUY WITH CONFIDENCE</p><h2 className="mt-2 text-2xl font-extrabold">Your partner from auction to arrival.</h2><p className="mt-3 max-w-lg text-xs leading-6 text-white/50">A dedicated team helps you inspect, purchase and ship the right vehicle, with updates at every stage.</p><div className="mt-6 grid gap-3">{[{ icon: ShieldCheck, title: "Inspection support", text: "Know your vehicle before it ships." }, { icon: Ship, title: "Export coordination", text: "Clear steps from yard to destination port." }, { icon: BadgeCheck, title: "Buyer-first service", text: "A real team to help you through the process." }].map(({ icon: Icon, title, text }) => <div key={title} className="flex gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#d4af37]/10 text-[#e5c65a]"><Icon size={16} /></span><div><h3 className="text-xs font-bold">{title}</h3><p className="mt-1 text-[10px] text-white/45">{text}</p></div></div>)}</div></div>
            <div className="rounded-2xl border border-white/10 bg-[#151619] p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">FROM OUR BUYERS</p><h3 className="mt-1 text-lg font-extrabold">Customer stories & ratings</h3></div><BadgeCheck className="text-[#d4af37]" /></div>{overview?.testimonials.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{overview.testimonials.slice(0, 4).map((item) => <figure key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-4"><div className="flex gap-0.5 text-[#e5c65a]">{Array.from({ length: item.rating }, (_, index) => <Star key={index} size={12} fill="currentColor" />)}</div><blockquote className="mt-3 text-xs leading-5 text-white/75">“{item.quote}”</blockquote><figcaption className="mt-4 text-[10px] font-bold text-white">{item.buyerName} <span className="font-normal text-white/45">· {item.buyerCountry} · Verified buyer</span></figcaption><button onClick={() => void storefrontApi.voteHelpful(item.id, getClientKey()).then(({ helpfulCount }) => setOverview((current) => current ? { ...current, testimonials: current.testimonials.map((review) => review.id === item.id ? { ...review, helpfulCount } : review) } : current))} className="mt-3 text-[9px] font-semibold text-white/45 hover:text-[#e5c65a]">Helpful · {item.helpfulCount}</button></figure>)}</div> : <div className="mt-5 rounded-xl border border-dashed border-white/15 px-5 py-9 text-center"><p className="text-sm font-semibold text-white/70">Every journey starts with a conversation.</p><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-white/40">Our team is ready to help you find the right vehicle and plan delivery to your port.</p><a href="mailto:exports@pandamotors.ug" className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#e5c65a]">Talk to our export team <ArrowRight size={13} /></a></div>}</div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">RESEARCH & REVIEWS</p><h2 className="mt-1 text-xl font-extrabold">Latest from Panda Motors</h2>{overview?.editorial.length ? <div className="mt-4 grid gap-3">{overview.editorial.slice(0, 6).map((article) => <a key={article.id} href={article.href || "#trust"} className="rounded-xl border border-white/10 bg-[#151619] p-4 hover:border-[#d4af37]/50"><span className="text-[9px] font-bold uppercase text-[#e5c65a]">{article.category}</span><h3 className="mt-1 text-sm font-bold">{article.title}</h3><p className="mt-1 text-[10px] leading-5 text-white/50">{article.summary}</p></a>)}</div> : <p className="mt-4 rounded-xl border border-white/10 p-5 text-xs text-white/45">News, car wiki and comparison articles will appear here when published.</p>}</div><div id="faq" className="scroll-mt-24"><p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">HELP CENTER</p><h2 className="mt-1 text-xl font-extrabold">Frequently Asked Questions</h2>{overview?.faqs.length ? <div className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#151619] px-4">{overview.faqs.map((faq) => <details key={faq.id} className="py-3"><summary className="cursor-pointer text-xs font-bold">{faq.question}</summary><p className="mt-2 text-[11px] leading-5 text-white/55">{faq.answer}</p></details>)}</div> : <p className="mt-4 rounded-xl border border-white/10 p-5 text-xs text-white/45">Help articles are being prepared. Contact our export team for assistance.</p>}</div></section>

        <section className="border-y border-white/10 bg-[#151619] px-4 py-12 sm:px-6"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 md:flex-row md:items-center"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">PANDA MOTORS UPDATES</p><h2 className="mt-2 text-xl font-extrabold">Fresh arrivals. Straight to your inbox.</h2><p className="mt-1 text-xs text-white/45">Get new stock and export updates from Panda Motors.</p></div><form onSubmit={(event) => void handleNewsletter(event)} className="w-full max-w-md"><div className="flex rounded-xl border border-white/10 bg-black/30 p-1"><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" type="email" required value={newsletterEmail} onChange={(event) => setNewsletterEmail(event.target.value)} placeholder="Your email address" className="min-w-0 flex-1 bg-transparent px-3 text-xs outline-none placeholder:text-white/35" /><button type="submit" disabled={newsletterBusy} className="rounded-lg bg-[#d4af37] px-4 py-3 text-[10px] font-extrabold tracking-wider text-black disabled:opacity-60">{newsletterBusy ? "SAVING…" : "SUBSCRIBE"}</button></div>{newsletterMessage && <p role="status" className="mt-2 text-[11px] text-[#e5c65a]">{newsletterMessage}</p>}</form></div></section>
      </main>

      <footer className="bg-black px-4 py-10 sm:px-6"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 md:flex-row md:items-center"><div><Link to="/" className="text-sm font-black tracking-[0.16em]">PANDA <span className="text-[#d4af37]">MOTORS</span></Link><p className="mt-2 text-[10px] text-white/40">Global vehicle exports · Kampala, Uganda</p></div><div className="flex flex-wrap gap-x-5 gap-y-2 text-[10px] font-semibold text-white/50"><a href="#inventory" className="hover:text-white">Inventory</a><a href="#how-it-works" className="hover:text-white">How to buy</a><a href="#destinations" className="hover:text-white">Shipping</a>{isAuthenticated ? <ProfileAccountLink name={user?.name} className="text-white/60" /> : <Link to="/login" className="hover:text-white">Login</Link>}</div><p className="text-[10px] text-white/30">© {new Date().getFullYear()} Panda Motors</p></div><div className="mx-auto mt-7 flex h-1 max-w-7xl overflow-hidden rounded-full"><span className="flex-1 bg-black" /><span className="flex-1 bg-[#FCDC04]" /><span className="flex-1 bg-[#DE3908]" /></div></footer>
    </div>
  );
}

function SelectField({ label, value, onChange, options, optionLabels, placeholder }: { label: string; value: string; onChange: (value: string) => void; options: string[]; optionLabels?: string[]; placeholder: string }) {
  return <label className="min-w-0"><span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/40">{label}</span><select value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-lg border border-white/10 bg-[#0d0e10] px-2.5 text-[11px] text-white outline-none focus:border-[#d4af37]/60"><option value="">{placeholder}</option>{options.map((option, index) => <option key={option} value={option}>{optionLabels?.[index] ?? option}</option>)}</select></label>;
}

function BrowseGroup({ title, items, onChoose }: { title: string; items: string[]; onChoose: (value: string) => void }) {
  return <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">DISCOVER STOCK</p><h2 className="mt-2 text-lg font-extrabold">{title}</h2><div className="mt-4 flex flex-wrap gap-2">{items.length ? items.slice(0, 12).map((item) => <button key={item} onClick={() => onChoose(item)} className="rounded-full border border-white/10 px-3 py-2 text-[10px] font-semibold text-white/65 transition hover:border-[#d4af37]/50 hover:text-[#e5c65a]">{item}</button>) : <span className="text-xs text-white/35">More stock is being added.</span>}</div></div>;
}
