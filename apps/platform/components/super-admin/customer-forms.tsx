"use client";

import {
  revokeEntitySessionsBySuperAdmin,
  setCustomerStatusBySuperAdmin,
  updateCustomerProfileBySuperAdmin,
} from "@/actions/super-admin-entity-control";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type SubmitResult = { ok: boolean; errorKey: string };

function useSubmit() {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function run(action: (formData: FormData) => Promise<SubmitResult>, formData: FormData) {
    setPending(true);
    try {
      const result = await action(formData);
      if (!result.ok) {
        toast.error(translateKey(t, result.errorKey) ?? t.common.error);
        return;
      }
      toast.success(translateKey(t, result.errorKey) ?? t.common.success);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}

const inputClass =
  "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function CustomerProfileForm({
  userId,
  phone,
  company,
  address,
  city,
  country,
  locale,
  theme,
}: {
  userId: string;
  phone: string | null;
  company: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  locale: "EN" | "AR";
  theme: "LIGHT" | "DARK" | "SYSTEM";
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(updateCustomerProfileBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="customer-phone">{t.forms.phone}</Label>
        <Input id="customer-phone" name="phone" maxLength={50} dir="ltr" defaultValue={phone ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="customer-company">{t.forms.company}</Label>
        <Input id="customer-company" name="company" maxLength={120} defaultValue={company ?? ""} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="customer-address">{t.admin.address}</Label>
        <Input id="customer-address" name="address" maxLength={200} defaultValue={address ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="customer-city">{t.admin.city}</Label>
        <Input id="customer-city" name="city" maxLength={120} defaultValue={city ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="customer-country">{t.admin.country}</Label>
        <Input id="customer-country" name="country" maxLength={120} defaultValue={country ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="customer-locale">{t.common.language}</Label>
        <select id="customer-locale" name="locale" defaultValue={locale} className={inputClass}>
          <option value="EN">EN</option>
          <option value="AR">AR</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="customer-theme">{t.common.theme}</Label>
        <select id="customer-theme" name="theme" defaultValue={theme} className={inputClass}>
          <option value="LIGHT">{t.common.light}</option>
          <option value="DARK">{t.common.dark}</option>
          <option value="SYSTEM">{t.common.system}</option>
        </select>
      </div>
      <div className="flex items-end md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.saveChanges}
        </Button>
      </div>
    </form>
  );
}

export function CustomerStatusForm({
  userId,
  status,
}: {
  userId: string;
  status: "ACTIVE" | "SUSPENDED";
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (String(data.get("status")) === "SUSPENDED" && !window.confirm(t.superAdmin.confirmDestructive)) {
          return;
        }
        void run(setCustomerStatusBySuperAdmin, data);
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="customer-status">{t.common.status}</Label>
        <select id="customer-status" name="status" defaultValue={status} className={inputClass}>
          <option value="ACTIVE">{t.admin.active}</option>
          <option value="SUSPENDED">{t.admin.suspended}</option>
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.saveChanges}
      </Button>
    </form>
  );
}

export function CustomerSessionsForm({
  userId,
  sessionCount,
}: {
  userId: string;
  sessionCount: number;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm(t.superAdmin.sessionRevokeConfirm)) return;
        void run(revokeEntitySessionsBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="space-y-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <p className="text-sm text-muted-foreground">
        {t.superAdmin.sessionCount}: <span className="font-medium tabular-nums">{sessionCount}</span>
      </p>
      <Button type="submit" variant="destructive" disabled={pending || sessionCount === 0}>
        {pending ? t.forms.submitting : t.superAdmin.revokeSessions}
      </Button>
    </form>
  );
}
