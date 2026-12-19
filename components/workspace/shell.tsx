"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ChartNoAxesCombined,
  CalendarClock,
  FlaskConical,
  ChevronRight,
  Database,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { engineVersion } from "@/lib/engine";
import { Brand } from "@/components/brand";
import { useWorkspace } from "./state";
import { CommandPalette } from "./command-palette";
import { WorkspaceSkeleton } from "./skeleton";
import { useToast } from "./toasts";

const nav = [
  { label: "Overview", slug: "", icon: LayoutDashboard, group: "Planning" },
  {
    label: "Campaign Studio",
    slug: "studio",
    icon: SlidersHorizontal,
    group: "Planning",
  },
  {
    label: "Campaign History",
    slug: "history",
    icon: History,
    group: "Planning",
  },
  {
    label: "Scenario Simulator",
    slug: "simulator",
    icon: ChartNoAxesCombined,
    group: "Planning",
  },
  {
    label: "Evidence Explorer",
    slug: "evidence",
    icon: Database,
    group: "Assurance",
  },
  {
    label: "Agent Workflow",
    slug: "workflow",
    icon: GitBranch,
    group: "Assurance",
  },
  {
    label: "Independent Evaluator",
    slug: "evaluator",
    icon: ShieldCheck,
    group: "Assurance",
  },
  {
    label: "Temporal Time Machine",
    slug: "time-machine",
    icon: CalendarClock,
    group: "Assurance",
  },
  {
    label: "Decision Integrity Lab",
    slug: "integrity-lab",
    icon: FlaskConical,
    group: "Assurance",
  },
  { label: "Settings", slug: "settings", icon: Settings2, group: "Workspace" },
];
const href = (slug: string) => (slug ? "/workspace/" + slug : "/workspace");
const groups = ["Planning", "Assurance", "Workspace"];

export function Shell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [commandsOpen, setCommandsOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const mobile = useRef<HTMLDialogElement>(null);
  const openNav = useRef<HTMLButtonElement>(null);
  const path = usePathname(),
    router = useRouter();
  const { prefs, configure, notice, ready } = useWorkspace();
  const notify = useToast();
  const current =
    nav.find((item) => path === href(item.slug))?.label ?? "Overview";
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () =>
      setDark(
        prefs.theme === "dark" || (prefs.theme === "system" && media.matches),
      );
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [prefs.theme]);

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey) return;
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "k") {
        if (document.querySelector("dialog[open]:not(.command-dialog)")) return;
        event.preventDefault();
        setCommandsOpen((open) => !open);
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        key === "b" &&
        !document.querySelector("dialog[open]")
      ) {
        if (!matchMedia("(min-width: 821px)").matches) return;
        event.preventDefault();
        setCollapsed((value) => !value);
      }
    }
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, []);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 821px)");
    const close = () => {
      if (desktop.matches) mobile.current?.close();
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  function toggleTheme() {
    const theme = document.documentElement.classList.contains("dark")
      ? "light"
      : "dark";
    configure({ theme });
    notify(theme === "dark" ? "Dark theme enabled" : "Light theme enabled");
  }
  function navigation(onNavigate?: () => void) {
    return (
      <nav aria-label="Workspace navigation">
        {groups.map((group) => (
          <div className="nav-group" key={group}>
            <span className="side-caption">{group}</span>
            {nav
              .filter((item) => item.group === group)
              .map(({ label, slug, icon: Icon }) => (
                <Link
                  key={slug}
                  href={href(slug)}
                  aria-label={label}
                  title={label}
                  aria-current={current === label ? "page" : undefined}
                  className={current === label ? "selected" : ""}
                  onClick={onNavigate}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </Link>
              ))}
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className={"workspace" + (collapsed ? " collapsed" : "")}>
      <aside className="sidebar">
        <div className="side-brand">
          <Brand />
        </div>
        {navigation()}
        <div className="side-bottom">
          <span className="side-engine">
            <Activity size={15} />
            <span>
              Decision engine <small>v{engineVersion}</small>
            </span>
          </span>
          <button
            type="button"
            className="collapse-control"
            title="Toggle sidebar (Ctrl/⌘ Shift B)"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )}
            <span>Collapse sidebar</span>
            <kbd>⇧ B</kbd>
          </button>
        </div>
      </aside>
      <dialog
        ref={mobile}
        className="mobile-nav-dialog"
        aria-label="Workspace navigation menu"
        onClose={() => openNav.current?.focus()}
        onClick={(e) => {
          if (e.target === e.currentTarget) mobile.current?.close();
        }}
      >
        <div className="mobile-nav-sheet">
          <div className="side-brand">
            <Brand />
            <button
              type="button"
              className="icon-btn"
              aria-label="Close navigation"
              onClick={() => mobile.current?.close()}
            >
              <PanelLeftClose size={17} />
            </button>
          </div>
          {navigation(() => mobile.current?.close())}
        </div>
      </dialog>
      <div className="work-body">
        <header className="work-top">
          <button
            type="button"
            ref={openNav}
            className="icon-btn mobile-only"
            aria-label="Open navigation"
            onClick={() => mobile.current?.showModal()}
          >
            <Menu size={18} />
          </button>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/workspace">Workspace</Link>
              </li>
              <li>
                <ChevronRight size={13} aria-hidden="true" />
                <span aria-current="page">{current}</span>
              </li>
            </ol>
          </nav>
          <div className="work-tools">
            <button
              type="button"
              className="command-trigger"
              aria-label="Open command palette"
              aria-keyshortcuts="Control+k Meta+k"
              onClick={() => setCommandsOpen(true)}
            >
              <Search size={16} />
              <span>Search commands</span>
              <kbd>⌘ / Ctrl K</kbd>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Toggle theme"
              title="Toggle theme"
              onClick={toggleTheme}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <main id="main" className="work-main">
          {notice && (
            <p role="status" className="notice">
              {notice}
            </p>
          )}
          {ready ? children : <WorkspaceSkeleton />}
        </main>
      </div>
      <CommandPalette
        open={commandsOpen}
        setOpen={setCommandsOpen}
        commands={[
          ...nav.map((item) => ({
            label: item.label,
            group: item.group,
            icon: item.icon,
            run: () => router.push(href(item.slug)),
          })),
          {
            label: "Toggle theme",
            group: "Action",
            icon: dark ? Sun : Moon,
            run: toggleTheme,
          },
          {
            label: "Open product site",
            group: "Action",
            icon: PanelLeftOpen,
            run: () => router.push("/"),
          },
        ]}
      />
    </div>
  );
}
