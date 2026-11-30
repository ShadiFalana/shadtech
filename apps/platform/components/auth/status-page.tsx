import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/brand/logo";
import { getServerDictionary } from "@/lib/server-i18n";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";

/**
 * Rendered on the server so the page still works when Next re-renders it during
 * a redirect from a Server Action (the client language context is unavailable there).
 */
export async function StatusPage({ kind }: { kind: "forbidden" | "notFound" | "unauthorized" }) {
  const t = await getServerDictionary();
  const title =
    kind === "forbidden"
      ? t.errors.forbidden
      : kind === "notFound"
        ? t.errors.notFound
        : t.errors.unauthorized;
  const Icon = kind === "notFound" ? ShieldCheck : AlertTriangle;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border shadow-lg">
        <CardHeader className="items-center text-center">
          <Logo />
          <CardTitle className="mt-4 flex items-center justify-center gap-2 text-xl">
            <Icon className="size-5 text-[#F79432]" /> {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-center">
          <Button
            nativeButton={false}
            render={<Link href="/" />}
            className="rounded-full bg-primary text-primary-foreground hover:brightness-110"
          >
            <ArrowLeft className="me-2 size-4" /> {t.common.back}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
