export const INVENTORY_DETAIL_FIELDS = [
  ["refNo", "Ref. No."],
  ["chassisNo", "Chassis No."],
  ["engineCode", "Engine Code"],
  ["modelCode", "Model Code"],
  ["steering", "Steering"],
  ["engineSize", "Engine Size"],
  ["location", "Location"],
  ["versionClass", "Version/Class"],
  ["seats", "Seats"],
  ["doors", "Doors"],
  ["m3", "M3"],
  ["registrationYearMonth", "Registration Year/month"],
  ["manufactureYearMonth", "Manufacture Year/month"],
  ["dimension", "Dimension"],
  ["weight", "Weight"],
  ["maxCapacity", "Max.Cap"],
  ["subRefNo", "Sub Ref No"],
] as const;

export type InventoryDetailKey = (typeof INVENTORY_DETAIL_FIELDS)[number][0];
export type VehicleInventoryDetails = Record<InventoryDetailKey, string>;

export const EMPTY_INVENTORY_DETAILS = Object.fromEntries(
  INVENTORY_DETAIL_FIELDS.map(([key]) => [key, ""]),
) as VehicleInventoryDetails;
