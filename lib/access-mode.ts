export function accessMode(): "demo" | "local" | "private" {
  const configured = process.env.CAMPAIGNIQ_ACCESS_MODE;
  if (configured === "local" || configured === "private") return configured;
  if (!configured && process.env.NODE_ENV !== "production") return "local";
  return "demo";
}
