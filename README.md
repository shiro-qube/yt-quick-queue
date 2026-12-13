# yt-quick-queue

[English](#english) | [日本語](#日本語)

---

## English

**yt-quick-queue** is a lightweight, zero-permission Chrome Extension that lets you quickly add YouTube videos to your **Queue** or **Watch Later** playlist using simple modifier + right-click shortcuts—without cluttering YouTube's UI with extra buttons.

### Features

- **Zero UI Clutter:** Keeps YouTube's clean layout intact by triggering actions via keyboard modifiers + right-click.
- **Toast Feedback:** Displays a non-intrusive toast notification near your cursor upon completion.
- **Multi-language Support:**
  - Works regardless of your YouTube display language (detects actions via internal endpoints, SVG icon paths, and 15+ language keywords).
  - Extension UI and toast notifications automatically adapt to your browser locale (`en` / `ja`, defaulting to `en`).
- **Privacy First:** Requires **no** Google account login, **no** YouTube Data API keys, and **zero** browser permissions in `manifest.json`.

### Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl` + `Right-click` | Add to **Queue** |
| `Shift` + `Right-click` | Add to **Queue** |
| `Alt` + `Right-click` | Save to **Watch Later** |

> **Note on `Shift` + `Right-click`:**
> Chromium-based browsers enforce a built-in security behavior where `Shift + Right-click` forces the native browser context menu to open even when a page calls `preventDefault()`. The video will still be added to your queue in the background, or you can use `Ctrl + Right-click` to avoid opening the context menu.

### Installation (Load Unpacked)

1. Get the extension files using **either** method:
   - **Download ZIP:** Click the green **`<> Code`** button near the top of this repository page, select **`Download ZIP`**, and extract the downloaded archive.
   - **Clone via Git:**
   ```bash
   git clone https://github.com/shiro-qube/yt-quick-queue.git
   ```
2. Open Chrome (or any Chromium-based browser like Edge, Brave, Arc) and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `yt-quick-queue` folder.
5. Reload any open YouTube tabs (`F5`) and try right-clicking on a video thumbnail or title with a modifier key!

### Project Structure

```text
yt-quick-queue/
├── README.md
├── LICENSE
├── manifest.json
├── content.js
├── styles.css
└── _locales/
    ├── en/
    │   └── messages.json
    └── ja/
        └── messages.json
```

### Contributing

Issues and Pull Requests are welcome!
- **Adding a new toast language:** Create a new folder under `_locales/<locale_code>/` (e.g., `ko`, `es`, `zh_CN`, `fr`, `de`) with a translated `messages.json` based on `_locales/en/messages.json`. No changes to `content.js` are required.
- **DOM / Selector fixes:** If YouTube updates its layout and breaks detection on a specific page, please open an issue with the page URL type (Home, Search, Watch sidebar, etc.).

### License

[MIT License](LICENSE)

---

## 日本語

**yt-quick-queue** は、YouTubeの画面レイアウトを一切変えることなく、修飾キー＋右クリックだけで動画を **「キューに追加」** または **「後で見る」** へ素早く追加できる軽量なChrome拡張機能です。

### 特徴

- **画面の見た目を崩さない設計:** サムネイル上に独自ボタンを追加せず、既存のUIを活かしたまま操作できます。
- **スマートなトースト通知:** 操作完了時にカーソル付近へ小さな通知を表示します。
- **多言語対応:**
  - YouTube側の表示言語が何語であっても動作します。
  - トースト通知や拡張機能の説明文はChromeの言語設定に応じて自動で切り替わります（現在 `日本語` / `英語` に対応、その他の言語環境では英語で表示）。
- **高い安全性・プライバシー保護:** YouTube Data APIやGoogleアカウント連携は不要で、`manifest.json` でも一切の権限（`permissions`）を要求しません。

### ショートカット一覧

| 操作 | 機能 |
| :--- | :--- |
| `Ctrl` + `右クリック` | **キューに追加** |
| `Shift` + `右クリック` | **キューに追加** |
| `Alt` + `右クリック` | **「後で見る」に保存** |

> **`Shift` + `右クリック` の仕様について:**
> Chromium系ブラウザには「Webページ側が右クリックを無効化していても、`Shift + 右クリック` のときだけはブラウザ標準のコンテキストメニューを強制的に開く」という仕様があります。そのため、環境によってはメニューが開きますが、裏側でキューへの追加自体は正常に実行されます。メニューを出したくない場合は `Ctrl + 右クリック` をご使用ください。

### インストール方法

1. 以下の**どちらか**の方法で拡張機能のファイルを入手します。
   - **ZIPでダウンロード:** このページ上部にある緑色の **`<> Code`** ボタンをクリックし、**`Download ZIP`** を選択してダウンロード後、ZIPファイルを解凍します。
   - **Gitでクローン:**
   ```bash
   git clone https://github.com/shiro-qube/yt-quick-queue.git
   ```
2. Chrome（またはEdge・Brave等のChromium系ブラウザ）で `chrome://extensions/` を開きます。
3. 右上の **「デベロッパー モード」** をオンにします。
4. 左上の **「パッケージ化されていない拡張機能を読み込む」** をクリックし、`yt-quick-queue` フォルダを選択します。
5. すでに開いているYouTubeのタブがある場合は再読み込み（`F5`）してからお試しください。

### ディレクトリ構造

```text
yt-quick-queue/
├── README.md
├── LICENSE
├── manifest.json
├── content.js
├── styles.css
└── _locales/
    ├── en/
    │   └── messages.json
    └── ja/
        └── messages.json
```

### コントリビュート（貢献）

バグ報告・改善提案・Pull Requestを歓迎します！
- **通知言語の追加:** `_locales/en/messages.json` を参考に、`_locales/<言語コード>/messages.json` を追加するだけで新しい言語に対応できます（`content.js` の編集は不要です）。
- **YouTubeのUI変更への追従:** 特定の画面（ホーム・検索結果・関連動画など）で動作しなくなった場合は、該当画面の種類を添えてIssueでお知らせください。

### ライセンス

[MIT License](LICENSE)
