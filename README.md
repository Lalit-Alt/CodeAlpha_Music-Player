<div align="center">

# 🎵 Aurum — Music Player

A sleek, gold-accented local music player built with pure HTML, CSS & JavaScript.
No frameworks. No backends. Just drop your music and play.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-MIT-gold?style=flat-square)

</div>

---

## 📸 Preview

> A dark, gold-themed music player with a spinning vinyl disc, real-time audio visualizer, and a full-featured library sidebar.

---

## ✨ Features

- **Drag & Drop** — Drop audio files anywhere on the screen to add them instantly
- **ID3 Tag Parsing** — Automatically reads song title, artist, album, and album art from file metadata
- **Spinning Vinyl Disc** — Animated vinyl record with album art displayed in the center label
- **Real-Time Visualizer** — Live frequency bar visualizer powered by the Web Audio API
- **Full Playback Controls** — Play, pause, previous, next with smooth transitions
- **Shuffle Mode** — True random shuffle with queue management
- **Repeat Modes** — Cycle through Off → Repeat All → Repeat One
- **Seek Bar** — Click or drag to seek anywhere in the track with a live time tooltip
- **Volume Control** — Slider + mute toggle with dynamic volume icon
- **Library Management** — Rename tracks, edit artist info, remove songs, or clear the entire library
- **Context Menu** — Right-click any song for quick actions
- **Keyboard Shortcuts** — Full keyboard control (see table below)
- **Ambient Background** — Album art subtly bleeds into the player background
- **Toast Notifications** — Non-intrusive feedback for all actions
- **Zero Dependencies** — No npm, no bundler, no backend — open `index.html` and go

---

## 🗂️ Project Structure

```
aurum-music-player/
├── index.html      # App shell & HTML structure
├── style.css       # All styles, animations & theming
├── script.js       # Player logic, audio engine & UI
└── README.md       # You're reading this
```

---

## 🚀 Getting Started

No installation or build step required.

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/aurum-music-player.git
   cd aurum-music-player
   ```

2. **Open in your browser**
   ```bash
   # Simply open the file directly
   open index.html
   ```
   Or serve it locally to avoid any browser file-access restrictions:
   ```bash
   npx serve .
   # then visit http://localhost:3000
   ```

3. **Add your music** — Click the drop zone in the sidebar or drag audio files onto the window.

---

## 🎹 Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `←` | Previous track |
| `→` | Next track |
| `↑` | Volume up |
| `↓` | Volume down |
| `M` | Toggle mute |
| `S` | Toggle shuffle |
| `R` | Cycle repeat mode |
| `Esc` | Close modal / context menu |

---

## 🎧 Supported Formats

`MP3` · `WAV` · `OGG` · `FLAC` · `AAC` · `M4A` · `OPUS` · `WMA` · `APE` · `AIFF`

Support depends on the browser's native audio codec capabilities.

---

## 🛠️ Built With

| Technology | Purpose |
|---|---|
| HTML5 | Structure & semantic markup |
| CSS3 | Styling, animations, CSS custom properties |
| Vanilla JavaScript (ES6+) | Player logic, state management, DOM manipulation |
| Web Audio API | Real-time frequency visualizer |
| [jsmediatags](https://github.com/nicktacular/jsmediatags) | ID3 / metadata tag parsing |
| Google Fonts | Cormorant Garamond · JetBrains Mono · Outfit |

---

## 🎨 Design Highlights

- **Color palette** — Deep charcoal backgrounds (`#090807`) with a warm gold accent (`#f4a226`) and orange highlight (`#ff6b35`)
- **Typography** — Cormorant Garamond for titles, JetBrains Mono for data/labels, Outfit for body text
- **Vinyl record** — CSS `conic-gradient` + `repeating-radial-gradient` for the grooved record texture, animated with a CSS `@keyframes` spin
- **Visualizer** — Canvas 2D API drawing gradient frequency bars via `AnalyserNode.getByteFrequencyData()`
- **Ambient art** — Blurred, saturated album art layered behind the player at low opacity

---

## 📋 How It Works

1. Files are loaded via the File API and stored as object URLs in memory — nothing is uploaded anywhere
2. `jsmediatags` reads embedded ID3 tags to extract title, artist, album, and cover art
3. The Web Audio API routes playback through an `AnalyserNode` for real-time frequency data
4. All state lives in a single `S` object; UI functions read from it and re-render as needed

---

## 🔮 Possible Future Improvements

- [ ] Playlist save/load via `localStorage`
- [ ] Equalizer presets
- [ ] Mini player / picture-in-picture mode
- [ ] Lyrics display support
- [ ] Mobile responsive layout

---

##  Acknowledgements

> Special thanks to **[CodeAlpha](https://www.codealpha.tech/)** for the internship opportunity and project guidance.

---

## 👤 Author

**Lalit Yadav**

- GitHub: [@Lalit-Alt](https://github.com/Lalit-Alt)
- LinkedIn: [Lalit-Yadav](https://linkedin.com/in/Lalit-Yadav)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">
Made with ♪ by Lalit Yadav &nbsp;·&nbsp; CodeAlpha Internship Project
</div>
