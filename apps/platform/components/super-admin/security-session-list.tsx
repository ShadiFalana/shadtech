import "server-only";

import {
  RevokeSessionButton,
  RevokeSessionsForm,
} from "@/components/super-admin/user-control-forms";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterAccess } from "@/lib/super-admin";

const SESSION_LIMIT = 50;
const OWNER_LIMIT = 20;

type SessionRow = {
  id: string;
  idPrefix: string;
  userId: string;
  userName: string;
  userEmail: string;
  createdAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
};

type OwnerRow = {
  userId: string;
  name: string;
  email: string;
  count: number;
};

/** Read-only session inventory; revocation is delegated to the existing audited actions. */
export async function SecuritySessionList() {
  const session = await requireControlCenterAccess();
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const now = new Date();

  const sessions = await prisma.session.findMany({
    where: { expiresAt: { gt: now }, user: { status: "ACTIVE" } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: SESSION_LIMIT,
    select: {
      id: true,
      userId: true,
      createdAt: true,
      expiresAt: true,
      ipAddress: true,
      userAgent: true,
      user: { select: { name: true, email: true } },
    },
  });

  const rows: SessionRow[] = sessions.map((row) => ({
    id: row.id,
    idPrefix: row.id.slice(0, 8),
    userId: row.userId,
    userName: row.user.name ?? "",
    userEmail: row.user.email,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
  }));

  // Only sessions visible in this bounded list contribute to the bulk counts.
  const owners = new Map<string, OwnerRow>();
  for (const row of rows) {
    if (row.userId === session.user.id) continue;
    const existing = owners.get(row.userId);
    if (existing) {
      existing.count += 1;
      continue;
    }
    owners.set(row.userId, {
      userId: row.userId,
      name: row.userName,
      email: row.userEmail,
      count: 1,
    });
  }
  const bulkOwners = Array.from(owners.values()).filter((owner) => owner.count > 1).slice(0, OWNER_LIMIT);

  const sessionColumns: Column<SessionRow>[] = [
    {
      key: "idPrefix",
      header: "Session",
      sortable: false,
      filterable: false,
      cell: (row) => (
        <code className="text-xs" dir="ltr">
          {row.idPrefix}…
        </code>
      ),
    },
    {
      key: "user",
      headerKey: "superAdmin.actor",
      sortValue: (row) => row.userName || row.userEmail,
      searchValue: (row) => `${row.userName} ${row.userEmail}`,
      cell: (row) => (
        <div className="space-y-1">
          <span className="font-medium">{row.userName || row.userEmail}</span>
          {row.userName && (
            <p className="text-xs text-muted-foreground" dir="ltr">
              {row.userEmail}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.createdAt, locale)}</span>,
    },
    {
      key: "expiresAt",
      headerKey: "superAdmin.to",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.expiresAt, locale)}</span>,
    },
    {
      key: "ipAddress",
      headerKey: "superAdmin.ipAddress",
      cell: (row) => (
        <code className="text-xs" dir="ltr">
          {row.ipAddress ?? "—"}
        </code>
      ),
    },
    {
      key: "userAgent",
      header: "User agent",
      sortable: false,
      filterable: false,
      cell: (row) => (
        <span className="block max-w-[16rem] truncate text-xs text-muted-foreground" dir="ltr">
          {row.userAgent ?? "—"}
        </span>
      ),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      sortable: false,
      filterable: false,
      searchable: false,
      cell: (row) =>
        row.userId === session.user.id ? (
          <span className="text-xs text-muted-foreground">—</span>
        ) : (
          <RevokeSessionButton userId={row.userId} sessionId={row.id} />
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <SectionCard titleKey="superAdmin.sessionCount" descriptionKey="sections.records">
        <DataTable
          rows={rows}
          columns={sessionColumns}
          rowKey={(row) => row.idPrefix}
          pageSize={10}
          emptyKey="superAdmin.noEvents"
          ariaLabel={t.superAdmin.sessionCount}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.platformUsers" descriptionKey="superAdmin.revokeSessions">
        {bulkOwners.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.superAdmin.noEvents}</p>
        ) : (
          <ul className="divide-y divide-border dark:divide-white/10">
            {bulkOwners.map((owner) => (
              <li
                key={owner.userId}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <div className="space-y-0.5">
                  <span className="font-medium">{owner.name || owner.email}</span>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {owner.email} · {owner.count}
                  </p>
                </div>
                <RevokeSessionsForm userId={owner.userId} sessionCount={owner.count} />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
