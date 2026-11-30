import { Card, CardContent } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getServerDictionary } from "@/lib/server-i18n";

export type LoginType = "customer" | "admin" | "staff";

const demoCredentials: Record<LoginType, { email: string; password: string }> = {
  customer: { email: "customer1@demo.local", password: "ChangeMe123!" },
  admin: { email: "admin@shadtech.local", password: "ChangeMe123!" },
  staff: { email: "agent1@demo.local", password: "ChangeMe123!" },
};

export async function DemoCredentials({ type }: { type: LoginType }) {
  const showDemo =
    process.env.NODE_ENV !== "production" &&
    process.env.SHOW_DEMO_CREDENTIALS !== "false";

  if (!showDemo) return null;

  // Seed demo accounts are gone in verified environments; never show stale
  // credentials that can no longer be used to sign in.
  const demoAccounts = await prisma.user.count({
    where: { email: { endsWith: "@demo.local" } },
  });
  if (demoAccounts === 0) return null;

  const t = await getServerDictionary();
  const creds = demoCredentials[type];

  return (
    <Card className="border-dashed border-[#F79432]/40 bg-[#F79432]/5">
      <CardContent className="space-y-1 p-4 text-xs">
        <p className="font-semibold text-foreground dark:text-white">{t.auth.demoCredentials}</p>
        <p dir="ltr" className="text-muted-foreground">
          {creds.email} / {creds.password}
        </p>
      </CardContent>
    </Card>
  );
}
