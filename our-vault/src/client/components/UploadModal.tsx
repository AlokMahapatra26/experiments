import React, { useState } from "react";
import { Film, MapPin, Calendar, Tag, UploadCloud, X, Check } from "lucide-react";
import {
  extractVideoMetadataAndThumbnail,
  formatBytes,
  formatDuration,
  uploadVideoToVault,
} from "../videoUtils";

interface UploadModalProps {
  onClose: () => void;
  onUploaded: () => void;
}

const PRESET_TAGS = ["Dates", "Trips", "Silly", "Everyday", "Special", "Food"];

export function UploadModal({ onClose, onUploaded }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [thumbPreview, setThumbPreview] = useState<string | undefined>();
  const [durationSec, setDurationSec] = useState(0);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    setError("");

    const baseName = picked.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
    if (!title) setTitle(baseName);

    if (picked.lastModified) {
      setRecordedAt(new Date(picked.lastModified).toISOString().slice(0, 10));
    }

    const meta = await extractVideoMetadataAndThumbnail(picked);
    setDurationSec(meta.durationSec);
    setThumbPreview(meta.thumbDataUrl);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const trimmed = customTag.trim();
    if (!trimmed) return;
    if (!selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed]);
    }
    setCustomTag("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please pick a video from your phone or computer.");
      return;
    }
    if (!title.trim()) {
      setError("Give this memory a short title.");
      return;
    }

    setUploading(true);
    setError("");
    setProgress(1);

    try {
      await uploadVideoToVault(
        file,
        {
          title: title.trim(),
          caption: caption.trim(),
          recordedAt,
          location: location.trim(),
          tags: selectedTags,
          durationSec,
          thumbDataUrl: thumbPreview,
        },
        setProgress
      );
      onUploaded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6 pb-7 shadow-2xl animate-sheet-up">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Film className="h-5 w-5 text-rose-400" />
            Save Phone Video
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block cursor-pointer">
            <input
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              disabled={uploading}
              className="hidden"
            />
            {file ? (
              <div className="flex items-center gap-4 rounded-2xl border border-zinc-700 bg-zinc-950/70 p-3">
                {thumbPreview ? (
                  <img
                    src={thumbPreview}
                    alt="Video preview"
                    className="h-16 w-24 rounded-xl object-cover shrink-0 bg-zinc-800"
                  />
                ) : (
                  <div className="h-16 w-24 rounded-xl bg-zinc-800 flex items-center justify-center shrink-0">
                    <Film className="h-6 w-6 text-zinc-500" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{file.name}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {formatBytes(file.size)}
                    {durationSec > 0 ? ` • ${formatDuration(durationSec)}` : ""}
                  </p>
                  <p className="text-xs text-rose-400 mt-1">Tap to choose a different video</p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-zinc-700 hover:border-rose-500/70 bg-zinc-950/40 py-8 px-4 text-center transition-colors">
                <UploadCloud className="h-9 w-9 text-rose-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-200">
                  Tap to pick a video from your phone
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Supports MP4, MOV, WebM — even large 100 MB+ clips
                </p>
              </div>
            )}
          </label>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Late night ice cream walk"
              disabled={uploading}
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Date Taken
              </label>
              <input
                type="date"
                value={recordedAt}
                onChange={(e) => setRecordedAt(e.target.value)}
                disabled={uploading}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Optional"
                disabled={uploading}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Caption / Story</label>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a little memory about this moment..."
              disabled={uploading}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2 flex items-center gap-1">
              <Tag className="h-3.5 w-3.5" /> Tags
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {PRESET_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={uploading}
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                      active
                        ? "border-rose-500 bg-rose-500/20 text-rose-200"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {tag}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder="Add custom tag..."
                disabled={uploading}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
              <button
                type="button"
                onClick={addCustomTag}
                disabled={uploading}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Uploading to your private vault...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-pink-500 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || !file}
            className="w-full rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 disabled:opacity-50 text-white font-semibold py-3 text-sm transition-all cursor-pointer"
          >
            {uploading ? `Uploading (${progress}%)...` : "Save Video"}
          </button>
        </form>
      </div>
    </div>
  );
}

