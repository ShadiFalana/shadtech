"use client";

import { updateTicketBySuperAdmin } from "@/actions/super-admin-tickets";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

const STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"] as const;
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const DESTRUCTIVE_STATUSES = new Set<string>(["RESOLVED", "CLOSED"]);

type AssigneeOption = { id: string; name: string | null; email: string };

export function ManageSuperAdminTicketForm({
  ticketId,
  status,
  priority,
  assignedToId,
  assignees,
}: {
  ticketId: string;
  status: string;
  priority: string;
  assignedToId: string | null;
  assignees: AssigneeOption[];
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const id = useId();
  const [nextStatus, setNextStatus] = useState(status);
  const [nextPriority, setNextPriority] = useState(priority);
  const [nextAssignee, setNextAssignee] = useState(assignedToId ?? "none");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const statusLabels = t.statuses as Record<string, string>;
  const priorityLabels = t.priorities as Record<string, string>;
  const statusField = `${id}-status`;
  const priorityField = `${id}-priority`;
  const assigneeField = `${id}-assignee`;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      nextStatus !== status &&
      DESTRUCTIVE_STATUSES.has(nextStatus) &&
      !window.confirm(t.superAdmin.confirmDestructive)
    ) {
      return;
    }

    const formData = new FormData();
    formData.set("ticketId", ticketId);
    formData.set("status", nextStatus);
    formData.set("priority", nextPriority);
    formData.set("assignedToId", nextAssignee);

    setPending(true);
    setError("");
    const result = await updateTicketBySuperAdmin(formData);
    setPending(false);

    if (result.ok) {
      toast.success(t.common.success);
      router.refresh();
      return;
    }

    const friendly =
      "errorKey" in result && typeof result.errorKey === "string"
        ? translateKey(t, result.errorKey) ?? t.common.error
        : t.common.error;
    setError(friendly);
  }

  return (
    <form onSubmit={onSubmit} aria-busy={pending} className="space-y-4">
      <div className="space-y-1.5">
        <Label id={`${statusField}-label`} htmlFor={statusField}>
          {t.common.status}
        </Label>
        <Select value={nextStatus} onValueChange={(value) => setNextStatus(value ?? status)}>
          <SelectTrigger
            id={statusField}
            className="w-full"
            aria-labelledby={`${statusField}-label`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {statusLabels[value] ?? translateKey(t, `statuses.${value}`) ?? value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label id={`${priorityField}-label`} htmlFor={priorityField}>
          {t.superAdmin.priority}
        </Label>
        <Select value={nextPriority} onValueChange={(value) => setNextPriority(value ?? priority)}>
          <SelectTrigger
            id={priorityField}
            className="w-full"
            aria-labelledby={`${priorityField}-label`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((value) => (
              <SelectItem key={value} value={value}>
                {priorityLabels[value] ?? translateKey(t, `priorities.${value}`) ?? value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label id={`${assigneeField}-label`} htmlFor={assigneeField}>
          {t.superAdmin.assignTo}
        </Label>
        <Select value={nextAssignee} onValueChange={(value) => setNextAssignee(value ?? "none")}>
          <SelectTrigger
            id={assigneeField}
            className="w-full"
            aria-labelledby={`${assigneeField}-label`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            {assignees.map((assignee) => (
              <SelectItem key={assignee.id} value={assignee.id}>
                {assignee.name ?? assignee.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : t.superAdmin.saveChanges}
      </Button>
    </form>
  );
}
