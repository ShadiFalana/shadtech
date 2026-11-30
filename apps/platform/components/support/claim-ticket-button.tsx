"use client";

import { claimTicket } from "@/actions/support-queue";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";

export function ClaimTicketButton({ ticketId }: { ticketId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function claim() {
    if (pending) return;
    setPending(true);
    const result = await claimTicket(ticketId);
    setPending(false);
    if (result.ok) {
      toast.success(t.support.claimed);
      router.refresh();
    } else {
      toast.error(t.common.error);
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={claim}>
      <UserPlus className="size-4" aria-hidden="true" />
      {pending ? t.common.loading : t.support.claim}
    </Button>
  );
}
