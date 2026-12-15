import { Campaign, channels, Evidence } from "./model";
export const demoRequest: Campaign = {
  name: "Q3 acquisition plan",
  objective: "Conversions",
  currency: "USD",
  budget: 12000000,
  audience: "Growth teams",
  start: "2026-07-01",
  end: "2026-09-30",
  asOf: "2026-06-30T23:59:59Z",
  rules: channels
    .slice(0, 4)
    .map((channel, i) => ({
      channel,
      min: [0, 0, 0, 600000][i],
      max: [5400000, 3600000, 3600000, 1200000][i],
    })),
  maxCPA: null,
  minROAS: null,
};
const totals = [
  [1800000, 210000, 9200, 460, 6900000],
  [1500000, 480000, 7200, 260, 3900000],
  [980000, 900000, 3400, 100, 1500000],
  [180000, 50000, 2400, 140, 2100000],
  [900000, 320000, 1800, 72, 1080000],
];
export const demoEvidence: Evidence[] = channels.flatMap((channel, i) =>
  [3, 4, 5].map((month, j) => {
    const [spend, impressions, clicks, , revenue] = totals[i].map((v) =>
      Math.round((v * (10 + j)) / 10),
    );
    const conversions = [
      [449, 512, 543],
      [254, 286, 322],
      [96, 116, 117],
      [139, 150, 174],
      [67, 81, 90],
    ][i][j];
    return {
      id: "SYN-" + (i + 1) + "0" + (j + 1),
      source:
        [
          "Search Ads",
          "Social Ads",
          "Display Network",
          "Lifecycle CRM",
          "Video Ads",
        ][i] + " monthly report",
      provenance: "Synthetic fixture / acquisition ledger / 2026-0" + month,
      kind: "Channel performance" as const,
      channel,
      currency: "USD" as const,
      reportDate: "2026-0" + month + "-28",
      availableAt: "2026-0" + (month + 1) + "-03T09:00:00Z",
      audience: "Growth teams",
      synthetic: true,
      spend,
      impressions,
      clicks,
      conversions,
      revenue,
    };
  }),
);
const contexts: NonNullable<Evidence["context"]>[] = [
  {
    type: "Audience",
    segment: "Growth teams",
    definition: "Small B2B teams evaluating acquisition software",
  },
  {
    type: "Creative",
    assetId: "SYN-ASSET-07",
    format: "Image",
    description:
      "Monochrome product screenshot with a search campaign call to action",
  },
  {
    type: "A/B experiment",
    variantA: { label: "Product screenshot", visitors: 1200, conversions: 38 },
    variantB: { label: "Customer workflow", visitors: 1180, conversions: 42 },
    observation:
      "Synthetic landing page copy comparison across two assigned groups",
  },
  {
    type: "Pricing",
    quoteId: "SYN-Q-18",
    unit: "placement",
    unitPrice: 180000,
    validUntil: "2026-07-31",
  },
  {
    type: "Delivery",
    placement: "Newsletter sponsorship",
    periodStart: "2026-04-01",
    periodEnd: "2026-04-28",
  },
  {
    type: "Campaign report",
    campaignId: "SYN-SPRING",
    summary: "Acquisition campaign closeout and reporting context",
  },
];
demoEvidence.push(
  {
    ...demoEvidence[0],
    id: "SYN-LATE",
    reportDate: "2026-06-28",
    availableAt: "2026-07-03T09:00:00Z",
  },
  { ...demoEvidence[3], id: "SYN-UNDATED", availableAt: null },
  ...(
    [
      "Audience",
      "Creative",
      "A/B experiment",
      "Pricing",
      "Delivery",
      "Campaign report",
    ] as const
  ).map((kind, i) => ({
    ...demoEvidence[i],
    id: "SYN-CTX-" + i,
    kind,
    context: contexts[i],
    source: kind + " reference",
    spend: null,
    impressions: null,
    clicks: null,
    conversions: null,
    revenue: null,
  })),
);
