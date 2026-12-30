package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type LibraryItem struct {
	ID           string  `json:"id"`
	Title        string  `json:"title"`
	Channel      string  `json:"channel"`
	Duration     float64 `json:"duration"`
	FileName     string  `json:"fileName"`
	ThumbName    string  `json:"thumbName"`
	Category     string  `json:"category"`
	Favorite     bool    `json:"favorite"`
	Watched      bool    `json:"watched"`
	LastPosition float64 `json:"lastPosition"`
	FileSize     int64   `json:"fileSize"`
	AddedAt      string  `json:"addedAt"`
	VideoURL     string  `json:"videoUrl"`
	ThumbURL     string  `json:"thumbUrl"`
}

type LibraryState struct {
	Items       []LibraryItem `json:"items"`
	TotalBytes  int64         `json:"totalBytes"`
	LibraryDir  string        `json:"libraryDir"`
	EngineReady bool          `json:"engineReady"`
}

type QueueJob struct {
	ID       string  `json:"id"`
	URL      string  `json:"url"`
	Title    string  `json:"title"`
	Quality  string  `json:"quality"`
	Category string  `json:"category"`
	Status   string  `json:"status"` // waiting, downloading, preparing, done, error
	Percent  float64 `json:"percent"`
	Message  string  `json:"message"`
}

type ytDlpInfo struct {
	ID       string  `json:"id"`
	Title    string  `json:"title"`
	Uploader string  `json:"uploader"`
	Channel  string  `json:"channel"`
	Duration float64 `json:"duration"`
}

var dlProgressRe = regexp.MustCompile(`\[download\]\s+(\d+(?:\.\d+)?)%`)

type App struct {
	ctx        context.Context
	libraryDir string
	indexPath  string
	server     *http.Server
	serverAddr string

	mu          sync.Mutex
	items       []LibraryItem
	queue       []QueueJob
	workerBusy  bool
	queueCancel context.CancelFunc
}

func NewApp() *App {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		home = os.TempDir()
	}
	libDir := filepath.Join(home, "Videos", "CozyTube")
	return &App{
		libraryDir: libDir,
		indexPath:  filepath.Join(libDir, "library.json"),
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	_ = os.MkdirAll(a.libraryDir, 0o755)
	a.loadIndex()
	a.startMediaServer()
}

func (a *App) shutdown(ctx context.Context) {
	a.mu.Lock()
	if a.queueCancel != nil {
		a.queueCancel()
		a.queueCancel = nil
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
	mux.HandleFunc("/media/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Range")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		name := filepath.Base(r.URL.Path)
		if name == "." || name == "/" || name == "library.json" {
			http.NotFound(w, r)
			return
		}

		fullPath := filepath.Join(a.libraryDir, name)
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

		http.ServeContent(w, r, name, stat.ModTime(), f)
	})

	a.server = &http.Server{Handler: mux}
	go func() {
		_ = a.server.Serve(ln)
	}()
}

func (a *App) loadIndex() {
	a.mu.Lock()
	defer a.mu.Unlock()

	data, err := os.ReadFile(a.indexPath)
	if err != nil {
		a.items = []LibraryItem{}
		return
	}
	var parsed []LibraryItem
	if err := json.Unmarshal(data, &parsed); err != nil {
		a.items = []LibraryItem{}
		return
	}

	// Keep only entries whose video file still exists
	valid := make([]LibraryItem, 0, len(parsed))
	for _, it := range parsed {
		if info, err := os.Stat(filepath.Join(a.libraryDir, it.FileName)); err == nil && info.Size() > 0 {
			it.FileSize = info.Size()
			valid = append(valid, it)
		}
	}
	a.items = valid
}

func (a *App) saveIndexLocked() {
	data, err := json.MarshalIndent(a.items, "", "  ")
	if err != nil {
		return
	}
	_ = os.WriteFile(a.indexPath, data, 0o644)
}

func (a *App) withURLs(it LibraryItem) LibraryItem {
	if a.serverAddr != "" {
		if it.FileName != "" {
			it.VideoURL = fmt.Sprintf("http://%s/media/%s", a.serverAddr, it.FileName)
		}
		if it.ThumbName != "" {
			it.ThumbURL = fmt.Sprintf("http://%s/media/%s", a.serverAddr, it.ThumbName)
		}
	}
	return it
}

