import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { FileText, Upload, Settings, LogOut, Inbox } from "lucide-react";
import { useEffect } from "react";

export default function AppLayout() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate("/auth", { replace: true });
  }, [loading, user, navigate]);

  if (loading) {
    return <div className="flex h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  }
  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-60 flex-col border-r bg-background">
        <Link to="/" className="flex h-14 items-center gap-2 border-b px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <FileText className="h-4 w-4" />
          </div>
          <span className="font-semibold tracking-tight">LedgerLift</span>
        </Link>
        <nav className="flex-1 space-y-1 p-3 text-sm">
          <SideLink to="/" icon={<Inbox className="h-4 w-4" />} label="Inbox" end />
          <SideLink to="/upload" icon={<Upload className="h-4 w-4" />} label="Upload" />
          <SideLink to="/settings" icon={<Settings className="h-4 w-4" />} label="Settings" />
        </nav>
        <div className="border-t p-3 text-xs">
          <div className="mb-2 truncate text-muted-foreground">{user.email}</div>
          <Button variant="outline" size="sm" className="w-full" onClick={async () => { await signOut(); navigate("/auth"); }}>
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}

function SideLink({ to, icon, label, end }: { to: string; icon: React.ReactNode; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-2 rounded-md px-3 py-2 transition-colors ${
          isActive ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:bg-accent hover:text-foreground"
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}
