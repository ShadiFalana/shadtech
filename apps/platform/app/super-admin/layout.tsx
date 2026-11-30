import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireControlCenterAccess } from "@/lib/super-admin";
import { getWorkspaceShellData, workspaceForRole } from "@/lib/workspace";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireControlCenterAccess();
  const shellData = await getWorkspaceShellData(session.user);

  return (
    <DashboardShell workspace={workspaceForRole(session.user.role)} user={shellData.user} notifications={shellData.notifications}>
      {children}
    </DashboardShell>
  );
}
