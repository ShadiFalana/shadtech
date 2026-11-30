export const LOCAL_AVATAR_PREFIX = "/uploads/avatars/";

/** The authenticated route used to render local avatars without exposing public files. */
export const AVATAR_IMAGE_ROUTE = "/api/profile/avatar?mode=inline";

export function isLocalAvatarUrl(image?: string | null): boolean {
  return Boolean(image?.startsWith(LOCAL_AVATAR_PREFIX));
}

export function avatarDisplayUrl(image?: string | null): string | undefined {
  if (!image) return undefined;
  return isLocalAvatarUrl(image) ? AVATAR_IMAGE_ROUTE : image;
}
