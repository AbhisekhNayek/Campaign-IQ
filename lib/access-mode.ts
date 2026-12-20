export function accessMode(): "demo" | "local" | "private" {
  if (
    process.env.VERCEL === "1" ||
    process.env.VERCEL_ENV === "preview" ||
    process.env.VERCEL_ENV === "production"
  )
    return "demo";
  const configured = process.env.CAMPAIGNIQ_ACCESS_MODE;
  if (configured === "private") return "private";
  if (process.env.RENDER === "true") return "demo";
  if (configured === "local") return "local";
  if (!configured && process.env.NODE_ENV !== "production") return "local";
  return "demo";
}
