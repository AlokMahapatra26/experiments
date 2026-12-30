package main

import (
	"bufio"
	"context"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type DepStatus struct {
	YtDlp  string `json:"ytDlp"`
	Ffmpeg string `json:"ffmpeg"`
	Ready  bool   `json:"ready"`
	Error  string `json:"error,omitempty"`
}

type VideoInfo struct {
	ID        string  `json:"id"`
	Title     string  `json:"title"`
	Uploader  string  `json:"uploader"`
	Duration  float64 `json:"duration"`
	StreamURL string  `json:"streamUrl"`
}

type ytDlpMeta struct {
	ID       string  `json:"id"`
	Title    string  `json:"title"`
	Uploader string  `json:"uploader"`
	Duration float64 `json:"duration"`
}

var progressRe = regexp.MustCompile(`\[download\]\s+(\d+(?:\.\d+)?)%`)

// App struct
type App struct {
	ctx        context.Context
	cacheDir   string
	server     *http.Server
	serverAddr string

	mu         sync.Mutex
	loadCancel context.CancelFunc
	localFiles map[string]string
}

// NewApp creates a new App application struct
func NewApp() *App {
	cacheDir := filepath.Join(os.TempDir(), "ascii-tube-cache")
	return &App{
		cacheDir:   cacheDir,
		localFiles: make(map[string]string),
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	_ = os.MkdirAll(a.cacheDir, 0o755)
	a.startMediaServer()
}

func (a *App) shutdown(ctx context.Context) {
	a.mu.Lock()
	if a.loadCancel != nil {
		a.loadCancel()
		a.loadCancel = nil
	}
	a.mu.Unlock()

	if a.server != nil {
		_ = a.server.Shutdown(ctx)
	}
}

func (a *App) startMediaServer() {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return
	}
	a.serverAddr = ln.Addr().String()

	mux := http.NewServeMux()
	mux.HandleFunc("/video/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Range")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		name := filepath.Base(r.URL.Path)
		if name == "." || name == "/" || !strings.HasSuffix(name, ".mp4") {
			http.NotFound(w, r)
			return
		}

		fullPath := filepath.Join(a.cacheDir, name)
		f, err := os.Open(fullPath)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer f.Close()

		stat, err := f.Stat()
		if err != nil {
			http.NotFound(w, r)
			return
		}

		w.Header().Set("Content-Type", "video/mp4")
		http.ServeContent(w, r, name, stat.ModTime(), f)
	})

	mux.HandleFunc("/local/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Range")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		id := strings.TrimPrefix(r.URL.Path, "/local/")
		a.mu.Lock()
		fullPath, ok := a.localFiles[id]
		a.mu.Unlock()
		if !ok || fullPath == "" {
			http.NotFound(w, r)
			return
		}

		f, err := os.Open(fullPath)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer f.Close()

		stat, err := f.Stat()
		if err != nil {
			http.NotFound(w, r)
			return
		}

		http.ServeContent(w, r, filepath.Base(fullPath), stat.ModTime(), f)
	})

	a.server = &http.Server{Handler: mux}
	go func() {
		_ = a.server.Serve(ln)
	}()
}

// CheckDependencies verifies yt-dlp and ffmpeg are available in PATH.
func (a *App) CheckDependencies() DepStatus {
	status := DepStatus{}

	if out, err := exec.Command("yt-dlp", "--version").Output(); err == nil {
		status.YtDlp = strings.TrimSpace(string(out))
	} else {
		status.Error = "A required video component is missing on this computer."
		return status
	}

	if out, err := exec.Command("ffmpeg", "-version").Output(); err == nil {
		firstLine := strings.SplitN(string(out), "\n", 2)[0]
		status.Ffmpeg = strings.TrimSpace(firstLine)
	} else {
		status.Error = "A required media component is missing on this computer."
		return status
	}

	status.Ready = true
	return status
}

func (a *App) emitStatus(stage string, percent float64, message string) {
	if a.ctx == nil {
		return
	}
	runtime.EventsEmit(a.ctx, "load:status", map[string]interface{}{
		"stage":   stage,
		"percent": percent,
		"message": message,
	})
}

// CancelLoad cancels any in-progress video fetch/download.
func (a *App) CancelLoad() {
	a.mu.Lock()
	if a.loadCancel != nil {
		a.loadCancel()
		a.loadCancel = nil
	}
	a.mu.Unlock()
}

