# トレロクローン

タスクをカードで管理できるボードアプリ（トレロのようなもの）です。
講座の課題として、要件定義から実装までのアプリ開発の流れをひととおり経験するために作っています。

自分のパソコンの中（localhost）だけで動かし、ひとりで使う前提です（ログインや共有はありません）。
練習として、AWS（EC2・RDS）に載せて動かすこともできます（[AWS に載せる](#aws-に載せる任意)）。その場合も、ログインがないので、自分のパソコンの IP アドレスからだけ開けます。

## できること

| 状態 | 機能 |
|---|---|
| できている | ボードを見る（保存されたリストとカードを、優先順位・期限の印つきで表示する）、カードの追加・編集・移動（詳細ダイアログ・ドラッグ＆ドロップ）・削除（詳細ダイアログから確認して消す）・並び替え（リストの「⇅」から優先順位順・期限順）、リストの追加・名前変更・削除 |

画面はボード画面の1枚だけです。完成したときの見た目と操作は、[画面モック](mock/README.md)で試せます（`open mock/index.html`）。

## 全体の構成

```mermaid
flowchart LR
    A["ブラウザ<br>React（画面）<br>localhost:5173"] -- "API（JSON）<br>/api/..." --> B["サーバー<br>Spring Boot<br>localhost:8080"]
    B -- "SQL" --> C[("データベース<br>PostgreSQL<br>Docker")]
```

| 部分 | 技術 | フォルダ |
|---|---|---|
| フロントエンド | React 19 ＋ TypeScript 6.0 ＋ Vite 8 | [`frontend/`](frontend/) |
| バックエンド | Java 25 ＋ Spring Boot 4.2 ＋ Gradle 9 | [`backend/`](backend/) |
| データベース | PostgreSQL 18（Docker Compose で起動） | [`compose.yaml`](compose.yaml) |

ライブラリまで含めたバージョンの一覧は [技術スタック](docs/tech-stack.md) にあります。

## フォルダ

| フォルダ・ファイル | 中身 |
|---|---|
| [`frontend/`](frontend/) | 画面（React）のプロジェクト。説明は [frontend/README.md](frontend/README.md) |
| [`backend/`](backend/) | サーバー（Spring Boot）のプロジェクト。Flyway の SQL ファイルとテストデータもここ。説明は [backend/README.md](backend/README.md) |
| [`compose.yaml`](compose.yaml) | 開発用の PostgreSQL を Docker で起動する設定 |
| [`.env.example`](.env.example) | データベースの接続情報のひな型。コピーして `.env` を作る |
| [`infra/`](infra/) | AWS のインフラ（VPC・EC2・RDS など）を作る Terraform のコード。説明は [infra/README.md](infra/README.md) |
| [`deploy/`](deploy/) | EC2 にアプリを載せるスクリプトと設定（Nginx・systemd）。説明は [deploy/README.md](deploy/README.md) |
| [`docs/`](docs/) | 要件定義書・設計書 |
| [`mock/`](mock/) | 画面モック（HTML / CSS / JavaScript だけで作った、保存しない試作） |
| `index.html`・`style.css` | 最初に作った、見た目だけのボード。いまは使っていない |
| [`CLAUDE.md`](CLAUDE.md) | 開発のルール（GitHub の使い方・ポートの決まり） |
| [`.github/`](.github/) | Issue と Pull Request のテンプレート、CI（GitHub Actions）の設定 |

## 必要なもの

| もの | バージョン | 入れ方の例 |
|---|---|---|
| JDK | 25 | `brew install openjdk@25` |
| Node.js ＋ npm | Node.js 22（22.12 以上）・24・26 のどれか（開発では 26 を使用） | `brew install node` |
| Docker | Docker Desktop など | 起動しておく |

## 動かし方

PostgreSQL → バックエンド → フロントエンドの順に起動します。ターミナルを3つ使います。

### 1. 初回だけ：接続情報とライブラリの準備

```sh
cp .env.example .env
# .env を開いて POSTGRES_PASSWORD を自分で決めた値に変える
# パソコンでほかの PostgreSQL が 5432 番ポートを使っているときは、DB_PORT を 5433 などに変える

cd frontend
npm install
```

### 2. PostgreSQL を起動する（リポジトリ直下で）

```sh
docker compose up -d
```

### 3. バックエンドを起動する

```sh
cd backend
./gradlew bootRun
```

`curl http://localhost:8080/api/health` で `{"status":"ok"}` が返れば起動しています。
初めて起動したときに、テーブルと最初の3つのリスト（やること・作業中・完了）が作られます。

`JAVA_HOME` の設定など、詳しくは [backend/README.md](backend/README.md) を参照してください。

### 4. フロントエンドを起動する

```sh
cd frontend
npm run dev
```

ブラウザで http://localhost:5173 を開くと、ボード画面が表示されます。

### テストデータを入れる（任意）

カードが入った状態で画面を確かめたいときは、テストデータを入れられます（リポジトリ直下で）。
**データベースにある今のリストとカードはすべて消えて、テストデータに置き換わります。**

```sh
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 --single-transaction -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/dev/seed-test-data.sql
```

### 止める

- フロントエンド・バックエンド：それぞれのターミナルで `Ctrl + C`
- PostgreSQL：`docker compose down`（データは残ります。`-v` を付けるとデータも消えます）

### ポートについて

| 動かすもの | ポート |
|---|---|
| PostgreSQL | `.env` の `DB_PORT`（書いていなければ 5432） |
| バックエンド | 8080 |
| フロントエンド | 5173 |

フロントエンドは 5173 が使われていると、別のポートにずらさずにエラーで止まります。
画面から `/api/...` へのアクセスを、決まったポート（8080）のバックエンドへ転送しているためです。
ポートが重なったときの決まりは [CLAUDE.md](CLAUDE.md) の「開発サーバーのポート」を参照してください。

## AWS に載せる（任意）

講座の練習として、AWS の東京リージョンに載せられます。Terraform でインフラを作り、スクリプトでアプリを置きます。

```mermaid
flowchart LR
    A["自分の PC の<br>ブラウザ"] -- "80 番<br>（自分の IP だけ）" --> B["EC2<br>Nginx ＋ Spring Boot"]
    B -- "TLS" --> C[("RDS<br>PostgreSQL 18.7")]
```

```sh
cd infra && terraform init && terraform apply   # インフラを作る（1 回目は準備が必要）
cd .. && ./deploy/deploy.sh                      # アプリを置く
```

- 準備・構成・料金（24 時間動かすと月 約 $37）・片付けは [infra/README.md](infra/README.md)、デプロイのしかたと困ったときは [deploy/README.md](deploy/README.md) を見てください
- 使わないときは `cd infra && terraform destroy` で消してください（RDS のデータも消えます）

## テストとチェック

| 対象 | コマンド | 補足 |
|---|---|---|
| バックエンド | `cd backend && ./gradlew check` | 書き方のチェック（Spotless・Checkstyle）とテスト。Docker を起動しておく（テスト用の PostgreSQL を Testcontainers が一時的に作る） |
| フロントエンド | `cd frontend && npm test` | バックエンドは不要 |
| フロントエンドの書き方 | `cd frontend && npm run lint && npm run format:check && npm run typecheck` | ESLint・Prettier・TypeScript の型 |
| フロントエンドのビルド | `cd frontend && npm run build` | 型のチェックもする |
| インフラ（Terraform） | `terraform -chdir=infra fmt -check && terraform -chdir=infra validate` | 書き方と文法のチェック。先に `terraform -chdir=infra init` が必要 |
| シェルスクリプト | `shellcheck deploy/*.sh infra/user_data.sh` | ShellCheck（`brew install shellcheck`） |

Pull Request と `main` への push のときは、GitHub Actions（[`.github/workflows/ci.yml`](.github/workflows/ci.yml)）がフロントエンドとバックエンドのチェックとテストをすべて動かします（インフラとシェルスクリプトのチェックは、手元で動かします）。

## API

URL はすべて `/api` から始まります。

| 操作 | メソッド・URL | 状態 |
|---|---|---|
| 起動確認 | `GET /api/health` | できている |
| ボードを読み込む | `GET /api/board` | できている |
| カードを追加する | `POST /api/lists/{listId}/cards` | できている |
| カードを編集する | `PATCH /api/cards/{id}` | できている |
| カードを移動する | `PUT /api/cards/{id}/move` | できている |
| カードを削除する | `DELETE /api/cards/{id}` | できている |
| カードを並び替える | `PUT /api/lists/{listId}/card-order` | できている |
| リストを追加する | `POST /api/lists` | できている |
| リストの名前を変える | `PATCH /api/lists/{id}` | できている |
| リストを削除する | `DELETE /api/lists/{id}` | できている |

送るデータと返すデータの形は [データ設計の「4. API」](docs/data.md#4-api) を参照してください。

## ドキュメント

要件定義の入口は [要件定義書](docs/requirements.md) です。

| ドキュメント | 書いてあること |
|---|---|
| [要件定義書](docs/requirements.md) | 目的・対象ユーザー・概要・やらないこと |
| [機能一覧・ユースケース](docs/functions.md) | アプリでできること、使う人の操作とアプリの動き |
| [画面設計](docs/screens.md) | 画面のレイアウトと部品、画面の状態の移り変わり |
| [データ設計](docs/data.md) | ER 図、テーブル、API、データの書き換えルール、入力のチェック |
| [非機能要件](docs/non-functional.md) | 動作環境・性能・データの保存・セキュリティなど |
| [技術スタック](docs/tech-stack.md) | 使う技術とバージョン、フォルダの分け方 |
| [backend/README.md](backend/README.md) | バックエンドの起動・テスト・API |
| [frontend/README.md](frontend/README.md) | フロントエンドの起動・テスト・チェック |
| [mock/README.md](mock/README.md) | 画面モックの開き方と確認ポイント |
| [infra/README.md](infra/README.md) | AWS の構成・作るもの・料金・Terraform の使い方 |
| [deploy/README.md](deploy/README.md) | EC2 へのデプロイのしかた・EC2 の中の置き場所・困ったとき |

## 開発の進め方

[CLAUDE.md](CLAUDE.md) のルールで進めます。

1. 変更は必ず Issue から始める（`.github/ISSUE_TEMPLATE/task.md` の形）
2. 最新の `main` から `<type>/<Issue番号>-<短い説明>` のブランチを切る（例：`feature/14-board-view`）
3. コミットメッセージは日本語
4. Pull Request を作り、本文の先頭に `Closes #<Issue番号>` を書く
5. `main` には直接コミット・push しない（GitHub のルールセットでも禁止）
