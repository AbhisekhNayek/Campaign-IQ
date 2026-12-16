"use client";
import { Campaign, channels, objectives } from "@/lib/model";
import { Field } from "./common";
export function CampaignForm({
  value: r,
  onChange,
  compact = false,
}: {
  value: Campaign;
  onChange: (r: Campaign) => void;
  compact?: boolean;
}) {
  function patch(v: Partial<Campaign>) {
    onChange({ ...r, ...v });
  }
  const minor = (s: string) => Math.round(Number(s) * 100);
  function unit(s: string | null | number | undefined) {
    return typeof s === "number" ? s / 100 : "";
  }
  return (
    <div className="campaign-form">
      {!compact && (
        <Field label="Campaign name">
          <input
            required
            maxLength={100}
            value={r.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </Field>
      )}
      <div className="form-grid">
        <Field label="Optimization objective">
          <select
            value={r.objective}
            onChange={(e) =>
              patch({
                objective: e.target.value as Campaign["objective"],
                outcomeTarget: undefined,
              })
            }
          >
            {objectives.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
        <Field label="Total budget">
          <input
            required
            type="number"
            min=".01"
            step=".01"
            value={unit(r.budget)}
            onChange={(e) => patch({ budget: minor(e.target.value) })}
          />
        </Field>
        {!compact && (
          <>
            <Field label="Currency">
              <select
                value={r.currency}
                onChange={(e) =>
                  patch({ currency: e.target.value as Campaign["currency"] })
                }
              >
                {["USD", "EUR", "GBP", "INR"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Target audience">
              <input
                value={r.audience}
                placeholder="Any audience"
                onChange={(e) => patch({ audience: e.target.value })}
              />
            </Field>
            <Field label="Campaign start">
              <input
                required
                type="date"
                value={r.start}
                onChange={(e) => patch({ start: e.target.value })}
              />
            </Field>
            <Field label="Campaign end">
              <input
                required
                type="date"
                value={r.end}
                onChange={(e) => patch({ end: e.target.value })}
              />
            </Field>
            <Field label="Decision cutoff (UTC)">
              <input
                required
                type="datetime-local"
                step="1"
                value={
                  r.asOf ? new Date(r.asOf).toISOString().slice(0, 19) : ""
                }
                onChange={(e) =>
                  patch({
                    asOf: e.target.value
                      ? new Date(e.target.value + "Z").toISOString()
                      : "",
                  })
                }
              />
            </Field>
          </>
        )}
      </div>
      <div className="form-grid">
        <Field
          label={
            r.objective === "Revenue"
              ? "Minimum revenue target (" + r.currency + ")"
              : "Minimum " + r.objective.toLowerCase() + " target"
          }
        >
          <input
            type="number"
            min={r.objective === "Revenue" ? ".01" : "1"}
            step={r.objective === "Revenue" ? ".01" : "1"}
            placeholder="Optional"
            value={
              r.objective === "Revenue"
                ? unit(r.outcomeTarget)
                : (r.outcomeTarget ?? "")
            }
            onChange={(e) =>
              patch({
                outcomeTarget: e.target.value
                  ? r.objective === "Revenue"
                    ? minor(e.target.value)
                    : Number(e.target.value)
                  : undefined,
              })
            }
          />
        </Field>
        <Field label="Contribution margin (%)">
          <input
            type="number"
            min="0"
            max="100"
            step=".01"
            placeholder="100 · gross revenue"
            value={unit(r.contributionMarginBps)}
            onChange={(e) =>
              patch({
                contributionMarginBps: e.target.value
                  ? minor(e.target.value)
                  : undefined,
              })
            }
          />
        </Field>
      </div>
      <p className="muted">
        A minimum outcome target activates minimum-cost allocation. Revenue
        targets use {r.currency}.
      </p>
      {r.outcomeTarget === undefined && (
        <label className="inline-label">
          <input
            type="checkbox"
            checked={r.allowUnallocated ?? false}
            onChange={(e) => patch({ allowUnallocated: e.target.checked })}
          />
          Allow unallocated budget
        </label>
      )}
      <Field label="Justification for spending above historical support">
        <textarea
          rows={2}
          maxLength={300}
          placeholder="Optional · leave blank to cap each channel at its observed spend"
          value={r.extrapolationReason ?? ""}
          onChange={(e) =>
            patch({ extrapolationReason: e.target.value || undefined })
          }
        />
      </Field>
      <fieldset>
        <legend>Channel spending limits · {r.currency}</legend>
        <div className="limit-head">
          <span>Channel</span>
          <span>Minimum</span>
          <span>Maximum</span>
        </div>
        {channels.map((c) => {
          const rule = r.rules.find((x) => x.channel === c);
          return (
            <div className="limit-row" key={c}>
              <label>
                <input
                  type="checkbox"
                  checked={!!rule}
                  onChange={(e) =>
                    patch({
                      rules: e.target.checked
                        ? [...r.rules, { channel: c, min: 0, max: null }]
                        : r.rules.filter((x) => x.channel !== c),
                    })
                  }
                />
                {c}
              </label>
              {(["min", "max"] as const).map((k) => (
                <input
                  key={k}
                  aria-label={c + " " + k}
                  disabled={!rule}
                  type="number"
                  min="0"
                  step=".01"
                  placeholder={k === "max" ? "Unbounded" : "0"}
                  value={unit(rule?.[k] ?? null)}
                  onChange={(e) =>
                    patch({
                      rules: r.rules.map((s) =>
                        s.channel === c
                          ? {
                              ...s,
                              [k]:
                                e.target.value === "" && k === "max"
                                  ? null
                                  : minor(e.target.value),
                            }
                          : s,
                      ),
                    })
                  }
                />
              ))}
            </div>
          );
        })}
      </fieldset>
      <div className="form-grid">
        <Field label={"Maximum CPA (" + r.currency + ")"}>
          <input
            type="number"
            min=".01"
            step=".01"
            placeholder="Optional"
            value={unit(r.maxCPA)}
            onChange={(e) =>
              patch({ maxCPA: e.target.value ? minor(e.target.value) : null })
            }
          />
        </Field>
        <Field label="Minimum ROAS (×)">
          <input
            type="number"
            min="0"
            step="any"
            placeholder="Optional"
            value={r.minROAS ?? ""}
            onChange={(e) =>
              patch({ minROAS: e.target.value ? Number(e.target.value) : null })
            }
          />
        </Field>
      </div>
    </div>
  );
}
