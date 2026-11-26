# yt-zhsub

讓我更方便體會學習的樂趣：YouTube 英文教學影片的中英雙語學習字幕＋學習筆記。

- `videos/<影片ID>.json`：每支影片的字幕（`cues`）和學習筆記（`notes`）
- `scripts/YouTube中文學習字幕-完整版.user.js`：Tampermonkey 腳本。打開 YouTube 影片時會自動從這裡抓字幕和筆記，雲端有更新就自動同步。
