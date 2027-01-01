import React, { useState } from "react";
import { Calendar, Image as ImageIcon, MapPin, UploadCloud, X } from "lucide-react";
import { createPhotoThumbnail } from "../videoUtils";

interface PhotoUploadModalProps {
  onClose: () => void;
  onUploaded: () => void;
}

export function PhotoUploadModal({ onClose, onUploaded }: PhotoUploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [takenAt, setTakenAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [error, setError] = useState("");

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setFiles(picked);
    setError("");
    if (picked.length === 1 && !title) {
      setTitle(picked[0].name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "));
    }
    if (picked[0].lastModified) {
      setTakenAt(new Date(picked[0].lastModified).toISOString().slice(0, 10));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      setError("Please select at least one photo.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setProgressText(`Uploading ${i + 1} of ${files.length}...`);

        const form = new FormData();
        form.append("file", f);
        const thumbBlob = await createPhotoThumbnail(f);
        if (thumbBlob) {
          form.append("thumb", thumbBlob, "thumb.jpg");
        }
        form.append(
          "title",
          files.length === 1 && title.trim()
            ? title.trim()
            : f.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ")
        );
        form.append("caption", caption.trim());
        form.append("takenAt", takenAt);
        form.append("location", location.trim());
        form.append("tags", "[]");

        const res = await fetch("/api/photos", { method: "POST", body: form });
        if (!res.ok) {
          throw new Error(`Failed to upload ${f.name}`);
        }
      }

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
            <ImageIcon className="h-5 w-5 text-rose-400" />
            Save Photos
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block cursor-pointer">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFilesChange}
              disabled={uploading}
              className="hidden"
            />
            {files.length > 0 ? (
              <div className="rounded-2xl border border-zinc-700 bg-zinc-950/70 p-3.5 text-center">
                <p className="text-sm font-medium text-white">
                  {files.length === 1 ? files[0].name : `${files.length} photos selected`}
                </p>
                <p className="text-xs text-rose-400 mt-1">Tap to change selection</p>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-zinc-700 hover:border-rose-500/70 bg-zinc-950/40 py-8 px-4 text-center transition-colors">
                <UploadCloud className="h-9 w-9 text-rose-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-200">
                  Tap to pick photos from your phone
                </p>
                <p className="text-xs text-zinc-500 mt-1">You can select multiple photos at once</p>
              </div>
            )}
          </label>

          {files.length <= 1 && (
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sunset selfie"
                disabled={uploading}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Date Taken
              </label>
              <input
                type="date"
                value={takenAt}
                onChange={(e) => setTakenAt(e.target.value)}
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
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Caption</label>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a memory about this photo..."
              disabled={uploading}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || files.length === 0}
            className="w-full rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 disabled:opacity-50 text-white font-semibold py-3 text-sm cursor-pointer"
          >
            {uploading ? progressText : `Save ${files.length > 1 ? `${files.length} Photos` : "Photo"}`}
          </button>
        </form>
      </div>
    </div>
  );
}

