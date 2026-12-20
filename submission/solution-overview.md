# Solution overview

CampaignIQ turns a campaign brief or structured request into a verified allocation in one Next.js application.

1. **Define the decision.** Set the objective, budget, channel bounds, currency, target and as-of date. A human can review optional Gemini-drafted fields before running the plan.
2. **Select evidence.** Match the snapshot to the decision date, currency, audience and eligible channels. Record which reports were excluded and why.
3. **Plan.** Pool observed rates and solve budget allocation or minimum-cost planning in integer minor currency units.
4. **Verify.** Rebuild the eligibility and calculations independently, check the proposed plan, and release it with source references and a decision fingerprint.
5. **Review.** Compare scenarios, reconstruct the decision at another cutoff, or test altered copies in the Integrity Lab. Inspect the execution trace, print the verified plan, or export the report.

The public demo uses three synthetic cases. Growth illustrates the allocation, Temporal Safety shows what publication dates change, and Decision Integrity shows how the evaluator responds when a copy is corrupted. The same application services power the demo and the editable local workspace. [Demo walkthrough](demo-script.md)
