"use client";

import { bulkSuspendUsersBySuperAdmin } from "@/actions/super-admin-user-control";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BulkRestoreButton } from "@/components/super-admin/user-control-forms";
import { translateKey } from "@/lib/dictionaries";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

export type UserCard = {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactor: string;
  status: string;
  createdAt: string;
  isDemo: boolean;
  canEdit: boolean;
  canSuspend: boolean;
  canRestore: boolean;
};

type FilterOption = {
  value: string;
  label: string;
};

type UserCardGridProps = {
  users: UserCard[];
  query: string;
  roleFilter: string;
  statusFilter: string;
  roleOptions: FilterOption[];
  statusOptions: FilterOption[];
  page: number;
  pageSize: number;
  total: number;
  labels: {
    search: string;
    name: string;
    email: string;
    role: string;
    twoFactor: string;
    status: string;
    createdAt: string;
    edit: string;
    demo: string;
    noResults: string;
    bulkSuspend: string;
    bulkActions: string;
    restore: string;
    selectAll: string;
    selectedCount: string;
    confirmDestructive: string;
    previous: string;
    next: string;
    pagination: string;
    applyFilters: string;
    clearFilters: string;
    allRoles: string;
    allStatuses: string;
  };
};

const selectClass =
  "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function UserCardGrid({
  users,
  query,
  roleFilter,
  statusFilter,
  roleOptions,
  statusOptions,
  page,
  pageSize,
  total,
  labels,
}: UserCardGridProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const actionable = users.filter((user) => user.canSuspend || user.canRestore);
  const selectedIds = actionable
    .filter((user) => selected.includes(user.id))
    .map((user) => user.id);
  const selectedSuspendable = users
    .filter((user) => user.canSuspend && selected.includes(user.id))
    .map((user) => user.id);
  const selectedRestorable = users
    .filter((user) => user.canRestore && selected.includes(user.id))
    .map((user) => user.id);
  const allSelected =
    actionable.length > 0 && selectedIds.length === actionable.length;
  const hasFilters = Boolean(query || roleFilter || statusFilter);

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (roleFilter) params.set("role", roleFilter);
    if (statusFilter) params.set("status", statusFilter);
    if (targetPage > 1) params.set("page", String(targetPage));
    const suffix = params.toString();
    return `/super-admin/users${suffix ? `?${suffix}` : ""}`;
  }

  function toggleUser(userId: string) {
    setSelected((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  async function handleBulkSuspend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedSuspendable.length === 0) return;
    if (!window.confirm(labels.confirmDestructive)) return;

    setPending(true);
    try {
      const result = await bulkSuspendUsersBySuperAdmin(
        new FormData(event.currentTarget),
      );
      if (!result.ok) {
        toast.error(translateKey(t, result.errorKey) ?? t.common.error);
        return;
      }
      toast.success(translateKey(t, result.errorKey) ?? t.common.success);
      setSelected([]);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        action="/super-admin/users"
        method="get"
        className="grid gap-3 rounded-xl border border-border bg-card p-3 dark:border-white/10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="platform-user-search"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {labels.search}
          </label>
          <Input
            id="platform-user-search"
            type="search"
            name="q"
            defaultValue={query}
            placeholder={labels.search}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="platform-user-role-filter"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {labels.role}
          </label>
          <select
            id="platform-user-role-filter"
            name="role"
            defaultValue={roleFilter}
            className={selectClass}
          >
            <option value="">{labels.allRoles}</option>
            {roleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="platform-user-status-filter"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {labels.status}
          </label>
          <select
            id="platform-user-status-filter"
            name="status"
            defaultValue={statusFilter}
            className={selectClass}
          >
            <option value="">{labels.allStatuses}</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" variant="outline" size="sm">
            {labels.applyFilters}
          </Button>
        </div>
        <div className="flex items-end">
          {hasFilters ? (
            <Link
              href="/super-admin/users"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {labels.clearFilters}
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground opacity-50">
              {labels.clearFilters}
            </span>
          )}
        </div>
      </form>

      {actionable.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 text-xs dark:border-white/10">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() =>
                setSelected(
                  allSelected ? [] : actionable.map((user) => user.id),
                )
              }
            />
            {labels.selectAll}
          </label>
          <span className="text-muted-foreground">
            {labels.selectedCount.replace("{count}", String(selectedIds.length))}
          </span>
          <span className="text-muted-foreground">{labels.bulkActions}</span>
          {selectedSuspendable.length > 0 && (
            <form
              onSubmit={(event) => void handleBulkSuspend(event)}
              className="inline-flex"
            >
              {selectedSuspendable.map((userId) => (
                <input key={userId} type="hidden" name="userId" value={userId} />
              ))}
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={pending}
              >
                {labels.bulkSuspend}
              </Button>
            </form>
          )}
          {selectedRestorable.length > 0 && (
            <BulkRestoreButton
              userIds={selectedRestorable}
              onDone={() => setSelected([])}
            />
          )}
        </div>
      )}

      {users.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          {labels.noResults}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {users.map((user) => (
            <Card key={user.id} className="h-full">
              {(user.canSuspend || user.canRestore) && (
                <div className="px-6 pt-4">
                  <input
                    type="checkbox"
                    checked={selected.includes(user.id)}
                    onChange={() => toggleUser(user.id)}
                    aria-label={`${labels.bulkActions}: ${user.email}`}
                    className="cursor-pointer"
                  />
                </div>
              )}
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <span>{user.name}</span>
                  {user.isDemo && (
                    <Badge variant="secondary">{labels.demo}</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p
                  dir="ltr"
                  className="break-all text-xs text-muted-foreground"
                >
                  {user.email}
                </p>
                <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted-foreground">{labels.role}</dt>
                  <dd>{user.role}</dd>
                  <dt className="text-muted-foreground">{labels.twoFactor}</dt>
                  <dd>{user.twoFactor}</dd>
                  <dt className="text-muted-foreground">{labels.status}</dt>
                  <dd>{user.status}</dd>
                  <dt className="text-muted-foreground">{labels.createdAt}</dt>
                  <dd>{user.createdAt}</dd>
                </dl>
              </CardContent>
              {user.canEdit && (
                <CardFooter className="justify-end">
                  <Link
                    href={`/super-admin/users/${user.id}`}
                    className="text-xs font-medium text-[#a95610] underline-offset-4 hover:underline"
                  >
                    {labels.edit}
                  </Link>
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}

      <nav
        aria-label={labels.pagination}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        {page > 1 ? (
          <Link
            href={pageHref(page - 1)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {labels.previous}
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground opacity-50">
            {labels.previous}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {page} / {totalPages}
        </span>
        {page < totalPages ? (
          <Link
            href={pageHref(page + 1)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {labels.next}
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground opacity-50">
            {labels.next}
          </span>
        )}
      </nav>
    </div>
  );
}
