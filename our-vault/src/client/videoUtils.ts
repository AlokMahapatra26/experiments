const SINGLE_UPLOAD_LIMIT = 15 * 1024 * 1024; // 15 MB
const CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB per part (well under Cloudflare's 100 MB request limit)

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export async function createPhotoThumbnail(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 480;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.78)
    );
  } catch {
    return null;
  }
}

export async function extractVideoMetadataAndThumbnail(file: File): Promise<{
  durationSec: number;
  thumbDataUrl?: string;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (durationSec: number, thumbDataUrl?: string) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve({ durationSec, thumbDataUrl });
    };

    const timeout = window.setTimeout(() => finish(0), 6000);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const seekTime = duration > 1 ? Math.min(1, duration * 0.15) : 0;
      video.currentTime = seekTime;
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      try {
        const maxW = 480;
        const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
        const w = Math.max(1, Math.round(video.videoWidth * scale));
        const h = Math.max(1, Math.round(video.videoHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const thumbDataUrl = canvas.toDataURL("image/jpeg", 0.75);
          finish(video.duration || 0, thumbDataUrl);
          return;
        }
      } catch {
        // Fallback without thumbnail if codec cannot be drawn to canvas
      }
      finish(video.duration || 0);
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(0);
    };

    video.src = url;
  });
}

function putBlobWithProgress(
  url: string,
  body: Blob,
  headers: Record<string, string>,
  onProgress: (loaded: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else {
        reject(new Error(xhr.responseText || `Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(body);
  });
}

export async function uploadVideoToVault(
  file: File,
  meta: {
    title: string;
    caption: string;
    recordedAt: string;
    location: string;
    tags: string[];
    durationSec: number;
    thumbDataUrl?: string;
  },
  onProgress: (percent: number) => void
): Promise<void> {
  const mimeType = file.type || "video/mp4";

  if (file.size <= SINGLE_UPLOAD_LIMIT) {
    const raw = await putBlobWithProgress(
      "/api/videos/upload/single",
      file,
      {
        "Content-Type": mimeType,
        "X-Mime-Type": mimeType,
      },
      (loaded) => {
        onProgress(Math.min(95, Math.round((loaded / file.size) * 95)));
      }
    );
    const { videoId, r2Key, sizeBytes } = JSON.parse(raw) as {
      videoId: string;
      r2Key: string;
      sizeBytes: number;
    };

    const completeRes = await fetch("/api/videos/upload/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId,
        r2Key,
        ...meta,
        mimeType,
        sizeBytes: sizeBytes || file.size,
      }),
    });
    if (!completeRes.ok) {
      throw new Error("Failed to save video details");
    }
    onProgress(100);
    return;
  }

  // Multipart upload for large phone videos
  const startRes = await fetch("/api/videos/upload/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mimeType }),
  });
  if (!startRes.ok) throw new Error("Could not start multipart upload");

  const { videoId, r2Key, uploadId } = (await startRes.json()) as {
    videoId: string;
    r2Key: string;
    uploadId: string;
  };

  const totalParts = Math.ceil(file.size / CHUNK_SIZE);
  const parts: Array<{ partNumber: number; etag: string }> = [];

  for (let i = 0; i < totalParts; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, file.size);
    const chunk = file.slice(start, end);
    const partNumber = i + 1;

    const partUrl = `/api/videos/upload/part?r2Key=${encodeURIComponent(
      r2Key
    )}&uploadId=${encodeURIComponent(uploadId)}&partNumber=${partNumber}`;

    const raw = await putBlobWithProgress(
      partUrl,
      chunk,
      { "Content-Type": "application/octet-stream" },
      (loaded) => {
        const totalLoaded = start + loaded;
        onProgress(Math.min(96, Math.round((totalLoaded / file.size) * 96)));
      }
    );
    const uploaded = JSON.parse(raw) as { partNumber: number; etag: string };
    parts.push(uploaded);
  }

  const completeRes = await fetch("/api/videos/upload/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      videoId,
      r2Key,
      uploadId,
      parts,
      ...meta,
      mimeType,
      sizeBytes: file.size,
    }),
  });
  if (!completeRes.ok) {
    throw new Error("Failed to finalize video upload");
  }
  onProgress(100);
}

