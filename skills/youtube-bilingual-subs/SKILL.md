---
name: youtube-bilingual-subs
description: 把英文 YouTube 影片做成中文＋校正英文雙語學習字幕，直接疊在播放器上（術語保留英文並標色）。使用者說「翻譯字幕」或要邊看邊學時使用。
---

# YouTube 雙語學習字幕（v2.2）

目標：使用者想看英文教學影片（合成器、音樂製作、混音等）時，**一打開影片，畫面上就直接出現 AI 整理好的字幕**，不用匯入、不用多按任何東西：

- **上排中文**：中文語法、通順白話；**專業術語保留英文**，第一次出現時用 `【】` 圈起來（播放時顯示成黃色）
- **下排英文**：校正過的原文（修正自動字幕聽錯的字、去掉 um/uh），同一個術語也會標色

YouTube 內建的「自動翻譯」品質差、會把術語翻成中文，所以不用它。

## 🚦 四條鐵則

1. **使用者零操作。** 字幕和筆記一律由 Claude 送到使用者那邊，不要叫使用者匯入檔案、不要叫他點東西：
   - 有**雲端同步 repo**（見「架構」）→ 推到 repo 的 `videos/<影片ID>.json`，任何電腦打開影片都會自動抓下來，使用者電腦關著也沒關係。**這是首選。**
   - 沒有 repo、但有瀏覽器工具 → 直接寫進瀏覽器的 localStorage。
   - 都沒有 → 才交付 `.zhsub.json` 請使用者從 Tampermonkey 選單匯入。
2. **先一次抓完整支影片的逐字稿，再開始翻。** 使用者隨時可能關筆電；逐字稿在手上，就能在雲端繼續翻完。
3. **整支影片都要有字幕。** 不能只做前幾批就收工。交付前檢查最後一句的時間接近片尾。
4. **字幕不能中途消失。** 凡是跟下一句間隔超過 12 秒的字幕，每隔 11 秒補一筆「同樣內容」的重複項（相容舊版顯示腳本；新版腳本最多顯示 30 秒，也一樣適用）。

## 架構

使用者瀏覽器裡裝一個 Tampermonkey 腳本：**`scripts/yt-zhsub.user.js`**（本技能資料夾內附）。它包含四個部分：

- **字幕顯示**：讀 `localStorage["zhsub:<影片ID>"]`，把字幕疊在播放器上、隱藏 YouTube 原本的字幕。資料格式 `[[秒數, "中文", "English"], ...]`。
- **控制面板**：播放器左上角「字幕 ⚙」（字幕開關、英文開關、字體大小、背景深淺、回到預設位置、顯示字幕範圍）；滑鼠移到字幕上出現兩個把手：「✥ 移動」拖曳換位置、「⤡」拖曳縮放。設定存在 `zhsub:scale`、`zhsub:pos`、`zhsub:bg`。
- **筆記面板**：頁面右下角「筆記」按鈕，讀 `localStorage["zhnotes:<影片ID>"]`（Markdown），點筆記裡的時間連結會跳到影片那一段。面板可拖標題列移動、拉右下角改大小、A−/A+ 調字體，設定存在 `zhnotes:ui`。
- **雲端自動同步**：每打開一支影片，腳本用 `GM_xmlhttpRequest` 抓 `SYNC_BASE + <影片ID>.json`（預設 `https://raw.githubusercontent.com/jonytseng/yt-zhsub/main/videos/`）。本機沒有字幕、或雲端的 `updated` 比本機新，就自動寫入字幕和筆記。腳本本身也有 `@updateURL`，Tampermonkey 會自動更新。
  - 別人要用自己的 repo：建一個公開 repo，把腳本裡的 `SYNC_BASE` 和 `@updateURL`／`@downloadURL` 改成自己的帳號和 repo 名稱。

雲端檔案格式 `videos/<影片ID>.json`：
```json
{"videoId": "...", "title": "...", "updated": "2026-11-26T23:00:00", "cues": [[秒數, "中文", "English"], ...], "notes": "Markdown 筆記"}
```
每次更新都要改 `updated`（例如目前時間），使用者那邊才會覆蓋舊版。長字幕重複項要先補好再推。

快捷鍵：Alt+Z 字幕開關、Alt+X 英文開關、Alt+N 筆記開關、Alt+J 筆記跳到現在播放的段落、Alt+↑／↓ 字體大小、Alt+R 重設位置。
Tampermonkey 選單：「匯入字幕檔（.zhsub.json）或筆記（.md）」「清除這支影片的字幕」。`.zhsub.json` 裡如果有 `notes` 欄位，會一起匯入筆記。

localStorage 是依網域共用的：Claude 在**任何一個 youtube.com 分頁**（例如 `https://www.youtube.com/robots.txt`，不會播放影片）寫入，使用者自己的影片分頁就讀得到，不必動使用者正在看的分頁。

