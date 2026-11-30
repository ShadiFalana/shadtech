"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/lib/auth-client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

function passwordStrength(value: string): "weak" | "fair" | "strong" {
  if (value.length < 8) return "weak";
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasNumber = /\d/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);
  const score = [hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  if (value.length >= 12 && score >= 3) return "strong";
  if (score >= 2) return "fair";
  return "weak";
}

const strengthScore = { weak: 1, fair: 2, strong: 3 } as const;

export function PasswordForm() {
  const { t } = useLanguage();
  const [pending, setPending] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const strength = passwordStrength(newPassword);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("newPassword") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    if (password !== confirmPassword) {
      toast.error(t.forms.validationError);
      return;
    }

    setPending(true);
    const result = await changePassword({
      currentPassword: String(data.get("currentPassword") ?? ""),
      newPassword: password,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (result.error) {
      toast.error(t.auth.invalidCredentials);
      return;
    }
    toast.success(t.portal.passwordChanged);
    form.reset();
    setNewPassword("");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">{t.portal.currentPassword}</Label>
        <div className="relative">
          <Input
            id="currentPassword"
            name="currentPassword"
            type={showCurrent ? "text" : "password"}
            autoComplete="current-password"
            required
            dir="ltr"
            className="pe-10"
          />
          <button
            type="button"
            className="absolute inset-y-0 end-2 flex items-center text-muted-foreground"
            onClick={() => setShowCurrent((v) => !v)}
            aria-label={showCurrent ? (t.portal.hidePassword ?? t.portal.currentPassword) : (t.portal.showPassword ?? t.portal.currentPassword)}
          >
            {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="newPassword">{t.auth.newPassword}</Label>
        <div className="relative">
          <Input
            id="newPassword"
            name="newPassword"
            type={showNew ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            dir="ltr"
            className="pe-10"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <button
            type="button"
            className="absolute inset-y-0 end-2 flex items-center text-muted-foreground"
            onClick={() => setShowNew((v) => !v)}
            aria-label={showNew ? (t.portal.hidePassword ?? t.auth.newPassword) : (t.portal.showPassword ?? t.auth.newPassword)}
          >
            {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {newPassword ? (
          <div className="space-y-1.5" aria-live="polite">
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3].map((level) => (
                <span
                  key={level}
                  className={`h-1 flex-1 rounded-full ${
                    level <= strengthScore[strength]
                      ? strength === "strong"
                        ? "bg-emerald-500"
                        : strength === "fair"
                          ? "bg-amber-500"
                          : "bg-destructive"
                      : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {t.portal.passwordStrength ?? "Password strength"}:{" "}
              <span className={strength === "strong" ? "text-emerald-500" : strength === "fair" ? "text-amber-500" : "text-destructive"}>
                {strength === "strong" ? (t.portal.strong ?? "Strong") : strength === "fair" ? (t.portal.fair ?? "Fair") : (t.portal.weak ?? "Weak")}
              </span>
            </p>
          </div>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirmPassword">{t.portal.confirmPassword}</Label>
        <div className="relative">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            dir="ltr"
            className="pe-10"
          />
          <button
            type="button"
            className="absolute inset-y-0 end-2 flex items-center text-muted-foreground"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={showConfirm ? (t.portal.hidePassword ?? t.portal.confirmPassword) : (t.portal.showPassword ?? t.portal.confirmPassword)}
          >
            {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? t.forms.submitting : t.portal.changePassword}
      </Button>
    </form>
  );
}
