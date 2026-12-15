import { UserRound } from "lucide-react";
import { Link } from "react-router-dom";

export function ProfileAccountLink({ name, className = "" }: { name?: string; className?: string }) {
  const label = name?.trim() ? `Profile · ${name.trim()}` : "Profile";
  return (
    <Link to="/settings" aria-label={label} title={label} className={`inline-flex items-center gap-1.5 font-semibold hover:text-[#e5c65a] ${className}`}>
      <UserRound size={16} aria-hidden="true" />
      <span>Profile</span>
    </Link>
  );
}
