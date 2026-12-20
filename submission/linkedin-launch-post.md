# LinkedIn launch post draft

I built **CampaignIQ** with Codex for the **GeeksforGeeks Build with Codex competition**.

I started with a marketing question: if a team has a fixed budget and reports arriving on different dates, how can it explain what to spend, why, and what it actually knew at decision time?

CampaignIQ filters evidence at an explicit cutoff, computes a budget allocation in TypeScript, and checks the result with an independent evaluator. Each plan carries the source records behind its recommendations. Gemini can help interpret a brief or describe an ad creative, while the optimizer and evaluator handle the numerical decision.

The synthetic demo shows a ₹100,000 allocation, how two late reports change it, and which checks fail when a temporary copy exceeds the budget. The demo runs with Gemini disabled.

One of the most useful parts of building this was making failure visible. A reviewer can follow the execution, compare two cutoffs, or inspect a report that explains exactly why a plan was rejected.

If you review campaign budgets or build optimization tools, I'd be interested in which input you would want to challenge first.

#BuildWithCodex #Nextjs #TypeScript #MarketingAnalytics