func (a *App) GetLibrary() LibraryState {
	a.mu.Lock()
	defer a.mu.Unlock()

	out := make([]LibraryItem, 0, len(a.items))
	var total int64
	for _, it := range a.items {
		total += it.FileSize
		out = append(out, a.withURLs(it))
	}

	sort.Slice(out, func(i, j int) bool {
		return out[i].AddedAt > out[j].AddedAt
	})

	_, ytErr := exec.LookPath("yt-dlp")
	_, ffErr := exec.LookPath("ffmpeg")

	return LibraryState{
		Items:       out,
		TotalBytes:  total,
		LibraryDir:  a.libraryDir,
		EngineReady: ytErr == nil && ffErr == nil,
	}
}

func (a *App) ToggleFavorite(id string) (bool, error) {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range a.items {
		if a.items[i].ID == id {
			a.items[i].Favorite = !a.items[i].Favorite
			a.saveIndexLocked()
			return a.items[i].Favorite, nil
		}
	}
	return false, errors.New("video not found")
}

func (a *App) SetWatched(id string, watched bool) error {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range a.items {
		if a.items[i].ID == id {
			a.items[i].Watched = watched
			if watched {
				a.items[i].LastPosition = 0
			}
			a.saveIndexLocked()
			return nil
		}
	}
	return errors.New("video not found")
}

func (a *App) SaveProgress(id string, pos float64) error {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range a.items {
		if a.items[i].ID == id {
			a.items[i].LastPosition = pos
			if a.items[i].Duration > 0 && pos >= a.items[i].Duration-8 {
				a.items[i].Watched = true
			}
			a.saveIndexLocked()
			return nil
		}
	}
	return nil
}

func (a *App) SetCategory(id string, category string) error {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range a.items {
		if a.items[i].ID == id {
			a.items[i].Category = category
			a.saveIndexLocked()
			return nil
		}
	}
	return errors.New("video not found")
}

func (a *App) DeleteVideo(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range a.items {
		if a.items[i].ID == id {
			_ = os.Remove(filepath.Join(a.libraryDir, a.items[i].FileName))
			if a.items[i].ThumbName != "" {
				_ = os.Remove(filepath.Join(a.libraryDir, a.items[i].ThumbName))
			}
			a.items = append(a.items[:i], a.items[i+1:]...)
			a.saveIndexLocked()
			return nil
		}
	}
	return errors.New("video not found")
}

func (a *App) emitQueue() {
	if a.ctx == nil {
		return
	}
	a.mu.Lock()
	snapshot := make([]QueueJob, len(a.queue))
	copy(snapshot, a.queue)
	a.mu.Unlock()
	runtime.EventsEmit(a.ctx, "queue:update", snapshot)
}

func (a *App) QueueDownloads(rawLinks string, quality string, category string) (int, error) {
	fields := strings.Fields(rawLinks)
	if len(fields) == 0 {
		return 0, errors.New("please paste at least one link")
	}
	if category == "" {
		category = "Watch Later"
	}
	if quality == "" {
		quality = "720"
	}

	var urls []string
	for _, f := range fields {
		if strings.HasPrefix(f, "http://") || strings.HasPrefix(f, "https://") {
			urls = append(urls, f)
		}
	}
	if len(urls) == 0 {
		return 0, errors.New("no valid links found")
	}

	a.mu.Lock()
	// Prune finished jobs before adding new ones
	active := make([]QueueJob, 0, len(a.queue)+len(urls))
	for _, q := range a.queue {
		if q.Status == "waiting" || q.Status == "downloading" || q.Status == "preparing" {
			active = append(active, q)
		}
	}
	now := time.Now().UnixNano()
	for idx, u := range urls {
		active = append(active, QueueJob{
			ID:       fmt.Sprintf("job-%d-%d", now, idx),
			URL:      u,
			Title:    u,
			Quality:  quality,
			Category: category,
			Status:   "waiting",
			Percent:  0,
			Message:  "Waiting in queue...",
		})
	}
	a.queue = active
	shouldStart := !a.workerBusy
	if shouldStart {
		a.workerBusy = true
	}
	a.mu.Unlock()

	a.emitQueue()
	if shouldStart {
		go a.processQueue()
	}
	return len(urls), nil
}

func (a *App) CancelQueue() {
	a.mu.Lock()
	if a.queueCancel != nil {
		a.queueCancel()
		a.queueCancel = nil
	}
	a.queue = nil
	a.mu.Unlock()
	a.emitQueue()
}

