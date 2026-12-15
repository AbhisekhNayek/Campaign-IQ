"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { ArrowRight, Plus } from "lucide-react";
import { channels, money } from "@/lib/model";
import { Button } from "@/components/ui/button";
import { Heading, Stat, Empty } from "./common";
import { useWorkspace } from "./state";
export default function Overview() {
  const { history, open, prefs } = useWorkspace(),
    [unit, setUnit] = useState(history[0]?.request.currency ?? prefs.currency),
    router = useRouter();
  const list = history.filter((r) => r.request.currency === unit),
    requested = list.reduce((s, r) => s + r.request.budget, 0),
    allocated = list.reduce((s, r) => s + r.plan.allocated, 0);
  const data = channels
    .map((name) => ({
      name,
      spend: list.reduce(
        (s, r) =>
          s +
          (r.plan.allocations.find((a) => a.channel === name)?.amount ?? 0) /
            100,
        0,
      ),
      campaigns: list.filter((r) =>
        r.plan.allocations.some((a) => a.channel === name && a.amount > 0),
      ).length,
    }))
    .filter((x) => x.spend);
  return (
    <>
      <Heading
        title="Overview"
        desc="Your campaign decisions, allocations and verification activity."
        action={
          <Button asChild>
            <Link href="/workspace/studio">
              <Plus size={15} />
              New campaign
            </Link>
          </Button>
        }
      />
      <div className="toolbar">
        <label>
          Reporting currency{" "}
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as typeof unit)}
          >
            {["USD", "EUR", "GBP", "INR"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="stats five">
        <Stat label="Total campaigns" value={history.length} />
        <Stat label="Requested budget" value={money(requested, unit, 0)} />
        <Stat label="Allocated budget" value={money(allocated, unit, 0)} />
        <Stat
          label="Remaining budget"
          value={money(requested - allocated, unit, 0)}
        />
        <Stat
          label="Evaluated campaigns"
          value={history.filter((r) => r.evaluation.checks.length).length}
        />
      </div>
      <div className="two-col">
        {["Budget distribution", "Channel comparison"].map((s, i) => (
          <section className="panel" key={s}>
            <div className="panel-head">
              <h2>{s}</h2>
            </div>
            {!data.length ? (
              <Empty
                title="No allocations yet"
                desc={"Run a campaign in " + unit + " to populate this chart."}
                cta={false}
              />
            ) : (
              <div className="chart">
                <ResponsiveContainer width="100%" height={220}>
                  {i ? (
                    <BarChart data={data}>
                      <CartesianGrid vertical={false} strokeDasharray="2 4" />
                      <XAxis dataKey="name" fontSize={11} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar name="Campaigns" dataKey="campaigns" fill="#777" />
                    </BarChart>
                  ) : (
                    <PieChart>
                      <Pie
                        data={data}
                        dataKey="spend"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={75}
                        label={({ name }) => name}
                      >
                        {data.map((x, j) => (
                          <Cell
                            key={x.name}
                            fill={
                              ["#242424", "#555", "#888", "#aaa", "#ccc"][j]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => money(Number(v) * 100, unit)}
                      />
                    </PieChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </section>
        ))}
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Recent campaign decisions</h2>
          <Link className="text-link" href="/workspace/history">
            History <ArrowRight size={14} />
          </Link>
        </div>
        {!history.length ? (
          <Empty
            title="Your first decision starts here"
            desc="Create a campaign to inspect its allocation, supporting sources and independent checks."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Budget</th>
                  <th>Evaluation</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 6).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        className="text-link"
                        onClick={() => {
                          open(r);
                          router.push("/workspace/studio");
                        }}
                      >
                        {r.request.name}
                      </button>
                    </td>
                    <td>{money(r.plan.allocated, r.request.currency)}</td>
                    <td>
                      {r.evaluation.verified ? "Verified" : "Review required"}
                    </td>
                    <td>{new Date(r.created).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Latest execution activity</h2>
        </div>
        <div className="panel-pad">
          {history[0]?.trace.map((t) => (
            <div className="stage-line" key={t.stage}>
              <span>{t.stage}</span>
              <small>
                {t.status} · {t.duration} ms
              </small>
            </div>
          )) ?? (
            <p className="muted">
              Execution events appear here after a campaign runs.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
