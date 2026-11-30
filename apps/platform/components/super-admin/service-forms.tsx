"use client";

import {
  createServiceBySuperAdmin,
  createServiceCategory,
  deleteServiceBySuperAdmin,
  toggleServiceBySuperAdmin,
  toggleServiceCategory,
  updateServiceBySuperAdmin,
  updateServiceCategory,
} from "@/actions/super-admin-services";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type SubmitResult = { ok: boolean; errorKey: string };
type FormAction = (formData: FormData) => Promise<SubmitResult>;
type CategoryOption = { id: string; name: string };

const selectClass =
  "flex h-9 w-full cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function useFormSubmit() {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function run(action: FormAction, form: HTMLFormElement, reset = false): Promise<boolean> {
    setPending(true);
    try {
      const result = await action(new FormData(form));
      if (!result.ok) {
        toast.error(translateKey(t, result.errorKey) ?? t.common.error);
        return false;
      }
      toast.success(translateKey(t, result.errorKey) ?? t.common.success);
      if (reset) form.reset();
      router.refresh();
      return true;
    } catch {
      toast.error(t.common.error);
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}

function CategorySelect({
  categories,
  defaultValue,
  id,
  ariaLabel,
}: {
  categories: CategoryOption[];
  defaultValue?: string | null;
  id?: string;
  ariaLabel?: string;
}) {
  const { t } = useLanguage();
  return (
    <select id={id} name="categoryId" defaultValue={defaultValue ?? ""} className={selectClass} aria-label={ariaLabel}>
      <option value="">—</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
      {!categories.length && <option value="" disabled>{t.superAdmin.manageCategories}</option>}
    </select>
  );
}

function VisibilityFields({ isActive, isFeatured, onChangeActive, onChangeFeatured }: {
  isActive: boolean;
  isFeatured: boolean;
  onChangeActive: (value: boolean) => void;
  onChangeFeatured: (value: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap gap-5 md:col-span-2">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => onChangeActive(event.target.checked)}
          className="size-4 rounded border-input"
        />
        <span>{t.superAdmin.visibility}</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isFeatured}
          onChange={(event) => onChangeFeatured(event.target.checked)}
          className="size-4 rounded border-input"
        />
        <span>{t.superAdmin.serviceOptions}</span>
      </label>
    </div>
  );
}

export function CreateServiceForm({ categories }: { categories: CategoryOption[] }) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        void run(createServiceBySuperAdmin, form, true).then((ok) => {
          if (ok) {
            setIsActive(true);
            setIsFeatured(false);
          }
        });
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="service-create-name">{t.forms.name}</Label>
        <Input id="service-create-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-slug">{t.forms.code}</Label>
        <Input
          id="service-create-slug"
          name="slug"
          required
          minLength={2}
          maxLength={80}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          dir="ltr"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-category">{t.forms.category}</Label>
        <CategorySelect categories={categories} id="service-create-category" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-short">{t.public.serviceDescription}</Label>
        <Input id="service-create-short" name="shortDescription" maxLength={240} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="service-create-description">{t.forms.description}</Label>
        <Textarea id="service-create-description" name="description" required minLength={5} maxLength={4000} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-benefits">{t.public.benefits}</Label>
        <Input id="service-create-benefits" name="benefits" maxLength={3400} />
        <p className="text-xs text-muted-foreground">{t.common.notes}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-features">{t.public.features}</Label>
        <Input id="service-create-features" name="features" maxLength={3400} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-process">{t.public.process}</Label>
        <Input id="service-create-process" name="process" maxLength={3400} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-price">{t.common.amount}</Label>
        <Input id="service-create-price" name="price" type="number" min={0} max={1000000} step={0.01} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-currency">{t.forms.code}</Label>
        <Input id="service-create-currency" name="currency" defaultValue="USD" maxLength={3} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="service-create-order">{t.common.number}</Label>
        <Input id="service-create-order" name="order" type="number" min={0} max={10000} defaultValue={0} />
      </div>
      <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
      <input type="hidden" name="isFeatured" value={isFeatured ? "true" : "false"} />
      <VisibilityFields
        isActive={isActive}
        isFeatured={isFeatured}
        onChangeActive={setIsActive}
        onChangeFeatured={setIsFeatured}
      />
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.createService}
        </Button>
      </div>
    </form>
  );
}

export type ServiceActionData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string | null;
  categoryId: string | null;
  benefits: string[];
  features: string[];
  process: string[];
  price: number | null;
  currency: string;
  isActive: boolean;
  isFeatured: boolean;
  order: number;
  canDelete: boolean;
};

