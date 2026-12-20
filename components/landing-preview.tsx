"use client";
import { useState } from "react";
import {
  ChartNoAxesColumnIncreasing,
  ShieldCheck,
  Database,
  PanelLeft,
  ChevronRight,
  ArrowUpRight,
  AlertCircle,
  CircleCheck,
  Layers3,
} from "lucide-react";
import Link from "next/link";
import { money, num, type Check, type Plan } from "@/lib/model";
const tabs = [
  { name: "Budget allocation", icon: ChartNoAxesColumnIncreasing },
  { name: "Evidence sources", icon: Database },
  { name: "Verification", icon: ShieldCheck },
];
export default function LandingPreview({
  campaignName,
  budget,
  currency,
  plan,
  report,
}: {
  campaignName: string;
  budget: number;
  currency: string;
  plan: Pick<Plan, "allocated" | "expected"> & {
    allocations: Pick<
      Plan["allocations"][number],
      "channel" | "amount" | "refs"
    >[];
  };
  report: { verified: boolean; count: number; checks: Check[] };
}) {
  const [tab, setTab] = useState(0);
  const refs = new Set(plan.allocations.flatMap((a) => a.refs));
  return (
    <div className="preview-window">
      <div className="window-top">
        <span className="window-title">
          <PanelLeft size={13} /> Workspace <ChevronRight size={12} />{" "}
          <b>Campaign Studio</b>
        </span>
        <span className="pill tiny">
          <i className="dot" /> Synthetic dataset
        </span>
      </div>
      <div className="preview-grid">
        <aside className="preview-menu">
          <span className="micro">PLAN INSPECTOR</span>
          {tabs.map(({ name, icon: Icon }, i) => (
            <button
              aria-pressed={tab === i}
              className={tab === i ? "on" : ""}
              onClick={() => setTab(i)}
              key={name}
            >
              <Icon size={15} />
              {name}
            </button>
          ))}
          <Link href="/workspace/studio">
            Open studio <ArrowUpRight size={13} />
          </Link>
        </aside>
        <div className="preview-content">
          <div className="line-between">
            <div>
              <span className="micro">CAMPAIGN DECISION</span>
              <h3>{campaignName}</h3>
            </div>
            <span className="pill">
              <CircleCheck size={13} />
              {report.verified ? "Verified plan" : "Review needed"}
            </span>
          </div>
          {tab === 0 ? (
            <>
              <div className="preview-stats">
                {[
                  ["Requested budget", money(budget, currency, 0)],
                  ["Allocated budget", money(plan.allocated, currency, 0)],
                  ["Projected conversions", num(plan.expected, 0)],
                ].map(([s, v]) => (
                  <div key={s}>
                    <small>{s}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <div className="alloc-bars">
                {[...plan.allocations]
                  .sort((a, b) => b.amount - a.amount)
                  .map((a, i) => (
                    <div key={a.channel}>
                      <span>{a.channel}</span>
                      <i>
                        <b
                          style={{
                            width: (a.amount / plan.allocated) * 100 + "%",
                            background: "var(--chart-" + i + ")",
                          }}
                        />
                      </i>
                      <b>{num((a.amount / plan.allocated) * 100)}%</b>
                    </div>
                  ))}
              </div>
            </>
          ) : tab === 1 ? (
            <div className="sample-list">
              {plan.allocations.map((a) => (
                <div key={a.channel}>
                  <Layers3 size={16} />
                  <b>{a.channel}</b>
                  <span>{a.refs.join(" · ")}</span>
                </div>
              ))}
              <small>
                {refs.size} cited records · decision cutoff June 30, 2026
              </small>
            </div>
          ) : (
            <div className="sample-list">
              {report.checks.map((c) => (
                <div key={c.name}>
                  {c.status === "Passed" ? (
                    <CircleCheck size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  <b>{c.name}</b>
                  <span>{c.status}</span>
                </div>
              ))}
              <small>
                {report.count} independent checks · synthetic source warning
                included
              </small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
