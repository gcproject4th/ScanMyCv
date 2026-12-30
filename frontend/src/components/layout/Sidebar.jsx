import { useCallback } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  FileText,
  BarChart3,
  Layers,
  History,
  Settings,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import AILogo from "./AILogo";
import { prefetchRoute } from "@/routes";

const NAV = [
  { to: "/dashboard", icon: LayoutGrid, label: "Dashboard" },
  { to: "/resumes", icon: FileText, label: "Resumes" },
  { to: "/insights", icon: BarChart3, label: "Insights" },
  { to: "/versions", icon: Layers, label: "Versions" },
  { to: "/history", icon: History, label: "History" },
];

const ROW_BASE =
  "relative flex items-center h-11 w-11 rounded-2xl overflow-hidden cursor-pointer " +
  "group-hover/sidebar:w-[200px] " +
  "transition-[width,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]";

const LABEL_BASE =
  "text-sm font-medium whitespace-nowrap pr-4 " +
  "opacity-0 -translate-x-1 " +
  "transition-[opacity,transform] duration-200 ease-out " +
  "group-hover/sidebar:opacity-100 group-hover/sidebar:translate-x-0 group-hover/sidebar:delay-100";

function NavItem({ to, icon: Icon, label }) {
  const handlePrefetch = () => {
    const key = to.replace("/", "");
    if (prefetchRoute[key]) prefetchRoute[key]();
  };

  return (
    <NavLink to={to} title={label} className="block" onMouseEnter={handlePrefetch}>
      {({ isActive }) => (
        <div
          className={cn(
            ROW_BASE,
            isActive
              ? "bg-[var(--ink)] text-[var(--bg)] shadow-card"
              : "text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]",
          )}
        >
          <span className="h-11 w-11 flex items-center justify-center shrink-0">
            <Icon size={18} strokeWidth={2} />
          </span>
          <span className={LABEL_BASE}>{label}</span>
        </div>
      )}
    </NavLink>
  );
}