export function ServiceActions({
  service,
  categories,
}: {
  service: ServiceActionData;
  categories: CategoryOption[];
}) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [editing, setEditing] = useState(false);
  const [isActive, setIsActive] = useState(service.isActive);
  const [isFeatured, setIsFeatured] = useState(service.isFeatured);

  async function remove() {
    if (!window.confirm(t.superAdmin.confirmDestructive)) return;
    const form = document.createElement("form");
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "id";
    input.value = service.id;
    form.append(input);
    await run(deleteServiceBySuperAdmin, form);
  }

  return (
    <div className="min-w-56 space-y-2">
      <div className="flex flex-wrap gap-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(toggleServiceBySuperAdmin, event.currentTarget);
          }}
        >
          <input type="hidden" name="id" value={service.id} />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            {service.isActive ? t.superAdmin.suspend : t.superAdmin.activate}
          </Button>
        </form>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing((value) => !value)}>
          {editing ? t.superAdmin.cancel : t.superAdmin.editService}
        </Button>
        {service.canDelete && (
          <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => void remove()}>
            {t.superAdmin.deleteService}
          </Button>
        )}
      </div>
      {!service.canDelete && (
        <p className="text-xs text-muted-foreground">{t.superAdmin.deleteServiceConfirm}</p>
      )}
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(updateServiceBySuperAdmin, event.currentTarget).then((ok) => {
              if (ok) setEditing(false);
            });
          }}
          className="grid gap-2 md:grid-cols-2"
        >
          <input type="hidden" name="id" value={service.id} />
          <Input name="name" defaultValue={service.name} required minLength={2} maxLength={120} aria-label={t.forms.name} />
          <Input
            name="slug"
            defaultValue={service.slug}
            required
            minLength={2}
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
            aria-label={t.forms.code}
          />
          <CategorySelect categories={categories} defaultValue={service.categoryId} ariaLabel={t.forms.category} />
          <Input
            name="shortDescription"
            defaultValue={service.shortDescription ?? ""}
            maxLength={240}
            aria-label={t.public.serviceDescription}
          />
          <Textarea
            name="description"
            defaultValue={service.description}
            required
            minLength={5}
            maxLength={4000}
            className="md:col-span-2"
            aria-label={t.forms.description}
          />
          <Input
            name="benefits"
            defaultValue={service.benefits.join(", ")}
            maxLength={3400}
            aria-label={t.public.benefits}
          />
          <Input
            name="features"
            defaultValue={service.features.join(", ")}
            maxLength={3400}
            aria-label={t.public.features}
          />
          <Input
            name="process"
            defaultValue={service.process.join(", ")}
            maxLength={3400}
            aria-label={t.public.process}
          />
          <Input
            name="price"
            type="number"
            min={0}
            max={1000000}
            step={0.01}
            defaultValue={service.price ?? ""}
            aria-label={t.common.amount}
          />
          <Input
            name="currency"
            defaultValue={service.currency}
            maxLength={3}
            dir="ltr"
            aria-label={t.forms.code}
          />
          <Input
            name="order"
            type="number"
            min={0}
            max={10000}
            defaultValue={service.order}
            aria-label={t.common.number}
          />
          <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
          <input type="hidden" name="isFeatured" value={isFeatured ? "true" : "false"} />
          <VisibilityFields
            isActive={isActive}
            isFeatured={isFeatured}
            onChangeActive={setIsActive}
            onChangeFeatured={setIsFeatured}
          />
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit" size="sm" disabled={pending}>
              {t.superAdmin.saveChanges}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t.superAdmin.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CreateCategoryForm() {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [isActive, setIsActive] = useState(true);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(createServiceCategory, event.currentTarget, true).then((ok) => {
          if (ok) setIsActive(true);
        });
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="category-create-name">{t.forms.name}</Label>
        <Input id="category-create-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category-create-slug">{t.forms.code}</Label>
        <Input
          id="category-create-slug"
          name="slug"
          required
          minLength={2}
          maxLength={80}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          dir="ltr"
        />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="category-create-description">{t.forms.description}</Label>
        <Textarea id="category-create-description" name="description" maxLength={500} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category-create-icon">{t.forms.fileUrl}</Label>
        <Input id="category-create-icon" name="icon" maxLength={100} dir="ltr" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category-create-order">{t.common.number}</Label>
        <Input id="category-create-order" name="order" type="number" min={0} max={10000} defaultValue={0} />
      </div>
      <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
          className="size-4 rounded border-input"
        />
        <span>{t.superAdmin.visibility}</span>
      </label>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.actions.createRecord}
        </Button>
      </div>
    </form>
  );
}

export type CategoryActionData = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  order: number;
  isActive: boolean;
};

export function CategoryActions({ category }: { category: CategoryActionData }) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [editing, setEditing] = useState(false);
  const [isActive, setIsActive] = useState(category.isActive);

  return (
    <div className="min-w-48 space-y-2">
      <div className="flex flex-wrap gap-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(toggleServiceCategory, event.currentTarget);
          }}
        >
          <input type="hidden" name="id" value={category.id} />
          <input type="hidden" name="isActive" value={category.isActive ? "false" : "true"} />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            {category.isActive ? t.superAdmin.suspend : t.superAdmin.activate}
          </Button>
        </form>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing((value) => !value)}>
          {editing ? t.superAdmin.cancel : t.common.edit}
        </Button>
      </div>
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(updateServiceCategory, event.currentTarget).then((ok) => {
              if (ok) setEditing(false);
            });
          }}
          className="grid gap-2 md:grid-cols-2"
        >
          <input type="hidden" name="id" value={category.id} />
          <Input name="name" defaultValue={category.name} required minLength={2} maxLength={120} aria-label={t.forms.name} />
          <Input
            name="slug"
            defaultValue={category.slug}
            required
            minLength={2}
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
            aria-label={t.forms.code}
          />
          <Textarea
            name="description"
            defaultValue={category.description ?? ""}
            maxLength={500}
            className="md:col-span-2"
            aria-label={t.forms.description}
          />
          <Input name="icon" defaultValue={category.icon ?? ""} maxLength={100} aria-label={t.forms.fileUrl} />
          <Input
            name="order"
            type="number"
            min={0}
            max={10000}
            defaultValue={category.order}
            aria-label={t.common.number}
          />
          <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="size-4 rounded border-input"
            />
            <span>{t.superAdmin.visibility}</span>
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit" size="sm" disabled={pending}>
              {t.superAdmin.saveChanges}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t.superAdmin.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
