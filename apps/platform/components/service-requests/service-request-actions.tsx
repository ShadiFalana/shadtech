"use client";

import { updateServiceRequestStatus } from "@/actions/service-requests";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type ServiceRequestStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";

/** Legal next states for the current state, mirroring the server action. */
const nextStatuses: Record<ServiceRequestStatus, readonly ServiceRequestStatus[]> = {
  PENDING: ["IN_PROGRESS", "CLOSED"],
  IN_PROGRESS: ["COMPLETED", "CLOSED"],
  COMPLETED: ["CLOSED"],
  CLOSED: [],
};

const knownStatuses: readonly string[] = ["PENDING", "IN_PROGRESS", "COMPLETED", "CLOSED"];

export function ServiceRequestActions({
  requestId,
  status,
}: {
  requestId: string;
  status: string;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState<ServiceRequestStatus | null>(null);

  const statusLabels = t.statuses as Record<string, string>;
  const current = knownStatuses.includes(status) ? (status as ServiceRequestStatus) : null;
  const targets = current ? nextStatuses[current] : [];
  const actionsLabel = translateKey(t, "support.changeStatus") ?? t.common.actions;

  async function transition(next: ServiceRequestStatus) {
    if (pending) return;
    setPending(next);
    const formData = new FormData();
    formData.set("serviceRequestId", requestId);
    formData.set("status", next);

    const result = await updateServiceRequestStatus(formData);
    setPending(null);

    if (!result.ok) {
      toast.error(translateKey(t, result.errorKey) ?? t.common.error);
      return;
    }
    toast.success(statusLabels[next] ?? t.common.success);
    router.refresh();
  }

  if (targets.length === 0) {
    return (
      <span aria-hidden="true" className="text-sm text-muted-foreground">
        —
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-2" aria-label={actionsLabel}>
      {targets.map((next) => {
        // Closing from PENDING/IN_PROGRESS is a cancellation; closing a
        // completed request is the normal final step.
        const isCancel = next === "CLOSED" && current !== "COMPLETED";
        const transitionLabel =
          next === "IN_PROGRESS"
            ? t.serviceRequests.start
            : next === "COMPLETED"
              ? t.serviceRequests.complete
              : t.serviceRequests.close;
        const label = isCancel ? t.common.cancel : transitionLabel;
        return (
          <Button
            key={next}
            type="button"
            size="sm"
            variant={isCancel ? "outline" : "default"}
            disabled={pending !== null}
            aria-busy={pending === next}
            onClick={() => transition(next)}
          >
            {pending === next ? t.common.loading : label}
          </Button>
        );
      })}
    </div>
  );
}
