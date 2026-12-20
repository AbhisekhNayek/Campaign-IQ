# CampaignIQ

**Marketing intelligence, grounded in evidence.**

Marketing teams make spending decisions before every report is available. They need to turn a budget, an objective and channel constraints into a plan they can explain to finance, defend to a reviewer and reproduce later.

CampaignIQ combines a dated evidence snapshot with deterministic budget allocation and an independent release check. A general-purpose language model can help interpret a brief or describe a creative asset. Text generation alone cannot establish which reports were available on the decision date, guarantee that spending limits hold, or prove that a proposed allocation is optimal under a stated model.

CampaignIQ uses TypeScript to filter evidence at an explicit cutoff, pool historical outcome rates, and allocate in integer currency units. It maximizes conversions, clicks or attributed revenue within channel limits, or minimizes spend to reach a specified target. An independent evaluator reconstructs the expected calculations and blocks release when it finds a failed or insufficient-evidence check. The result links allocations to source records and records a replayable fingerprint.

Gemini is optional. It extracts editable brief fields and provides qualitative feedback about images and creative variants. Those creative observations never enter the performance ledger. The public demonstration runs the planner, temporal comparison and evaluator with Gemini disabled.

The result is useful for reviewing campaign proposals, comparing budget alternatives, and explaining why a channel's allocation changed when new evidence became available. Projections are tied to documented historical and linear-response assumptions.

Built for the GeeksforGeeks Build with Codex competition. [Repository README](../README.md)

## Elevator pitch

CampaignIQ turns a marketing budget into a decision you can defend. It uses only evidence available at the cutoff, computes the allocation under explicit constraints, and independently checks the math before release. Optional Gemini helps interpret the brief. The optimizer and evaluator own the numbers.
