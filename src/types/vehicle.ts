import type { VehicleStatus } from "../../src/app/lib/adminInventory";
import type { VehicleInventoryDetails } from "../features/cars/types/inventoryDetails";

export type AdminVehicle = {
  id: number;
  vin?: string | null;
  make: string;
  model?: string | null;
  name: string;
  type: string;
  category?: string;
  year: number;
  price: number;
  mileage?: number | null;
  color?: string | null;
  transmission?: string | null;
  fuelType?: string | null;
  vehicleDetails?: VehicleInventoryDetails;
  condition: string;
  status?: VehicleStatus;
  description?: string | null;
  image: string;
  specs: {
    power: string;
    engine: string;
    drive: string;
  };
};
