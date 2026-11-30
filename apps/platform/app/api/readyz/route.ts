import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type DatabaseCheck = {
  status: "up" | "down";
  latencyMs: number | null;
};

/**
 * Readiness probe. The only dependency checked is the application database.
 * No error message, host, credential, IP, or provider value is logged or returned.
 */
export async function GET() {
  const startedAt = performance.now();
  let database: DatabaseCheck = { status: "up", latencyMs: null };

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = {
      status: "up",
      latencyMs: Math.round((performance.now() - startedAt) * 100) / 100,
    };
  } catch (error) {
    database = { status: "down", latencyMs: null };
    console.error(
      JSON.stringify({
        source: "health.ready",
        level: "error",
        event: "health.ready.database_failed",
        errorType: error instanceof Error ? error.name : typeof error,
      }),
    );
  }

  const ok = database.status === "up";
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      service: "shadtech-platform",
      timestamp: new Date().toISOString(),
      checks: { database },
    },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
