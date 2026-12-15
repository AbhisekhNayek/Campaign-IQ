import {describe,it,expect} from "vitest";
import {demoEvidence,demoRequest} from "../lib/demo";
import {allocate,temporalReason} from "../lib/engine";
import {evaluate} from "../lib/evaluator";
import {runCampaign,finalizePlan} from "../lib/pipeline";
import {Campaign,Evidence,stages} from "../lib/model";

const request:Campaign={...demoRequest,budget:100,rules:[{channel:"Paid search",min:0,max:null},{channel:"Paid social",min:0,max:null}]};
const source=demoEvidence[0];
const delivery:Evidence={...source,kind:"Delivery",context:{type:"Delivery",placement:"Placement A",periodStart:"2026-03-01",periodEnd:"2026-08-01"}};
describe("decision integrity regressions",()=>{
 it("excludes delivery observations whose actual period ends after the reported cutoff",()=>{
   expect(temporalReason(delivery,request.asOf)).toMatch(/delivery/i);
 });
 it("withholds verification if cited delivery data includes future activity",()=>{
   const plan=allocate(request,[source]);
   expect(evaluate(request,[delivery],plan).verified).toBe(false);
 });
 it("excludes sources even a fraction of a millisecond beyond the cutoff",()=>{
   const cfg={...request,asOf:"2026-06-30T12:00:00.00005Z"};
   const later={...source,availableAt:"2026-06-30T17:30:00.000051+05:30"};
   expect(temporalReason(later,cfg.asOf)).toMatch(/unavailable/i);
   expect(evaluate(cfg,[later],allocate(cfg,[source])).verified).toBe(false);
   expect(temporalReason({...later,availableAt:"2026-06-30T17:30:00.0000500+05:30"},cfg.asOf)).toBeNull();
 });
 it("detects an inferior allocation when two rational rates round to the same floating-point value",()=>{
   const rows:Evidence[]=[{...source,spend:99999999999,conversions:99999999998},{...source,id:"better",channel:"Paid social",spend:100000000000,conversions:99999999999}];
   const correct=allocate(request,rows),inferior=allocate(request,rows,true);
   expect(correct.allocations[0].channel).toBe("Paid social");
   expect(evaluate(request,rows,correct).verified).toBe(true);
   expect(evaluate(request,rows,inferior).verified).toBe(false);
 });
 it("rejects a noncanonical distribution when outcome rates are exactly tied",()=>{
   const rows:Evidence[]=[source,{...source,channel:"Paid social",id:"tie"}];
   const result=allocate(request,rows);const altered=structuredClone(result);
   for(const row of altered.allocations){const other=result.allocations.find(a=>a.channel!==row.channel)!;row.amount=other.amount;row.expected=other.expected;}
   expect(evaluate(request,rows,altered).verified).toBe(false);
 });
 it("enforces decimal ROAS thresholds at full precision",()=>{
  const row={...source,spend:99999999999,revenue:99999999998};
  const cfg={...request,minROAS:0.99999999999};
  expect(row.revenue/row.spend).toBe(cfg.minROAS);
  expect(()=>allocate(cfg,[row])).toThrow(/eligible/);
  expect(evaluate(cfg,[row],allocate(request,[row])).verified).toBe(false);
 });
 it("blocks release of a plan with a failed independent evaluation",()=>{
   const plan=allocate(request,[source]);plan.allocations[0].refs=[];
   expect(()=>finalizePlan(plan,evaluate(request,[source],plan))).toThrow(/verification failed/i);
 });
 it("uses normalized request and evidence in direct pipeline calls",async()=>{
  const r=await runCampaign({request:{...request,audience:"  Growth teams  "},evidence:[{...source,audience:" Growth teams ",source:"  "+source.source}]});expect(r.request.audience).toBe("Growth teams");expect(r.evidence[0].source).toBe(source.source);expect(r.evaluation.verified).toBe(true);
 });
 it("completes the eight stages in order with one execution and fingerprint",async()=>{
   const result=await runCampaign({request:demoRequest,evidence:demoEvidence});
   expect(result.trace.map(t=>t.stage)).toEqual(stages);
   expect(result.trace.every(t=>t.executionId===result.id && t.fingerprint===result.fingerprint && t.engineVersion===result.engineVersion)).toBe(true);
   expect(result.plan.allocations.flatMap(a=>a.refs)).not.toContain("SYN-LATE");
   expect(result.evaluation.verified).toBe(true);
 });
});