func (a *App) processQueue() {
	defer func() {
		a.mu.Lock()
		a.workerBusy = false
		a.queueCancel = nil
		a.mu.Unlock()
	}()

	for {
		a.mu.Lock()
		nextIdx := -1
		for i := range a.queue {
			if a.queue[i].Status == "waiting" {
				nextIdx = i
				break
			}
		}
		if nextIdx == -1 {
			a.mu.Unlock()
			return
		}
		job := a.queue[nextIdx]
		ctx, cancel := context.WithCancel(a.ctx)
		a.queueCancel = cancel
		a.queue[nextIdx].Status = "downloading"
		a.queue[nextIdx].Message = "Finding video..."
		a.queue[nextIdx].Percent = 5
		a.mu.Unlock()

		a.emitQueue()
		err := a.downloadJob(ctx, job.ID, job.URL, job.Quality, job.Category)
		cancel()

		a.mu.Lock()
		for i := range a.queue {
			if a.queue[i].ID == job.ID {
				if err != nil {
					a.queue[i].Status = "error"
					a.queue[i].Message = err.Error()
				} else {
					a.queue[i].Status = "done"
					a.queue[i].Percent = 100
					a.queue[i].Message = "Saved to your library"
				}
				break
			}
		}
		a.mu.Unlock()
		a.emitQueue()

		if a.ctx != nil {
			runtime.EventsEmit(a.ctx, "library:updated", true)
		}
	}
}

func (a *App) updateJob(jobID, status, title, message string, percent float64) {
	a.mu.Lock()
	for i := range a.queue {
		if a.queue[i].ID == jobID {
			if status != "" {
				a.queue[i].Status = status
			}
			if title != "" {
				a.queue[i].Title = title
			}
			if message != "" {
				a.queue[i].Message = message
			}
			if percent >= 0 {
				a.queue[i].Percent = percent
			}
			break
		}
	}
	a.mu.Unlock()
	a.emitQueue()
}

