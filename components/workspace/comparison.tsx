import { comparePlans, type ComparablePlan } from "@/lib/plan-comparison";
import { DataTable } from "./common";
export function PlanComparison({
  from,
  to,
  label,
}: {
  from: ComparablePlan;
  to: ComparablePlan;
  label: string;
}) {
  const comparison = comparePlans(from, to);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{label}</h2>
      </div>
      <div className="panel-pad stack">
        <dl className="comparison-metrics">
          <div>
            <dt>Allocated spend change</dt>
            <dd>{comparison.allocated ?? "Different currencies"}</dd>
          </div>
          <div>
            <dt>Projected outcome change</dt>
            <dd>{comparison.projected ?? "Different outcome units"}</dd>
          </div>
          <div>
            <dt>Projected cost per outcome change</dt>
            <dd>{comparison.cost ?? "Unavailable or different units"}</dd>
          </div>
        </dl>
        <DataTable label="Channel allocation changes">
          <table>
            <thead>
              <tr>
                <th>Channel</th>
                <th>Baseline</th>
                <th>Comparison</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {comparison.channels.length ? (
                comparison.channels.map((row) => (
                  <tr key={row.channel}>
                    <td>{row.channel}</td>
                    <td>{row.from}</td>
                    <td>{row.to}</td>
                    <td>{row.change ?? "Different currencies"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>Neither plan allocates spend.</td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTable>
        <h3>Evaluation changes</h3>
        {comparison.checks.length ? (
          <DataTable label="Changed evaluation checks">
            <table>
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Baseline</th>
                  <th>Comparison</th>
                </tr>
              </thead>
              <tbody>
                {comparison.checks.map((row) => (
                  <tr key={row.name}>
                    <td>{row.name}</td>
                    <td>
                      {row.from}
                      {row.fromExpected && (
                        <small>Expected · {row.fromExpected}</small>
                      )}
                      {row.fromValue && <small>Actual · {row.fromValue}</small>}
                    </td>
                    <td>
                      {row.to}
                      {row.toExpected && (
                        <small>Expected · {row.toExpected}</small>
                      )}
                      {row.toValue && <small>Actual · {row.toValue}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
        ) : (
          <p className="muted">
            No changes in evaluated values or check statuses.
          </p>
        )}
      </div>
    </section>
  );
}
