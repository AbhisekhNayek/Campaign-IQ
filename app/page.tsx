import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  Database,
  GitBranch,
  Github,
  Layers3,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Brand } from "@/components/brand";
import EngineFigure from "@/components/engine-figure";
import LandingPreview from "@/components/landing-preview";
import { Button } from "@/components/ui/button";
import { PublicTheme } from "@/components/public-theme";
import { demoEvidence, demoRequest } from "@/lib/demo";
import { allocate } from "@/lib/engine";
import { evaluate } from "@/lib/evaluator";

const capabilities = [
  {
    icon: Database,
    title: "Inspect the evidence",
    description:
      "Audit source provenance, reporting dates and availability before a record enters a decision.",
  },
  {
    icon: SlidersHorizontal,
    title: "Compare feasible allocations",
    description:
      "Set objectives, spending limits and performance thresholds. Compare plans against the same evidence.",
  },
  {
    icon: ShieldCheck,
    title: "Verify each recommendation",
    description:
      "Recompute budget totals, evidence eligibility and performance metrics independently of the allocator.",
  },
];

function repositoryUrl() {
  try {
    const url = new URL(process.env.CAMPAIGNIQ_GITHUB_URL ?? "");
    if (
      url.origin === "https://github.com" &&
      !url.username &&
      !url.password &&
      /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)
    )
      return url.href;
  } catch {}
  return null;
}

export default function Home() {
  const repository = repositoryUrl();
  const plan = allocate(demoRequest, demoEvidence);
  const evaluation = evaluate(demoRequest, demoEvidence, plan);
  return (
    <div className="landing">
      <header className="public-nav">
        <div className="site-width nav-inner">
          <Brand />
          <nav aria-label="Primary">
            <a href="#platform">Platform</a>
            <a href="#architecture">Architecture</a>
            <a href="#preview">Demo</a>
          </nav>
          <div className="public-actions">
            {repository && (
              <a
                className="icon-btn"
                href={repository}
                aria-label="GitHub repository"
              >
                <Github size={17} />
              </a>
            )}
            <PublicTheme />
            <Button asChild size="sm">
              <Link href="/workspace">
                Launch workspace <ArrowUpRight size={15} />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main id="main">
        <div className="hero-band">
          <section className="hero site-width">
            <div className="hero-copy">
              <span className="eyebrow">
                <i /> CAMPAIGN DECISION INTELLIGENCE
              </span>
              <h1>
                Marketing intelligence, <em>grounded in evidence.</em>
              </h1>
              <p>
                Turn complex marketing requirements into optimized, explainable
                and independently verified campaign plans.
              </p>
              <div className="cta-row">
                <Button asChild>
                  <Link href="/demo">
                    Try Live Demo <ArrowRight size={16} />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/workspace">Launch workspace</Link>
                </Button>
              </div>
            </div>
            <EngineFigure />
          </section>
        </div>

        <section id="preview" className="site-width section-preview">
          <div className="section-heading">
            <div>
              <h2>Inspect a campaign decision</h2>
              <p>
                Follow a synthetic acquisition plan from allocation to source
                evidence and verification.
              </p>
            </div>
            <Link className="text-link" href="/workspace/studio">
              Run this example <ArrowUpRight size={15} />
            </Link>
          </div>
          <LandingPreview
            campaignName={demoRequest.name}
            budget={demoRequest.budget}
            currency={demoRequest.currency}
            plan={{
              allocated: plan.allocated,
              expected: plan.expected,
              allocations: plan.allocations.map(
                ({ channel, amount, refs }) => ({ channel, amount, refs }),
              ),
            }}
            report={{
              verified: evaluation.verified,
              count: evaluation.checks.length,
              checks: evaluation.checks.slice(0, 4),
            }}
          />
        </section>

        <section id="platform" className="site-width info-section">
          <div className="problem-grid">
            <div>
              <span className="eyebrow">
                <i /> THE ALLOCATION PROBLEM
              </span>
              <h2>Budget decisions need a record you can defend.</h2>
            </div>
            <div>
              <p>
                Campaign briefs, reporting dates and channel results often live
                in different places. When the source data arrives late or
                spending limits conflict, the proposed plan can be hard to
                justify.
              </p>
              <p>
                CampaignIQ records which evidence was available at the cutoff,
                how the budget was allocated and which independent checks
                passed.
              </p>
            </div>
          </div>
          <div className="capabilities">
            {capabilities.map(({ icon: Icon, title, description }) => (
              <article key={title}>
                <Icon size={21} />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="architecture" className="site-width info-section">
          <div className="section-heading">
            <div>
              <h2>How a decision is made</h2>
              <p>
                Brief interpretation, calculation and independent review each
                have a defined role.
              </p>
            </div>
            <Link className="text-link" href="/workspace/workflow">
              Inspect the workflow <GitBranch size={15} />
            </Link>
          </div>
          <div className="arch-pair">
            <article>
              <AudioLines size={22} />
              <h3>Gemini interprets the brief</h3>
              <p>
                Optional semantic assistance extracts editable fields and
                interprets creative assets. You review the campaign
                configuration before execution.
              </p>
            </article>
            <article>
              <Layers3 size={22} />
              <h3>TypeScript makes the decision</h3>
              <p>
                The engine filters evidence at the cutoff and allocates integer
                currency units. A separate evaluator recomputes eligibility,
                metrics and constraints before release.
              </p>
            </article>
          </div>
        </section>
        <section className="site-width info-section">
          <div className="landing-cta">
            <div>
              <span className="eyebrow">
                <Check size={14} /> CAMPAIGN STUDIO
              </span>
              <h2>Build your first campaign plan</h2>
              <p>
                Start with the synthetic ledger or import your own evidence.
              </p>
            </div>
            <Button asChild>
              <Link href="/workspace/studio">
                Open Campaign Studio <ArrowRight size={16} />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <footer>
        <div className="site-width line-between">
          <Brand />
          <nav aria-label="Footer">
            <a href="#platform">Platform</a>
            <a href="#architecture">Architecture</a>
            {repository && (
              <a href={repository}>
                GitHub <ArrowUpRight size={13} />
              </a>
            )}
            <Link href="/workspace">
              Workspace <ArrowUpRight size={13} />
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
