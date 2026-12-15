import {describe,it,expect} from "vitest";
import {normalizeInterpretation} from "../lib/quoted-input";
describe("grounded semantic amounts",()=>{
 it.each([["1,234.56",123456],["1.05k",105000],["10 lakh",100000000],["1,25,000",12500000],["0.01",1]])("converts %s exactly on the server",(raw,minor)=>{const amount=String(raw);expect(normalizeInterpretation({notes:"",budget:amount},"Budget $"+amount).budget).toBe(minor);});
 it.each([["20","Budget $120"],["99","Budget $90"],["0.001","Budget $0.001"],["100","Budget 100k"],["10","Budget -10"]])("rejects ungrounded or unsupported %s in %s",(budget,brief)=>expect(()=>normalizeInterpretation({budget,notes:""},brief)).toThrow());
 it("converts explicit rules and requirements without creating omitted fields",()=>{const draft=normalizeInterpretation({rules:[{channel:"Email",max:"50.01"}],maxCPA:"2",minROAS:"1.5",notes:"Review dates"},"Email cap $50.01, CPA $2 and ROAS 1.5");expect(draft).toEqual({rules:[{channel:"Email",min:0,max:5001}],maxCPA:200,minROAS:1.5,notes:"Review dates"});});
});

