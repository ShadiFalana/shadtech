"use client";

import {
  createDepartment,
  createLocation,
  createTenantBySuperAdmin,
  toggleTenantBySuperAdmin,
  updateDepartment,
  updateLocation,
  updateTenantBySuperAdmin,
} from "@/actions/super-admin-organization";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type SubmitResult = { ok: boolean; errorKey: string };
type FormAction = (formData: FormData) => Promise<SubmitResult>;
type OrganizationOption = { id: string; name: string };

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

function OrganizationSelect({
  organizations,
  defaultValue,
  id,
  ariaLabel,
}: {
  organizations: OrganizationOption[];
  defaultValue?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const { t } = useLanguage();
  return (
    <select id={id} name="organizationId" defaultValue={defaultValue ?? ""} className={selectClass} required aria-label={ariaLabel}>
      <option value="" disabled>
        {t.common.organization}
      </option>
      {organizations.map((organization) => (
        <option key={organization.id} value={organization.id}>
          {organization.name}
        </option>
      ))}
      {!organizations.length && (
        <option value="" disabled>
          {t.common.noData}
        </option>
      )}
    </select>
  );
}

export function CreateTenantForm() {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(createTenantBySuperAdmin, event.currentTarget, true);
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="tenant-create-name">{t.forms.name}</Label>
        <Input id="tenant-create-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tenant-create-slug">{t.forms.code}</Label>
        <Input
          id="tenant-create-slug"
          name="slug"
          required
          minLength={2}
          maxLength={80}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          dir="ltr"
        />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="tenant-create-domain">{t.forms.fileUrl}</Label>
        <Input id="tenant-create-domain" name="domain" maxLength={200} dir="ltr" />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.forms.submitting : t.superAdmin.createTenant}
        </Button>
      </div>
    </form>
  );
}

export function TenantActions({
  id,
  name,
  slug,
  domain,
  isActive,
}: {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  isActive: boolean;
}) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [editing, setEditing] = useState(false);

  return (
    <div className="min-w-48 space-y-2">
      <div className="flex flex-wrap gap-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(toggleTenantBySuperAdmin, event.currentTarget);
          }}
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="isActive" value={isActive ? "false" : "true"} />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            {isActive ? t.superAdmin.suspend : t.superAdmin.activate}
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
            void run(updateTenantBySuperAdmin, event.currentTarget).then((ok) => {
              if (ok) setEditing(false);
            });
          }}
          className="grid gap-2 md:grid-cols-2"
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
          <Input name="name" defaultValue={name} required minLength={2} maxLength={120} aria-label={t.forms.name} />
          <Input
            name="slug"
            defaultValue={slug}
            required
            minLength={2}
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
            aria-label={t.forms.code}
          />
          <Input
            name="domain"
            defaultValue={domain ?? ""}
            maxLength={200}
            dir="ltr"
            className="md:col-span-2"
            aria-label={t.forms.fileUrl}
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

export function CreateDepartmentForm({ organizations }: { organizations: OrganizationOption[] }) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(createDepartment, event.currentTarget, true);
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="department-create-org">{t.common.organization}</Label>
        <OrganizationSelect organizations={organizations} id="department-create-org" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="department-create-name">{t.forms.name}</Label>
        <Input id="department-create-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending || organizations.length === 0}>
          {pending ? t.forms.submitting : t.superAdmin.createDepartment}
        </Button>
      </div>
    </form>
  );
}

export function DepartmentActions({
  id,
  name,
  organizationId,
  organizations,
}: {
  id: string;
  name: string;
  organizationId: string;
  organizations: OrganizationOption[];
}) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [editing, setEditing] = useState(false);

  return (
    <div className="min-w-48 space-y-2">
      <Button type="button" size="sm" variant="ghost" onClick={() => setEditing((value) => !value)}>
        {editing ? t.superAdmin.cancel : t.superAdmin.editDepartment}
      </Button>
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(updateDepartment, event.currentTarget).then((ok) => {
              if (ok) setEditing(false);
            });
          }}
          className="grid gap-2 md:grid-cols-2"
        >
          <input type="hidden" name="id" value={id} />
          <OrganizationSelect organizations={organizations} defaultValue={organizationId} ariaLabel={t.common.organization} />
          <Input name="name" defaultValue={name} required minLength={2} maxLength={120} aria-label={t.forms.name} />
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

export function CreateLocationForm({ organizations }: { organizations: OrganizationOption[] }) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(createLocation, event.currentTarget, true);
      }}
      className="grid gap-4 md:grid-cols-2"
    >
      <div className="space-y-1.5">
        <Label htmlFor="location-create-org">{t.common.organization}</Label>
        <OrganizationSelect organizations={organizations} id="location-create-org" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="location-create-name">{t.forms.name}</Label>
        <Input id="location-create-name" name="name" required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="location-create-address">{t.admin.address}</Label>
        <Input id="location-create-address" name="address" maxLength={200} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="location-create-city">{t.admin.city}</Label>
        <Input id="location-create-city" name="city" maxLength={120} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="location-create-country">{t.admin.country}</Label>
        <Input id="location-create-country" name="country" maxLength={120} />
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending || organizations.length === 0}>
          {pending ? t.forms.submitting : t.superAdmin.createLocation}
        </Button>
      </div>
    </form>
  );
}

export type LocationActionData = {
  id: string;
  name: string;
  organizationId: string;
  address: string | null;
  city: string | null;
  country: string | null;
};

export function LocationActions({
  location,
  organizations,
}: {
  location: LocationActionData;
  organizations: OrganizationOption[];
}) {
  const { t } = useLanguage();
  const { pending, run } = useFormSubmit();
  const [editing, setEditing] = useState(false);

  return (
    <div className="min-w-48 space-y-2">
      <Button type="button" size="sm" variant="ghost" onClick={() => setEditing((value) => !value)}>
        {editing ? t.superAdmin.cancel : t.superAdmin.editLocation}
      </Button>
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(updateLocation, event.currentTarget).then((ok) => {
              if (ok) setEditing(false);
            });
          }}
          className="grid gap-2 md:grid-cols-2"
        >
          <input type="hidden" name="id" value={location.id} />
          <OrganizationSelect organizations={organizations} defaultValue={location.organizationId} ariaLabel={t.common.organization} />
          <Input name="name" defaultValue={location.name} required minLength={2} maxLength={120} aria-label={t.forms.name} />
          <Input
            name="address"
            defaultValue={location.address ?? ""}
            maxLength={200}
            className="md:col-span-2"
            aria-label={t.admin.address}
          />
          <Input name="city" defaultValue={location.city ?? ""} maxLength={120} aria-label={t.admin.city} />
          <Input name="country" defaultValue={location.country ?? ""} maxLength={120} aria-label={t.admin.country} />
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
