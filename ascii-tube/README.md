# ASCII Tube

Watch any YouTube video or local photo in real-time ASCII art with synced audio.

## Download

| Platform | File | Direct Download |
| --- | --- | --- |
| **Linux (Debian / Ubuntu / Mint)** | `.deb` installer | [Download `ascii-tube_amd64.deb`](https://github.com/AlokMahapatra26/experiments/releases/download/ascii-tube-latest/ascii-tube_amd64.deb) |
| **Linux (Portable)** | Standalone binary | [Download `ascii-tube-linux-amd64`](https://github.com/AlokMahapatra26/experiments/releases/download/ascii-tube-latest/ascii-tube-linux-amd64) |
| **Windows (64-bit)** | `.exe` application | [Download `ascii-tube-windows-amd64.exe`](https://github.com/AlokMahapatra26/experiments/releases/download/ascii-tube-latest/ascii-tube-windows-amd64.exe) |

All builds are also available on the [Releases page](https://github.com/AlokMahapatra26/experiments/releases/tag/ascii-tube-latest) and [GitHub Actions](https://github.com/AlokMahapatra26/experiments/actions/workflows/ascii-tube-build.yml).

### Installing on Debian / Ubuntu / Linux Mint
```bash
sudo apt install ./ascii-tube_amd64.deb
```

### Requirements
To load YouTube links, `yt-dlp` and `ffmpeg` must be installed on your system:
- **Linux:** `sudo apt install ffmpeg && pip install yt-dlp` (or install `yt-dlp` binary)
- **Windows:** `winget install yt-dlp.yt-dlp Gyan.FFmpeg`

*(Opening local photos works out of the box with no extra tools.)*

## Features
- **YouTube Video Playback:** Paste a link to watch the complete video in ASCII with synced audio, play/pause, seek bar, and volume controls.
- **Local Video & Photo Support:** Click **Open Video** or **Open Photo**, or drag & drop any video or image file onto the screen.
- **Visual Styles:** Matrix Green, Classic White, or Full Color.
- **Customization:** Classic / Fine / Blocks (`░▒▓█`) character sets, Detail slider, Contrast slider, Invert toggle, and Show Original PiP preview.
