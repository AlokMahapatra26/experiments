import { Hono } from "hono";
import {
  type AppBindings,
  type AppVariables,
  type PartnerId,
  clearSessionCookie,
  getAuthSecret,
  getSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  timingSafeStringEqual,
  verifySessionToken,
} from "./auth";

const app = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

let schemaInitialized = false;

async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaInitialized) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      r2_key TEXT NOT NULL,
      thumb_key TEXT,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      duration_sec REAL NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_videos_recorded_at ON videos(recorded_at DESC)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_videos_favorite ON videos(is_favorite, recorded_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      author TEXT NOT NULL,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(is_pinned DESC, created_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS bucket_items (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Date',
      completed INTEGER NOT NULL DEFAULT 0,
      added_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_bucket_created_at ON bucket_items(completed ASC, created_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      taken_at TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      r2_key TEXT NOT NULL,
      thumb_key TEXT,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_photos_taken_at ON photos(taken_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS couple_profile (
      id TEXT PRIMARY KEY,
      anniversary_date TEXT NOT NULL DEFAULT '',
      our_story TEXT NOT NULL DEFAULT '',
      partner_a_birthday TEXT NOT NULL DEFAULT '',
      partner_b_birthday TEXT NOT NULL DEFAULT '',
      partner_a_bio TEXT NOT NULL DEFAULT '',
      partner_b_bio TEXT NOT NULL DEFAULT '',
      custom_fields TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT ''
    )`),
  ]);
  // Safely add thumb_key to existing photos table if created before this migration
  await db.prepare(`ALTER TABLE photos ADD COLUMN thumb_key TEXT`).run().catch(() => {});
  schemaInitialized = true;
}

function getPartnerName(env: AppBindings, partner: PartnerId): string {
  return partner === "A" ? env.PARTNER_A_NAME || "Partner A" : env.PARTNER_B_NAME || "Partner B";
}

function getPartnerPassword(env: AppBindings, partner: PartnerId): string | undefined {
  return partner === "A" ? env.PARTNER_A_PASS : env.PARTNER_B_PASS;
}

function safeJsonParseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function decodeBase64DataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const contentType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, contentType };
}

// Public app display config (no names or secrets)
app.get("/api/config", (c) => {
  return c.json({
    appTitle: c.env.APP_TITLE || "Our Vault",
    anniversaryDate: "",
    partnerAName: "Partner A",
    partnerBName: "Partner B",
  });
});

// Auth routes (passcode automatically identifies the respective partner)
app.post("/api/auth/login", async (c) => {
  const body = await c.req.json<{ password?: string }>().catch(() => null);
  if (!body || typeof body.password !== "string" || !body.password) {
    return c.json({ error: "Passcode is required" }, 400);
  }

  const passA = getPartnerPassword(c.env, "A");
  const passB = getPartnerPassword(c.env, "B");
  if (!passA && !passB) {
    return c.json({ error: "Passcodes are not configured on server" }, 500);
  }

  const [matchA, matchB] = await Promise.all([
    passA ? timingSafeStringEqual(body.password, passA) : Promise.resolve(false),
    passB ? timingSafeStringEqual(body.password, passB) : Promise.resolve(false),
  ]);

  const partner: PartnerId | null = matchA ? "A" : matchB ? "B" : null;
  if (!partner) {
    return c.json({ error: "Wrong passcode. Try again!" }, 401);
  }

  const user = {
    partner,
    name: getPartnerName(c.env, partner),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const token = await signSessionToken(user, getAuthSecret(c.env));
  setSessionCookie(c, token);

  return c.json({
    user,
    config: {
      appTitle: c.env.APP_TITLE || "Our Vault",
      anniversaryDate: "",
      partnerAName: getPartnerName(c.env, "A"),
      partnerBName: getPartnerName(c.env, "B"),
    },
  });
});

app.post("/api/auth/logout", (c) => {
  clearSessionCookie(c);
  return c.json({ ok: true });
});

app.get("/api/auth/me", async (c) => {
  const token = getSessionCookie(c);
  if (!token) return c.json({ user: null }, 401);
  const user = await verifySessionToken(token, getAuthSecret(c.env));
  if (!user) return c.json({ user: null }, 401);
  return c.json({
    user,
    config: {
      appTitle: c.env.APP_TITLE || "Our Vault",
      anniversaryDate: "",
      partnerAName: getPartnerName(c.env, "A"),
      partnerBName: getPartnerName(c.env, "B"),
    },
  });
});

// Protect all other /api/* routes & ensure D1 tables exist
app.use("/api/videos/*", requireAuth);
app.use("/api/videos", requireAuth);
app.use("/api/photos/*", requireAuth);
app.use("/api/photos", requireAuth);
app.use("/api/notes/*", requireAuth);
app.use("/api/notes", requireAuth);
app.use("/api/bucket/*", requireAuth);
app.use("/api/bucket", requireAuth);
app.use("/api/about/*", requireAuth);
app.use("/api/about", requireAuth);
app.use("/api/*", async (c, next) => {
  if (
    c.req.path.startsWith("/api/videos") ||
    c.req.path.startsWith("/api/photos") ||
    c.req.path.startsWith("/api/notes") ||
    c.req.path.startsWith("/api/bucket") ||
    c.req.path.startsWith("/api/about")
  ) {
    await ensureSchema(c.env.DB);
  }
  await next();
});

// --- VIDEO UPLOAD ROUTES ---

// 1. Single-request upload for smaller clips (< 15 MB)
app.put("/api/videos/upload/single", async (c) => {
  const mimeType = c.req.header("X-Mime-Type") || c.req.header("Content-Type") || "video/mp4";
  const videoId = crypto.randomUUID();
  const ext = mimeType.includes("quicktime") ? "mov" : mimeType.includes("webm") ? "webm" : "mp4";
  const r2Key = `videos/${videoId}.${ext}`;

  if (!c.req.raw.body) {
    return c.json({ error: "Missing video body" }, 400);
  }

  const obj = await c.env.BUCKET.put(r2Key, c.req.raw.body, {
    httpMetadata: { contentType: mimeType },
  });

  return c.json({
    videoId,
    r2Key,
    sizeBytes: obj?.size ?? 0,
  });
});

// 2. Multipart upload for large phone videos (supports files > 100 MB)
app.post("/api/videos/upload/start", async (c) => {
  const body = await c.req.json<{ mimeType?: string }>().catch(() => ({ mimeType: "video/mp4" }));
  const mimeType = body.mimeType || "video/mp4";
  const videoId = crypto.randomUUID();
  const ext = mimeType.includes("quicktime") ? "mov" : mimeType.includes("webm") ? "webm" : "mp4";
  const r2Key = `videos/${videoId}.${ext}`;

  const multipart = await c.env.BUCKET.createMultipartUpload(r2Key, {
    httpMetadata: { contentType: mimeType },
  });

  return c.json({
    videoId,
    r2Key,
    uploadId: multipart.uploadId,
  });
});

app.put("/api/videos/upload/part", async (c) => {
  const r2Key = c.req.query("r2Key");
  const uploadId = c.req.query("uploadId");
  const partNumber = Number(c.req.query("partNumber"));

  if (!r2Key || !uploadId || !Number.isInteger(partNumber) || partNumber < 1) {
    return c.json({ error: "Invalid multipart parameters" }, 400);
  }
  if (!c.req.raw.body) {
    return c.json({ error: "Missing part body" }, 400);
  }

  const multipart = c.env.BUCKET.resumeMultipartUpload(r2Key, uploadId);
  const uploadedPart = await multipart.uploadPart(partNumber, c.req.raw.body);

  return c.json({
    partNumber: uploadedPart.partNumber,
    etag: uploadedPart.etag,
  });
});

app.post("/api/videos/upload/complete", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    videoId: string;
    r2Key: string;
    uploadId?: string;
    parts?: Array<{ partNumber: number; etag: string }>;
    title: string;
    caption?: string;
    recordedAt?: string;
    location?: string;
    tags?: string[];
    mimeType?: string;
    sizeBytes?: number;
    durationSec?: number;
    thumbDataUrl?: string;
  }>();

  if (!body.videoId || !body.r2Key || !body.title?.trim()) {
    return c.json({ error: "videoId, r2Key, and title are required" }, 400);
  }

  if (body.uploadId && Array.isArray(body.parts) && body.parts.length > 0) {
    const multipart = c.env.BUCKET.resumeMultipartUpload(body.r2Key, body.uploadId);
    await multipart.complete(body.parts);
  }

  let thumbKey: string | null = null;
  if (body.thumbDataUrl) {
    const decoded = decodeBase64DataUrl(body.thumbDataUrl);
    if (decoded) {
      thumbKey = `thumbs/${body.videoId}.jpg`;
      await c.env.BUCKET.put(thumbKey, decoded.bytes, {
        httpMetadata: { contentType: decoded.contentType },
      });
    }
  }

  const now = new Date().toISOString();
  const recordedAt = body.recordedAt || now.slice(0, 10);
  const tagsJson = JSON.stringify(
    Array.isArray(body.tags) ? body.tags.map((t) => t.trim()).filter(Boolean) : []
  );

  await c.env.DB.prepare(
    `INSERT INTO videos (
      id, title, caption, recorded_at, location, tags,
      r2_key, thumb_key, mime_type, size_bytes, duration_sec,
      is_favorite, uploaded_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
    .bind(
      body.videoId,
      body.title.trim(),
      (body.caption || "").trim(),
      recordedAt,
      (body.location || "").trim(),
      tagsJson,
      body.r2Key,
      thumbKey,
      body.mimeType || "video/mp4",
      body.sizeBytes ?? 0,
      body.durationSec ?? 0,
      user.partner,
      now
    )
    .run();

  return c.json({ ok: true, id: body.videoId }, 201);
});

// --- VIDEO GALLERY & STREAMING ROUTES ---

app.get("/api/videos", async (c) => {
  const q = c.req.query("q")?.trim().toLowerCase() || "";
  const tag = c.req.query("tag")?.trim().toLowerCase() || "";
  const favorite = c.req.query("favorite") === "1";
  const by = c.req.query("by");

  const { results } = await c.env.DB.prepare(
    `SELECT * FROM videos ORDER BY recorded_at DESC, created_at DESC`
  ).all<{
    id: string;
    title: string;
    caption: string;
    recorded_at: string;
    location: string;
    tags: string;
    r2_key: string;
    thumb_key: string | null;
    mime_type: string;
    size_bytes: number;
    duration_sec: number;
    is_favorite: number;
    uploaded_by: string;
    created_at: string;
  }>();

  let totalBytes = 0;
  const items = results.map((row) => {
    totalBytes += row.size_bytes || 0;
    return {
      id: row.id,
      title: row.title,
      caption: row.caption,
      recordedAt: row.recorded_at,
      location: row.location,
      tags: safeJsonParseTags(row.tags),
      hasThumb: Boolean(row.thumb_key),
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      durationSec: row.duration_sec,
      isFavorite: row.is_favorite === 1,
      uploadedBy: row.uploaded_by as PartnerId,
      createdAt: row.created_at,
    };
  });

  const filtered = items.filter((item) => {
    if (favorite && !item.isFavorite) return false;
    if ((by === "A" || by === "B") && item.uploadedBy !== by) return false;
    if (tag && !item.tags.some((t) => t.toLowerCase() === tag)) return false;
    if (q) {
      const hay = `${item.title} ${item.caption} ${item.location} ${item.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return c.json({
    videos: filtered,
    totalCount: items.length,
    totalBytes,
  });
});

app.get("/api/videos/:id/stream", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT r2_key, mime_type FROM videos WHERE id = ?`)
    .bind(id)
    .first<{ r2_key: string; mime_type: string }>();

  if (!row) return c.json({ error: "Video not found" }, 404);

  const rangeHeader = c.req.header("Range");
  if (rangeHeader) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    if (match) {
      const head = await c.env.BUCKET.head(row.r2_key);
      if (!head) return c.json({ error: "Video file missing in storage" }, 404);

      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), head.size - 1) : head.size - 1;

      if (start >= head.size || start > end) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${head.size}` },
        });
      }

      const length = end - start + 1;
      const obj = await c.env.BUCKET.get(row.r2_key, {
        range: { offset: start, length },
      });
      if (!obj) return c.json({ error: "Video file missing in storage" }, 404);

      return new Response(obj.body, {
        status: 206,
        headers: {
          "Content-Type": row.mime_type || "video/mp4",
          "Content-Range": `bytes ${start}-${end}/${head.size}`,
          "Content-Length": String(length),
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }
  }

  const obj = await c.env.BUCKET.get(row.r2_key);
  if (!obj) return c.json({ error: "Video file missing in storage" }, 404);

  return new Response(obj.body, {
    status: 200,
    headers: {
      "Content-Type": row.mime_type || "video/mp4",
      "Content-Length": String(obj.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  });
});

app.get("/api/videos/:id/thumb", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT thumb_key FROM videos WHERE id = ?`)
    .bind(id)
    .first<{ thumb_key: string | null }>();

  if (!row?.thumb_key) return c.notFound();
  const obj = await c.env.BUCKET.get(row.thumb_key);
  if (!obj) return c.notFound();

  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  });
});

app.patch("/api/videos/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{
    title?: string;
    caption?: string;
    recordedAt?: string;
    location?: string;
    tags?: string[];
    isFavorite?: boolean;
  }>();

  const existing = await c.env.DB.prepare(`SELECT id FROM videos WHERE id = ?`).bind(id).first();
  if (!existing) return c.json({ error: "Video not found" }, 404);

  const updates: string[] = [];
  const values: Array<string | number> = [];

  if (typeof body.title === "string" && body.title.trim()) {
    updates.push("title = ?");
    values.push(body.title.trim());
  }
  if (typeof body.caption === "string") {
    updates.push("caption = ?");
    values.push(body.caption.trim());
  }
  if (typeof body.recordedAt === "string" && body.recordedAt.trim()) {
    updates.push("recorded_at = ?");
    values.push(body.recordedAt.trim());
  }
  if (typeof body.location === "string") {
    updates.push("location = ?");
    values.push(body.location.trim());
  }
  if (Array.isArray(body.tags)) {
    updates.push("tags = ?");
    values.push(JSON.stringify(body.tags.map((t) => t.trim()).filter(Boolean)));
  }
  if (typeof body.isFavorite === "boolean") {
    updates.push("is_favorite = ?");
    values.push(body.isFavorite ? 1 : 0);
  }

  if (updates.length === 0) {
    return c.json({ ok: true });
  }

  values.push(id);
  await c.env.DB.prepare(`UPDATE videos SET ${updates.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();

  return c.json({ ok: true });
});

app.delete("/api/videos/:id", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT r2_key, thumb_key FROM videos WHERE id = ?`)
    .bind(id)
    .first<{ r2_key: string; thumb_key: string | null }>();

  if (!row) return c.json({ error: "Video not found" }, 404);

  const keysToDelete = [row.r2_key];
  if (row.thumb_key) keysToDelete.push(row.thumb_key);
  await c.env.BUCKET.delete(keysToDelete);

  await c.env.DB.prepare(`DELETE FROM videos WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

// --- NOTES ROUTES ---

app.get("/api/notes", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM notes ORDER BY is_pinned DESC, created_at DESC`
  ).all<{
    id: string;
    title: string;
    body: string;
    author: string;
    is_pinned: number;
    created_at: string;
  }>();

  return c.json({
    notes: results.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      author: n.author as PartnerId,
      isPinned: n.is_pinned === 1,
      createdAt: n.created_at,
    })),
  });
});

