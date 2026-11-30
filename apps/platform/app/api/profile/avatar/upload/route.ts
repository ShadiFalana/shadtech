import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  extensionForContentType,
  matchesImageSignature,
  saveLocalAvatar,
  deleteLocalAvatar,
} from "@/lib/avatar-store";
import { getSession } from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 256 * 1024;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(`avatar-upload:${session.user.id}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)),
        },
      },
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "invalid_size" }, { status: 413 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "invalid_file" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "invalid_size" }, { status: 400 });
  }

  const extension = extensionForContentType(file.type);
  if (!extension) {
    return NextResponse.json({ error: "invalid_type" }, { status: 400 });
  }

  const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!matchesImageSignature(signature, file.type)) {
    return NextResponse.json({ error: "invalid_type" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_BYTES) {
    return NextResponse.json({ error: "invalid_size" }, { status: 400 });
  }

  const previous = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { image: true },
  });
  const url = await saveLocalAvatar(session.user.id, extension, bytes);

  await prisma.user.update({
    where: { id: session.user.id },
    data: { image: url },
  });

  if (previous?.image && previous.image !== url) {
    await deleteLocalAvatar(previous.image);
  }

  return NextResponse.json({ url });
}
