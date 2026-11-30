import type { Instrumentation } from "next";

/**
 * Next.js 16 instrumentation hook. Keep startup side effects tiny: one
 * structured log, plus a request-id readiness signal on Node.js only.
 */
export async function register() {
  const runtime = process.env.NEXT_RUNTIME ?? "unknown";

  console.info(
    JSON.stringify({
      event: "server.startup",
      runtime,
      nodeEnv: process.env.NODE_ENV ?? "unknown",
      timestamp: new Date().toISOString(),
    }),
  );

  if (runtime === "nodejs") {
    try {
      const { REQUEST_ID_HEADER } = await import("./lib/request-id");
      console.info(
        JSON.stringify({
          event: "request_id.ready",
          header: REQUEST_ID_HEADER,
        }),
      );
    } catch {
      // Observability must never prevent the server from starting.
    }
  }
}

/** Report captured server errors without echoing raw messages, bodies, or secrets. */
export const onRequestError: Instrumentation.onRequestError = async function onRequestError(
  error,
  request,
  context,
) {
  let requestId: string | undefined;

  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { getOrCreateRequestId } = await import("./lib/request-id");
      requestId = getOrCreateRequestId(request.headers);
    } catch {
      requestId = undefined;
    }
  }

  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest)
      : undefined;

  console.error(
    JSON.stringify({
      event: "request.error",
      requestId,
      path: request.path.split("?")[0] ?? request.path,
      method: request.method,
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
      errorType: error instanceof Error ? error.name : typeof error,
      digest,
    }),
  );
};
