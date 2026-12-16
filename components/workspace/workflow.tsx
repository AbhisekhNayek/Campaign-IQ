"use client";
import { useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  Handle,
  Position,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Maximize2, Box, Layers3, ShieldCheck, Activity } from "lucide-react";
import { stages } from "@/lib/model";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "./state";
import { Heading } from "./common";
const desc = [
  "Receives the campaign budget and decision context.",
  "Validates the typed campaign configuration.",
  "Loads source records and computes their dataset fingerprint.",
  "Excludes future and undated evidence.",
  "Computes pooled rates and solves bounded allocation.",
  "Builds the proposed allocation and a feasible baseline.",
  "Recomputes the decision checks from source records.",
  "Returns the plan with its verification results.",
  "Interprets language and creative input when requested.",
  "Captures structured stage events, durations and references.",
];
const names = [...stages, "Gemini assistance", "Trace & monitoring"];
function StageNode({
  data,
}: {
  data: { title: string; status: string; index: number };
}) {
  const Icon =
    data.index === 6
      ? ShieldCheck
      : data.index === 9
        ? Activity
        : data.index === 8
          ? Layers3
          : Box;
  return (
    <div className="flow-node">
      <Handle type="target" position={Position.Left} />
      <div>
        <Icon size={14} />
        <b>{data.title}</b>
      </div>
      <small>{data.status}</small>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { stage: StageNode };
const pos = [
  [0, 100],
  [205, 100],
  [410, 100],
  [615, 100],
  [820, 100],
  [1025, 100],
  [1230, 100],
  [1435, 100],
  [205, -45],
  [700, 265],
];
export default function Workflow() {
  const { trace } = useWorkspace();
  const aiCall = trace.find((t) => t.stage === "Request understanding")?.outputs
    .geminiCall;
  const [selected, setSelected] = useState(0),
    frame = useRef<HTMLDivElement>(null),
    [expanded, setExpanded] = useState(false);
  const nodes: Node[] = names.map((title, i) => ({
    id: String(i),
    type: "stage",
    position: { x: pos[i][0], y: pos[i][1] },
    data: {
      title,
      index: i,
      status:
        i === 8
          ? aiCall
            ? "Completed"
            : "Skipped"
          : i === 9
            ? trace.length
              ? "Completed"
              : "Pending"
            : (trace.find((t) => t.stage === title)?.status ?? "Pending"),
    },
  }));
  const edge = (a: number, b: number, dashed = false): Edge => ({
    id: a + "-" + b,
    source: String(a),
    target: String(b),
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, color: "#888" },
    style: { stroke: "#888", strokeDasharray: dashed ? "5 4" : undefined },
  });
  const edges = [
    ...stages.slice(1).map((_, i) => edge(i, i + 1)),
    edge(8, 1, true),
    ...stages.map((_, i) => edge(i, 9, true)),
  ];
  const event = trace.find((t) => t.stage === names[selected]);
  return (
    <>
      <Heading
        title="Agent Workflow"
        desc="Inspect stage inputs, outputs and verification events from the current execution."
      />
      <div
        ref={frame}
        className={"flow-wrap panel " + (expanded ? "full-flow" : "")}
      >
        <div className="panel-head">
          <h2>Execution architecture</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setExpanded(!expanded)}
          >
            <Maximize2 size={14} />
            {expanded ? "Exit fullscreen" : "Fullscreen"}
          </Button>
        </div>
        <div className="flow-stage-index" aria-label="Execution stages">
          {nodes.map((node, index) => (
            <button
              key={node.id}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <span>{names[index]}</span>
              <small>{String(node.data.status)}</small>
            </button>
          ))}
        </div>
        <div className="flow-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            nodesDraggable={false}
            nodesConnectable={false}
            onNodeClick={(_, n) => setSelected(Number(n.id))}
            fitView
            minZoom={0.2}
            maxZoom={2}
            fitViewOptions={{ padding: 0.08 }}
          >
            <Background color="#bbb" gap={20} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Stage inspection</h2>
          <select
            aria-label="Inspect stage"
            value={selected}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            {names.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="panel-pad">
          <h3>{names[selected]}</h3>
          <p>{desc[selected]}</p>
          {selected === 8 ? (
            <pre>
              {aiCall
                ? JSON.stringify(aiCall, null, 2)
                : "Skipped · no brief interpretation recorded for this execution."}
            </pre>
          ) : selected === 9 ? (
            <pre>
              {JSON.stringify(
                trace.map((t) => ({
                  stage: t.stage,
                  status: t.status,
                  duration: t.duration,
                })),
                null,
                2,
              )}
            </pre>
          ) : event ? (
            <pre>{JSON.stringify(event, null, 2)}</pre>
          ) : (
            <p className="muted">
              Pending · run a campaign to inspect this stage.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
