import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Liveness probe. This endpoint deliberately performs no database query,
 * calls no external provider, and reads no request-derived data.
 */
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "shadtech-platform",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
