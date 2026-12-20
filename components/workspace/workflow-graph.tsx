"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CalendarClock,
  ClipboardList,
  Cpu,
  Database,
  FileCheck2,
  FilePenLine,
  Maximize2,
  ScanText,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/button";
import { stages, type Trace } from "@/lib/model";
import type { AICall } from "@/lib/execution-observability";

export const stageNames = [
  ...stages.slice(0, 4),
  "Deterministic TypeScript Engine",
  ...stages.slice(5),
  "Gemini assistance",
  "Monitoring",
] as const;
const icons = [
  ClipboardList,
  ScanText,
  Database,
  CalendarClock,
  Cpu,
  FilePenLine,
  ShieldCheck,
  FileCheck2,
  Sparkles,
  Activity,
];
const positions = [
  [0, 125],
  [275, 125],
  [550, 125],
  [825, 125],
  [825, 279],
  [550, 279],
  [275, 279],
  [0, 279],
  [275, 0],
  [0, 419],
] as const;
const marker = {
  type: MarkerType.ArrowClosed,
  color: "#858585",
  width: 14,
  height: 14,
};
const standard = { stroke: "var(--muted)", strokeWidth: 1.25 };
const edges: Edge[] = [
  ...Array.from({ length: 7 }, (_, i) => ({
    id: i + "-" + (i + 1),
    source: String(i),
    target: String(i + 1),
    sourceHandle: "out",
    targetHandle: "in",
    type: "smoothstep",
    markerEnd: marker,
    style: standard,
  })),
  {
    id: "semantic",
    source: "8",
    target: "1",
    sourceHandle: "out",
    targetHandle: "assist",
    type: "straight",
    markerEnd: marker,
    style: { ...standard, strokeDasharray: "5 4" },
  },
  ...[4, 5, 6, 7].map((index) => ({
    id: "monitor-" + index,
    source: String(index),
    target: "9",
    sourceHandle: "monitor",
    targetHandle: "tap-" + index,
    type: "straight",
    style: { stroke: "#8d8d8d", strokeWidth: 1, strokeDasharray: "2 4" },
  })),
];
type FlowNode = Node<
  {
    index: number;
    status: string;
    duration: number | null;
    selected: boolean;
    choose: (index: number) => void;
  },
  "stage"
>;

function DiagramNode({ data }: NodeProps<FlowNode>) {
  const { index, status, duration, selected, choose } = data;
  const Icon = icons[index];
  const input =
    index === 4
      ? Position.Top
      : index >= 5 && index <= 7
        ? Position.Right
        : Position.Left;
  const output =
    index === 3 || index === 8
      ? Position.Bottom
      : index >= 4 && index <= 7
        ? Position.Left
        : Position.Right;
  const auxiliary = index >= 8;
  return (
    <div
      className={
        "observatory-node " +
        (index === 9
          ? "monitor-node"
          : index === 8
            ? "ai-node"
            : "pipeline-node")
      }
      data-status={status}
    >
      {index > 0 && index < 8 && (
        <Handle id="in" type="target" position={input} />
      )}
      {index < 7 || index === 8 ? (
        <Handle id="out" type="source" position={output} />
      ) : null}
      {index === 1 && (
        <Handle id="assist" type="target" position={Position.Top} />
      )}
      {index >= 4 && index <= 7 && (
        <Handle id="monitor" type="source" position={Position.Bottom} />
      )}
      {index === 9 &&
        [4, 5, 6, 7].map((i) => (
          <Handle
            key={i}
            id={"tap-" + i}
            type="target"
            position={Position.Top}
            style={{ left: (((7 - i) * 275 + 107.5) / 1040) * 100 + "%" }}
          />
        ))}
      <button
        type="button"
        className="nodrag nopan"
        aria-pressed={selected}
        onClick={() => choose(index)}
      >
        <span className="observatory-node-top">
          <Icon size={16} />
          {!auxiliary && (
            <span className="micro">{String(index + 1).padStart(2, "0")}</span>
          )}
        </span>
        <strong>{stageNames[index]}</strong>
        <span className="observatory-node-meta">
          <span>{status}</span>
          {duration !== null && <small>{duration.toLocaleString()} ms</small>}
        </span>
        {auxiliary && (
          <small>
            {index === 8
              ? "Semantic briefs · multimodal creative"
              : "Captures events across all eight stages"}
          </small>
        )}
      </button>
    </div>
  );
}

