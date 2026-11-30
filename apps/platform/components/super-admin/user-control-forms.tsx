"use client";

import {
  bulkRestoreUsersBySuperAdmin,
  changeUserRoleBySuperAdmin,
  createUserBySuperAdmin,
  resetUserPasswordBySuperAdmin,
  revokeUserSessionBySuperAdmin,
  revokeUserSessionsBySuperAdmin,
  setUserPermissionOverridesBySuperAdmin,
  setUserStatusBySuperAdmin,
  setUserVerificationBySuperAdmin,
  updateUserAccountBySuperAdmin,
} from "@/actions/super-admin-user-control";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { translateKey } from "@/lib/dictionaries";
import { overridablePermissions } from "@/lib/permissions";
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
        return false;
      }
      toast.success(translateKey(t, result.errorKey) ?? t.common.success);
      router.refresh();
      return true;
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}

const inputClass =
  "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function EditUserAccountForm({
  userId,
  name,
  email,
  bio,
  image,
  phone,
  company,
  address,
  city,
  country,
  title,
  department,
  isStaff,
}: {
  userId: string;
  name: string;
  email: string;
  bio: string | null;
  image: string | null;
  phone: string | null;
  company: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  title: string | null;
  department: string | null;
  isStaff: boolean;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(updateUserAccountBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="control-name">{t.auth.fullName}</Label>
        <Input id="control-name" name="name" required minLength={2} maxLength={120} defaultValue={name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="control-email">{t.auth.email}</Label>
        <Input id="control-email" name="email" type="email" required dir="ltr" defaultValue={email} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="control-bio">{t.admin.bio}</Label>
        <Textarea id="control-bio" name="bio" maxLength={500} defaultValue={bio ?? ""} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="control-image">{t.admin.avatarUrl}</Label>
        <Input
          id="control-image"
          name="image"
          dir="ltr"
          placeholder="https://…"
          defaultValue={image ?? ""}
        />
        <p className="text-xs text-muted-foreground">{t.admin.avatarUrlHint}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="control-phone">{t.forms.phone}</Label>
        <Input id="control-phone" name="phone" maxLength={50} dir="ltr" defaultValue={phone ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="control-company">{t.admin.company}</Label>
        <Input id="control-company" name="company" maxLength={120} defaultValue={company ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="control-address">{t.admin.address}</Label>
        <Input id="control-address" name="address" maxLength={200} defaultValue={address ?? ""} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="control-city">{t.admin.city}</Label>
          <Input id="control-city" name="city" maxLength={120} defaultValue={city ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="control-country">{t.admin.country}</Label>
          <Input id="control-country" name="country" maxLength={120} defaultValue={country ?? ""} />
        </div>
      </div>
      {isStaff ? (
        <div className="grid grid-cols-2 gap-3 md:col-span-2">
          <div className="space-y-1.5">
            <Label htmlFor="control-title">{t.admin.jobTitle}</Label>
            <Input id="control-title" name="title" maxLength={120} defaultValue={title ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="control-department">{t.admin.department}</Label>
            <Input id="control-department" name="department" maxLength={120} defaultValue={department ?? ""} />
          </div>
        </div>
      ) : null}
      <div className="flex items-end md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.common.save}
        </Button>
      </div>
    </form>
  );
}

export function ResetUserPasswordForm({ userId }: { userId: string }) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (String(data.get("password") ?? "") !== String(data.get("confirmPassword") ?? "")) {
          toast.error(t.admin.passwordMismatch);
          return;
        }
        if (!window.confirm(t.superAdmin.confirmDestructive)) return;
        void run(resetUserPasswordBySuperAdmin, data);
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="reset-password">{t.admin.newPassword}</Label>
        <Input id="reset-password" name="password" type="password" required minLength={8} maxLength={128} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm">{t.admin.confirmPassword}</Label>
        <Input id="reset-confirm" name="confirmPassword" type="password" required minLength={8} maxLength={128} dir="ltr" />
      </div>
      <p className="text-xs text-muted-foreground md:col-span-2">{t.admin.passwordResetWarning}</p>
      <div className="flex items-end md:col-span-2">
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? t.forms.submitting : t.admin.resetPassword}
        </Button>
      </div>
    </form>
  );
}

export function SetUserStatusForm({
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
        void run(setUserStatusBySuperAdmin, data);
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="control-status">{t.common.status}</Label>
        <select
          id="control-status"
          name="status"
          defaultValue={status}
          disabled={pending}
          className={inputClass}
        >
          <option value="ACTIVE">{t.admin.active}</option>
          <option value="SUSPENDED">{t.admin.suspended}</option>
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.common.save}
      </Button>
    </form>
  );
}

export function PermissionOverridesForm({
  userId,
  granted,
  revoked,
}: {
  userId: string;
  granted: string[];
  revoked: string[];
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();
  const permissions = t.permissions as Record<string, string>;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm(t.superAdmin.confirmDestructive)) return;
        void run(setUserPermissionOverridesBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="userId" value={userId} />
      <p className="text-xs text-muted-foreground">{t.admin.permissionOverrideHint}</p>
      <div className="grid gap-2 md:grid-cols-2">
        {overridablePermissions.map((permission) => (
          <div
            key={permission}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 dark:border-white/10"
          >
            <span className="text-sm">{permissions[permission] ?? permission}</span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input type="checkbox" name="granted" value={permission} defaultChecked={granted.includes(permission)} />
                {t.admin.grant}
              </label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input type="checkbox" name="revoked" value={permission} defaultChecked={revoked.includes(permission)} />
                {t.admin.revoke}
              </label>
            </div>
          </div>
        ))}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.admin.savePermissions}
      </Button>
    </form>
  );
}

