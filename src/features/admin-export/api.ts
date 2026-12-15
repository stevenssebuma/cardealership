import { authenticatedApiRequest } from "../../api/client";
import type { CapShipment, ExportOverview, ExportVehicle, Payment, Promotion, QuoteOrder } from "./types";

const BASE = "/api/admin/export";
type ApiEnvelope<T> = { success: boolean; error?: { message?: string }; record?: T; records?: T[]; overview?: T };

async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await authenticatedApiRequest(`${BASE}${path}`, token, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!response.ok || !payload.success) throw new Error(payload.error?.message ?? `Request failed (${response.status}).`);
  if (path === "/overview") return payload.overview as T;
  if (options.method === "POST" || options.method === "PATCH") return payload.record as T;
  return (payload.records ?? []) as T;
}

function json(method: string, body?: unknown): RequestInit {
  return { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) };
}

export const exportOperationsApi = {
  overview: (token: string) => request<ExportOverview>("/overview", token),
  vehicles: (token: string, query = "") => request<ExportVehicle[]>(`/vehicles${query ? `?q=${encodeURIComponent(query)}` : ""}`, token),
  createVehicle: (token: string, data: Partial<ExportVehicle>) => request<ExportVehicle>("/vehicles", token, json("POST", data)),
  updateVehicle: (token: string, id: string, data: Partial<ExportVehicle>) => request<ExportVehicle>(`/vehicles/${id}`, token, json("PATCH", data)),
  uploadVehiclePhotos: async (token: string, id: string, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append("images", file));
    const response = await authenticatedApiRequest(`${BASE}/vehicles/${encodeURIComponent(id)}/photos`, token, { method: "POST", body: form });
    const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<ExportVehicle>;
    if (!response.ok || !payload.success || !payload.record) throw new Error(payload.error?.message ?? `Photo upload failed (${response.status}).`);
    return payload.record;
  },
  deleteVehicle: (token: string, id: string) => request<void>(`/vehicles/${id}`, token, json("DELETE")),
  orders: (token: string) => request<QuoteOrder[]>("/orders", token),
  createOrder: (token: string, data: Partial<QuoteOrder>) => request<QuoteOrder>("/orders", token, json("POST", data)),
  updateOrder: (token: string, id: string, status: string) => request<QuoteOrder>(`/orders/${id}`, token, json("PATCH", { status })),
  deleteOrder: (token: string, id: string) => request<void>(`/orders/${id}`, token, json("DELETE")),
  payments: (token: string) => request<Payment[]>("/payments", token),
  createPayment: (token: string, data: Partial<Payment>) => request<Payment>("/payments", token, json("POST", data)),
  updatePayment: (token: string, id: string, status: Payment["status"]) => request<Payment>(`/payments/${id}`, token, json("PATCH", { status })),
  deletePayment: (token: string, id: string) => request<void>(`/payments/${id}`, token, json("DELETE")),
  shipments: (token: string) => request<CapShipment[]>("/shipments", token),
  createShipment: (token: string, data: Partial<CapShipment>) => request<CapShipment>("/shipments", token, json("POST", data)),
  updateShipment: (token: string, id: string, data: Partial<CapShipment>) => request<CapShipment>(`/shipments/${id}`, token, json("PATCH", data)),
  deleteShipment: (token: string, id: string) => request<void>(`/shipments/${id}`, token, json("DELETE")),
  promotions: (token: string) => request<Promotion[]>("/promotions", token),
  createPromotion: (token: string, data: Partial<Promotion>) => request<Promotion>("/promotions", token, json("POST", data)),
  updatePromotion: (token: string, id: string, data: Partial<Promotion>) => request<Promotion>(`/promotions/${id}`, token, json("PATCH", data)),
  deletePromotion: (token: string, id: string) => request<void>(`/promotions/${id}`, token, json("DELETE")),
};
