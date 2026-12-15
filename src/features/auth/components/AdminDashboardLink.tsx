import { LayoutDashboard } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks";

export function AdminDashboardLink({ className = "" }: { className?: string }) {
  const { user } = useAuth();

  if (user?.role !== "admin") return null;

  return (
    <Link
      to="/Admin/inventory"
      className={`inline-flex items-center gap-1.5 font-semibold hover:text-[#e5c65a] ${className}`}
    >
      <LayoutDashboard size={16} aria-hidden="true" />
      <span>Admin dashboard</span>
    </Link>
  );
}
