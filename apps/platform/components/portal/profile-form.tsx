"use client";

import { updateProfile } from "@/actions/profile";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { translateKey } from "@/lib/dictionaries";
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type ProfileInitial = {
  name?: string | null;
  bio?: string | null;
  phone?: string | null;
  company?: string | null;
  address?: string | null;
};

type FieldErrors = Partial<Record<"name" | "phone" | "company" | "bio", string>>;

export function ProfileForm({ initial }: { initial: ProfileInitial }) {
  const { t } = useLanguage();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  function validate(data: FormData): FieldErrors {
    const next: FieldErrors = {};
    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const company = String(data.get("company") ?? "").trim();
    const bio = String(data.get("bio") ?? "").trim();
    if (name && (name.length < 2 || name.length > 120)) next.name = t.forms.validationError;
    if (phone && phone.length > 50) next.phone = t.forms.validationError;
    if (company && company.length > 120) next.company = t.forms.validationError;
    if (bio && bio.length > 500) next.bio = t.forms.validationError;
    return next;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const nextErrors = validate(data);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    const result = await updateProfile(data);
    setPending(false);
    if (result.ok) {
      toast.success(t.common.success);
    } else {
      toast.error(translateKey(t, result.errorKey) ?? t.common.error);
    }
  }

  return (
    <form id="profile-form" onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">{t.forms.name}</Label>
        <Input id="name" name="name" defaultValue={initial.name ?? ""} maxLength={120} autoComplete="name" aria-invalid={Boolean(errors.name)} />
        {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bio">{t.portal.bio}</Label>
        <Textarea id="bio" name="bio" rows={4} maxLength={500} defaultValue={initial.bio ?? ""} aria-invalid={Boolean(errors.bio)} />
        <p className="text-xs text-muted-foreground">{t.portal.bioHelp}</p>
        {errors.bio ? <p className="text-xs text-destructive">{errors.bio}</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t.forms.phone}</Label>
          <Input id="phone" name="phone" defaultValue={initial.phone ?? ""} maxLength={50} inputMode="tel" dir="ltr" autoComplete="tel" aria-invalid={Boolean(errors.phone)} />
          {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="company">{t.forms.company}</Label>
          <Input id="company" name="company" defaultValue={initial.company ?? ""} maxLength={120} autoComplete="organization" aria-invalid={Boolean(errors.company)} />
          {errors.company ? <p className="text-xs text-destructive">{errors.company}</p> : null}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="address">{t.forms.location}</Label>
        <Input id="address" name="address" defaultValue={initial.address ?? ""} maxLength={200} autoComplete="street-address" />
      </div>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? t.forms.submitting : <><Save className="size-4" />{t.common.save}</>}
      </Button>
    </form>
  );
}
