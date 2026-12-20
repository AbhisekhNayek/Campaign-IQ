import { engineVersion } from "@/lib/engine";
import { guarded } from "@/lib/api-access";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return guarded(req, "workspace", async () =>
    Response.json({
      status: "available",
      engineVersion,
      geminiConfigured: !!process.env.GEMINI_API_KEY,
    }),
  );
}
