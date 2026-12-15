import { Button } from "@/components/ui/button";

export type DeleteVehicle = {
  id: number | string;
  name?: string;
  make?: string;
  model?: string;
  year?: number;
  price?: number;
  condition?: string;
  status?: string;
  specs?: {
    drive?: string;
  };
};

type DeleteConfirmModalProps = {
  vehicle: DeleteVehicle | null;
  open: boolean;
  isDeleting?: boolean;
  error?: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void> | void;
};

function formatUGX(amount?: number) {
  if (amount === undefined) {
    return "Price not available";
  }

  if (amount >= 1_000_000_000) {
    return "UGX " + (amount / 1_000_000_000).toFixed(1) + "B";
  }

  if (amount >= 1_000_000) {
    return "UGX " + (amount / 1_000_000).toFixed(0) + "M";
  }

  return "UGX " + amount.toLocaleString();
}

function getVehicleLabel(vehicle: DeleteVehicle) {
  return (
    [vehicle.make, vehicle.model || vehicle.name]
      .filter(Boolean)
      .join(" ")
      .trim() || "Selected vehicle"
  );
}

export function DeleteConfirmModal({
  vehicle,
  open,
  isDeleting = false,
  error = "",
  onOpenChange,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!vehicle || !open) {
    return null;
  }

  return (
    <section role="alertdialog" aria-labelledby="delete-vehicle-title" aria-describedby="delete-vehicle-description" className="my-5 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="delete-vehicle-title" className="text-lg font-semibold text-foreground">Confirm Vehicle Removal</h2>
          <p id="delete-vehicle-description" className="mt-1 text-sm text-muted-foreground">This permanently removes the selected vehicle from dealership inventory. This action cannot be undone.</p>
          <div className="mt-4 rounded-lg border border-border bg-white p-4 space-y-2">
          <p className="font-semibold text-foreground">
            {getVehicleLabel(vehicle)}
          </p>

          <p className="text-sm text-muted-foreground">
            Listing: {vehicle.name ?? "Not available"}
          </p>

          <p className="text-sm text-muted-foreground">
            Year: {vehicle.year ?? "Not available"}
          </p>

          <p className="text-sm text-muted-foreground">
            Condition: {vehicle.condition ?? "Not available"}
          </p>

          <p className="text-sm text-muted-foreground">
            Status: {vehicle.status ?? "Not available"}
          </p>

          <p className="text-sm font-medium text-primary">
            {formatUGX(vehicle.price)}
          </p>
          </div>

          {error && (
            <div role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void onConfirm()}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