const managementRoles = [
  "SUPER_ADMIN",
  "ADMIN",
  "SUPPORT_AGENT",
  "CONTENT_MANAGER",
  "CUSTOMER",
] as const;

export function CreateUserForm() {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (String(data.get("password")) !== String(data.get("confirmPassword"))) {
          toast.error(t.admin.passwordMismatch);
          return;
        }
        if (
          data.get("role") === "SUPER_ADMIN" &&
          !window.confirm(t.superAdmin.confirmDestructive)
        ) {
          return;
        }
        void run(createUserBySuperAdmin, data);
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="new-user-name">{t.auth.fullName}</Label>
        <Input id="new-user-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-email">{t.forms.email}</Label>
        <Input id="new-user-email" name="email" type="email" required dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-password">{t.auth.password}</Label>
        <Input id="new-user-password" name="password" type="password" required minLength={8} maxLength={128} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-confirm">{t.auth.confirmPassword}</Label>
        <Input id="new-user-confirm" name="confirmPassword" type="password" required minLength={8} maxLength={128} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-role">{t.forms.role}</Label>
        <select id="new-user-role" name="role" defaultValue="CUSTOMER" className={inputClass} disabled={pending}>
          {managementRoles.map((role) => (
            <option key={role} value={role}>
              {translateKey(t, `roles.${role}`) ?? role}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-phone">{t.forms.phone}</Label>
        <Input id="new-user-phone" name="phone" maxLength={50} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-title">{t.superAdmin.staff}</Label>
        <Input id="new-user-title" name="title" maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-user-department">{t.superAdmin.organization}</Label>
        <Input id="new-user-department" name="department" maxLength={120} />
      </div>
      <div className="flex items-end md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.createUser}
        </Button>
      </div>
    </form>
  );
}

export function ChangeUserRoleForm({
  userId,
  role,
}: {
  userId: string;
  role: string;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (data.get("role") === "SUPER_ADMIN" && role !== "SUPER_ADMIN" && !window.confirm(t.superAdmin.confirmDestructive)) {
          return;
        }
        void run(changeUserRoleBySuperAdmin, data);
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="change-role">{t.forms.role}</Label>
        <select id="change-role" name="role" defaultValue={role} className={inputClass} disabled={pending}>
          {managementRoles.map((option) => (
            <option key={option} value={option}>
              {translateKey(t, `roles.${option}`) ?? option}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.saveChanges}
      </Button>
    </form>
  );
}

export function VerificationForm({
  userId,
  verified,
}: {
  userId: string;
  verified: boolean;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(setUserVerificationBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="flex flex-wrap items-end gap-3"
    >
      <input type="hidden" name="userId" value={userId} />
      <div className="space-y-1.5">
        <Label htmlFor="user-verification">{t.superAdmin.verified}</Label>
        <select
          id="user-verification"
          name="verified"
          defaultValue={verified ? "true" : "false"}
          className={inputClass}
          disabled={pending}
        >
          <option value="true">{t.superAdmin.verified}</option>
          <option value="false">{t.superAdmin.unverified}</option>
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.saveChanges}
      </Button>
    </form>
  );
}

export function RevokeSessionsForm({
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
        void run(revokeUserSessionsBySuperAdmin, new FormData(event.currentTarget));
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <Button type="submit" variant="destructive" disabled={pending || sessionCount === 0}>
        {pending ? t.forms.submitting : t.superAdmin.revokeSessions}
      </Button>
    </form>
  );
}

export function RevokeSessionButton({
  userId,
  sessionId,
}: {
  userId: string;
  sessionId: string;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm(t.superAdmin.sessionRevokeConfirm)) return;
        void run(revokeUserSessionBySuperAdmin, new FormData(event.currentTarget));
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="sessionId" value={sessionId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.revokeSession}
      </Button>
    </form>
  );
}

export function BulkRestoreButton({
  userIds,
  onDone,
}: {
  userIds: string[];
  onDone?: () => void;
}) {
  const { t } = useLanguage();
  const { pending, run } = useSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!data.getAll("userId").length) return;
        void run(bulkRestoreUsersBySuperAdmin, data).then((ok) => {
          if (ok) onDone?.();
        });
      }}
    >
      {userIds.map((userId) => (
        <input key={userId} type="hidden" name="userId" value={userId} />
      ))}
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.restoreAccount}
      </Button>
    </form>
  );
}
