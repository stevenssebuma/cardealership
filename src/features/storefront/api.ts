import { buildApiUrl } from "../../api/client";

export type StorefrontVehicle = {
  id: string;
  refNo: string;
  make: string;
  model: string;
  year: number;
  bodyType: string | null;
  stockCountry: string;
  sellerType: string;
  mileageKm: number;
  engineCc: number | null;
  transmission: string | null;
  fuelType: string | null;
  priceUsd: string | number;
  discountPct: string | number;
  pmPoints: number;
  photoUrls: string[];
  isFeatured: boolean;
};

export type StorefrontOverview = {
  metrics: { activeVehicles: number; addedToday: number };
  facets: { makes: string[]; bodyTypes: string[]; stockCountries: string[]; minYear: number | null; maxYear: number | null; makeCounts: { label: string; count: number }[]; typeCounts: { label: string; count: number }[]; countryCounts: { label: string; count: number }[] };
  featured: StorefrontVehicle[];
  promotions: { id: string; title: string; promoType: string; pointsOrPct: string | number; startsAt: string; endsAt: string | null }[];
  announcement: { id: string; title: string; message: string } | null;
  testimonials: { id: string; buyerName: string; buyerCountry: string; quote: string; rating: number; helpfulCount: number }[];
  faqs: { id: string; question: string; answer: string }[];
  editorial: { id: string; category: string; title: string; summary: string; href: string | null; publishedAt: string }[];
};

export type StorefrontSearch = {
  query?: string;
  make?: string;
  model?: string;
  bodyType?: string;
  steering?: string;
  deal?: string;
  sellerType?: string;
  tab?: string;
  yearFrom?: string | number | null;
  yearTo?: string | number | null;
  priceFrom?: string | number | null;
  priceTo?: string | number | null;
  discountMin?: string | number | null;
  stockCountry?: string;
};

export type StorefrontInquiry = {
  vehicleId: string;
  requestType: "Quote" | "Buy Now";
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  destinationCountry: string;
  destinationPort: string;
  shippingMethod: "RORO" | "Container";
};

type Envelope<T> = { success: boolean; error?: { message?: string }; message?: string } & T;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(buildApiUrl(`/api/storefront${path}`), {
    ...options,
    headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
  });
  const payload = await response.json().catch(() => ({})) as Envelope<T>;
  if (!response.ok || !payload.success) throw new Error(payload.error?.message ?? `Storefront request failed (${response.status}).`);
  return payload;
}

export function createStorefrontApi(apiUrl: typeof buildApiUrl = buildApiUrl) {
  return Object.freeze({
    overview: async () => {
      const response = await fetch(apiUrl("/api/storefront/overview"), { headers: { Accept: "application/json" }, credentials: "omit", cache: "no-store", redirect: "error" });
      const payload = await response.json().catch(() => ({})) as Envelope<StorefrontOverview>;
      if (!response.ok || !payload.success) throw new Error(payload.error?.message ?? `Storefront request failed (${response.status}).`);
      return payload;
    },
    search: (filters: StorefrontSearch) => request<{ records: StorefrontVehicle[]; resultCount: number }>("/search", { method: "POST", body: JSON.stringify(filters) }),
    vehicle: (id: string) => request<{ record: StorefrontVehicle }>(`/vehicles/${encodeURIComponent(id)}`),
    inquire: (body: StorefrontInquiry) => request<{ record: { id: string; createdAt: string }; message: string }>("/inquiries", { method: "POST", body: JSON.stringify(body) }),
    subscribe: (email: string) => request<{ message: string }>("/newsletter", { method: "POST", body: JSON.stringify({ email }) }),
    favorites: (clientKey: string) => request<{ ids: string[] }>(`/favorites?clientKey=${encodeURIComponent(clientKey)}`),
    setFavorite: (clientKey: string, vehicleId: string, favorite: boolean) => request<{ favorite: boolean }>("/favorites", { method: "PUT", body: JSON.stringify({ clientKey, vehicleId, favorite }) }),
    voteHelpful: (id: string, clientKey: string) => request<{ helpfulCount: number }>(`/testimonials/${encodeURIComponent(id)}/helpful`, { method: "POST", body: JSON.stringify({ clientKey }) }),
    recentlyViewed: (clientKey: string) => request<{ records: StorefrontVehicle[] }>(`/recently-viewed?clientKey=${encodeURIComponent(clientKey)}`),
    recordViewed: (clientKey: string, vehicleId: string) => request<{}>("/recently-viewed", { method: "POST", body: JSON.stringify({ clientKey, vehicleId }) }),
  });
}

export const storefrontApi = createStorefrontApi();