function ActionRow({ icon: Icon, label, onClick, to }) {
  const inner = (isActive) => (
    <div
      className={cn(
        ROW_BASE,
        isActive
          ? "bg-[var(--ink)] text-[var(--bg)] shadow-card"
          : "text-[var(--ink-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
      )}
    >
      <span className="h-11 w-11 flex items-center justify-center shrink-0">
        <Icon size={18} strokeWidth={2} />
      </span>
      <span className={LABEL_BASE}>{label}</span>
    </div>
  );

  if (to) {
    const handlePrefetch = () => {
      const key = to.replace("/", "");
      if (prefetchRoute[key]) prefetchRoute[key]();
    };
    return (
      <NavLink to={to} title={label} className="block" onMouseEnter={handlePrefetch}>
        {({ isActive }) => inner(isActive)}
      </NavLink>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className="block p-0 bg-transparent border-0 cursor-pointer text-left"
    >
      {inner(false)}
    </button>
  );
}

export function Sidebar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const displayName = user?.name || "Account";
  const displayEmail = user?.email || "";

  const handleLogout = useCallback(() => {
    logout();
    nav("/login", { replace: true });
  }, [logout, nav]);

  return (
    <>
      {/* DESKTOP SIDEBAR (Visible above 850px) */}
      <aside
        className={cn(
          "group/sidebar hidden [@media(min-width:851px)]:flex shrink-0 h-[calc(100vh-32px)] sticky top-4 ml-4",
          "flex-col items-center justify-between py-5 rounded-3xl",
          "bg-[var(--surface)] border border-[var(--border)] shadow-card overflow-hidden",
          "w-[88px] hover:w-[248px]",
          "transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        )}
      >
        <div className="flex flex-col items-center gap-6 w-full">
          <Link
            to="/"
            title="ScanMyCV Home"
            onClick={(e) => {
              e.preventDefault();
              nav("/");
            }}
            className={cn(
              "flex items-center h-14 w-12 group-hover/sidebar:w-[200px] cursor-pointer",
              "transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            )}
          >
            <div className="h-12 w-12 flex items-center justify-center shrink-0">
              <AILogo />
            </div>
            <span
              className={cn(
                "ml-2 font-display text-base font-semibold text-[var(--ink)] whitespace-nowrap",
                "opacity-0 -translate-x-1 pointer-events-none",
                "transition-[opacity,transform] duration-200 ease-out",
                "group-hover/sidebar:opacity-100 group-hover/sidebar:translate-x-0 group-hover/sidebar:delay-100 group-hover/sidebar:pointer-events-auto"
              )}
            >
              ScanMyCv
            </span>
          </Link>

          <nav className="flex flex-col items-center gap-1.5">
            {NAV.map((item) => (
              <NavItem key={item.to} {...item} />
            ))}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-1.5 w-full">
          <ActionRow icon={Settings} label="Settings" to="/settings" />
          <ActionRow icon={LogOut} label="Log out" onClick={handleLogout} />

          <div
            className={cn(
              "flex items-center h-12 mt-1 w-10 group-hover/sidebar:w-[200px] overflow-hidden",
              "transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            )}
          >
            <div className="h-10 w-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)] font-semibold flex items-center justify-center text-sm ring-2 ring-[var(--surface)] shrink-0 overflow-hidden">
              {user?.avatar ? (
                <img src={user.avatar} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                user?.name?.[0]?.toUpperCase() || "R"
              )}
            </div>
            <div
              className={cn(
                "ml-3 min-w-0 flex-1",
                "opacity-0 -translate-x-1",
                "transition-[opacity,transform] duration-200 ease-out",
                "group-hover/sidebar:opacity-100 group-hover/sidebar:translate-x-0 group-hover/sidebar:delay-100"
              )}
            >
              <div className="text-sm font-semibold text-[var(--ink)] truncate">
                {displayName}
              </div>
              {displayEmail && (
                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                  {displayEmail}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE / TABLET BOTTOM BAR (Visible <= 850px) */}
      <nav
        className={cn(
          "fixed bottom-0 left-0 right-0 z-50 flex [@media(min-width:851px)]:hidden items-center justify-around",
          "h-[calc(4rem+env(safe-area-inset-bottom))] [@media(max-width:425px)]:h-[calc(3.5rem+env(safe-area-inset-bottom))] px-1 min-[375px]:px-2 pb-[env(safe-area-inset-bottom)] bg-[var(--surface)]/95 backdrop-blur-md border-t border-[var(--border)] shadow-lg"
        )}
      >
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            title={label}
            className={({ isActive }) =>
              cn(
                "flex-1 min-w-0 flex flex-col items-center justify-center py-1 px-0.5 min-[375px]:px-1.5 rounded-xl text-[10px] font-medium transition-colors",
                isActive
                  ? "text-[var(--ink)] font-semibold"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              )
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={cn(
                    "p-1.5 min-[375px]:p-2 [@media(min-width:426px)]:p-1.5 rounded-xl transition-all flex items-center justify-center",
                    isActive && "bg-[var(--ink)] text-[var(--bg)] shadow-sm"
                  )}
                >
                  <Icon
                    strokeWidth={isActive ? 2.5 : 2}
                    className="w-[18px] h-[18px] min-[375px]:w-[22px] min-[375px]:h-[22px] [@media(min-width:426px)]:w-[18px] [@media(min-width:426px)]:h-[18px]"
                  />
                </div>
                <span className="mt-0.5 truncate max-w-[56px] text-center [@media(max-width:425px)]:hidden">
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}

        {/* Settings Route */}
        <NavLink
          to="/settings"
          title="Settings"
          className={({ isActive }) =>
            cn(
              "flex-1 min-w-0 flex flex-col items-center justify-center py-1 px-0.5 min-[375px]:px-1.5 rounded-xl text-[10px] font-medium transition-colors",
              isActive
                ? "text-[var(--ink)] font-semibold"
                : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
            )
          }
        >
          {({ isActive }) => (
            <>
              <div
                className={cn(
                  "p-1.5 min-[375px]:p-2 [@media(min-width:426px)]:p-1.5 rounded-xl transition-all flex items-center justify-center",
                  isActive && "bg-[var(--ink)] text-[var(--bg)] shadow-sm"
                )}
              >
                <Settings
                  strokeWidth={isActive ? 2.5 : 2}
                  className="w-[18px] h-[18px] min-[375px]:w-[22px] min-[375px]:h-[22px] [@media(min-width:426px)]:w-[18px] [@media(min-width:426px)]:h-[18px]"
                />
              </div>
              <span className="mt-0.5 truncate max-w-[56px] text-center [@media(max-width:425px)]:hidden">
                Settings
              </span>
            </>
          )}
        </NavLink>

        {/* Logout Button */}
        <button
          type="button"
          onClick={handleLogout}
          title="Log out"
          className="flex-1 min-w-0 flex flex-col items-center justify-center py-1 px-0.5 min-[375px]:px-1.5 rounded-xl text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          <div className="p-1.5 min-[375px]:p-2 [@media(min-width:426px)]:p-1.5 rounded-xl flex items-center justify-center">
            <LogOut className="w-[18px] h-[18px] min-[375px]:w-[22px] min-[375px]:h-[22px] [@media(min-width:426px)]:w-[18px] [@media(min-width:426px)]:h-[18px]" />
          </div>
          <span className="mt-0.5 truncate max-w-[56px] text-center [@media(max-width:425px)]:hidden">
            Log out
          </span>
        </button>
      </nav>
    </>
  );
}
