# yt-zhsub：YouTube 英文教學影片的中英雙語學習字幕＋學習筆記

看英文的音樂製作／合成器教學影片時，畫面上直接出現**中文＋校正英文**的雙語字幕（專業術語保留英文、標成黃色），旁邊還有一份**助教版學習筆記**（分段重點、生字卡、練習題）。

---

## 🎧 只想看已經做好的影片（最簡單）

1. Chrome 安裝 [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
2. 打開 `chrome://extensions` → Tampermonkey「詳細資料」→ 打開「允許使用者指令碼」
3. 點這個連結，在跳出的畫面按「安裝」：
   **👉 [安裝字幕腳本](https://github.com/jonytseng/yt-zhsub/raw/main/scripts/yt-zhsub.user.js)**
4. 打開下面任何一支影片，字幕和筆記會自動出現

之後這裡每多一支影片，你那邊也會自動有；腳本有更新也會自動更新。

### 目前有字幕的影片

| 影片 | 長度 |
|---|---|
| [The Elektron DIGITAKT complete Deep Dive guide tutorial（XNB）](https://www.youtube.com/watch?v=KQ4UCfROIfk) | 2:29:41 |
| [Advanced SOUNDDESIGN in U-HE DIVA（Melodic Techno Academy）](https://www.youtube.com/watch?v=zUXaKdfVh4U) | 12:18 |

### 畫面上的控制

- 播放器左上角「**字幕 ⚙**」：字幕開關、英文開關、字體大小、背景深淺、回到預設位置
- 滑鼠移到字幕上：「✥ 移動」拖曳換位置、「⤡」拖曳縮放
- 頁面右下角「**筆記**」：學習筆記；拖標題列移動、拉右下角改大小、A−／A+ 調字體；點時間連結會跳到影片那一段
- 快捷鍵：Alt+Z 字幕、Alt+X 英文、Alt+N 筆記、Alt+↑／↓ 字幕大小、Alt+R 字幕回到預設位置

---

## 🛠 想自己用 Claude 做新影片的字幕和筆記

1. 先完成上面「只想看」的安裝
2. 下載兩個 Claude 技能，到 Claude 的技能設定上傳：
   - [youtube-bilingual-subs.zip](skills/youtube-bilingual-subs.zip)（字幕）
   - [youtube-study-notes.zip](skills/youtube-study-notes.zip)（學習筆記）
3. 安裝 Claude in Chrome 擴充功能（Chrome 線上應用程式商店搜尋「Claude」）
4. 打開英文教學影片，在 Claude 側邊欄說「翻譯字幕」「做學習筆記」

Claude 會直接把字幕和筆記送進你的瀏覽器，打開影片就有。

**想讓自己做的字幕也能在每台電腦自動同步？** 在 GitHub 建一個自己的公開 repo，把腳本裡的 `SYNC_BASE`、`@updateURL`、`@downloadURL` 改成你的帳號和 repo 名稱，再請 Claude 把字幕推到你的 repo 的 `videos/` 資料夾。

---

## 小提醒

- Mac 全螢幕時上方還有工具列：Chrome 選單列「顯示」→ 取消勾選「全螢幕模式下一律顯示工具列」（⌘⇧F）
- 學習筆記技能預設是給「懂合成器基礎、英文還在練」的人；助教補充會連結到 Ableton 等工具，可以自己改 `SKILL.md` 調整

## 檔案結構

```
scripts/yt-zhsub.user.js   瀏覽器腳本（字幕＋控制面板＋筆記面板＋雲端同步）
videos/<影片ID>.json        每支影片的字幕和筆記
skills/                     Claude 技能（字幕、學習筆記）
```
