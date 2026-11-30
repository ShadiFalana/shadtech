"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { deleteLocalAvatar, isAllowedRemoteAvatarUrl } from "@/lib/avatar-store";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

const optionalText = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "").trim();
  return text ? text : null;
};

/** Absent fields are left out so a partial form cannot wipe stored values (notably city/country). */
const submitted = (formData: FormData, name: string) =>
  formData.has(name) ? optionalText(formData.get(name)) : undefined;

const schema = z.object({
  name: z.string().trim().min(2).max(120).nullish(),
  bio: z.string().trim().max(500).nullish(),
  phone: z.string().trim().max(50).nullish(),
  company: z.string().trim().max(120).nullish(),
  address: z.string().trim().max(200).nullish(),
  city: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
});

export async function updateProfile(formData: FormData) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };

  const parsed = schema.safeParse({
    name: submitted(formData, "name"),
    bio: submitted(formData, "bio"),
    phone: submitted(formData, "phone"),
    company: submitted(formData, "company"),
    address: submitted(formData, "address"),
    city: submitted(formData, "city"),
    country: submitted(formData, "country"),
  });
  if (!parsed.success) return { ok: false as const, errorKey: "forms.validationError" };

  const userData = {
    ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
    ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
  } satisfies Prisma.UserUncheckedUpdateInput;

  // Absent fields are omitted; blank city/country submissions are also ignored
  // because the current form does not render them and must not erase a location.
  const profileData = {
    ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
    ...(parsed.data.company !== undefined ? { company: parsed.data.company } : {}),
    ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
    ...(parsed.data.city !== undefined && parsed.data.city !== null ? { city: parsed.data.city } : {}),
    ...(parsed.data.country !== undefined && parsed.data.country !== null ? { country: parsed.data.country } : {}),
  } satisfies Prisma.CustomerProfileUncheckedUpdateInput;

  await prisma.$transaction([
    ...(Object.keys(userData).length > 0
      ? [
          prisma.user.update({
            where: { id: session.user.id },
            data: userData,
          }),
        ]
      : []),
    prisma.customerProfile.upsert({
      where: { userId: session.user.id },
      update: profileData,
      create: {
        userId: session.user.id,
        phone: parsed.data.phone ?? null,
        company: parsed.data.company ?? null,
        address: parsed.data.address ?? null,
        city: parsed.data.city ?? null,
        country: parsed.data.country ?? null,
      },
    }),
  ]);

  revalidatePath("/profile");
  revalidatePath("/dashboard/profile");
  return { ok: true as const };
}

export async function removeAvatar() {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { image: true },
  });
  await deleteLocalAvatar(user?.image);

  await prisma.user.update({ where: { id: session.user.id }, data: { image: null } });
  revalidatePath("/profile");
  revalidatePath("/dashboard/profile");
  return { ok: true as const, messageKey: "common.success" };
}

export async function updateAvatarUrl(url: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };
  if (!isAllowedRemoteAvatarUrl(url)) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { image: url },
  });
  revalidatePath("/profile");
  revalidatePath("/dashboard/profile");
  return { ok: true as const, messageKey: "common.success" };
}
