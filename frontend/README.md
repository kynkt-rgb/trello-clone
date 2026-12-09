# frontend

Trello クローンのフロントエンド（React / TypeScript / Vite）です。
データはバックエンド（`backend/`）の API から読み書きします。

## 必要なもの

- Node.js 22（22.12 以上）・24・26 のどれか（例: `brew install node`）。Vite と Vitest が動くバージョン
- バックエンドが起動していること（起動のしかたは [backend/README.md](../backend/README.md)）

## 準備（初回だけ）

```sh
cd frontend
npm install
```

## 起動

先に PostgreSQL とバックエンドを起動しておきます。そのうえで:

```sh
cd frontend
npm run dev
```

`http://localhost:5173` をブラウザで開きます。

- 画面から `/api/...` へのアクセスは、Vite の proxy（`vite.config.ts`）で `http://localhost:8080` のバックエンドへ転送します。
  そのため、CORS の設定はいりません。
- バックエンドが止まっていると、`/api/...` は 502 などのエラーになります。

動作確認（バックエンドを起動した状態で）:

```sh
curl http://localhost:5173/api/health
# {"status":"ok"}
```

## テスト

```sh
npm test            # 1 回だけ実行
npm run test:watch  # ファイルを変えるたびに実行
```

Vitest と React Testing Library を使います。ブラウザの代わりに jsdom で画面を描画するので、バックエンドは不要です。

## コードのチェックと整形

```sh
npm run lint          # ESLint で書き方をチェック
npm run typecheck     # TypeScript の型をチェック
npm run format        # Prettier で整形（ファイルを書き換える）
npm run format:check  # 整形が必要なファイルがないかだけ確認
```

ESLint は、typescript-eslint の型の情報を使うルール（`recommendedTypeChecked`）も使います。
await し忘れた Promise や、`async` の関数をそのまま `onClick` などに渡しているところを見つけます
（待たなくてよいときは `onClick={() => void handleDelete()}` のように `void` を付けます）。
Pull Request では GitHub Actions（`.github/workflows/ci.yml`）でも、lint・整形・型・テスト・ビルドが動きます。

## 公開用のファイルを作る

```sh
npm run build
```

型のチェック（`tsc`）をしてから、`dist/` に公開用のファイルを作ります。

## 補足

- TypeScript は 6.0 系を使います。7.0 系は ESLint 用の `typescript-eslint` がまだ対応していないためです。
