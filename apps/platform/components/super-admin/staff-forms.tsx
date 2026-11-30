"use client";

import {
  revokeEntitySessionsBySuperAdmin,
  setStaffStatusBySuperAdmin,
  updateStaffProfileBySuperAdmin,
} from "@/actions/super-admin-entity-control";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

export function StaffProfileForm({
  userId,
  title,
  department,
  phone,
  bio,
}: {
  userId: string;
  title: string | null;
  department: string | null;
  phone: string | null;
  bio: string | null;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(updateStaffProfileBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="staff-title">{t.admin.jobTitle}</Label>
        <Input id="staff-title" name="title" maxLength={120} defaultValue={title ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-department">{t.admin.department}</Label>
        <Input id="staff-department" name="department" maxLength={120} defaultValue={department ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-phone">{t.forms.phone}</Label>
        <Input id="staff-phone" name="phone" maxLength={50} dir="ltr" defaultValue={phone ?? ""} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="staff-bio">{t.admin.bio}</Label>
        <Textarea id="staff-bio" name="bio" maxLength={500} defaultValue={bio ?? ""} />
      </div>
      <div className="flex items-end md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.saveChanges}
        </Button>
      </div>
    </form>
  );
}

export function StaffStatusForm({
  userId,
  status,
  canSuspend = true,
}: {
  userId: string;
  status: "ACTIVE" | "SUSPENDED";
  canSuspend?: boolean;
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
        void run(setStaffStatusBySuperAdmin, data);
      }}
      className="space-y-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="staff-status">{t.common.status}</Label>
          <select id="staff-status" name="status" defaultValue={status} className={inputClass}>
            <option value="ACTIVE">{t.admin.active}</option>
            <option value="SUSPENDED" disabled={!canSuspend}>
              {t.admin.suspended}
            </option>
          </select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.saveChanges}
        </Button>
      </div>
      {!canSuspend && (
        <p className="text-xs text-muted-foreground">{t.superAdmin.lastActiveSuperAdmin}</p>
      )}
    </form>
  );
}

export function StaffSessionsForm({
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