// LoadVideo fetches metadata, downloads/caches an H.264 MP4 via yt-dlp + ffmpeg, and returns a local stream URL.
func (a *App) LoadVideo(rawURL string) (*VideoInfo, error) {
	url := strings.TrimSpace(rawURL)
	if url == "" {
		return nil, errors.New("please enter a YouTube URL")
	}
	if a.serverAddr == "" {
		return nil, errors.New("local media server is not running")
	}

	a.mu.Lock()
	if a.loadCancel != nil {
		a.loadCancel()
	}
	ctx, cancel := context.WithCancel(a.ctx)
	a.loadCancel = cancel
	a.mu.Unlock()
	defer func() {
		a.mu.Lock()
		a.loadCancel = nil
		a.mu.Unlock()
	}()

	a.emitStatus("metadata", 5, "Finding video...")

	metaCmd := exec.CommandContext(ctx, "yt-dlp",
		"--no-playlist",
		"--dump-single-json",
		"--no-warnings",
		url,
	)
	metaOut, err := metaCmd.Output()
	if err != nil {
		if ctx.Err() != nil {
			return nil, errors.New("cancelled")
		}
		return nil, errors.New("could not load that video — please check the link and try again")
	}

	var meta ytDlpMeta
	if err := json.Unmarshal(metaOut, &meta); err != nil {
		return nil, fmt.Errorf("failed to parse video metadata: %w", err)
	}
	if meta.ID == "" {
		return nil, errors.New("could not determine video ID")
	}

	safeID := sanitizeID(meta.ID)
	finalPath := filepath.Join(a.cacheDir, safeID+".mp4")
	streamURL := fmt.Sprintf("http://%s/video/%s.mp4", a.serverAddr, safeID)

	if info, err := os.Stat(finalPath); err == nil && info.Size() > 0 {
		a.emitStatus("ready", 100, "Loaded from cache")
		return &VideoInfo{
			ID:        meta.ID,
			Title:     meta.Title,
			Uploader:  meta.Uploader,
			Duration:  meta.Duration,
			StreamURL: streamURL,
		}, nil
	}

	tempPath := filepath.Join(a.cacheDir, safeID+".download.mp4")
	_ = os.Remove(tempPath)

	a.emitStatus("download", 10, fmt.Sprintf("Downloading \"%s\"...", meta.Title))

	dlCmd := exec.CommandContext(ctx, "yt-dlp",
		"--no-playlist",
		"--newline",
		"--no-warnings",
		"-f", "bestvideo[height<=480][vcodec^=avc1]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best[height<=480]/best",
		"--merge-output-format", "mp4",
		"-o", tempPath,
		url,
	)

	stdout, err := dlCmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	dlCmd.Stderr = dlCmd.Stdout

	if err := dlCmd.Start(); err != nil {
		return nil, errors.New("could not start video download")
	}

	scanner := bufio.NewScanner(stdout)
	var lastLines []string
	for scanner.Scan() {
		line := scanner.Text()
		lastLines = append(lastLines, line)
		if len(lastLines) > 8 {
			lastLines = lastLines[1:]
		}
		if matches := progressRe.FindStringSubmatch(line); len(matches) == 2 {
			if pct, err := strconv.ParseFloat(matches[1], 64); err == nil {
				// Map 0..100 download progress into 10..85 overall progress
				overall := 10 + pct*0.75
				a.emitStatus("download", overall, fmt.Sprintf("Downloading... %.1f%%", pct))
			}
		}
	}

	if err := dlCmd.Wait(); err != nil {
		_ = os.Remove(tempPath)
		if ctx.Err() != nil {
			return nil, errors.New("cancelled")
		}
		return nil, errors.New("could not download this video — please try another link")
	}

	// Ensure H.264/AAC for smooth WebKitGTK playback
	if !isH264MP4(ctx, tempPath) {
		a.emitStatus("transcode", 88, "Preparing video for playback...")
		transcodedPath := filepath.Join(a.cacheDir, safeID+".transcoded.mp4")
		_ = os.Remove(transcodedPath)

		ffCmd := exec.CommandContext(ctx, "ffmpeg",
			"-y",
			"-i", tempPath,
			"-c:v", "libx264",
			"-preset", "veryfast",
			"-crf", "24",
			"-pix_fmt", "yuv420p",
			"-c:a", "aac",
			"-b:a", "128k",
			"-movflags", "+faststart",
			transcodedPath,
		)
		if _, err := ffCmd.CombinedOutput(); err != nil {
			_ = os.Remove(tempPath)
			_ = os.Remove(transcodedPath)
			if ctx.Err() != nil {
				return nil, errors.New("cancelled")
			}
			return nil, errors.New("could not prepare this video for playback")
		}
		_ = os.Remove(tempPath)
		if err := os.Rename(transcodedPath, finalPath); err != nil {
			return nil, err
		}
	} else {
		if err := os.Rename(tempPath, finalPath); err != nil {
			return nil, err
		}
	}

	a.emitStatus("ready", 100, "Ready")
	return &VideoInfo{
		ID:        meta.ID,
		Title:     meta.Title,
		Uploader:  meta.Uploader,
		Duration:  meta.Duration,
		StreamURL: streamURL,
	}, nil
}

