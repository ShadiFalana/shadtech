import { NextResponse } from "next/server";
import {
  extensionForContentType,
  isAllowedRemoteAvatarUrl,
  matchesImageSignature,
  readLocalAvatar,
} from "@/lib/avatar-store";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const MAX_REMOTE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/**
 * Read at most `maxBytes` from a response body. Returning null means the
 * upstream exceeded the limit; the reader is cancelled so the connection is
 * not left open.
 */
async function readBoundedBytes(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<Buffer | null> {
  if (!body) return Buffer.alloc(0);

  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, total);
}

function avatarResponse(
  bytes: Buffer,
  contentType: string,
  extension: string,
  inline: boolean,
): NextResponse {
  const headers = new Headers();
  headers.set("Content-Type", contentType);
  headers.set("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="profile-photo.${extension}"`);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Length", String(bytes.length));
  return new NextResponse(new Uint8Array(bytes), { status: 200, headers });
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const inline = new URL(request.url).searchParams.get("mode") === "inline";

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { image: true },
  });

  if (!user?.image) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const local = await readLocalAvatar(user.image);
  if (local) {
    return avatarResponse(local.buffer, local.contentType, local.extension, inline);
  }
  if (user.image.startsWith("/uploads/avatars/")) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  let target = user.image;
  let upstream: Response | undefined;

  // Follow redirects manually so every hop is re-checked against the host
  // allowlist. A provider redirect to an internal or unapproved host is
  // rejected before any request is made to it.
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedRemoteAvatarUrl(target)) {
      return NextResponse.json({ error: "invalid_image_url" }, { status: 400 });
    }

    try {
      upstream = await fetch(target, {
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return NextResponse.json({ error: "upstream_error" }, { status: 502 });
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        return NextResponse.json({ error: "invalid_image_url" }, { status: 400 });
      }
      try {
        target = new URL(location, target).toString();
      } catch {
        return NextResponse.json({ error: "invalid_image_url" }, { status: 400 });
      }
      continue;
    }

    break;
  }

  if (!upstream?.ok) {
    return NextResponse.json({ error: "upstream_error" }, { status: 502 });
  }
  if (!isAllowedRemoteAvatarUrl(target)) {
    return NextResponse.json({ error: "invalid_image_url" }, { status: 400 });
  }

  const declaredLength = Number(upstream.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REMOTE_BYTES) {
    return NextResponse.json({ error: "invalid_size" }, { status: 413 });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const extension = extensionForContentType(contentType);
  if (!extension) {
    return NextResponse.json({ error: "invalid_image_type" }, { status: 400 });
  }

  const bytes = await readBoundedBytes(upstream.body, MAX_REMOTE_BYTES);
  if (!bytes) {
    return NextResponse.json({ error: "invalid_size" }, { status: 413 });
  }
  if (!matchesImageSignature(bytes, contentType)) {
    return NextResponse.json({ error: "invalid_image_type" }, { status: 400 });
  }

  return avatarResponse(bytes, contentType, extension, inline);
}
