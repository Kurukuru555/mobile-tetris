# NEON TETRIS (Mobile Web App / PWA)

スマホブラウザおよびホーム画面追加（PWA）に対応したテトリスWebアプリです。
ビルド不要の静的ファイル構成（HTML / CSS / JS）なので、そのまま各種ホスティングサービスに公開してURLで配布できます。

## ファイル構成

- `index.html` — アプリ本体
- `style.css` — スマホ最適化スタイル
- `game.js` — ゲームロジック・タッチ操作・効果音
- `manifest.json` — PWAマニフェスト（ホーム画面アイコン・全画面表示設定）
- `sw.js` — Service Worker（オフライン動作・高速起動用キャッシュ）
- `icons/` — アプリアイコン（PNG / SVG）

## かんたん公開・配布方法

### 方法1: Netlify Drop（アカウント作成なし・最速）
1. https://app.netlify.com/drop を開く
2. この `mobile-tetris` フォルダをそのままドラッグ＆ドロップ
3. 発行された `https://〜.netlify.app` のURLをスマホや友だちに共有！

### 方法2: GitHub Pages（無料・ずっと公開）
1. GitHub で新しいリポジトリを作成し、このフォルダ内のファイルをアップロード（または `git push`）
2. リポジトリの **Settings → Pages** を開く
3. **Branch** に `main`、フォルダに `/ (root)` を選んで **Save**
4. 数分後に表示される `https://<ユーザー名>.github.io/<リポジトリ名>/` を共有！

### 方法3: Cloudflare Pages
1. Cloudflare ダッシュボード → **Workers & Pages → Create → Pages → Upload assets**
2. `mobile-tetris` フォルダをアップロードしてデプロイ

## スマホのホーム画面にアプリとして追加する方法

公開URLをスマホで開いたあと：
- **iPhone (Safari)**: 画面下の共有ボタン（□↑）→「ホーム画面に追加」
- **Android (Chrome)**: 右上メニュー（⋮）→「アプリをインストール」または「ホーム画面に追加」

ホーム画面から起動すると、ブラウザのURLバーが消えてネイティブアプリのように全画面＆オフラインで遊べます。
