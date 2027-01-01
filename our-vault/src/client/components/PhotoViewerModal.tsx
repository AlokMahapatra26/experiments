import React, { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Info,
  MapPin,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type { AppConfig, PhotoItem } from "../types";
import { formatBytes } from "../videoUtils";

interface PhotoViewerModalProps {
  photos: PhotoItem[];
  currentIndex: number;
  config: AppConfig;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onUpdated: () => void;
}

export function PhotoViewerModal({
  photos,
  currentIndex,
  config,
  onChangeIndex,
  onClose,
  onUpdated,
}: PhotoViewerModalProps) {
  const photo = photos[currentIndex];
  const [isFavorite, setIsFavorite] = useState(photo?.isFavorite ?? false);
  const [showChrome, setShowChrome] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(photo?.title ?? "");
  const [caption, setCaption] = useState(photo?.caption ?? "");
  const [location, setLocation] = useState(photo?.location ?? "");
  const [takenAt, setTakenAt] = useState(photo?.takenAt ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!photo) return;
    setIsFavorite(photo.isFavorite);
    setTitle(photo.title);
    setCaption(photo.caption);
    setLocation(photo.location);
    setTakenAt(photo.takenAt);
    setEditing(false);
    setConfirmDelete(false);
  }, [photo]);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < photos.length - 1;

  const goPrev = () => {
    if (hasPrev) onChangeIndex(currentIndex - 1);
  };

  const goNext = () => {
    if (hasNext) onChangeIndex(currentIndex + 1);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && currentIndex > 0) onChangeIndex(currentIndex - 1);
      if (e.key === "ArrowRight" && currentIndex < photos.length - 1) {
        onChangeIndex(currentIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, photos.length, onChangeIndex, onClose]);

  if (!photo) return null;

  const uploaderName = photo.uploadedBy === "A" ? config.partnerAName : config.partnerBName;
  const imageUrl = `/api/photos/${photo.id}/image`;

  const toggleFavorite = async () => {
    const next = !isFavorite;
    setIsFavorite(next);
    await fetch(`/api/photos/${photo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: next }),
    });
    onUpdated();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, caption, location, takenAt }),
      });
      setEditing(false);
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });
      if (res.ok) {
        onUpdated();
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col select-none animate-fade-in">
      {/* Top Overlay Bar */}
      {showChrome && (
        <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 backdrop-blur-md text-white hover:bg-white/20 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="text-center min-w-0 px-2">
            <p className="text-xs font-semibold text-white truncate">{title}</p>
            <p className="text-[11px] text-zinc-300">
              {takenAt} • {currentIndex + 1}/{photos.length}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleFavorite}
              className={`p-2 rounded-full backdrop-blur-md cursor-pointer ${
                isFavorite ? "bg-rose-500/25 text-rose-400" : "bg-white/10 text-white"
              }`}
              aria-label="Favorite"
            >
              <Heart className={`h-5 w-5 ${isFavorite ? "fill-rose-400" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className={`p-2 rounded-full backdrop-blur-md cursor-pointer ${
                showDetails ? "bg-white/25 text-white" : "bg-white/10 text-white"
              }`}
              aria-label="Details"
            >
              <Info className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Fullscreen Image Area with Swipe */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) > 45) {
            if (delta > 0) goPrev();
            else goNext();
          }
        }}
        onClick={() => setShowChrome((v) => !v)}
      >
        <img
          src={imageUrl}
          alt={title}
          className="max-h-full max-w-full object-contain"
        />

        {/* Left / Right Navigation Buttons */}
        {showChrome && hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/75 border border-white/10 cursor-pointer"
            aria-label="Previous photo"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {showChrome && hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/75 border border-white/10 cursor-pointer"
            aria-label="Next photo"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Bottom Details / Edit Sheet (only when Info is tapped) */}
      {showDetails && (
        <div className="relative z-30 rounded-t-3xl border-t border-zinc-800 bg-zinc-900/95 backdrop-blur-xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 animate-sheet-up">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {editing ? (
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-base font-bold text-white"
                />
              ) : (
                <h2 className="text-base font-bold text-white truncate">{title}</h2>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 mt-1">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-rose-400" />
                  {takenAt}
                </span>
                {location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-rose-400" />
                    {location}
                  </span>
                )}
                <span>By {uploaderName}</span>
                <span>{formatBytes(photo.sizeBytes)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={imageUrl}
                download={`${title || "photo"}.jpg`}
                className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white"
                title="Download"
              >
                <Download className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white cursor-pointer"
                title="Edit"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white cursor-pointer"
                title="Hide details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {editing ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={takenAt}
                  onChange={(e) => setTakenAt(e.target.value)}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Location"
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3 py-1.5 rounded-xl text-xs text-zinc-400 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-xl bg-rose-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            caption && <p className="text-sm text-zinc-300 whitespace-pre-wrap">{caption}</p>
          )}

          <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-400">Delete permanently?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="px-3 py-1 rounded-lg bg-rose-600 text-xs font-semibold text-white cursor-pointer"
                >
                  {deleting ? "Deleting..." : "Yes, delete"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-xs text-zinc-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete photo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