// PickLocalVideo opens a native file dialog to select a local video file and prepares it for playback.
func (a *App) PickLocalVideo() (*VideoInfo, error) {
	if a.serverAddr == "" {
		return nil, errors.New("local media server is not running")
	}

	selectedPath, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select a Video",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Video Files (*.mp4, *.mkv, *.mov, *.avi, *.webm, *.m4v)",
				Pattern:     "*.mp4;*.mkv;*.mov;*.avi;*.webm;*.m4v",
			},
			{
				DisplayName: "All Files (*.*)",
				Pattern:     "*.*",
			},
		},
	})
	if err != nil {
		return nil, err
	}
	if selectedPath == "" {
		return nil, nil
	}

	stat, err := os.Stat(selectedPath)
	if err != nil {
		return nil, errors.New("could not open the selected video file")
	}

	sum := sha1.Sum([]byte(fmt.Sprintf("%s|%d|%d", selectedPath, stat.Size(), stat.ModTime().UnixNano())))
	id := hex.EncodeToString(sum[:8])
	title := filepath.Base(selectedPath)

	a.mu.Lock()
	if a.loadCancel != nil {
		a.loadCancel()
	}
	ctx, cancel := context.WithCancel(a.ctx)
	a.loadCancel = cancel
	a.mu.Unlock()
	defer func() {
		a.mu.Lock()
		a.loadCancel = nil
		a.mu.Unlock()
	}()

	ext := strings.ToLower(filepath.Ext(selectedPath))
	if (ext == ".mp4" || ext == ".m4v") && isH264MP4(ctx, selectedPath) {
		a.mu.Lock()
		a.localFiles[id] = selectedPath
		a.mu.Unlock()
		return &VideoInfo{
			ID:        id,
			Title:     title,
			StreamURL: fmt.Sprintf("http://%s/local/%s", a.serverAddr, id),
		}, nil
	}

	cacheID := "local_" + id
	finalPath := filepath.Join(a.cacheDir, cacheID+".mp4")
	streamURL := fmt.Sprintf("http://%s/video/%s.mp4", a.serverAddr, cacheID)

	if info, err := os.Stat(finalPath); err == nil && info.Size() > 0 {
		return &VideoInfo{
			ID:        cacheID,
			Title:     title,
			StreamURL: streamURL,
		}, nil
	}

	a.emitStatus("transcode", 40, "Preparing video for playback...")
	transcodedPath := filepath.Join(a.cacheDir, cacheID+".transcoded.mp4")
	_ = os.Remove(transcodedPath)

	ffCmd := exec.CommandContext(ctx, "ffmpeg",
		"-y",
		"-i", selectedPath,
		"-c:v", "libx264",
		"-preset", "veryfast",
		"-crf", "24",
		"-pix_fmt", "yuv420p",
		"-c:a", "aac",
		"-b:a", "128k",
		"-movflags", "+faststart",
		transcodedPath,
	)
	if _, err := ffCmd.CombinedOutput(); err != nil {
		_ = os.Remove(transcodedPath)
		if ctx.Err() != nil {
			return nil, errors.New("cancelled")
		}
		return nil, errors.New("could not prepare this video for playback")
	}
	if err := os.Rename(transcodedPath, finalPath); err != nil {
		return nil, err
	}

	a.emitStatus("ready", 100, "Ready")
	return &VideoInfo{
		ID:        cacheID,
		Title:     title,
		StreamURL: streamURL,
	}, nil
}

func isH264MP4(ctx context.Context, path string) bool {
	cmd := exec.CommandContext(ctx, "ffprobe",
		"-v", "error",
		"-select_streams", "v:0",
		"-show_entries", "stream=codec_name",
		"-of", "default=noprint_wrappers=1:nokey=1",
		path,
	)
	out, err := cmd.Output()
	if err != nil {
		return false
	}
	return strings.TrimSpace(string(out)) == "h264"
}

func sanitizeID(id string) string {
	var b strings.Builder
	for _, r := range id {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			b.WriteRune(r)
		}
	}
	if b.Len() == 0 {
		return "video"
	}
	return b.String()
}
