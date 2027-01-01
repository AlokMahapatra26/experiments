import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarHeart,
  Film,
  Heart,
  Image as ImageIcon,
  LogOut,
  MessageSquareHeart,
  Pin,
  Play,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { AppConfig, CoupleProfile, NoteItem, PhotoItem, SessionUser, VideoItem } from "./types";
import { formatBytes, formatDuration } from "./videoUtils";
import { LoginScreen } from "./components/LoginScreen";
import { UploadModal } from "./components/UploadModal";
import { VideoPlayerModal } from "./components/VideoPlayerModal";
import { PhotoUploadModal } from "./components/PhotoUploadModal";
import { PhotoViewerModal } from "./components/PhotoViewerModal";
import { AboutUsSection } from "./components/AboutUsSection";

type ActiveTab = "photos" | "videos" | "notes" | "about";

const R2_FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB
const PHOTO_PAGE_SIZE = 48;

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const date = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(date.getTime())) return ym;
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [tab, setTab] = useState<ActiveTab>("photos");

  // Videos state
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videoBytes, setVideoBytes] = useState(0);
  const [search, setSearch] = useState("");
  const [filterFav, setFilterFav] = useState(false);
  const [filterTag, setFilterTag] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(1);

  // Photos state
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photoBytes, setPhotoBytes] = useState(0);
  const [photoSearch, setPhotoSearch] = useState("");
  const [photoFavOnly, setPhotoFavOnly] = useState(false);
  const [photoMonth, setPhotoMonth] = useState("");
  const [photoMonths, setPhotoMonths] = useState<string[]>([]);
  const [photoHasMore, setPhotoHasMore] = useState(false);
  const [photoTotalCount, setPhotoTotalCount] = useState(0);
  const [loadingMorePhotos, setLoadingMorePhotos] = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  // Notes state
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [showNoteModal, setShowNoteModal] = useState(false);

  // About Us profile state
  const [aboutProfile, setAboutProfile] = useState<CoupleProfile>({
    anniversaryDate: "",
    ourStory: "",
    partnerABirthday: "",
    partnerBBirthday: "",
    partnerABio: "",
    partnerBBio: "",
    customFields: [],
    updatedAt: "",
  });

  const loadConfigAndAuth = useCallback(async () => {
    try {
      const [cfgRes, meRes] = await Promise.all([fetch("/api/config"), fetch("/api/auth/me")]);
      if (cfgRes.ok) {
        setConfig((await cfgRes.json()) as AppConfig);
      }
      if (meRes.ok) {
        const data = (await meRes.json()) as { user: SessionUser | null; config?: AppConfig };
        setUser(data.user);
        if (data.config) setConfig(data.config);
      }
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const loadVideos = useCallback(async () => {
    const res = await fetch("/api/videos");
    if (res.ok) {
      const data = (await res.json()) as { videos: VideoItem[]; totalBytes: number };
      setVideos(data.videos);
      setVideoBytes(data.totalBytes);
    }
  }, []);

  const loadPhotos = useCallback(
    async (offset = 0, append = false) => {
      const params = new URLSearchParams({
        limit: String(PHOTO_PAGE_SIZE),
        offset: String(offset),
      });
      if (photoSearch.trim()) params.set("q", photoSearch.trim());
      if (photoFavOnly) params.set("favorite", "1");
      if (photoMonth) params.set("month", photoMonth);

      const res = await fetch(`/api/photos?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          photos: PhotoItem[];
          totalBytes: number;
          totalCount: number;
          hasMore: boolean;
          months: string[];
        };
        setPhotos((prev) => (append ? [...prev, ...data.photos] : data.photos));
        setPhotoBytes(data.totalBytes);
        setPhotoTotalCount(data.totalCount);
        setPhotoHasMore(data.hasMore);
        setPhotoMonths(data.months);
      }
    },
    [photoSearch, photoFavOnly, photoMonth]
  );

  const loadNotes = useCallback(async () => {
    const res = await fetch("/api/notes");
    if (res.ok) {
      const data = (await res.json()) as { notes: NoteItem[] };
      setNotes(data.notes);
    }
  }, []);

  const loadAbout = useCallback(async () => {
    const res = await fetch("/api/about");
    if (res.ok) {
      const data = (await res.json()) as { profile: CoupleProfile };
      setAboutProfile(data.profile);
    }
  }, []);

  useEffect(() => {
    void loadConfigAndAuth();
  }, [loadConfigAndAuth]);

  useEffect(() => {
    if (!user) return;
    void loadVideos();
    void loadPhotos();
    void loadNotes();
    void loadAbout();
  }, [user, loadVideos, loadPhotos, loadNotes, loadAbout]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((v) => v.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (filterFav && !v.isFavorite) return false;
      if (filterTag && !v.tags.includes(filterTag)) return false;
      if (q) {
        const hay = `${v.title} ${v.caption} ${v.location} ${v.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, search, filterFav, filterTag]);

  const groupedPhotos = useMemo(() => {
    const groups: Array<{ month: string; label: string; items: PhotoItem[] }> = [];
    for (const p of photos) {
      const ym = p.takenAt?.slice(0, 7) || "Other";
      const last = groups[groups.length - 1];
      if (!last || last.month !== ym) {
        groups.push({
          month: ym,
          label: ym === "Other" ? "Other" : formatMonthLabel(ym),
          items: [p],
        });
      } else {
        last.items.push(p);
      }
    }
    return groups;
  }, [photos]);

  const totalBytes = videoBytes + photoBytes;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: noteTitle, body: noteBody }),
    });
    if (res.ok) {
      setNoteTitle("");
      setNoteBody("");
      setShowNoteModal(false);
      void loadNotes();
    }
  };

  if (!authChecked || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm">
        Loading your vault...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        config={config}
        onLogin={(loggedInUser, authedConfig) => {
          setUser(loggedInUser);
          if (authedConfig) setConfig(authedConfig);
        }}
      />
    );
  }

  const storagePct = Math.min(100, Math.round((totalBytes / R2_FREE_TIER_BYTES) * 100));

  const navItems = [
    { id: "photos", label: "Photos", icon: ImageIcon, count: photos.length },
    { id: "videos", label: "Videos", icon: Film, count: videos.length },
    { id: "notes", label: "Notes", icon: MessageSquareHeart, count: notes.length },
    { id: "about", label: "Dates", icon: CalendarHeart, count: null },
  ] as const;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-24 sm:pb-10">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/60 bg-zinc-950/85 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {aboutProfile.hasAvatarA || aboutProfile.hasAvatarB ? (
              <div className="flex items-center -space-x-2.5 shrink-0">
                {aboutProfile.hasAvatarA && (
                  <img
                    src={`/api/about/avatar/A?v=${avatarVersion}`}
                    alt={config.partnerAName}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-zinc-950"
                  />
                )}
                {aboutProfile.hasAvatarB && (
                  <img
                    src={`/api/about/avatar/B?v=${avatarVersion}`}
                    alt={config.partnerBName}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-zinc-950"
                  />
                )}
              </div>
            ) : (
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center shrink-0 shadow-md shadow-rose-500/20">
                <Heart className="h-4.5 w-4.5 text-white fill-white/90" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold text-white truncate leading-tight">
                {config.appTitle}
              </h1>
              <p className="text-[11px] text-zinc-400 truncate">
                {user.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop Navigation */}
            <nav className="hidden sm:flex items-center gap-1 mr-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                      active
                        ? "bg-zinc-800 text-white"
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-rose-400" : ""}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowAddMenu((v) => !v)}
                className="ml-1 flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-rose-500/20 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="p-2 rounded-xl border border-zinc-800/80 bg-zinc-900/70 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5">
        {tab === "videos" && (
          <div className="space-y-4">
            {/* Search & Favorites */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search videos..."
                  className="w-full rounded-2xl border border-zinc-800/80 bg-zinc-900/60 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setFilterFav((v) => !v)}
                title="Favorites only"
                className={`p-2.5 rounded-2xl border transition-colors cursor-pointer shrink-0 ${
                  filterFav
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-400"
                    : "border-zinc-800/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Heart className={`h-4 w-4 ${filterFav ? "fill-rose-400" : ""}`} />
              </button>
            </div>

            {allTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {allTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterTag((prev) => (prev === t ? "" : t))}
                    className={`px-3 py-1 rounded-full text-xs font-medium border shrink-0 cursor-pointer ${
                      filterTag === t
                        ? "border-rose-500 bg-rose-500/15 text-rose-200"
                        : "border-zinc-800 bg-zinc-900/60 text-zinc-400"
                    }`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            )}

            {/* Video Grid */}
            {filteredVideos.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-800/80 bg-zinc-900/20 py-16 px-4 text-center">
                <Film className="h-9 w-9 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-zinc-300">
                  {videos.length === 0 ? "No videos yet" : "No matching videos"}
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  {videos.length === 0
                    ? "Tap + below to save your first phone video."
                    : "Try clearing your search or filter."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveVideo(v)}
                    className="group text-left rounded-2xl bg-zinc-900/50 hover:bg-zinc-900 overflow-hidden transition-all cursor-pointer"
                  >
                    <div className="relative aspect-video bg-zinc-900 flex items-center justify-center overflow-hidden rounded-2xl">
                      {v.hasThumb ? (
                        <img
                          src={`/api/videos/${v.id}/thumb`}
                          alt={v.title}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Film className="h-9 w-9 text-zinc-700" />
                      )}
                      <div className="absolute inset-0 bg-black/15 group-hover:bg-black/5 transition-colors" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="h-10 w-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                          <Play className="h-4 w-4 text-white fill-white ml-0.5" />
                        </div>
                      </div>
                      {v.isFavorite && (
                        <span className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-rose-400">
                          <Heart className="h-3.5 w-3.5 fill-rose-400" />
                        </span>
                      )}
                      {v.durationSec > 0 && (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/70 text-[11px] font-medium text-zinc-100">
                          {formatDuration(v.durationSec)}
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-2.5 flex items-center justify-between gap-2">
                      <h3 className="font-medium text-sm text-zinc-100 truncate">{v.title}</h3>
                      <span className="text-[11px] text-zinc-500 shrink-0">{v.recordedAt}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "photos" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={photoSearch}
                  onChange={(e) => setPhotoSearch(e.target.value)}
                  placeholder="Search photos..."
                  className="w-full rounded-2xl border border-zinc-800/80 bg-zinc-900/60 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500"
                />
              </div>
              {photoMonths.length > 1 && (
                <select
                  value={photoMonth}
                  onChange={(e) => setPhotoMonth(e.target.value)}
                  className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2.5 text-xs text-zinc-200 focus:outline-none focus:border-rose-500 shrink-0"
                >
                  <option value="">All months</option>
                  {photoMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setPhotoFavOnly((v) => !v)}
                title="Favorites only"
                className={`p-2.5 rounded-2xl border transition-colors cursor-pointer shrink-0 ${
                  photoFavOnly
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-400"
                    : "border-zinc-800/80 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Heart className={`h-4 w-4 ${photoFavOnly ? "fill-rose-400" : ""}`} />
              </button>
            </div>

            {photos.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-800/80 bg-zinc-900/20 py-16 px-4 text-center">
                <ImageIcon className="h-9 w-9 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-zinc-300">
                  {photoTotalCount === 0 ? "No photos yet" : "No matching photos"}
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  {photoTotalCount === 0
                    ? "Tap + below to upload your favorite photos."
                    : "Try clearing your search or filter."}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {groupedPhotos.map((group) => (
                  <section key={group.month} className="space-y-2.5">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 px-0.5">
                      {group.label}
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
                      {group.items.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            const idx = photos.findIndex((item) => item.id === p.id);
                            setActivePhotoIndex(idx >= 0 ? idx : 0);
                          }}
                          className="group relative aspect-square rounded-2xl bg-zinc-900 overflow-hidden cursor-pointer"
                        >
                          <img
                            src={`/api/photos/${p.id}/thumb`}
                            alt={p.title}
                            loading="lazy"
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {p.isFavorite && (
                            <span className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 backdrop-blur-sm text-rose-400">
                              <Heart className="h-3.5 w-3.5 fill-rose-400" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}

                {photoHasMore && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingMorePhotos}
                      onClick={async () => {
                        setLoadingMorePhotos(true);
                        try {
                          await loadPhotos(photos.length, true);
                        } finally {
                          setLoadingMorePhotos(false);
                        }
                      }}
                      className="rounded-2xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 px-5 py-2.5 text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
                    >
                      {loadingMorePhotos
                        ? "Loading..."
                        : `Load more (${photos.length} of ${photoTotalCount})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "notes" && (
          <div className="max-w-2xl mx-auto space-y-3">
            {notes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-800/80 bg-zinc-900/20 py-16 px-4 text-center">
                <MessageSquareHeart className="h-9 w-9 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-zinc-300">No notes yet</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Tap + below and choose Love Note to write one.
                </p>
              </div>
            ) : (
              notes.map((n) => {
                const authorName = n.author === "A" ? config.partnerAName : config.partnerBName;
                return (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 ${
                      n.isPinned
                        ? "border-rose-500/40 bg-rose-950/15"
                        : "border-zinc-800/80 bg-zinc-900/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-white text-sm">{n.title}</h3>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {authorName} • {n.createdAt.slice(0, 10)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/notes/${n.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ isPinned: !n.isPinned }),
                            });
                            void loadNotes();
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            n.isPinned ? "text-rose-400 bg-rose-500/15" : "text-zinc-500 hover:text-white"
                          }`}
                          title="Pin note"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
                            void loadNotes();
                          }}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 cursor-pointer"
                          title="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-zinc-300 mt-2.5 whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "about" && (
          <div className="space-y-6">
            <AboutUsSection
              config={config}
              profile={aboutProfile}
              avatarVersion={avatarVersion}
              onAvatarUpdated={(partner) => {
                setAvatarVersion((v) => v + 1);
                setAboutProfile((prev) => ({
                  ...prev,
                  hasAvatarA: partner === "A" ? true : prev.hasAvatarA,
                  hasAvatarB: partner === "B" ? true : prev.hasAvatarB,
                }));
              }}
              onSaved={(updated) => setAboutProfile((prev) => ({ ...prev, ...updated }))}
            />
            <div className="max-w-xl mx-auto px-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Storage</span>
                <span>{formatBytes(totalBytes)} / 10 GB</span>
              </div>
              <div className="w-full h-1 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full bg-zinc-500 rounded-full"
                  style={{ width: `${Math.max(storagePct, totalBytes > 0 ? 2 : 0)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {showUpload && (
        <UploadModal onClose={() => setShowUpload(false)} onUploaded={() => void loadVideos()} />
      )}

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          config={config}
          onClose={() => setActiveVideo(null)}
          onUpdated={() => void loadVideos()}
        />
      )}

      {showPhotoUpload && (
        <PhotoUploadModal
          onClose={() => setShowPhotoUpload(false)}
          onUploaded={() => void loadPhotos()}
        />
      )}

      {activePhotoIndex !== null && photos[activePhotoIndex] && (
        <PhotoViewerModal
          photos={photos}
          currentIndex={activePhotoIndex}
          config={config}
          onChangeIndex={(nextIdx) => setActivePhotoIndex(nextIdx)}
          onClose={() => setActivePhotoIndex(null)}
          onUpdated={() => void loadPhotos()}
        />
      )}

      {showNoteModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-fade-in">
          <form
            onSubmit={handleAddNote}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6 pb-7 space-y-4 shadow-2xl animate-sheet-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <MessageSquareHeart className="h-5 w-5 text-rose-400" />
                Leave a Love Note
              </h2>
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer text-xs"
              >
                Close
              </button>
            </div>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title..."
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
            />
            <textarea
              rows={4}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write something sweet..."
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500 resize-none"
            />
            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 py-3 text-sm font-semibold text-white cursor-pointer"
            >
              Post Note
            </button>
          </form>
        </div>
      )}

      {/* Tasteful Animated Add Menu */}
      {showAddMenu && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4">
          <div
            onClick={() => setShowAddMenu(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl border border-zinc-800/90 bg-zinc-900/95 backdrop-blur-xl p-3 shadow-2xl shadow-black/60 animate-sheet-up">
            <p className="px-3 pt-1.5 pb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              What do you want to add?
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab("photos");
                  setShowPhotoUpload(true);
                }}
                className="w-full flex items-center gap-3.5 rounded-2xl p-3 text-left hover:bg-zinc-800/80 active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="h-10 w-10 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
                  <ImageIcon className="h-5 w-5 text-rose-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Photo</p>
                  <p className="text-xs text-zinc-400">Upload one or multiple photos</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab("videos");
                  setShowUpload(true);
                }}
                className="w-full flex items-center gap-3.5 rounded-2xl p-3 text-left hover:bg-zinc-800/80 active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                  <Film className="h-5 w-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Video</p>
                  <p className="text-xs text-zinc-400">Save a phone clip or memory</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab("notes");
                  setShowNoteModal(true);
                }}
                className="w-full flex items-center gap-3.5 rounded-2xl p-3 text-left hover:bg-zinc-800/80 active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="h-10 w-10 rounded-xl bg-pink-500/15 border border-pink-500/25 flex items-center justify-center shrink-0">
                  <MessageSquareHeart className="h-5 w-5 text-pink-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Love Note</p>
                  <p className="text-xs text-zinc-400">Leave a sweet message</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab("about");
                }}
                className="w-full flex items-center gap-3.5 rounded-2xl p-3 text-left hover:bg-zinc-800/80 active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                  <CalendarHeart className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Special Date</p>
                  <p className="text-xs text-zinc-400">Add anniversary, birthday, or milestone</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom App Navigation with Center + Button */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-50 border-t border-zinc-800/70 bg-zinc-950/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-15 items-center">
          {navItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !showAddMenu;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab(item.id);
                }}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? "text-white" : "text-zinc-500 active:text-zinc-300"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.2]" : "stroke-[1.75]"}`} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}

          {/* Center + Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              aria-label="Add item"
              className={`h-10 w-10 rounded-full bg-white text-zinc-950 flex items-center justify-center transition-transform duration-200 active:scale-95 cursor-pointer ${
                showAddMenu ? "rotate-45 bg-zinc-200" : ""
              }`}
            >
              <Plus className="h-5 w-5 stroke-[2.25]" />
            </button>
          </div>

          {navItems.slice(2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !showAddMenu;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setShowAddMenu(false);
                  setTab(item.id);
                }}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? "text-white" : "text-zinc-500 active:text-zinc-300"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.2]" : "stroke-[1.75]"}`} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

