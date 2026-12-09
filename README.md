<div align="center">

# AuraDeck

**免安裝 App、跨裝置無損本地音樂庫與手機遙控播放器**

[![Live Demo](https://img.shields.io/badge/線上即用-GitHub%20Pages-446094?style=for-the-badge&logo=githubpages&logoColor=white)](https://felix297297.github.io/auradeck/)
[![Windows Release](https://img.shields.io/badge/下載-Windows%20x64%20.exe-2563eb?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Felix297297/auradeck/releases/latest)
[![Notion Guide](https://img.shields.io/badge/使用教學-Notion-000000?style=for-the-badge&logo=notion&logoColor=white)](https://feline-lillipilli-14f.notion.site/AuraDeck-4311f38eb70f80dfb500cf790297ea5b?source=copy_link)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

將自己準備好的音檔或整個專輯資料夾拖入即可整理播放，無須雲端上傳、無須訂閱，支援桌面瀏覽器、Windows 單一執行檔與手機即時遙控。

</div>

---

## 立即使用

| 使用方式 | 說明 | 入口 |
| :--- | :--- | :--- |
| **線上網頁版（推薦）** | 任何電腦、平板或手機打開瀏覽器即用，支援加至主畫面（PWA） | [felix297297.github.io/auradeck](https://felix297297.github.io/auradeck/) |
| **Windows 單一執行檔** | 免安裝 Node.js 或任何環境，下載 `AuraDeck-Windows-x64.exe` 雙擊即用 | [前往 Releases 下載](https://github.com/Felix297297/auradeck/releases/latest) |
| **完整圖文教學** | 詳細使用教學、功能介紹與手機遙控配對說明 | [前往 Notion 教學頁](https://feline-lillipilli-14f.notion.site/AuraDeck-4311f38eb70f80dfb500cf790297ea5b?source=copy_link) |

---

## 核心特色

- **拖放即入庫，本機永久保存**
  - 支援單個音檔、多選檔案或直接拖放**整個資料夾（含多層子資料夾）**。
  - 自動解析內嵌專輯封面、歌名、歌手、專輯、年份、流派、採樣率、位深、位元率及同名 `.lrc` 歌詞，並安全儲存於本機瀏覽器 `IndexedDB`。
- **原生無損 + 自動 ALAC 解碼**
  - 原生支援 `FLAC`、`MP3`、`M4A (AAC)`、`WAV`、`OGG`、`OPUS`、`AAC`。
  - 內建 **FFmpeg WASM 無損解碼引擎**，遇到瀏覽器原生不支援的 **Apple Lossless (`ALAC`)**、`APE`、`WMA`、`WavPack`、`AC3` 時自動背景無損轉碼並快取播放。
- **極簡歌庫管理**
  - 提供 **歌曲 / 專輯 / 歌手** 三大視圖、即時全局搜尋、一鍵**隨機播放**、多維排序（最新、檔案大小、標題、歌手、專輯、發行年份、流派）及進階過濾器（24-bit 高解析、16-bit CD、格式、元數據完整度）。
- **旋轉 CD 全螢幕播放器與音訊資訊**
  - 點擊底部封面展開全螢幕動態模糊背景播放器，專輯封面化為**隨播放旋轉的質感 CD 光碟**。
  - 內建詳細音訊資訊視窗與 **Web Audio 即時頻譜檢視**，支援一鍵複製音質報告。
- **動態同步歌詞 & 線上找詞**
  - 支援 `.lrc` 逐行滾動同步歌詞（點擊任意一句即時跳轉進度），全螢幕模式下可隨時開關歌詞顯示。
  - 支援透過 **LRCLIB** 一鍵線上搜尋歌詞、匯入本地 `.lrc` 或手動編輯。
- **手機掃碼遙控（支援出面直接揀歌）**
  - 點擊「手機遙控」產生 QR Code，手機掃碼即可同步連線（區網走 WebSocket、線上版走 **WebRTC P2P**）。
  - 手機端支援瀏覽完整歌庫、即時載入專輯縮圖並直接點播任何歌曲，展開底部迷你播放列即可進入類 Apple Music 全螢幕控制器（進度條、音量、收藏、播放模式、歌詞與待播清單）。
- **深色 / 淺色雙主題**
  - 左下角一鍵切換淺色與深色模式，自動記憶偏好。

---

## 快捷鍵

| 按鍵 | 功能 |
| :--- | :--- |
| `Space` | 播放 / 暫停 |
| `Esc` | 關閉全螢幕播放器或彈出視窗 |

---

## 技術架構

- **前端介面**：React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons
- **音訊與元數據**：HTML5 Audio + Web Audio API + `music-metadata` + `@ffmpeg/ffmpeg` (WASM)
- **本機儲存**：IndexedDB（完整保存音檔、封面與歌詞，完全離線私密）
- **跨裝置遙控**：WebSocket（本機 / Electron 內建伺服器）+ PeerJS WebRTC P2P（純靜態網頁版適用）
- **桌面封裝**：Electron + `electron-builder`（GitHub Actions 自動建置 Windows x64 可攜式 `.exe`）

---

## 本地開發與自行打包

```bash
# 安裝依賴
npm install

# 啟動開發伺服器（支援區網手機連線）
npm run dev

# 編譯並啟動正式伺服器
npm run build
npm start

# 打包 Windows x64 單一可攜式 .exe（輸出於 release/）
npm run build:exe
```
