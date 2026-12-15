import {z} from "zod";
import {channel} from "./model";
import {interpretation} from "./ai-schema";

// Gemini extracts literal spans. The server converts amounts and enforces bounds.
const literal=z.string().trim().min(1).max(60);
const quoted=interpretation.extend({
 budget:literal.optional(), maxCPA:literal.nullable().optional(), minROAS:literal.nullable().optional(),
 rules:z.array(z.object({channel,min:literal.optional(),max:literal.nullable().optional()}).strict()).min(1).max(5).optional()
});
export const quotedInterpretation=quoted;
const multipliers:Record<string,bigint>={k:1000n,thousand:1000n,m:1000000n,million:1000000n,lakh:100000n,crore:10000000n};
function numberInBrief(value:string,brief:string){
 // Match complete numeric tokens so "20" cannot be substituted for "120".
 const tokens=brief.match(/(?<![\w.,+-])[+-]?\d[\d,]*(?:\.\d+)?(?:\s*(?:thousand|million|lakh|crore|[km])\b)?/gi)||[];
 if(!tokens.some(t=>t.toLowerCase()===value.toLowerCase()))throw new Error("Amount missing from brief");
}
function minorUnits(value:string,brief:string){
 numberInBrief(value,brief);
 const parts=/^(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.(\d+))?\s*(thousand|million|lakh|crore|k|m)?$/i.exec(value);
 if(!parts)throw new Error("Unsupported amount");
 const decimals=parts[2]??"",scale=10n**BigInt(decimals.length);
 const numerator=BigInt(parts[1].replaceAll(",","")+decimals)*100n*(multipliers[parts[3]?.toLowerCase()]??1n);
 if(numerator%scale!==0n)throw new Error("Fractional minor unit");
 return Number(numerator/scale);
}
export function normalizeInterpretation(raw:z.infer<typeof quoted>,brief:string){
 const {budget,maxCPA,minROAS,rules,...text}=raw;
 if(typeof minROAS==="string"){numberInBrief(minROAS,brief);if(!/^\d+(?:\.\d+)?$/.test(minROAS))throw new Error("Invalid ROAS");}
 return interpretation.parse({...text,...(budget===undefined?{}:{budget:minorUnits(budget,brief)}),
 ...(maxCPA===undefined?{}:{maxCPA:maxCPA===null?null:minorUnits(maxCPA,brief)}),
 ...(minROAS===undefined?{}:{minROAS:minROAS===null?null:Number(minROAS)}),
 ...(rules?{rules:rules.map(r=>({channel:r.channel,min:r.min?minorUnits(r.min,brief):0,max:r.max?minorUnits(r.max,brief):null}))}:{})});
}