func (a *App) downloadJob(ctx context.Context, jobID, url, quality, category string) error {
	// Fetch metadata first
	metaCmd := exec.CommandContext(ctx, "yt-dlp",
		"--no-playlist",
		"--dump-single-json",
		"--no-warnings",
		url,
	)
	metaOut, err := metaCmd.Output()
	if err != nil {
		if ctx.Err() != nil {
			return errors.New("cancelled")
		}
		return errors.New("could not find this video — check your internet or link")
	}

	var meta ytDlpInfo
	if err := json.Unmarshal(metaOut, &meta); err != nil || meta.ID == "" {
		return errors.New("could not read video details")
	}

	channel := meta.Channel
	if channel == "" {
		channel = meta.Uploader
	}
	if channel == "" {
		channel = "Saved Video"
	}

	safeID := sanitizeID(meta.ID)
	finalName := safeID + ".mp4"
	finalPath := filepath.Join(a.libraryDir, finalName)

	// Already saved on disk? Ensure it is in library.json too.
	if info, err := os.Stat(finalPath); err == nil && info.Size() > 0 {
		a.mu.Lock()
		exists := false
		for _, it := range a.items {
			if it.ID == safeID {
				exists = true
				break
			}
		}
		if !exists {
			thumbName := ""
			if _, tErr := os.Stat(filepath.Join(a.libraryDir, safeID+".jpg")); tErr == nil {
				thumbName = safeID + ".jpg"
			}
			a.items = append(a.items, LibraryItem{
				ID:        safeID,
				Title:     meta.Title,
				Channel:   channel,
				Duration:  meta.Duration,
				FileName:  finalName,
				ThumbName: thumbName,
				Category:  category,
				FileSize:  info.Size(),
				AddedAt:   time.Now().UTC().Format(time.RFC3339),
			})
			a.saveIndexLocked()
		}
		a.mu.Unlock()
		a.updateJob(jobID, "done", meta.Title, "Saved to your library", 100)
		return nil
	}

	a.updateJob(jobID, "downloading", meta.Title, "Downloading...", 10)

	maxH := "720"
	switch quality {
	case "480":
		maxH = "480"
	case "1080":
		maxH = "1080"
	}

	formatSpec := fmt.Sprintf(
		"bestvideo[height<=%s][vcodec^=avc1]+bestaudio[ext=m4a]/best[height<=%s][ext=mp4]/best[height<=%s]/best",
		maxH, maxH, maxH,
	)

	tempBase := filepath.Join(a.libraryDir, safeID+".part")
	tempVideo := tempBase + ".mp4"
	_ = os.Remove(tempVideo)

	dlCmd := exec.CommandContext(ctx, "yt-dlp",
		"--no-playlist",
		"--newline",
		"--no-warnings",
		"--write-thumbnail",
		"--convert-thumbnails", "jpg",
		"--write-subs",
		"--sub-langs", "en.*,en",
		"--embed-subs",
		"-f", formatSpec,
		"--merge-output-format", "mp4",
		"-o", tempBase+".%(ext)s",
		url,
	)

	stdout, err := dlCmd.StdoutPipe()
	if err != nil {
		return err
	}
	dlCmd.Stderr = dlCmd.Stdout

	if err := dlCmd.Start(); err != nil {
		return errors.New("could not start download")
	}

	scanner := bufio.NewScanner(stdout)
	for scanner.Scan() {
		line := scanner.Text()
		if matches := dlProgressRe.FindStringSubmatch(line); len(matches) == 2 {
			if pct, err := strconv.ParseFloat(matches[1], 64); err == nil {
				overall := 10 + pct*0.75
				a.updateJob(jobID, "downloading", "", fmt.Sprintf("Downloading... %.0f%%", pct), overall)
			}
		}
	}

	if err := dlCmd.Wait(); err != nil {
		_ = os.Remove(tempVideo)
		if ctx.Err() != nil {
			return errors.New("cancelled")
		}
		return errors.New("download interrupted — try again when internet is steady")
	}

	// Find thumbnail saved by yt-dlp
	thumbName := ""
	thumbCandidate := tempBase + ".jpg"
	finalThumb := safeID + ".jpg"
	if _, err := os.Stat(thumbCandidate); err == nil {
		if err := os.Rename(thumbCandidate, filepath.Join(a.libraryDir, finalThumb)); err == nil {
			thumbName = finalThumb
		}
	}

	// Ensure H.264/AAC for universal playback on Linux & Windows
	if !isH264MP4(ctx, tempVideo) {
		a.updateJob(jobID, "preparing", "", "Finishing up video...", 90)
		transcodedPath := filepath.Join(a.libraryDir, safeID+".transcoded.mp4")
		_ = os.Remove(transcodedPath)

		ffCmd := exec.CommandContext(ctx, "ffmpeg",
			"-y",
			"-i", tempVideo,
			"-c:v", "libx264",
			"-preset", "veryfast",
			"-crf", "23",
			"-pix_fmt", "yuv420p",
			"-c:a", "aac",
			"-b:a", "128k",
			"-movflags", "+faststart",
			transcodedPath,
		)
		if _, err := ffCmd.CombinedOutput(); err != nil {
			_ = os.Remove(tempVideo)
			_ = os.Remove(transcodedPath)
			if ctx.Err() != nil {
				return errors.New("cancelled")
			}
			return errors.New("could not prepare this video")
		}
		_ = os.Remove(tempVideo)
		if err := os.Rename(transcodedPath, finalPath); err != nil {
			return err
		}
	} else {
		if err := os.Rename(tempVideo, finalPath); err != nil {
			return err
		}
	}

	var fileSize int64
	if info, err := os.Stat(finalPath); err == nil {
		fileSize = info.Size()
	}

	// Upsert into library items (avoid duplicates)
	a.mu.Lock()
	replaced := false
	newItem := LibraryItem{
		ID:        safeID,
		Title:     meta.Title,
		Channel:   channel,
		Duration:  meta.Duration,
		FileName:  finalName,
		ThumbName: thumbName,
		Category:  category,
		Favorite:  false,
		Watched:   false,
		FileSize:  fileSize,
		AddedAt:   time.Now().UTC().Format(time.RFC3339),
	}
	for i := range a.items {
		if a.items[i].ID == safeID {
			newItem.Favorite = a.items[i].Favorite
			newItem.Watched = a.items[i].Watched
			newItem.LastPosition = a.items[i].LastPosition
			a.items[i] = newItem
			replaced = true
			break
		}
	}
	if !replaced {
		a.items = append(a.items, newItem)
	}
	a.saveIndexLocked()
	a.mu.Unlock()

	return nil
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
		return fmt.Sprintf("vid_%d", time.Now().UnixNano())
	}
	return b.String()
}