## 步驟

### 0. 確認腳本已安裝（只在第一次）

有瀏覽器工具時，開一個 youtube 影片頁（先 `muted = true` 並暫停）檢查：
```js
({ display: !!document.getElementById('zhsub-box'), controls: !!document.getElementById('zhctl'), notes: !!document.getElementById('zhn-btn') })
```
任一個 false → 腳本沒裝或是舊版。最快的安裝方式：Tampermonkey 裝好後，在瀏覽器打開腳本的 raw 網址（例如 `https://github.com/jonytseng/yt-zhsub/raw/main/scripts/yt-zhsub.user.js`），Tampermonkey 會跳出安裝畫面，按「安裝」或「更新」。沒有網址時才用手動貼上（只要一次）：

1. Chrome 線上應用程式商店安裝 **Tampermonkey**（已裝就跳過）
2. `chrome://extensions` → Tampermonkey「詳細資料」→ 打開 **「允許使用者指令碼」**（舊版 Chrome 則打開「開發人員模式」）
3. Tampermonkey 控制台：刪掉舊的 YouTube 字幕相關腳本（避免兩個版本互搶設定）
4. Tampermonkey 圖示 → **新增腳本** → 全選刪掉預設內容 → 貼上腳本全文 → **Cmd+S／Ctrl+S**
5. 回到影片重新整理

### 1. 一次抓完整支影片的英文逐字稿

- **yt-dlp**（工作區有網路時）：
  ```
  yt-dlp --skip-download --write-subs --write-auto-subs --sub-langs "en.*" --sub-format vtt --print title -o "%(id)s" "<URL>"
  ```
  優先人工字幕。讀 .vtt 時去掉 `<c>` 標籤、[Music] 等標記與滾動造成的重複行。
- **瀏覽器分頁**：在影片頁執行 JS，展開說明欄、點**看得見的**「顯示轉錄稿／Show transcript」按鈕（挑 `offsetParent !== null` 的那個），等 `ytd-transcript-segment-renderer`（或 `transcript-segment-view-model`）數量穩定，存進 `window` 變數。
  - JavaScript 工具回傳值只顯示前 ~1000 字：把文字放進暫時的 `<article><pre>`（用 `textContent`，YouTube 的 Trusted Types 會擋 innerHTML），用「讀取頁面文字」工具讀，每次約 25,000 字，分段讀到結尾；讀完移除暫時元素。
  - 中文介面的轉錄稿每行多一段「3 分鐘」「8 秒」之類的文字，要去掉。
  - 自己開的分頁先靜音暫停，用完關掉。
- 都不行 → 請使用者在 YouTube 點「顯示轉錄稿」複製貼上。

逐字稿到手後，使用者若說要離開，馬上告訴他「好了，可以關」，然後在雲端繼續做。

### 2. 校正英文

- 依上下文修正自動字幕聽錯的專業詞（見「校正對照表」）
- 去掉 um、uh、[Music]；補大小寫（LFO、VCO、MIDI、人名、品牌）
- 只修聽錯的字，不改講者意思

### 3. 翻譯成中文

- 台灣白話、通順，不逐字硬翻
- **專業術語保留英文**；第一次出現用 `【】` 圈起來
- 一句約 15–35 個中文字；可合併兩三行原字幕，時間碼取第一行
- 口誤照實翻；不確定的詞保留英文
- 英文欄放這句中文對應的校正後原文

### 4. 分批寫進瀏覽器（預設做法）

字幕稿格式一行一句：
```
時間 | 中文 | English
0:00 | 大家好，歡迎來到我的【Diva】課程。 | Hey guys, welcome to my Diva course.
1:05:34 | 我們進到【VCF】區。 | Okay, so we now move on to the VCF section.
```

在一個 youtube.com 分頁先定義寫入函式（只要一次）：
```js
window.__W = (raw) => {
  const k = 'zhsub:<影片ID>';
  let arr = []; try { arr = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) {}
  const m = new Map(arr.map((c) => [c[0], c]));
  raw.trim().split('\n').forEach((l) => {
    const x = l.match(/^\s*(?:(\d+):)?(\d+):(\d+)\s*\|\s*(.*?)\s*(?:\|\s*(.*?)\s*)?$/);
    if (!x) return;
    const t = (+(x[1] || 0)) * 3600 + (+x[2]) * 60 + (+x[3]);
    m.set(t, x[5] ? [t, x[4], x[5]] : [t, x[4]]);
  });
  const out = [...m.values()].sort((a, b) => a[0] - b[0]);
  localStorage.setItem(k, JSON.stringify(out));
  return out.length + ' cues, last ' + out[out.length - 1][0];
};
```
然後每翻好一批（約 20–30 分鐘的內容），直接呼叫 ``__W(`<這批字幕稿>`)`` 寫入。使用者可以邊看邊等。字幕稿裡若有反引號或 `${` 要先跳脫。用任務清單追蹤批次進度。

