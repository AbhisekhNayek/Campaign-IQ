"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, Download, Trash2 } from "lucide-react";
import { ActionMenu } from "./action-menu";
import { useToast } from "./toasts";
import { download } from "@/lib/client";
import { money } from "@/lib/model";
import { DataTable, Empty, Heading } from "./common";
import { useWorkspace } from "./state";
import { demoEvidence } from "@/lib/demo";
export default function History() {
  const { history, open, remove, setDraft, setEvidence, setDraftAssistance } =
      useWorkspace(),
    router = useRouter(),
    notify = useToast(),
    [q, setQ] = useState(""),
    [filter, setFilter] = useState("All decisions"),
    [order, setOrder] = useState("Newest first");
  const list = history
    .filter(
      (r) =>
        r.request.name.toLowerCase().includes(q.toLowerCase()) &&
        (filter === "All decisions" ||
          r.evaluation.verified === (filter === "Verified")),
    )
    .sort((a, b) =>
      order === "Name A–Z"
        ? a.request.name.localeCompare(b.request.name)
        : (order === "Newest first" ? -1 : 1) *
          a.created.localeCompare(b.created),
    );
  return (
    <>
      <Heading
        title="Campaign History"
        desc="Reopen, duplicate and export decisions from this device."
      />
      <div className="toolbar">
        <input
          aria-label="Search campaigns"
          placeholder="Search campaigns…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Filter decisions"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All decisions", "Verified", "Requires review"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Sort decisions"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          {["Newest first", "Oldest first", "Name A–Z"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <section className="panel">
        {!list.length ? (
          <Empty
            title={
              history.length
                ? "No matching campaigns"
                : "No campaign history yet"
            }
            desc={
              history.length
                ? "Try another search or filter."
                : "Run a campaign to create your first decision record."
            }
          />
        ) : (
          <DataTable label="Campaign history table">
            <table>
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Budget</th>
                  <th>Decision</th>
                  <th>Dataset</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.request.name}
                      <small>{new Date(r.created).toLocaleString()}</small>
                    </td>
                    <td>{money(r.plan.allocated, r.request.currency)}</td>
                    <td>
                      {r.evaluation.verified ? "Verified" : "Review required"}
                    </td>
                    <td>
                      {r.evidence === demoEvidence
                        ? "Synthetic ledger"
                        : "Session only"}
                    </td>
                    <td>
                      <ActionMenu label={"Actions for " + r.request.name}>
                        <button
                          type="button"
                          onClick={() => {
                            open(r);
                            router.push("/workspace/studio");
                          }}
                        >
                          <ArrowUpRight size={15} />
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraft({
                              ...r.request,
                              name: r.request.name.slice(0, 93) + " (copy)",
                            });
                            setEvidence(r.evidence);
                            setDraftAssistance(null);
                            notify("Campaign copied to a draft");
                            router.push("/workspace/studio");
                          }}
                        >
                          <Copy size={15} />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            download("campaign.json", r);
                            notify("Campaign export started");
                          }}
                        >
                          <Download size={15} />
                          Export
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm("Delete this campaign from history?")) {
                              remove(r.id);
                              notify("Campaign deleted");
                            }
                          }}
                        >
                          <Trash2 size={15} />
                          Delete
                        </button>
                      </ActionMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
        )}
      </section>
      <p className="muted">
        History is device-specific. Imported evidence and its plans are held in
        this session only.
      </p>
    </>
  );
}
