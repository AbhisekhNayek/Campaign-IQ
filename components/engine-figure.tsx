"use client";
import { useState } from "react";
import { Crosshair, Layers3 } from "lucide-react";
import { serializeSvgPoint, type SvgPoint } from "@/lib/engine-figure-geometry";
const layers = [
  {
    label: "Evidence inputs",
    detail: "Sources available at the decision cutoff.",
  },
  {
    label: "Allocation model",
    detail: "Integer allocations within channel limits.",
  },
  {
    label: "Verification gate",
    detail: "Independent checks before plan release.",
  },
];
function wire(y: number, level: number, active: boolean) {
  const point = (u: number, v: number): SvgPoint => [
    237 + (u - v) * 119,
    y + (u + v - 1) * 49 - 12 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
  ];
  const line = (u: number, v: number, along: boolean) =>
    Array.from({ length: 31 }, (_, i) =>
      serializeSvgPoint(point(along ? i / 30 : u, along ? v : i / 30)),
    ).join(" ");
  const sides = [point(0, 0), point(1, 0), point(1, 1), point(0, 1)]
    .map(serializeSvgPoint)
    .join(" ");
  return (
    <g key={level}>
      <polygon
        points={sides}
        fill={active ? "#222222" : "#191919"}
        stroke="#999999"
        strokeWidth="1.15"
      />
      {Array.from({ length: 23 }, (_, i) => (
        <g
          key={i}
          stroke={active ? "#bbbbbb" : "#797979"}
          strokeWidth={i % 5 === 0 ? ".95" : ".56"}
          fill="none"
        >
          <polyline points={line(i / 22, 0, false)} />
          <polyline points={line(0, i / 22, true)} />
        </g>
      ))}
      <path
        d={`M118 ${y} l0 4 119 49 119 -49 0 -4 M237 ${y + 49}v4`}
        stroke="#acafaa"
        fill="none"
        strokeWidth=".8"
      />
    </g>
  );
}
export default function EngineFigure() {
  const [selected, setSelected] = useState(1);
  return (
    <figure className="engine-figure">
      <div className="figure-head">
        <span>
          <i className="status-light" /> DECISION ARCHITECTURE
        </span>
        <Crosshair size={15} />
      </div>
      <svg
        className="engine-drawing"
        viewBox="0 0 480 283"
        role="img"
        aria-label="Three interactive wireframe layers representing evidence, allocation and verification"
      >
        <g stroke="#777" strokeWidth=".8" fill="none" strokeDasharray="3 5">
          <path d="M118 82v130m119-180v232M356 82v130" />
        </g>
        {[0, 1, 2].map((n) => wire(204 - n * 58, n, n === selected))}
        {[0, 1, 2].map((n) => (
          <g
            key={n}
            style={{ cursor: "pointer" }}
            onClick={() => setSelected(n)}
          >
            <path
              d={`M348 ${205 - n * 58}h18l11 -11h21`}
              stroke={n === selected ? "#eee" : "#737570"}
              fill="none"
            />
            <circle cx="348" cy={205 - n * 58} r="2.3" fill="#ddd" />
            <text
              x="405"
              y={198 - n * 58}
              fill={n === selected ? "white" : "#999"}
              fontSize="10"
              fontFamily="monospace"
            >
              0{n + 1}
            </text>
          </g>
        ))}
        <g stroke="#71736e" strokeWidth=".8">
          <path d="M49 234v-21m0 21 16 7m-16-7-12 6" />
        </g>
      </svg>
      <figcaption>
        <span className="engine-caption" aria-live="polite">
          <Layers3 size={14} />
          {layers[selected].label}
          <small>{layers[selected].detail}</small>
        </span>
        <div aria-label="Diagram layers">
          {layers.map((s, i) => (
            <button
              type="button"
              key={s.label}
              onClick={() => setSelected(i)}
              aria-label={s.label}
              aria-pressed={selected === i}
            >
              0{i + 1}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
