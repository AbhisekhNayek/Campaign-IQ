import { engineVersion } from "@/lib/engine";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      status: "available",
      engineVersion,
      geminiConfigured: !!process.env.GEMINI_API_KEY,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