全部寫完後補長字幕的重複項：
```js
const k = 'zhsub:<影片ID>';
const c = JSON.parse(localStorage.getItem(k)); const out = [];
c.forEach((x, i) => { out.push(x); const n = c[i + 1] ? c[i + 1][0] : x[0] + 20;
  for (let t = x[0] + 11; t < n - 1; t += 11) out.push([t, ...x.slice(1)]); });
localStorage.setItem(k, JSON.stringify(out)); out.length;
```

**有雲端同步 repo 時（首選）**：翻好的批次存成工作區文字檔，全部完成（或每完成一批）就合併成 `videos/<影片ID>.json`、更新 `updated`、commit 並 push。使用者正在看的話，也可以同時用 `__W` 寫入瀏覽器讓他立刻看到。

**備案（沒有 repo、瀏覽器也連不上時）**：把剩下的批次寫成工作區的文字檔，最後用 Python 合併（含已寫入的批次）、補重複項，輸出 `<影片ID>.zhsub.json`（`{"videoId", "title", "cues", "notes"}`，中文不要轉 \u 跳脫）。下次瀏覽器連得上時，**優先由 Claude 直接寫入**；使用者在等、Claude 又不能寫時，才請他從 Tampermonkey 選單匯入。

### 5. 筆記也一起送

如果同時用 `youtube-study-notes` 技能做筆記：有雲端 repo 就放進同一個 `videos/<影片ID>.json` 的 `notes` 欄位；沒有就直接寫進 `localStorage["zhnotes:<影片ID>"]`（可以分幾次 append）。同時存一份 `.md` 檔當備份。

### 6. 檢查（交付前必做）

開影片頁（靜音、暫停），檢查並還原播放位置：
- `zhsub:<ID>` 的句數、最後時間點接近片尾
- 抽查 3–4 個時間點（含一句長字幕的中段），`#zhsub-box` 有顯示、內容正確
- `#zhctl`、`#zhn-btn` 存在
- 關掉自己開的分頁，不留暫時元素

### 7. 收尾

一兩句告訴使用者：字幕範圍和實際句數、已經直接寫進瀏覽器（打開影片就有）、「字幕 ⚙」和「筆記」在哪。字幕存在這台電腦的這個瀏覽器裡，清除 YouTube 網站資料才會不見。

## 常見問題排除

| 症狀 | 原因 | 處理 |
|---|---|---|
| 完全沒字幕 | 這段時間還沒資料，或腳本沒裝 | 看「字幕 ⚙」的字幕範圍；步驟 0 檢查 |
| 字幕播到一半消失 | 沒補長字幕重複項 | 步驟 4 最後那段 |
| 找不到「字幕 ⚙」或「筆記」 | 裝的是舊版腳本，或兩個版本並存 | 刪掉舊腳本，只留完整版 |
| 換一台電腦就沒字幕 | 字幕只存在原本那台的瀏覽器 | 用雲端同步 repo；腳本會自動抓 |
| 字幕大小、位置一直跳回去 | 兩個控制面板腳本同時開著 | 只留完整版 |
| 全螢幕時上方還有瀏覽器工具列 | Mac Chrome「全螢幕模式下一律顯示工具列」 | 選單列「顯示」取消勾選或按 ⌘⇧F；側邊欄開著時先關掉 |

## 校正對照表（合成器／音樂製作影片常見自動字幕錯誤）

| 自動字幕 | 正確 |
|---|---|
| yuhi | u-he |
| minimo / mini mode | Minimoog |
| sink | sync |
| soul wave / sore / sow | saw wave / saw |
| d tune / d2 | detune |
| perfect fits | perfect fifths |
| lfo tool / alpha 1 / elephone / elevator | LFO 2 / LFO 1 / LFO |
| envelope too | envelope 2 |
| cuddle filter / cutff | cutoff / cutoff filter |
| sign / sew up / sort down | sine / saw up / saw down |
| base（低音情境） | bass |
| node | note |
| moth | morph |
| pulley | poly |
| eq8 | EQ Eight |
| nub | knob |
| burn pass | band pass |
| cascode | Cascade |
| where the source is | where the sauce is（＝精華所在） |
| Electron / Electrum | Elektron |
| Diggy / Ditact / digit attack | Digitakt |
| grit（錄音模式） | grid |
| wreck / rack（按鍵） | REC |
| funk / fun（按鍵） | FUNC |
| trick（Elektron） | trig |
| pram lock / param block / sand lock | param lock / sound lock |
| symbol（鼓） | cymbal |
| 30 seconds（解析度） | 32nds |
| scent track | send track |
| dah / doll | DAW |
| quit recording | grid recording |
| pair track | per track |

遇到新的固定錯誤，可以補進這張表。