app.post("/api/notes", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{ title?: string; body?: string }>().catch(() => null);
  if (!body?.title?.trim() || !body?.body?.trim()) {
    return c.json({ error: "Title and message are required" }, 400);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO notes (id, title, body, author, is_pinned, created_at) VALUES (?, ?, ?, ?, 0, ?)`
  )
    .bind(id, body.title.trim(), body.body.trim(), user.partner, createdAt)
    .run();

  return c.json({ id }, 201);
});

app.patch("/api/notes/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ isPinned?: boolean }>();
  if (typeof body.isPinned === "boolean") {
    await c.env.DB.prepare(`UPDATE notes SET is_pinned = ? WHERE id = ?`)
      .bind(body.isPinned ? 1 : 0, id)
      .run();
  }
  return c.json({ ok: true });
});

app.delete("/api/notes/:id", async (c) => {
  const id = c.req.param("id");
  await c.env.DB.prepare(`DELETE FROM notes WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

// --- BUCKET LIST ROUTES ---

app.get("/api/bucket", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM bucket_items ORDER BY completed ASC, created_at DESC`
  ).all<{
    id: string;
    text: string;
    category: string;
    completed: number;
    added_by: string;
    created_at: string;
  }>();

  return c.json({
    items: results.map((i) => ({
      id: i.id,
      text: i.text,
      category: i.category,
      completed: i.completed === 1,
      addedBy: i.added_by as PartnerId,
      createdAt: i.created_at,
    })),
  });
});

app.post("/api/bucket", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{ text?: string; category?: string }>().catch(() => null);
  if (!body?.text?.trim()) {
    return c.json({ error: "Item text is required" }, 400);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO bucket_items (id, text, category, completed, added_by, created_at) VALUES (?, ?, ?, 0, ?, ?)`
  )
    .bind(id, body.text.trim(), body.category?.trim() || "Date", user.partner, createdAt)
    .run();

  return c.json({ id }, 201);
});

