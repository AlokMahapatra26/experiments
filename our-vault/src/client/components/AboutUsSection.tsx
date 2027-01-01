import React, { useEffect, useState } from "react";
import { Camera, Check, Plus, Trash2, User } from "lucide-react";
import type { AppConfig, CoupleProfile, CustomAboutField, PartnerId } from "../types";

interface DatesSectionProps {
  config: AppConfig;
  profile: CoupleProfile;
  avatarVersion: number;
  onAvatarUpdated: (partner: PartnerId) => void;
  onSaved: (updated: CoupleProfile) => void;
}

export function AboutUsSection({
  config,
  profile,
  avatarVersion,
  onAvatarUpdated,
  onSaved,
}: DatesSectionProps) {
  const [form, setForm] = useState<CoupleProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState<PartnerId | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleAvatarChange = async (
    partner: PartnerId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(partner);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/about/avatar/${partner}`, {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        onAvatarUpdated(partner);
      }
    } finally {
      setUploadingAvatar(null);
    }
  };

  const addSpecialDate = () => {
    const next: CustomAboutField = {
      id: crypto.randomUUID(),
      label: "",
      value: "",
    };
    setForm((prev) => ({ ...prev, customFields: [...prev.customFields, next] }));
  };

  const updateSpecialDate = (id: string, key: "label" | "value", val: string) => {
    setForm((prev) => ({
      ...prev,
      customFields: prev.customFields.map((f) => (f.id === id ? { ...f, [key]: val } : f)),
    }));
  };

  const removeSpecialDate = (id: string) => {
    setForm((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((f) => f.id !== id),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const cleaned: CoupleProfile = {
        ...form,
        ourStory: "",
        partnerABio: "",
        partnerBBio: "",
        customFields: form.customFields.filter((f) => f.label.trim() || f.value.trim()),
      };
      const res = await fetch("/api/about", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleaned),
      });
      if (res.ok) {
        const data = (await res.json()) as { updatedAt: string };
        const finalProfile = { ...cleaned, updatedAt: data.updatedAt };
        setForm(finalProfile);
        onSaved(finalProfile);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-xl mx-auto space-y-6">
      {/* Profile Photos */}
      <div className="grid grid-cols-2 gap-4 py-2">
        {(["A", "B"] as const).map((partner) => {
          const name = partner === "A" ? config.partnerAName : config.partnerBName;
          const hasAvatar = partner === "A" ? profile.hasAvatarA : profile.hasAvatarB;
          const busy = uploadingAvatar === partner;
          return (
            <label
              key={partner}
              className="flex flex-col items-center gap-2 cursor-pointer group"
            >
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => handleAvatarChange(partner, e)}
                className="hidden"
              />
              <div className="relative">
                <div className="h-20 w-20 rounded-full overflow-hidden bg-zinc-900 ring-1 ring-white/10 flex items-center justify-center">
                  {hasAvatar ? (
                    <img
                      src={`/api/about/avatar/${partner}?v=${avatarVersion}`}
                      alt={name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-7 w-7 text-zinc-600" />
                  )}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-7 w-7 rounded-full bg-zinc-800 ring-2 ring-zinc-950 flex items-center justify-center text-zinc-300 group-hover:text-white transition-colors">
                  <Camera className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-zinc-100">{name}</p>
                <p className="text-[11px] text-zinc-500">
                  {busy ? "Uploading..." : "Tap to update"}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      {/* Birthdays (iOS-style grouped list) */}
      <div className="space-y-1.5">
        <p className="px-1 text-xs font-medium text-zinc-500 uppercase tracking-wider">
          Birthdays
        </p>
        <div className="rounded-2xl bg-zinc-900/70 divide-y divide-zinc-800/70 overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-sm text-zinc-200">{config.partnerAName}</span>
            <input
              type="date"
              value={form.partnerABirthday}
              onChange={(e) => setForm({ ...form, partnerABirthday: e.target.value })}
              className="bg-transparent text-sm text-zinc-300 focus:outline-none text-right"
            />
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <span className="text-sm text-zinc-200">{config.partnerBName}</span>
            <input
              type="date"
              value={form.partnerBBirthday}
              onChange={(e) => setForm({ ...form, partnerBBirthday: e.target.value })}
              className="bg-transparent text-sm text-zinc-300 focus:outline-none text-right"
            />
          </div>
        </div>
      </div>

      {/* Special Dates */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
            Special Dates
          </p>
          <button
            type="button"
            onClick={addSpecialDate}
            className="flex items-center gap-1 text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>

        <div className="rounded-2xl bg-zinc-900/70 divide-y divide-zinc-800/70 overflow-hidden">
          {form.customFields.length === 0 ? (
            <p className="px-4 py-3.5 text-xs text-zinc-500">
              No special dates added yet.
            </p>
          ) : (
            form.customFields.map((field) => (
              <div key={field.id} className="flex items-center gap-2 px-4 py-2.5">
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => updateSpecialDate(field.id, "label", e.target.value)}
                  placeholder="Occasion"
                  className="flex-1 min-w-0 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />
                <input
                  type="date"
                  value={field.value}
                  onChange={(e) => updateSpecialDate(field.id, "value", e.target.value)}
                  className="bg-transparent text-xs text-zinc-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeSpecialDate(field.id)}
                  className="p-1.5 text-zinc-600 hover:text-rose-400 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        {savedNotice && (
          <span className="text-xs text-emerald-400 flex items-center gap-1">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 px-5 py-2 text-xs font-semibold transition-colors cursor-pointer"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}