const nodeTypes = { stage: DiagramNode };

export function WorkflowGraph({
  trace,
  assistance,
  selected,
  onSelect,
  phase,
}: {
  trace: Trace[];
  assistance: AICall | null;
  selected: number;
  onSelect: (index: number) => void;
  phase: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (expanded) exit.current?.focus();
  }, [expanded]);
  const nodes: FlowNode[] = stageNames.map((_, index) => {
    const row = trace.find((event) => event.stage === stages[index]);
    const status =
      index === 8
        ? (assistance?.status ??
          (assistance ? "Completed" : trace.length ? "Skipped" : "Optional"))
        : index === 9
          ? phase === "running"
            ? "Recording"
            : trace.length
              ? "Captured"
              : "Standby"
          : (row?.status ?? "Pending");
    return {
      id: String(index),
      type: "stage",
      position: { x: positions[index][0], y: positions[index][1] },
      // The minimap reads dimensions from the controlled nodes before measurement.
      initialWidth: index === 9 ? 1040 : 215,
      initialHeight: index === 9 ? 64 : index === 8 ? 101 : 103,
      data: {
        index,
        status,
        duration: row && row.status !== "Skipped" ? row.duration : null,
        selected: index === selected,
        choose: onSelect,
      },
    };
  });
  function canvas() {
    return (
      <div
        className="observatory-canvas"
        aria-label="Interactive architecture diagram"
      >
        <ReactFlow<FlowNode>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable={false}
          fitView
          fitViewOptions={{ padding: 0.11, maxZoom: 1.15 }}
          minZoom={0.18}
          maxZoom={2}
          zoomOnScroll={false}
          preventScrolling={false}
          zoomOnDoubleClick={false}
          ariaLabelConfig={{
            "controls.ariaLabel": "Diagram viewport controls",
            "controls.fitView.ariaLabel": "Fit diagram to view",
            "minimap.ariaLabel": "Architecture minimap",
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            color="var(--line)"
            gap={19}
            size={1.2}
          />
          <Controls showInteractive={false} position="bottom-left" />
          <MiniMap
            pannable
            zoomable
            position="bottom-right"
            nodeColor={(node) =>
              node.data.selected ? "var(--ink)" : "var(--hover)"
            }
            nodeStrokeColor="var(--muted)"
            nodeStrokeWidth={1}
            maskColor="color-mix(in srgb, var(--muted) 16%, transparent)"
          />
        </ReactFlow>
      </div>
    );
  }
  return (
    <section className="panel observatory-diagram">
      <div className="panel-head">
        <div>
          <h2>Execution architecture</h2>
          <p className="muted">
            Select a stage to inspect its recorded inputs and outputs.
          </p>
        </div>
        <Button
          ref={launch}
          size="sm"
          variant="outline"
          aria-haspopup="dialog"
          onClick={() => {
            dialog.current?.showModal();
            setExpanded(true);
          }}
        >
          <Maximize2 size={15} />
          Fullscreen
        </Button>
      </div>
      {!expanded && canvas()}
      <div className="observatory-stage-index" aria-label="Execution stages">
        {nodes.map((node) => (
          <button
            type="button"
            key={node.id}
            aria-pressed={node.data.selected}
            onClick={() => onSelect(node.data.index)}
          >
            <span>{stageNames[node.data.index]}</span>
            <small>{node.data.status}</small>
          </button>
        ))}
      </div>
      <div className="observatory-legend">
        <span>
          <i />
          Execution path
        </span>
        <span>
          <i />
          Optional Gemini assistance
        </span>
        <span>
          <i />
          Monitoring
        </span>
      </div>
      <dialog
        ref={dialog}
        className="observatory-fullscreen"
        aria-label="Fullscreen execution architecture"
        onClose={() => {
          setExpanded(false);
          launch.current?.focus();
        }}
      >
        {expanded && (
          <div>
            <div className="panel-head">
              <h2>Execution architecture</h2>
              <Button
                ref={exit}
                variant="outline"
                size="sm"
                onClick={() => dialog.current?.close()}
              >
                <X size={15} />
                Exit fullscreen
              </Button>
            </div>
            {canvas()}
            <p className="panel-pad muted">
              Selected stage · {stageNames[selected]}
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}
