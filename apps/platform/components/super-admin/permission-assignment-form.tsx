"use client";

import { setUserPermissionOverridesBySuperAdmin } from "@/actions/super-admin-user-control";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { translateKey } from "@/lib/dictionaries";
import {
  isOverridablePermission,
  overridablePermissions,
  roleBoundPermissions,
  type Permission,
} from "@/lib/permissions";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type SubmitResult = { ok: boolean; errorKey: string };

type PermissionAssignmentFormProps = {
  userId: string;
  granted: readonly string[];
  revoked: readonly string[];
};

/** Protected permissions are dropped before the form ever sees them. */
function sanitise(values: readonly string[]): Set<Permission> {
  return new Set(values.filter(isOverridablePermission));
}

function toggle(values: Set<Permission>, permission: Permission): Set<Permission> {
  const next = new Set(values);
  if (next.has(permission)) next.delete(permission);
  else next.add(permission);
  return next;
}

function without(values: Set<Permission>, permission: Permission): Set<Permission> {
  if (!values.has(permission)) return values;
  const next = new Set(values);
  next.delete(permission);
  return next;
}

export function PermissionAssignmentForm({
  userId,
  granted,
  revoked,
}: PermissionAssignmentFormProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const permissionLabels = t.permissions as Record<string, string>;

  // The initial sets are the audited values stored on the account. Only the
  // overridable subset is ever editable here.
  const [baselineGranted] = useState<Set<Permission>>(() => sanitise(granted));
  const [baselineRevoked] = useState<Set<Permission>>(() => sanitise(revoked));
  const [selectedGranted, setSelectedGranted] = useState<Set<Permission>>(() => sanitise(granted));
  const [selectedRevoked, setSelectedRevoked] = useState<Set<Permission>>(() => sanitise(revoked));
  const [pending, setPending] = useState(false);

  const pendingGrants = useMemo(
    () => overridablePermissions.filter((permission) => selectedGranted.has(permission)),
    [selectedGranted],
  );
  const pendingRevokes = useMemo(
    () => overridablePermissions.filter((permission) => selectedRevoked.has(permission)),
    [selectedRevoked],
  );
  const newlyGranted = useMemo(
    () => pendingGrants.filter((permission) => !baselineGranted.has(permission)),
    [pendingGrants, baselineGranted],
  );
  const newlyRevoked = useMemo(
    () => pendingRevokes.filter((permission) => !baselineRevoked.has(permission)),
    [pendingRevokes, baselineRevoked],
  );
  const clearedGrants = useMemo(
    () =>
      overridablePermissions.filter(
        (permission) => baselineGranted.has(permission) && !selectedGranted.has(permission),
      ),
    [baselineGranted, selectedGranted],
  );
  const clearedRevokes = useMemo(
    () =>
      overridablePermissions.filter(
        (permission) => baselineRevoked.has(permission) && !selectedRevoked.has(permission),
      ),
    [baselineRevoked, selectedRevoked],
  );
  const changeCount =
    newlyGranted.length + newlyRevoked.length + clearedGrants.length + clearedRevokes.length;

  async function run(
    action: (formData: FormData) => Promise<SubmitResult>,
    formData: FormData,
  ) {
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

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || changeCount === 0) return;
        if (!window.confirm(t.superAdmin.confirmDestructive)) return;
        void run(setUserPermissionOverridesBySuperAdmin, new FormData(event.currentTarget));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="userId" value={userId} />

      <div className="rounded-lg border border-border bg-muted/20 p-3 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t.superAdmin.previewChanges}
          </p>
          {changeCount > 0 ? (
            <Badge variant="secondary">{t.superAdmin.unsavedChanges}</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">{t.common.noData}</span>
          )}
        </div>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t.superAdmin.assignPermission}</p>
            {newlyGranted.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {newlyGranted.map((permission) => (
                  <Badge key={permission} variant="default">
                    {permissionLabels[permission] ?? permission}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t.common.no}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t.superAdmin.revokePermission}</p>
            {newlyRevoked.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {newlyRevoked.map((permission) => (
                  <Badge key={permission} variant="destructive">
                    {permissionLabels[permission] ?? permission}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t.common.no}</p>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t.admin.grant}: {pendingGrants.length}
          </span>
          <span>
            {t.admin.revoke}: {pendingRevokes.length}
          </span>
          {clearedGrants.length + clearedRevokes.length > 0 && (
            <span>
              {t.superAdmin.unsavedChanges}: {clearedGrants.length + clearedRevokes.length}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        {overridablePermissions.map((permission) => {
          const inputId = `permission-${permission.replace(/[^a-z0-9]/gi, "-")}`;
          return (
            <div
              key={permission}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 dark:border-white/10"
            >
              <label htmlFor={inputId} className="text-sm">
                {permissionLabels[permission] ?? permission}
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    id={inputId}
                    type="checkbox"
                    name="granted"
                    value={permission}
                    checked={selectedGranted.has(permission)}
                    disabled={pending}
                    onChange={() => {
                      setSelectedGranted((previous) => toggle(previous, permission));
                      setSelectedRevoked((previous) => without(previous, permission));
                    }}
                  />
                  {t.admin.grant}
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    name="revoked"
                    value={permission}
                    checked={selectedRevoked.has(permission)}
                    disabled={pending}
                    onChange={() => {
                      setSelectedRevoked((previous) => toggle(previous, permission));
                      setSelectedGranted((previous) => without(previous, permission));
                    }}
                  />
                  {t.admin.revoke}
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-border p-3 dark:border-white/10">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t.superAdmin.protectedPermissions}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {roleBoundPermissions.map((permission) => (
            <Badge
              key={permission}
              variant="secondary"
              title={t.superAdmin.noPermissionToChange}
            >
              {permissionLabels[permission] ?? permission}
            </Badge>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {t.superAdmin.architectureBlocked}: {t.superAdmin.noPermissionToChange}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || changeCount === 0}>
          {pending ? t.forms.submitting : t.superAdmin.saveChanges}
        </Button>
        <span className="text-xs text-muted-foreground">{t.admin.permissionOverrideHint}</span>
      </div>
    </form>
  );
}
