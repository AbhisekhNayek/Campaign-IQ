"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  ChartNoAxesCombined,
  CircleCheck,
  Clock3,
  Database,
  Plus,
} from "lucide-react";
import { channels, money, num } from "@/lib/model";
import { Button } from "@/components/ui/button";
import { DataTable, Empty, Heading, Stat } from "./common";
import { useWorkspace } from "./state";

export default function Overview() {
  const { history, open, prefs } = useWorkspace();
  const [unit, setUnit] = useState(
    history[0]?.request.currency ?? prefs.currency,
  );
  const [channel, setChannel] = useState<string | null>(null);
  const router = useRouter();
  const list = history.filter((r) => r.request.currency === unit);
  const requested = list.reduce((sum, r) => sum + r.request.budget, 0);
  const allocated = list.reduce((sum, r) => sum + r.plan.allocated, 0);
  const data = channels
    .map((name) => {
      const amounts = list.map(
        (r) => r.plan.allocations.find((a) => a.channel === name)?.amount ?? 0,
      );
      return {
        name,
        spend: amounts.reduce((sum, amount) => sum + amount, 0),
        campaigns: amounts.filter((amount) => amount > 0).length,
      };
    })
    .filter((row) => row.spend > 0);
  const selected = data.find((row) => row.name === channel);
  const last = history[0];

  return (
    <>
      <Heading
        title="Overview"
        desc="Track campaign decisions, spending and independent evaluations."
        action={
          <Button asChild>
            <Link href="/workspace/studio">
              <Plus size={15} />
              New campaign
            </Link>
          </Button>
        }
      />
      <div className="summary-rail">
        <div className="section-line">
          <h2>Budget summary</h2>
          <label className="currency-filter">
            Reporting currency{" "}
            <select
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value as typeof unit);
                setChannel(null);
              }}
            >
              {["USD", "EUR", "GBP", "INR"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="stats five">
          <Stat label="Total campaigns" value={history.length} />
          <Stat
            label="Requested budget"
            value={money(requested, unit, requested % 100 === 0 ? 0 : 2)}
          />
          <Stat
            label="Allocated budget"
            value={money(allocated, unit, allocated % 100 === 0 ? 0 : 2)}
          />
          <Stat
            label="Remaining budget"
            value={money(
              requested - allocated,
              unit,
              (requested - allocated) % 100 === 0 ? 0 : 2,
            )}
          />
          <Stat
            label="Evaluated campaigns"
            value={history.filter((r) => r.evaluation.checks.length).length}
          />
        </div>
      </div>
      {!history.length && (
        <section className="panel overview-onboard">
          <Empty
            title="Your first decision starts here"
            desc="Run the prefilled synthetic campaign or import your own evidence to see a verified budget allocation."
          />
          <div className="onboard-links">
            <Link href="/workspace/evidence">
              <Database size={16} /> Inspect the evidence{" "}
              <ArrowRight size={14} />
            </Link>
            <Link href="/workspace/workflow">
              <CircleCheck size={16} /> See how plans are verified{" "}
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      )}
      {history.length > 0 && (
        <div className="two-col">
          <section className="panel">
            <div className="panel-head">
              <h2>Budget distribution</h2>
              <span className="pill">{unit}</span>
            </div>
            {data.length ? (
              <div className="panel-pad allocation-chart">
                <div
                  className="allocation-segments"
                  aria-label="Allocated budget share by channel"
                >
                  {data.map((row, index) => (
                    <span
                      key={row.name}
                      style={{
                        flex: row.spend,
                        background: "var(--chart-" + index + ")",
                      }}
                    />
                  ))}
                </div>
                {data.map((row, index) => (
                  <button
                    type="button"
                    key={row.name}
                    className="allocation-legend"
                    aria-pressed={channel === row.name}
                    onClick={() =>
                      setChannel(channel === row.name ? null : row.name)
                    }
                  >
                    <i style={{ background: "var(--chart-" + index + ")" }} />
                    <span>{row.name}</span>
                    <strong>{money(row.spend, unit)}</strong>
                    <span>{num((row.spend / allocated) * 100, 1)}%</span>
                  </button>
                ))}
                {selected && (
                  <p className="allocation-detail">
                    Allocated across {selected.campaigns}{" "}
                    {selected.campaigns === 1 ? "campaign" : "campaigns"}.
                  </p>
                )}
              </div>
            ) : (
              <Empty
                title="No allocations in this currency"
                desc="Change the reporting currency to view existing allocations."
                cta={false}
              />
            )}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Channel comparison</h2>
              <span className="micro">CAMPAIGN COUNT</span>
            </div>
            {data.length ? (
              <div className="chart count-chart">
                <ResponsiveContainer width="100%" height={222}>
                  <BarChart
                    data={data}
                    layout="vertical"
                    margin={{ left: 4, right: 20, top: 13, bottom: 2 }}
                    accessibilityLayer
                  >
                    <CartesianGrid
                      horizontal={false}
                      stroke="var(--line)"
                      strokeDasharray="3 4"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      domain={[
                        0,
                        Math.max(...data.map((row) => row.campaigns)),
                      ]}
                      tickCount={Math.min(6, list.length + 1)}
                      tick={{ fill: "var(--muted)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={82}
                      tick={{ fill: "var(--ink)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--hover)" }}
                      contentStyle={{
                        background: "var(--surface)",
                        border: "1px solid var(--line)",
                        color: "var(--ink)",
                      }}
                      itemStyle={{ color: "var(--ink)" }}
                    />
                    <Bar
                      name="Campaigns"
                      dataKey="campaigns"
                      fill="var(--chart-0)"
                      barSize={15}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty
                title="No channels to compare"
                desc="Channel counts appear after a campaign runs in this currency."
                cta={false}
              />
            )}
          </section>
        </div>
      )}
      <div className="overview-records">
        <section className="panel">
          <div className="panel-head">
            <h2>
              <ChartNoAxesCombined size={17} />
              Recent campaign decisions
            </h2>
            <Link className="text-link" href="/workspace/history">
              History <ArrowRight size={14} />
            </Link>
          </div>
          {history.length ? (
            <DataTable label="Recent decision records">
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
                        <span className="pill">
                          {r.evaluation.verified
                            ? "Verified"
                            : "Review required"}
                        </span>
                      </td>
                      <td>{new Date(r.created).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTable>
          ) : (
            <p className="panel-pad muted">
              Completed campaigns will appear here.
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>
              <Clock3 size={16} />
              Latest execution
            </h2>
          </div>
          <div className="panel-pad">
            {last ? (
              last.trace.map((t) => (
                <div className="stage-line" key={t.stage}>
                  <span>{t.stage}</span>
                  <small>
                    {t.status}
                    {t.duration === null ? "" : " · " + t.duration + " ms"}
                  </small>
                </div>
              ))
            ) : (
              <p className="muted">
                Stage activity will appear after the first run.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
