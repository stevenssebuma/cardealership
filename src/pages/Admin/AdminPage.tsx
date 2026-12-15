import { LogoutButton } from "@/features/auth/components/LogoutButton";

export function AdminPage() {
  return (
    <div className="min-h-screen p-8 bg-background">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold">Panda Motors Admin Dashboard</h1>
        <LogoutButton className="text-sm text-muted-foreground hover:text-primary" />
      </header>
      <p className="text-muted-foreground">Use the navigation to manage inventory and chat.</p>
    </div>
  );
}