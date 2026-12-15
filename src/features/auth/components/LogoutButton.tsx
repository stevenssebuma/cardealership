import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks";

export function LogoutButton({ className = "" }: { className?: string }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      aria-label="Log out"
      className={`inline-flex items-center gap-1.5 font-semibold hover:text-[#e5c65a] ${className}`}
    >
      <LogOut size={16} aria-hidden="true" />
      <span>Log out</span>
    </button>
  );
}
