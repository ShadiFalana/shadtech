"use client";

import { removeAvatar } from "@/actions/profile";
import { useLanguage } from "@/components/providers/language-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { avatarDisplayUrl } from "@/lib/avatar-url";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Camera, Loader2, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";

type AvatarUploadProps = {
  image?: string | null;
  initials: string;
  hasImage: boolean;
  configured?: boolean;
};

export function AvatarUpload({ image, initials, hasImage, configured = true }: AvatarUploadProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
  }

  async function onUpload() {
    if (!preview || !inputRef.current?.files?.[0]) return;
    const file = inputRef.current.files[0];

    // Client-side guard; server validates again.
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t.portal.avatarUploadFailed);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/profile/avatar/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        toast.error(t.portal.avatarUploadFailed);
        return;
      }
      toast.success(t.portal.avatarUploaded);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (error) {
      toast.error(t.portal.avatarUploadFailed);
      console.error(error);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  }

  function onCancel() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onDownload() {
    if (!image) return;
    setDownloading(true);
    try {
      const link = document.createElement("a");
      link.href = "/api/profile/avatar";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      window.setTimeout(() => setDownloading(false), 1500);
    }
  }

  async function onRemove() {
    if (!confirm(t.portal.removeAvatarConfirm ?? t.portal.removeAvatar)) return;
    setRemoving(true);
    const result = await removeAvatar();
    setRemoving(false);
    if (!result.ok) {
      toast.error(translateKey(t, result.errorKey) ?? t.common.error);
      return;
    }
    toast.success(translateKey(t, result.messageKey) ?? t.common.success);
    router.refresh();
  }

  const displaySrc = preview ?? avatarDisplayUrl(hasImage ? image : null);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="group relative">
        <Avatar className="size-28 text-2xl ring-2 ring-border">
          {displaySrc ? <AvatarImage src={displaySrc} alt={t.portal.profilePhoto} /> : null}
          <AvatarFallback className="bg-muted text-foreground">{initials}</AvatarFallback>
        </Avatar>
        <button
          type="button"
          aria-label={t.portal.changePhoto ?? t.portal.uploadAvatar}
          className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || removing || !configured}
          title={!configured ? t.portal.uploadNotConfigured : undefined}
        >
          <Camera className="size-6" />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={onFileChange}
        />
      </div>

      {preview ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge variant="secondary">{t.portal.previewPhoto ?? t.portal.uploadAvatar}</Badge>
          <Button type="button" size="sm" disabled={uploading || !configured} onClick={onUpload}>
            {uploading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {t.portal.uploading}
              </>
            ) : (
              <>
                <Upload className="size-4" />
                {t.portal.changePhoto ?? t.portal.uploadAvatar}
              </>
            )}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={onCancel}>
            <X className="size-4" />
            {t.portal.cancelSelection ?? t.common.cancel}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={uploading || removing || !configured} onClick={() => inputRef.current?.click()}>
            {uploading ? t.portal.uploading : t.portal.changePhoto ?? t.portal.uploadAvatar}
          </Button>
          {hasImage && image ? (
            <Button type="button" size="sm" variant="outline" disabled={downloading || uploading || removing} onClick={onDownload}>
              {downloading ? t.common.loading : (t.portal.downloadPhoto ?? "Download photo")}
            </Button>
          ) : null}
          {hasImage ? (
            <Button type="button" size="sm" variant="ghost" disabled={removing || uploading} onClick={onRemove}>
              {removing ? t.common.loading : (
                <>
                  <Trash2 className="size-4" />
                  {t.portal.removePhoto ?? t.portal.removeAvatar}
                </>
              )}
            </Button>
          ) : null}
        </div>
      )}
      <p className="max-w-xs text-center text-xs leading-5 text-muted-foreground">
        {t.portal.privatePhotoHelp ?? t.portal.avatarHelp}
      </p>
      {!configured ? (
        <p className="max-w-xs text-center text-xs leading-5 text-muted-foreground">
          {t.portal.uploadNotConfigured} {t.portal.uploadSetup}
        </p>
      ) : null}
    </div>
  );
}