app.patch("/api/bucket/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ completed?: boolean }>();
  if (typeof body.completed === "boolean") {
    await c.env.DB.prepare(`UPDATE bucket_items SET completed = ? WHERE id = ?`)
      .bind(body.completed ? 1 : 0, id)
      .run();
  }
  return c.json({ ok: true });
});

app.delete("/api/bucket/:id", async (c) => {
  const id = c.req.param("id");
  await c.env.DB.prepare(`DELETE FROM bucket_items WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

// --- PHOTOS ROUTES ---

app.get("/api/photos", async (c) => {
  const limit = Math.min(100, Math.max(1, Number(c.req.query("limit") || 48)));
  const offset = Math.max(0, Number(c.req.query("offset") || 0));
  const q = c.req.query("q")?.trim().toLowerCase() || "";
  const favorite = c.req.query("favorite") === "1";
  const month = c.req.query("month")?.trim() || "";

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (favorite) {
    conditions.push("is_favorite = 1");
  }
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    conditions.push("substr(taken_at, 1, 7) = ?");
    params.push(month);
  }
  if (q) {
    conditions.push("(lower(title) LIKE ? OR lower(caption) LIKE ? OR lower(location) LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rowsRes, statsRes, monthsRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT * FROM photos ${whereClause} ORDER BY taken_at DESC, created_at DESC LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all<{
        id: string;
        title: string;
        caption: string;
        taken_at: string;
        location: string;
        tags: string;
        r2_key: string;
        thumb_key: string | null;
        mime_type: string;
        size_bytes: number;
        is_favorite: number;
        uploaded_by: string;
        created_at: string;
      }>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS filtered_count, (SELECT COUNT(*) FROM photos) AS all_count, (SELECT COALESCE(SUM(size_bytes), 0) FROM photos) AS total_bytes FROM photos ${whereClause}`
    )
      .bind(...params)
      .first<{ filtered_count: number; all_count: number; total_bytes: number }>(),
    c.env.DB.prepare(
      `SELECT DISTINCT substr(taken_at, 1, 7) AS month FROM photos WHERE length(taken_at) >= 7 ORDER BY month DESC`
    ).all<{ month: string }>(),
  ]);

  const photos = rowsRes.results.map((row) => ({
    id: row.id,
    title: row.title,
    caption: row.caption,
    takenAt: row.taken_at,
    location: row.location,
    tags: safeJsonParseTags(row.tags),
    hasThumb: Boolean(row.thumb_key),
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    isFavorite: row.is_favorite === 1,
    uploadedBy: row.uploaded_by as PartnerId,
    createdAt: row.created_at,
  }));

  const filteredCount = statsRes?.filtered_count ?? 0;
  return c.json({
    photos,
    totalCount: statsRes?.all_count ?? 0,
    filteredCount,
    hasMore: offset + photos.length < filteredCount,
    totalBytes: statsRes?.total_bytes ?? 0,
    months: monthsRes.results.map((m) => m.month).filter(Boolean),
  });
});

