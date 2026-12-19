import { channels, money, num, type Result } from "./model";
export type ComparablePlan = Pick<Result, "request" | "plan" | "evaluation">;

function change(value: number, format: (value: number) => string) {
  return (value > 0 ? "+" : value < 0 ? "−" : "") + format(Math.abs(value));
}

export function comparePlans(from: ComparablePlan, to: ComparablePlan) {
  const sameObjective = from.request.objective === to.request.objective;
  const sameCurrency = from.request.currency === to.request.currency;
  const currency = to.request.currency;
  const revenue = to.request.objective === "Revenue";
  const amount = (v: number) => money(v, currency);
  const projected = (v: number) => (revenue ? amount(v) : num(v));
  const unitCost = (value: ComparablePlan) =>
    value.plan.expected > 0 ? value.plan.allocated / value.plan.expected : null;
  const before = unitCost(from),
    after = unitCost(to);
  const status = new Map(
    from.evaluation.checks.map((check) => [check.name, check]),
  );
  const current = new Map(
    to.evaluation.checks.map((check) => [check.name, check]),
  );
  return {
    allocated: sameCurrency
      ? change(to.plan.allocated - from.plan.allocated, amount)
      : null,
    projected:
      sameObjective && (!revenue || sameCurrency)
        ? change(to.plan.expected - from.plan.expected, projected)
        : null,
    cost:
      sameObjective && sameCurrency && before !== null && after !== null
        ? change(after - before, revenue ? (v) => num(v) + "×" : amount)
        : null,
    channels: channels.flatMap((channel) => {
      const a =
        from.plan.allocations.find((row) => row.channel === channel)?.amount ??
        0;
      const b =
        to.plan.allocations.find((row) => row.channel === channel)?.amount ?? 0;
      return a || b
        ? [
            {
              channel,
              from: money(a, from.request.currency),
              to: money(b, currency),
              change: sameCurrency ? change(b - a, amount) : null,
            },
          ]
        : [];
    }),
    checks: [...new Set([...status.keys(), ...current.keys()])].flatMap(
      (name) => {
        const a = status.get(name),
          b = current.get(name);
        if (
          a?.status === b?.status &&
          a?.actual === b?.actual &&
          a?.expected === b?.expected
        )
          return [];
        return [
          {
            name,
            from: a?.status ?? "Absent",
            to: b?.status ?? "Absent",
            fromValue: a?.actual,
            toValue: b?.actual,
            fromExpected: a?.expected !== b?.expected ? a?.expected : undefined,
            toExpected: a?.expected !== b?.expected ? b?.expected : undefined,
          },
        ];
      },
    ),
  };
}
