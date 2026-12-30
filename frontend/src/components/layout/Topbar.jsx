import { Search, Sun, Moon } from "lucide-react";
import { Link } from "react-router-dom";
import AILogo from "@/components/layout/AILogo";
import { IconButton } from "@/components/ui/IconButton";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { NotificationsPopover } from "./NotificationsPopover";

export function Topbar({ onOpenPalette }) {
  const { theme, toggle } = useTheme();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";

  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

  return (
    <header className="flex flex-wrap sm:flex-nowrap items-center sm:items-start justify-between gap-x-3 gap-y-3 sm:gap-6 mb-6 sm:mb-8">
      <Link
        to="/"
        title="ScanMyCV Home"
        className="order-1 [@media(min-width:851px)]:hidden flex items-center justify-center shrink-0 cursor-pointer"
      >
        <AILogo />
      </Link>

      <div className="order-3 sm:order-2 basis-full sm:basis-auto sm:flex-1 min-w-0">
        <h1 className="font-display text-[clamp(22px,3vw,38px)] font-semibold leading-tight text-[var(--ink)]">
          Hello, {firstName}.
        </h1>
        <p className="text-sm text-[var(--ink-muted)] mt-1">
          Sharpen your resume with calm, focused AI insights.
        </p>
      </div>

      <div className="order-2 sm:order-3 ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden lg:flex items-center gap-3 h-11 w-[360px] rounded-full bg-[var(--surface)] border border-[var(--border)] pl-5 pr-1.5 shadow-card transition-shadow hover:shadow-hover text-left cursor-pointer"
        >
          <Search size={16} className="text-[var(--ink-muted)] shrink-0" />
          <span className="flex-1 text-sm text-[var(--ink-muted)] truncate">
            Search resumes, keywords, rewrites...
          </span>
          <kbd className="inline-flex items-center gap-0.5 text-[10px] px-2 h-7 rounded-full bg-[var(--surface-2)] text-[var(--ink-muted)] border border-[var(--border)] font-semibold">
            {isMac ? "⌘" : "Ctrl"} K
          </kbd>
        </button>

        <IconButton
          onClick={onOpenPalette}
          title="Search"
          aria-label="Search resumes and pages"
          className="lg:hidden"
        >
          <Search size={16} />
        </IconButton>

        <IconButton
          onClick={toggle}
          title="Toggle theme"
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
        </IconButton>
        <NotificationsPopover />
      </div>
    </header>
  );
}
