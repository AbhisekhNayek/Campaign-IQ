import Link from "next/link";
import { Reveal } from "@/components/reveal";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Box,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  Database,
  GitBranch,
  Layers3,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Brand } from "@/components/brand";
import EngineFigure from "@/components/engine-figure";
import LandingPreview from "@/components/landing-preview";
import { Button } from "@/components/ui/button";
export default function Home() {
  return (
    <div className="landing">
      <header className="public-nav">
        <div className="site-width nav-inner">
          <Brand />
          <nav aria-label="Primary">
            <a href="#platform">Platform</a>
            <a href="#architecture">Architecture</a>
            <a href="#workflow">Workflow</a>
          </nav>
          <Button asChild size="sm">
            <Link href="/workspace">
              Launch workspace <ArrowUpRight size={15} />
            </Link>
          </Button>
        </div>
      </header>
      <main id="main">
        <section className="hero site-width">
          <div className="hero-copy">
            <span className="eyebrow">
              <i /> MARKETING DECISION INTELLIGENCE
            </span>
            <h1>
              Marketing intelligence,
              <br />
              <em>grounded in evidence.</em>
            </h1>
            <p>
              Turn complex marketing briefs into verified campaign plans with
              traceable evidence and deterministic budget allocation.
            </p>
            <div className="cta-row">
              <Button asChild>
                <Link href="/workspace">
                  Launch workspace <ArrowRight size={16} />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <a href="#preview">
                  Explore demo <ChevronDown size={15} />
                </a>
              </Button>
            </div>
          </div>
          <Reveal>
            <EngineFigure />
          </Reveal>
        </section>
        <div className="signal-wrap">
          <div className="site-width signal-row">
            {[
              [Database, "Source provenance"],
              [SlidersHorizontal, "Constraint-aware allocation"],
              [ShieldCheck, "Independent verification"],
              [GitBranch, "Reproducible decisions"],
            ].map(([I, s]) => {
              const Icon = I as typeof Database;
              return (
                <span key={String(s)}>
                  <Icon size={17} />
                  {String(s)}
                </span>
              );
            })}
          </div>
        </div>
        <section id="preview" className="site-width section-preview">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                <i /> INTERACTIVE PREVIEW
              </span>
              <h2>Inside the workspace</h2>
            </div>
            <Link className="text-link" href="/workspace/studio">
              Open Campaign Studio <ArrowUpRight size={15} />
            </Link>
          </div>
          <LandingPreview />
        </section>
        <section id="platform" className="site-width info-section">
          <span className="eyebrow">
            <i /> PLATFORM
          </span>
          <h2>From evidence to allocation</h2>
          <div className="capabilities">
            {[
              [
                Database,
                "Inspect every source",
                "Review provenance, reporting dates and availability before a record enters a decision.",
              ],
              [
                ChartNoAxesColumnIncreasing,
                "Compare feasible plans",
                "Set spending limits and compare objectives against observed channel performance.",
              ],
              [
                ShieldCheck,
                "Verify the numbers",
                "Inspect an independent recomputation of budgets, performance metrics and source eligibility.",
              ],
            ].map(([I, t, d]) => {
              const Icon = I as typeof Box;
              return (
                <article key={String(t)}>
                  <Icon size={22} />
                  <h3>{String(t)}</h3>
                  <p>{String(d)}</p>
                </article>
              );
            })}
          </div>
        </section>
        <section id="architecture" className="site-width info-section">
          <span className="eyebrow">
            <i /> SYSTEM ARCHITECTURE
          </span>
          <h2>Two layers. Different responsibilities.</h2>
          <div className="arch-pair">
            <article>
              <Layers3 />
              <h3>Deterministic engine</h3>
              <p>
                TypeScript filters evidence at the decision cutoff, allocates
                integer currency units and evaluates each constraint.
              </p>
            </article>
            <article>
              <AudioLines />
              <h3>Gemini assistance</h3>
              <p>
                Optional semantic interpretation turns briefs into editable
                fields and explains creative assets. You review the request
                before execution.
              </p>
            </article>
          </div>
        </section>
        <section id="workflow" className="site-width info-section">
          <span className="eyebrow">
            <i /> DECISION WORKFLOW
          </span>
          <h2>Follow a campaign decision</h2>
          <div className="workflow-strip">
            {[
              "Define the request",
              "Validate evidence",
              "Allocate the budget",
              "Verify the plan",
            ].map((s, i) => (
              <div key={s}>
                <small>0{i + 1}</small>
                {s}
              </div>
            ))}
          </div>
          <Button asChild>
            <Link href="/workspace/workflow">
              Explore agent workflow <ArrowRight size={16} />
            </Link>
          </Button>
        </section>
      </main>
      <footer>
        <div className="site-width line-between">
          <Brand />
          <span>Campaign decision intelligence</span>
          <Link href="/workspace">Workspace ↗</Link>
        </div>
      </footer>
    </div>
  );
}