app.post("/api/photos", async (c) => {
  const user = c.get("user");
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) {
    return c.json({ error: "Photo file is required" }, 400);
  }

  const photoId = crypto.randomUUID();
  const mimeType = file.type || "image/jpeg";
  const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const r2Key = `photos/${photoId}.${ext}`;

  await c.env.BUCKET.put(r2Key, file.stream(), {
    httpMetadata: { contentType: mimeType },
  });

  let thumbKey: string | null = null;
  const thumb = form.get("thumb");
  if (thumb instanceof Blob && thumb.size > 0) {
    thumbKey = `photo-thumbs/${photoId}.jpg`;
    await c.env.BUCKET.put(thumbKey, thumb.stream(), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  }

  const now = new Date().toISOString();
  const title = (String(form.get("title") || "").trim() || file.name.replace(/\.[^/.]+$/, "")) || "Photo";
  const caption = String(form.get("caption") || "").trim();
  const takenAt = String(form.get("takenAt") || "").trim() || now.slice(0, 10);
  const location = String(form.get("location") || "").trim();
  const tagsRaw = String(form.get("tags") || "[]");
  const tagsJson = JSON.stringify(safeJsonParseTags(tagsRaw));

  await c.env.DB.prepare(
    `INSERT INTO photos (
      id, title, caption, taken_at, location, tags,
      r2_key, thumb_key, mime_type, size_bytes, is_favorite, uploaded_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
    .bind(
      photoId,
      title,
      caption,
      takenAt,
      location,
      tagsJson,
      r2Key,
      thumbKey,
      mimeType,
      file.size,
      user.partner,
      now
    )
    .run();

  return c.json({ ok: true, id: photoId }, 201);
});

app.get("/api/photos/:id/thumb", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT thumb_key, r2_key, mime_type FROM photos WHERE id = ?`)
    .bind(id)
    .first<{ thumb_key: string | null; r2_key: string; mime_type: string }>();

  if (!row) return c.notFound();
  const key = row.thumb_key || row.r2_key;
  const obj = await c.env.BUCKET.get(key);
  if (!obj) return c.notFound();

  return new Response(obj.body, {
    headers: {
      "Content-Type": row.thumb_key ? "image/jpeg" : row.mime_type || "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  });
});

app.get("/api/photos/:id/image", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT r2_key, mime_type FROM photos WHERE id = ?`)
    .bind(id)
    .first<{ r2_key: string; mime_type: string }>();

  if (!row) return c.notFound();
  const obj = await c.env.BUCKET.get(row.r2_key);
  if (!obj) return c.notFound();

  return new Response(obj.body, {
    headers: {
      "Content-Type": row.mime_type || "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  });
});

app.patch("/api/photos/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{
    title?: string;
    caption?: string;
    takenAt?: string;
    location?: string;
    isFavorite?: boolean;
  }>();

  const updates: string[] = [];
  const values: Array<string | number> = [];

  if (typeof body.title === "string" && body.title.trim()) {
    updates.push("title = ?");
    values.push(body.title.trim());
  }
  if (typeof body.caption === "string") {
    updates.push("caption = ?");
    values.push(body.caption.trim());
  }
  if (typeof body.takenAt === "string" && body.takenAt.trim()) {
    updates.push("taken_at = ?");
    values.push(body.takenAt.trim());
  }
  if (typeof body.location === "string") {
    updates.push("location = ?");
    values.push(body.location.trim());
  }
  if (typeof body.isFavorite === "boolean") {
    updates.push("is_favorite = ?");
    values.push(body.isFavorite ? 1 : 0);
  }

  if (updates.length === 0) return c.json({ ok: true });
  values.push(id);
  await c.env.DB.prepare(`UPDATE photos SET ${updates.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();

  return c.json({ ok: true });
});

app.delete("/api/photos/:id", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT r2_key, thumb_key FROM photos WHERE id = ?`)
    .bind(id)
    .first<{ r2_key: string; thumb_key: string | null }>();

  if (!row) return c.json({ error: "Photo not found" }, 404);
  const keys = [row.r2_key];
  if (row.thumb_key) keys.push(row.thumb_key);
  await c.env.BUCKET.delete(keys);
  await c.env.DB.prepare(`DELETE FROM photos WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

// --- ABOUT US PROFILE ROUTES ---

app.get("/api/about", async (c) => {
  const [row, headA, headB] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM couple_profile WHERE id = 'main'`).first<{
      anniversary_date: string;
      our_story: string;
      partner_a_birthday: string;
      partner_b_birthday: string;
      partner_a_bio: string;
      partner_b_bio: string;
      custom_fields: string;
      updated_at: string;
    }>(),
    c.env.BUCKET.head("avatars/partner-A"),
    c.env.BUCKET.head("avatars/partner-B"),
  ]);

  if (!row) {
    return c.json({
      profile: {
        anniversaryDate: "",
        ourStory: "",
        partnerABirthday: "",
        partnerBBirthday: "",
        partnerABio: "",
        partnerBBio: "",
        customFields: [],
        updatedAt: "",
        hasAvatarA: Boolean(headA),
        hasAvatarB: Boolean(headB),
      },
    });
  }

  let customFields: Array<{ id: string; label: string; value: string }> = [];
  try {
    const parsed = JSON.parse(row.custom_fields);
    if (Array.isArray(parsed)) customFields = parsed;
  } catch {
    customFields = [];
  }

  return c.json({
    profile: {
      anniversaryDate: row.anniversary_date,
      ourStory: row.our_story,
      partnerABirthday: row.partner_a_birthday,
      partnerBBirthday: row.partner_b_birthday,
      partnerABio: row.partner_a_bio,
      partnerBBio: row.partner_b_bio,
      customFields,
      updatedAt: row.updated_at,
      hasAvatarA: Boolean(headA),
      hasAvatarB: Boolean(headB),
    },
  });
});

app.post("/api/about/avatar/:partner", async (c) => {
  const partner = c.req.param("partner");
  if (partner !== "A" && partner !== "B") {
    return c.json({ error: "Invalid partner" }, 400);
  }
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) {
    return c.json({ error: "Image file is required" }, 400);
  }

  const key = `avatars/partner-${partner}`;
  await c.env.BUCKET.put(key, file.stream(), {
    httpMetadata: { contentType: file.type || "image/jpeg" },
  });

  return c.json({ ok: true });
});

app.get("/api/about/avatar/:partner", async (c) => {
  const partner = c.req.param("partner");
  if (partner !== "A" && partner !== "B") {
    return c.notFound();
  }
  const obj = await c.env.BUCKET.get(`avatars/partner-${partner}`);
  if (!obj) return c.notFound();

  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "image/jpeg",
      "Cache-Control": "private, no-cache",
    },
  });
});

app.put("/api/about", async (c) => {
  const body = await c.req.json<{
    anniversaryDate?: string;
    ourStory?: string;
    partnerABirthday?: string;
    partnerBBirthday?: string;
    partnerABio?: string;
    partnerBBio?: string;
    customFields?: Array<{ id: string; label: string; value: string }>;
  }>();

  const now = new Date().toISOString();
  const customFieldsJson = JSON.stringify(
    Array.isArray(body.customFields)
      ? body.customFields
          .filter((f) => f && typeof f.label === "string" && typeof f.value === "string")
          .map((f) => ({
            id: f.id || crypto.randomUUID(),
            label: f.label.trim(),
            value: f.value.trim(),
          }))
      : []
  );

  await c.env.DB.prepare(
    `INSERT INTO couple_profile (
      id, anniversary_date, our_story, partner_a_birthday, partner_b_birthday,
      partner_a_bio, partner_b_bio, custom_fields, updated_at
    ) VALUES ('main', ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      anniversary_date = excluded.anniversary_date,
      our_story = excluded.our_story,
      partner_a_birthday = excluded.partner_a_birthday,
      partner_b_birthday = excluded.partner_b_birthday,
      partner_a_bio = excluded.partner_a_bio,
      partner_b_bio = excluded.partner_b_bio,
      custom_fields = excluded.custom_fields,
      updated_at = excluded.updated_at`
  )
    .bind(
      (body.anniversaryDate || "").trim(),
      (body.ourStory || "").trim(),
      (body.partnerABirthday || "").trim(),
      (body.partnerBBirthday || "").trim(),
      (body.partnerABio || "").trim(),
      (body.partnerBBio || "").trim(),
      customFieldsJson,
      now
    )
    .run();

  return c.json({ ok: true, updatedAt: now });
});

export default app;

