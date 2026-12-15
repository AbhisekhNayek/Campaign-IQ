"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChartNoAxesCombined,
  ChevronRight,
  Database,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import {engineVersion} from "@/lib/engine";
import { Brand } from "@/components/brand";
import { useWorkspace } from "./state";
export const nav = [
  ["Overview", "", LayoutDashboard],
  ["Campaign Studio", "studio", SlidersHorizontal],
  ["Campaign History", "history", History],
  ["Scenario Simulator", "simulator", ChartNoAxesCombined],
  ["Evidence Explorer", "evidence", Database],
  ["Agent Workflow", "workflow", GitBranch],
  ["Independent Evaluator", "evaluator", ShieldCheck],
  ["Settings", "settings", Settings2],
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const [closed, setClosed] = useState(false),
    [mobile, setMobile] = useState(false),
    path = usePathname(),
    { prefs, configure, notice, ready } = useWorkspace(),
    current =
      nav.find(([, s]) => path === "/workspace" + (s ? "/" + s : ""))?.[0] ||
      "Overview";
  return (
    <div
      className={
        "workspace " +
        (closed ? "collapsed " : "") +
        (mobile ? "mobile-open" : "")
      }
    >
      {mobile && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className="sidebar">
        <div className="side-brand">
          <Brand />
          <button
            className="mobile-only icon-btn"
            onClick={() => setMobile(false)}
            aria-label="Close navigation"
          >
            <X size={17} />
          </button>
        </div>
        <div className="side-caption micro">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {nav.map(([title, slug, Icon]) => (
            <Link
              href={"/workspace" + (slug ? "/" + slug : "")}
              onClick={() => setMobile(false)}
              title={title}
              aria-current={current === title ? "page" : undefined}
              className={current === title ? "selected" : ""}
              key={title}
            >
              <Icon size={17} />
              <span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          <span className="side-engine">
            <Activity size={15} />{" "}
            <span>
              Decision engine <small>v{engineVersion}</small>
            </span>
          </span>
          <button
            className="collapse-control"
            onClick={() => setClosed(!closed)}
            aria-label="Toggle sidebar"
          >
            {closed ? (
              <PanelLeftOpen size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )}
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="work-body">
        <header className="work-top">
          <button
            className="icon-btn mobile-only"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={18} />
          </button>
          <Link href="/workspace">Workspace</Link>
          <ChevronRight size={13} />
          <b>{current}</b>
          <button
            className="icon-btn theme-button"
            aria-label="Toggle theme"
            onClick={() =>
              configure({
                theme: document.documentElement.classList.contains("dark")
                  ? "light"
                  : "dark",
              })
            }
          >
            {prefs.theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </header>
        <main id="main" className="work-main">
          {notice && (
            <p role="status" className="notice">
              {notice}
            </p>
          )}
          {ready ? (
            children
          ) : (
            <div className="skeleton" aria-label="Loading workspace" />
          )}
        </main>
      </div>
    </div>
  );
}
