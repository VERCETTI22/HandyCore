"use client";

import * as React from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { compressImage } from "@/lib/compress-image";
import { MAX_PHOTOS, useOrder, type OrderPhoto } from "./order-context";

// An explicit list, not image/*: it makes iPhones hand over HEIC shots as JPEG.
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function PhotoUploader() {
  const { photos, addPhotos, removePhoto } = useOrder();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    let problem = files.length > room ? `You can add up to ${MAX_PHOTOS} photos.` : "";

    setError("");
    setBusy(true);
    const added: OrderPhoto[] = [];
    // one at a time: several full-size camera shots at once can exhaust a phone's memory
    for (const file of files.slice(0, room)) {
      if (!ACCEPTED.includes(file.type)) {
        problem = `${file.name} isn't a JPG, PNG or WebP photo.`;
        continue;
      }
      try {
        const blob = await compressImage(file);
        added.push({
          id: crypto.randomUUID(),
          name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
          preview: URL.createObjectURL(blob),
          blob,
        });
      } catch {
        problem = `${file.name} couldn't be opened. Try another photo.`;
      }
    }
    if (added.length) addPhotos(added);
    setError(problem);
    setBusy(false);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        multiple
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so picking the same photo again still fires
          void handleFiles(files);
        }}
      />

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="relative aspect-square overflow-hidden rounded-xl border border-line bg-surface"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.preview} alt={photo.name} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => removePhoto(photo.id)}
              aria-label={`Remove ${photo.name}`}
              className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white">
                <X className="h-4 w-4" />
              </span>
            </button>
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className={
              "flex items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface text-sm font-semibold text-ink transition-colors hover:border-ink " +
              (photos.length === 0 ? "col-span-full h-14" : "aspect-square flex-col")
            }
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ImagePlus className="h-5 w-5" strokeWidth={1.8} />
            )}
            {busy ? "Adding…" : "Add photos"}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
