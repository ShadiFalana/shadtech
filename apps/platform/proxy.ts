import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_ROUTE_LOGINS: Array<{ prefix: string; login: string }> = [
  { prefix: "/super-admin", login: "admin" },
  { prefix: "/admin", login: "admin" },
  { prefix: "/support", login: "staff" },
  { prefix: "/dashboard", login: "customer" },
  { prefix: "/profile", login: "customer" },
];

function protectedLoginFor(pathname: string): string | null {
  for (const entry of PROTECTED_ROUTE_LOGINS) {
    if (pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)) {
      return `/auth/${entry.login}/login`;
    }
  }
  return null;
}

function hasSessionCookie(request: NextRequest): boolean {
  const candidates = [
    "shadtech.session_token",
    "__Secure-shadtech.session_token",
  ];
  return candidates.some((name) => Boolean(request.cookies.get(name)?.value));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const loginPath = protectedLoginFor(pathname);
  if (loginPath && !hasSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = loginPath;
    url.search = "";
    return NextResponse.redirect(url, 307);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";

  const cspHeader = `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`};
    img-src 'self' blob: data: https://utfs.io https://*.ufs.sh https://*.uploadthing.com;
    font-src 'self';
    connect-src 'self';
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    upgrade-insecure-requests;
  `
    .replace(/\s{2,}/g, " ")
    .trim();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", cspHeader);

  // HSTS is emitted once, from next.config.ts, only when HSTS_ENABLED is set
  // in a verified HTTPS deployment. Do not emit it from Proxy here.
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
    },
  ],
};
