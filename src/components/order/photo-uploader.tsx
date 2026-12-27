"use client";

import * as React from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { compressImage } from "@/lib/compress-image";
import { useOrder, type OrderPhoto } from "./order-context";

// An explicit list, not image/*: it makes iPhones hand over HEIC shots as JPEG.
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILES = 5;

export function PhotoUploader() {
  const { photos, addPhotos, removePhoto } = useOrder();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function handleFiles(incoming: File[]) {
    if (incoming.length === 0) return;
    setError("");
    setBusy(true);
    const room = MAX_FILES - photos.length;
    const accepted: OrderPhoto[] = [];
    const problems: string[] = [];

    for (const file of incoming) {
      if (accepted.length >= room) {
        problems.push(`Up to ${MAX_FILES} photos.`);
        break;
      }
      if (!ACCEPTED.includes(file.type)) {
        problems.push(`${file.name}: only JPG, PNG or WebP.`);
        continue;
      }
      // one at a time: several full-size camera shots at once can exhaust a
      // phone's memory
      try {
        const blob = await compressImage(file);
        accepted.push({
          id: crypto.randomUUID(),
          name: `${file.name.replace(/\.[^.]+$/, "")}.jpg`,
          preview: URL.createObjectURL(blob),
          blob,
        });
      } catch {
        problems.push(`${file.name}: couldn't be opened. Try another photo.`);
      }
    }

    if (accepted.length) addPhotos(accepted);
    if (problems.length) setError(problems[0]);
    setBusy(false);
  }

  const full = photos.length >= MAX_FILES;

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        multiple
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so picking the same photo again still fires
          void handleFiles(files);
        }}
      />

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.preview}
              alt={photo.name}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => removePhoto(photo.id)}
              aria-label={`Remove ${photo.name}`}
              className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink/80 text-white opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {!full && (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface text-muted transition-colors hover:border-brand hover:text-ink"
          >
            {busy ? (
              <Loader2 className="h-6 w-6 animate-spin" strokeWidth={1.6} />
            ) : (
              <ImagePlus className="h-6 w-6" strokeWidth={1.6} />
            )}
            <span className="text-[11px] font-semibold">{busy ? "Adding…" : "Add photo"}</span>
          </button>
        )}
      </div>

      <p className="mt-2.5 text-xs text-muted">
        {photos.length}/{MAX_FILES} · JPG, PNG or WebP.
      </p>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
