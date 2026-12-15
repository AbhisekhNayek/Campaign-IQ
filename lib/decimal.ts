/** Exact fraction for a validated, nonnegative numeric request threshold.
 * The canonical decimal spelling of the request value defines its precision.
 */
export function thresholdFraction(value:number):{numerator:bigint,denominator:bigint}{
 const [mantissa,exponent="0"]=value.toString().split("e");
 const [whole,fraction=""]=mantissa.split(".");
 const digits=BigInt(whole+fraction);
 const places=fraction.length-Number(exponent);
 return places>=0?{numerator:digits,denominator:10n**BigInt(places)}:{numerator:digits*10n**BigInt(-places),denominator:1n};
}

