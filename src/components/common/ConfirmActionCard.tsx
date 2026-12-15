import { AlertTriangle } from "lucide-react";

type ConfirmActionCardProps = {
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmActionCard({ title, description, confirmLabel, busy = false, onCancel, onConfirm }: ConfirmActionCardProps) {
  return (
    <section aria-labelledby="confirm-action-title" className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-amber-100 p-2 text-amber-800"><AlertTriangle size={18} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h3 id="confirm-action-title" className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-700">{description}</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
            <button type="button" disabled={busy} onClick={onConfirm} className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-50">{busy ? "Working…" : confirmLabel}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
