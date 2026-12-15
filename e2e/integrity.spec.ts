import {expect,test} from "@playwright/test";
import {demoRequest,demoEvidence} from "../lib/demo";
import type {Result} from "../lib/model";

test("a delayed verification response stays with the campaign that requested it",async({page,request})=>{
 const decisions:Result[]=[];
 for(const budget of [12000000,9000000]){
   const response=await request.post("/api/campaigns/run",{data:{request:{...demoRequest,budget,name:"Plan "+budget},evidence:demoEvidence}});
   expect(response.ok()).toBe(true);decisions.push(await response.json());
 }
 await page.addInitScript(rows=>localStorage.setItem("ciq.history.v1",JSON.stringify(rows)),decisions);
 await page.goto("/workspace/evaluator");
 let release!:()=>void;const hold=new Promise<void>(resolve=>{release=resolve;});
 const sent=page.waitForRequest(r=>r.url().endsWith("/api/evaluate"));
 await page.route("**/api/evaluate",async route=>{
   const real=await route.fetch();await hold;await route.fulfill({response:real});
 });
 await page.getByRole("button",{name:"Re-evaluate"}).click();await sent;
 await page.getByRole("combobox",{name:"Campaign to evaluate"}).selectOption(decisions[1].id);
 release();await expect(page.getByRole("button",{name:"Re-evaluate"})).toBeEnabled();
 const budgetRow=page.getByRole("row").filter({has:page.getByRole("cell",{name:"Budget conservation",exact:true})});
 await expect(budgetRow.getByRole("cell",{name:"9000000",exact:true})).toHaveCount(2);
});

test("infeasible execution exposes the failed stage and skipped downstream gate",async({page})=>{
 await page.goto("/workspace/studio");
 await page.getByRole("spinbutton",{name:"Total budget",exact:true}).fill("1");
 await page.getByRole("button",{name:"Run campaign"}).click();
 await expect(page.getByRole("alert").filter({hasText:"minimum"})).toBeVisible();
 await expect(page.getByText("Verified plan",{exact:true})).toHaveCount(0);
 await page.getByRole("link",{name:"Agent Workflow",exact:true}).click();
 const inspect=page.getByRole("combobox",{name:"Inspect stage"});
 await inspect.selectOption("4");await expect(page.locator("pre")).toContainText('"status": "Failed"');
 await inspect.selectOption("7");await expect(page.locator("pre")).toContainText('"status": "Skipped"');
});

