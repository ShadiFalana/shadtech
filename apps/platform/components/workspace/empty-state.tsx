import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "cn";
import type { ReactNode } from "react";

type EmptyStateAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export type EmptyStateProps = {
  title: string;
  description?: string;
  primaryAction?: EmptyStateAction;
  icon?: ReactNode;
  className?: string;
  role?: "status" | "alert" | "region";
  "aria-live"?: "polite" | "assertive" | "off";
};

export function EmptyState({
  title,
  description,
  primaryAction,
  icon,
  className,
  role = "status",
  "aria-live": ariaLive = "polite",
}: EmptyStateProps) {
  const action = primaryAction ? (
    primaryAction.href ? (
      <Button
        nativeButton={false}
        render={<a href={primaryAction.href} />}
        size="sm"
      >
        {primaryAction.label}
      </Button>
    ) : (
      <Button size="sm" type="button" onClick={primaryAction.onClick}>
        {primaryAction.label}
      </Button>
    )
  ) : null;

  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent
        className="flex flex-col items-center gap-2 p-8 text-center"
        role={role}
        aria-live={ariaLive}
      >
        {icon ? <div className="text-muted-foreground">{icon}</div> : null}
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description ? (
          <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
        ) : null}
        {action}
      </CardContent>
    </Card>
  );
}

export type EmptyStateSkeletonProps = {
  rows?: number;
  className?: string;
  role?: "status" | "alert" | "region";
  "aria-live"?: "polite" | "assertive" | "off";
  label: string;
};

export function EmptyStateSkeleton({
  rows = 3,
  className,
  role = "status",
  "aria-live": ariaLive = "polite",
  label,
}: EmptyStateSkeletonProps) {
  return (
    <Card className={cn("border-dashed", className)}>
      <CardContent className="p-6" role={role} aria-live={ariaLive} aria-busy="true">
        <span className="sr-only">{label}</span>
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="h-4 animate-pulse rounded bg-muted"
              style={{ width: `${Math.max(40, 100 - index * 15)}%` }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
