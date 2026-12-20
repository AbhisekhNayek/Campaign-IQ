import type { Campaign, Evidence } from "./model";

export const demoChannels: Record<Evidence["channel"], string> = {
  "Paid search": "Google Ads",
  "Paid social": "Meta Ads",
  Email: "Email",
  Display: "Display",
  Video: "Video",
};

export const demoCases = [
  {
    id: "growth",
    title: "Growth Campaign",
    description: "Allocate ₹100,000 across four channels.",
  },
  {
    id: "temporal",
    title: "Temporal Safety",
    description: "Move the cutoff to reveal two late reports.",
  },
  {
    id: "integrity",
    title: "Decision Integrity",
    description: "Change a copy and see which checks catch it.",
  },
] as const;
export type DemoCase = (typeof demoCases)[number]["id"];

const request: Campaign = {
  name: "Growth Campaign",
  objective: "Conversions",
  currency: "INR",
  budget: 10_000_000,
  audience: "Returning shoppers and high-intent prospects in India",
  start: "2026-07-06",
  end: "2026-07-31",
  asOf: "2026-06-30T23:59:59Z",
  rules: [
    { channel: "Paid search", min: 1_800_000, max: 5_000_000 },
    { channel: "Paid social", min: 1_200_000, max: 4_000_000 },
    { channel: "Email", min: 500_000, max: 1_500_000 },
    { channel: "Display", min: 800_000, max: 2_000_000 },
  ],
  maxCPA: null,
  minROAS: null,
};

function observation(
  id: string,
  channel: Evidence["channel"],
  reportDate: string,
  availableAt: string,
  [spend, impressions, clicks, conversions, revenue]: [
    number,
    number,
    number,
    number,
    number,
  ],
): Evidence {
  return {
    id: "DEMO-" + id,
    channel,
    currency: "INR",
    kind: "Channel performance",
    audience: request.audience,
    source: demoChannels[channel] + " performance report",
    provenance: "Synthetic retail acquisition ledger / " + reportDate,
    synthetic: true,
    reportDate,
    availableAt,
    spend: spend * 100,
    impressions,
    clicks,
    conversions,
    revenue: revenue * 100,
  };
}

const growth = [
  observation(
    "G01",
    "Paid search",
    "2026-04-30",
    "2026-05-03T09:00:00Z",
    [31_000, 58_000, 2_510, 193, 227_740],
  ),
  observation(
    "G02",
    "Paid search",
    "2026-05-31",
    "2026-06-03T09:00:00Z",
    [35_000, 64_000, 2_863, 218, 252_880],
  ),
  observation(
    "M01",
    "Paid social",
    "2026-04-30",
    "2026-05-04T10:30:00Z",
    [27_000, 174_000, 2_436, 120, 136_800],
  ),
  observation(
    "M02",
    "Paid social",
    "2026-05-31",
    "2026-06-04T10:30:00Z",
    [30_000, 189_000, 2_704, 147, 170_520],
  ),
  observation(
    "E01",
    "Email",
    "2026-04-30",
    "2026-05-02T07:00:00Z",
    [9_000, 46_000, 1_525, 91, 98_280],
  ),
  observation(
    "E02",
    "Email",
    "2026-05-31",
    "2026-06-02T07:00:00Z",
    [12_000, 50_000, 1_714, 132, 146_520],
  ),
  observation(
    "D01",
    "Display",
    "2026-04-30",
    "2026-05-06T06:00:00Z",
    [18_000, 290_000, 988, 54, 57_240],
  ),
  observation(
    "D02",
    "Display",
    "2026-05-31",
    "2026-06-06T06:00:00Z",
    [22_000, 320_000, 1_120, 70, 75_600],
  ),
];
const late = [
  observation(
    "D03",
    "Display",
    "2026-06-28",
    "2026-07-03T11:00:00Z",
    [35_000, 410_000, 2_800, 360, 388_800],
  ),
  observation(
    "M03",
    "Paid social",
    "2026-06-28",
    "2026-07-04T09:00:00Z",
    [24_000, 181_000, 2_510, 124, 140_120],
  ),
];
export const demoLaterCutoff = "2026-07-05T23:59:59Z";

export function liveDemoInput(id: DemoCase): {
  request: Campaign;
  evidence: Evidence[];
} {
  const selected = demoCases.find((item) => item.id === id);
  return {
    request: { ...request, name: selected?.title ?? request.name },
    evidence: id === "temporal" ? [...growth, ...late] : growth,
  };
}
