import React, { useState } from "react";
import { Calendar, Download, Heart, MapPin, Pencil, Trash2, X, Check } from "lucide-react";
import type { AppConfig, VideoItem } from "../types";
import { formatBytes, formatDuration } from "../videoUtils";

interface VideoPlayerModalProps {
  video: VideoItem;
  config: AppConfig;
  onClose: () => void;
  onUpdated: () => void;
}

export function VideoPlayerModal({
  video,
  config,
  onClose,
  onUpdated,
}: VideoPlayerModalProps) {
  const [isFavorite, setIsFavorite] = useState(video.isFavorite);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(video.title);
  const [caption, setCaption] = useState(video.caption);
  const [location, setLocation] = useState(video.location);
  const [recordedAt, setRecordedAt] = useState(video.recordedAt);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const uploaderName = video.uploadedBy === "A" ? config.partnerAName : config.partnerBName;
  const streamUrl = `/api/videos/${video.id}/stream`;

  const toggleFavorite = async () => {
    const next = !isFavorite;
    setIsFavorite(next);
    await fetch(`/api/videos/${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: next }),
    });
    onUpdated();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, caption, location, recordedAt }),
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
      const res = await fetch(`/api/videos/${video.id}`, { method: "DELETE" });
      if (res.ok) {
        onUpdated();
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-6 animate-fade-in">
      <div className="w-full max-w-3xl max-h-[95vh] overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl animate-sheet-up">
        <div className="relative bg-black flex items-center justify-center">
          <video
            src={streamUrl}
            controls
            autoPlay
            playsInline
            className="w-full max-h-[60vh] object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              {editing ? (
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-lg font-bold text-white focus:outline-none focus:border-rose-500"
                />
              ) : (
                <h2 className="text-xl font-bold text-white">{title}</h2>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 mt-1.5">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-rose-400" />
                  {recordedAt}
                </span>
                {location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-rose-400" />
                    {location}
                  </span>
                )}
                <span>Added by {uploaderName}</span>
                <span>
                  {formatBytes(video.sizeBytes)}
                  {video.durationSec > 0 ? ` • ${formatDuration(video.durationSec)}` : ""}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleFavorite}
                title="Favorite"
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  isFavorite
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                }`}
              >
                <Heart className={`h-4 w-4 ${isFavorite ? "fill-rose-400" : ""}`} />
              </button>
              <a
                href={streamUrl}
                download={`${title || "memory"}.mp4`}
                title="Download original video"
                className="p-2.5 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white transition-colors"
              >
                <Download className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                title="Edit details"
                className="p-2.5 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          </div>

          {editing ? (
            <div className="space-y-3 pt-2 border-t border-zinc-800">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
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
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Caption / story..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-xl bg-rose-500 text-xs font-semibold text-white hover:bg-rose-400 flex items-center gap-1 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            caption && <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">{caption}</p>
          )}

          {video.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {video.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-full text-xs bg-zinc-800 text-zinc-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-400">Delete this video permanently?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="px-3 py-1 rounded-lg bg-rose-600 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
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
                className="text-xs text-zinc-500 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete video
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

