export type Fraction = { numerator: bigint; denominator: bigint };

export function addFraction(left: Fraction, right: Fraction): Fraction {
  return {
    numerator:
      left.numerator * right.denominator + right.numerator * left.denominator,
    denominator: left.denominator * right.denominator,
  };
}

export function compareFraction(left: Fraction, right: Fraction): bigint {
  return (
    left.numerator * right.denominator - right.numerator * left.denominator
  );
}

export function outcomeFor(
  spend: number,
  outcomes: number,
  observedSpend: number,
): Fraction {
  return {
    numerator: BigInt(spend) * BigInt(outcomes),
    denominator: BigInt(observedSpend),
  };
}
