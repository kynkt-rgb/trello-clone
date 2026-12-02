# 技術スタック：トレロクローン

[要件定義書](requirements.md)に戻る

## 1. 全体の構成

画面（フロントエンド）と、データを扱うサーバー（バックエンド）を分けて作ります。
画面はサーバーに「データをちょうだい」「このカードを保存して」とお願いし（API）、サーバーがデータベースに読み書きします。

```mermaid
flowchart LR
    A["ブラウザ<br>React（画面）"] -- "API（JSON）" --> B["サーバー<br>Spring Boot"]
    B -- "SQL" --> C[("データベース<br>PostgreSQL")]
```

| 部分 | 使う技術 | 役割 |
|---|---|---|
| フロントエンド | React | 画面の表示と操作（カードの追加・移動など） |
| バックエンド | Java ＋ Spring Boot | API を用意し、データのチェックや保存をする |
| データベース | PostgreSQL | リストとカードのデータを保存する |

Next.js は今回は使いません。

## 2. バックエンド

| 技術 | 役割 |
|---|---|
| Java 25（LTS） | プログラミング言語。LTS は長くサポートされる版のこと |
| Spring Boot 4 | Web アプリを作るためのフレームワーク |
| Gradle | ビルド（コンパイル・テスト・起動）と、ライブラリの管理 |
| Spring Web | API（`/api/lists` など）を作る |
| Spring Data JPA | Java のクラスとデータベースの表をつなぎ、SQL を書く量を減らす |
| Bean Validation | 送られてきたデータのチェック（文字が空でないか、長すぎないか など） |
| Flyway | データベースの表の作成・変更を、SQL ファイルで順番に管理する |
| JUnit 5 ＋ Spring Boot Test | テスト |

## 3. フロントエンド

| 技術 | 役割 |
|---|---|
| React | 画面を部品（コンポーネント）に分けて作るライブラリ |
| TypeScript | 型のついた JavaScript。書き間違いを実行前に見つけやすい |
| Vite | 開発用サーバーとビルド（公開用ファイルを作る）ツール |
| dnd-kit | カードやリストのドラッグ＆ドロップ |
| fetch（ブラウザの標準機能） | バックエンドの API を呼ぶ |
| CSS Modules | 見た目。部品ごとに CSS ファイルを分け、名前がぶつからないようにする |
| ESLint ＋ Prettier | コードの書き方のチェックと整形 |
| Vitest ＋ React Testing Library | テスト |

## 4. データベース

| 技術 | 役割 |
|---|---|
| PostgreSQL 18 | データベース |
| Docker Compose | 自分のパソコンで PostgreSQL を1つのコマンドで起動する |

## 5. 開発中の動かし方

| 動かすもの | 場所 | コマンドの例 |
|---|---|---|
| PostgreSQL | `localhost:5432` | `docker compose up -d` |
| バックエンド | `localhost:8080` | `./gradlew bootRun` |
| フロントエンド | `localhost:5173` | `npm run dev` |

- フロントエンドから `/api/...` へのアクセスは、Vite の設定（proxy）でバックエンドへ転送します。こうすると、画面とサーバーの場所（ポート）が違っても、CORS の設定をしなくて済みます。

## 6. フォルダの分け方

| フォルダ・ファイル | 中身 |
|---|---|
| `backend/` | Spring Boot のプロジェクト（Java のコード、Flyway の SQL ファイル） |
| `frontend/` | React のプロジェクト（Vite で作る） |
| `compose.yaml` | PostgreSQL を起動するための Docker Compose の設定 |
| `docs/` | 要件定義書・設計書などのドキュメント |
| `mock/` | 画面モック |

※ バージョンは、実装を始めるときに最新の安定版を確認して決めます。
