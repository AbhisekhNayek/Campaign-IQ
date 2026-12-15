import {Evidence,recordSchema} from "./model";
export function canonicalEvidence(rows:Evidence[]){
 return JSON.stringify([...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(row=>recordSchema.parse(row)));
}
export async function browserFingerprint(rows:Evidence[]){
 const bytes=new TextEncoder().encode(canonicalEvidence(rows));
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
}

