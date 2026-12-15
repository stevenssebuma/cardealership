export type ExportVehicleStatus = "Available" | "Reserved" | "Sold" | "Inspection" | "Clearance";
export type SellerType = "PM Stock" | "3rd Party Seller" | "Prime Seller";
export type ExportVehicle = {
  id: string; refNo: string; vinChassis: string | null; make: string; model: string; year: number;
  bodyType: string | null; steering: string | null; stockCountry: string; sellerType: SellerType;
  mileageKm: number; engineCc: number | null; transmission: string | null; fuelType: string | null; isFeatured: boolean;
  priceUsd: string | number; discountPct: string | number; pmPoints: number; status: ExportVehicleStatus;
  photoUrls: string[]; createdAt: string; updatedAt: string;
};
export type QuoteOrder = {
  id: string; vehicleId: string; refNo: string; make: string; model: string; buyerName: string;
  buyerEmail: string; destinationPort: string; cifUsd: string | number; totalUsd: string | number; status: string; createdAt: string;
};
export type Payment = {
  id: string; quoteOrderId: string; method: "Bank Transfer" | "Card" | "PayPal"; referenceCode: string;
  amountUsd: string | number; status: "Pending" | "Verified" | "Failed"; verifiedAt: string | null;
  createdAt: string; buyerName: string; orderTotalUsd: string; refNo: string;
};
export type CapShipment = {
  id: string; vehicleId: string; refNo: string; make: string; model: string; quoteOrderId: string;
  buyerName: string; destinationPort: string; vesselName: string | null; bolNumber: string | null;
  currentStage: string; stageUpdatedAt: string; notes: string | null;
};
export type Promotion = {
  id: string; title: string; promoType: "Discount" | "PM Points Campaign" | "Clearance";
  pointsOrPct: string | number; startsAt: string; endsAt: string | null; isActive: boolean; createdAt: string;
};
export type ExportOverview = {
  vehicles: { total: number; active: number; added_today: number };
  pendingQuotes: number; awaitingPayments: number; vesselsInTransit: number;
};
