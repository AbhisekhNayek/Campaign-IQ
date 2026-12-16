"use client";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="panel empty recovery-page">
      <TriangleAlert size={23} />
      <h1>This page couldn’t load</h1>
      <p>Retry the page or return to the workspace overview.</p>
      <div className="actions">
        <Button onClick={reset}>
          <RotateCcw size={15} />
          Retry page
        </Button>
        <Button variant="outline" asChild>
          <Link href="/workspace">Go to overview</Link>
        </Button>
      </div>
    </section>
  );
}
