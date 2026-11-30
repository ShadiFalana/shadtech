import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";

export const CONTROL_HEIGHT_CLASS = "h-9";

export type FilterBarSelectOption = {
  value: string;
  label: string;
};

export type FilterBarSelect = {
  id: string;
  name: string;
  label: string;
  value?: string;
  options: FilterBarSelectOption[];
  allLabel: string;
  className?: string;
};

export type FilterBarLabels = {
  searchLabel: string;
  searchPlaceholder?: string;
  applyLabel: string;
  clearLabel: string;
  dateFromLabel?: string;
  dateToLabel?: string;
};

export type FilterBarProps = {
  action?: string;
  searchName?: string;
  searchValue?: string;
  selects?: FilterBarSelect[];
  dateRange?: {
    fromName: string;
    toName: string;
    fromValue?: string;
    toValue?: string;
  };
  labels: FilterBarLabels;
  clearHref?: string;
  className?: string;
  children?: React.ReactNode;
};

export function FilterBar({
  action,
  searchName = "q",
  searchValue = "",
  selects = [],
  dateRange,
  labels,
  clearHref,
  className,
  children,
}: FilterBarProps) {
  const controlClass = cn(
    CONTROL_HEIGHT_CLASS,
    "w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
  );

  return (
    <form
      action={action}
      className={cn(
        "flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3 shadow-sm dark:border-white/10 dark:bg-[#24272D]",
        className,
      )}
      role="search"
    >
      <div className="min-w-48 flex-1">
        <label
          htmlFor={`filter-${searchName}`}
          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {labels.searchLabel}
        </label>
        <Input
          id={`filter-${searchName}`}
          name={searchName}
          type="search"
          defaultValue={searchValue}
          placeholder={labels.searchPlaceholder ?? labels.searchLabel}
          className={CONTROL_HEIGHT_CLASS}
        />
      </div>

      {selects.map((select) => (
        <div key={select.id} className={cn("min-w-36", select.className)}>
          <label
            htmlFor={select.id}
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {select.label}
          </label>
          <select
            id={select.id}
            name={select.name}
            defaultValue={select.value ?? ""}
            className={controlClass}
          >
            <option value="">{select.allLabel}</option>
            {select.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}

      {dateRange ? (
        <>
          <div className="min-w-36">
            <label
              htmlFor={`filter-${dateRange.fromName}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {labels.dateFromLabel ?? labels.searchLabel}
            </label>
            <Input
              id={`filter-${dateRange.fromName}`}
              name={dateRange.fromName}
              type="date"
              defaultValue={dateRange.fromValue ?? ""}
              className={CONTROL_HEIGHT_CLASS}
            />
          </div>
          <div className="min-w-36">
            <label
              htmlFor={`filter-${dateRange.toName}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {labels.dateToLabel ?? labels.searchLabel}
            </label>
            <Input
              id={`filter-${dateRange.toName}`}
              name={dateRange.toName}
              type="date"
              defaultValue={dateRange.toValue ?? ""}
              className={CONTROL_HEIGHT_CLASS}
            />
          </div>
        </>
      ) : null}

      {children}

      <div className="flex items-center gap-2 ms-auto">
        {clearHref ? (
          <Button
            nativeButton={false}
            render={<a href={clearHref} />}
            variant="outline"
            className={CONTROL_HEIGHT_CLASS}
          >
            {labels.clearLabel}
          </Button>
        ) : null}
        <Button type="submit" className={CONTROL_HEIGHT_CLASS}>
          {labels.applyLabel}
        </Button>
      </div>
    </form>
  );
}
