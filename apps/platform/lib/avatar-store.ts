import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_AVATAR_PREFIX } from "./avatar-url";

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type LocalAvatar = {
  filePath: string;
  extension: string;
  contentType: string;
  buffer: Buffer;
};

function sanitizeUserId(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
}

export function avatarFileName(userId: string, extension: string): string {
  const safeExtension = extension.replace(/[^a-z0-9]/g, "").toLowerCase();
  return `avatar-${sanitizeUserId(userId)}.${safeExtension}`;
}

export function privateAvatarDir(): string {
  return path.join(process.cwd(), ".data", "avatars");
}

function legacyPublicAvatarDir(): string {
  return path.join(process.cwd(), "public", "uploads", "avatars");
}

function resolveAvatarPath(baseDir: string, image: string): string | null {
  if (!image.startsWith(LOCAL_AVATAR_PREFIX)) return null;
  const filename = path.basename(image.slice(LOCAL_AVATAR_PREFIX.length));
  if (!/^[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(filename)) return null;
  const filePath = path.join(baseDir, filename);
  if (!filePath.startsWith(baseDir + path.sep)) return null;
  return filePath;
}

export function contentTypeForExtension(extension: string): string {
  return CONTENT_TYPE_BY_EXTENSION[extension.toLowerCase().replace(/^\./, "")] ?? "application/octet-stream";
}

export function extensionForContentType(contentType: string): string | null {
  return EXTENSION_BY_CONTENT_TYPE[contentType.split(";")[0].trim().toLowerCase()] ?? null;
}

export function isAllowedRemoteAvatarUrl(value: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;

  const host = parsed.hostname.toLowerCase();
  return (
    host === "utfs.io" || host.endsWith(".ufs.sh") || host.endsWith(".uploadthing.com")
  );
}

export function matchesImageSignature(bytes: Uint8Array, contentType: string): boolean {
  const normalized = contentType.split(";")[0].trim().toLowerCase();
  const has = (offset: number, ...expected: number[]) =>
    expected.every((byte, index) => bytes[offset + index] === byte);

  if (normalized === "image/png") {
    return has(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  }
  if (normalized === "image/jpeg" || normalized === "image/jpg") {
    return has(0, 0xff, 0xd8, 0xff);
  }
  if (normalized === "image/gif") {
    const header = String.fromCharCode(...bytes.slice(0, 6));
    return header === "GIF87a" || header === "GIF89a";
  }
  if (normalized === "image/webp") {
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const webp = String.fromCharCode(...bytes.slice(8, 12));
    return riff === "RIFF" && webp === "WEBP";
  }
  return false;
}

export async function readLocalAvatar(image: string): Promise<LocalAvatar | null> {
  for (const baseDir of [privateAvatarDir(), legacyPublicAvatarDir()]) {
    const filePath = resolveAvatarPath(baseDir, image);
    if (!filePath) continue;
    try {
      const buffer = await readFile(/* turbopackIgnore: true */ filePath);
      const extension = path.extname(filePath).slice(1).toLowerCase();
      return {
        filePath,
        extension,
        contentType: contentTypeForExtension(extension),
        buffer,
      };
    } catch {
      // Try the next storage location.
    }
  }
  return null;
}

export async function saveLocalAvatar(
  userId: string,
  extension: string,
  bytes: Buffer,
): Promise<string> {
  const dir = privateAvatarDir();
  await mkdir(dir, { recursive: true });
  const filename = avatarFileName(userId, extension);
  const filePath = path.join(dir, filename);
  await writeFile(filePath, bytes);
  return `${LOCAL_AVATAR_PREFIX}${filename}`;
}

export async function deleteLocalAvatar(image?: string | null): Promise<void> {
  if (!image) return;
  for (const baseDir of [privateAvatarDir(), legacyPublicAvatarDir()]) {
    const filePath = resolveAvatarPath(baseDir, image);
    if (!filePath) continue;
    await unlink(filePath).catch(() => undefined);
  }
}
