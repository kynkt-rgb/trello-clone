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
| フロントエンド | React 19 | 画面の表示と操作（カードの追加・移動など） |
| バックエンド | Java 25 ＋ Spring Boot 4 | API を用意し、データのチェックや保存をする |
| データベース | PostgreSQL 18 | リストとカードのデータを保存する |

Next.js は今回は使いません。

## 2. バックエンド

| 技術 | バージョン | 役割 |
|---|---|---|
| Java（JDK） | 25（LTS） | プログラミング言語。LTS は長くサポートされる版のこと |
| Spring Boot | 4.2.0 | Web アプリを作るためのフレームワーク |
| Gradle | 9.9.3（Gradle Wrapper） | ビルド（コンパイル・テスト・起動）と、ライブラリの管理 |
| Spring Web MVC | 7.1.0 | API（`/api/lists` など）を作る |
| Spring Data JPA（Hibernate） | 4.2.0（Hibernate 7.4） | Java のクラスとデータベースの表をつなぎ、SQL を書く量を減らす |
| Bean Validation（Hibernate Validator） | 9.1 | 送られてきたデータのチェック（文字が空でないか、長すぎないか など） |
| Flyway | 12.11 | データベースの表の作成・変更を、SQL ファイルで順番に管理する |
| PostgreSQL JDBC ドライバー | 42.7 | Java から PostgreSQL につなぐ |
| JUnit ＋ Spring Boot Test | JUnit 6.1 | テスト |
| Testcontainers | 2.0 | テストのときだけ、Docker でテスト用の PostgreSQL を起動する |
| Spotless | 8.12（Gradle プラグイン） | 書き方のチェック（import の並び・使っていない import・行末の空白など） |
| Checkstyle | 14.5 | バグになりやすい書き方のチェック（Javadoc の位置・空の catch など）。ルールは `backend/config/checkstyle/checkstyle.xml` |

- Spring Boot と Gradle のバージョンは `backend/build.gradle`・`backend/gradle/wrapper/gradle-wrapper.properties` で決めています。
- Spring Web MVC から Testcontainers までは、Spring Boot 4.2.0 がまとめて決めるバージョンです（自分では書いていません）。Spring Boot を上げると一緒に変わります。
- Java は `build.gradle` の toolchain で 25 を指定しています。ふだん使う `java` コマンドが別のバージョンでも、Gradle は JDK 25 でビルドします。

## 3. フロントエンド

| 技術 | バージョン | 役割 |
|---|---|---|
| Node.js ＋ npm | 26.13 ＋ 11.20（開発で使っているもの） | Vite やテストを動かす。ライブラリの管理 |
| React | 19.3 | 画面を部品（コンポーネント）に分けて作るライブラリ |
| TypeScript | 6.0 | 型のついた JavaScript。書き間違いを実行前に見つけやすい |
| Vite | 8.4 | 開発用サーバーとビルド（公開用ファイルを作る）ツール |
| dnd-kit | @dnd-kit/core 6.3 | カードのドラッグ＆ドロップ（つかむ・落とす場所を決める・ポインターについて動く写しを出す） |
| fetch（ブラウザの標準機能） | ― | バックエンドの API を呼ぶ |
| CSS Modules | ―（Vite の標準機能） | 見た目。部品ごとに CSS ファイルを分け、名前がぶつからないようにする |
| ESLint ＋ Prettier | ESLint 10.16（typescript-eslint 8.74）＋ Prettier 3.10 | コードの書き方のチェックと整形。typescript-eslint は型の情報を使うルール（`recommendedTypeChecked`）も使う |
| Vitest ＋ React Testing Library | Vitest 5.1 ＋ React Testing Library 16.3 | テスト。ブラウザの代わりに jsdom 31 で画面を描画する |

- バージョンは `frontend/package.json` に書いてあり、実際に入る細かいバージョンは `frontend/package-lock.json` で固定しています。
- **dnd-kit は、安定版の `@dnd-kit/core`（6.x）を使います。** 新しい `@dnd-kit/react` はまだ 0.x（作りが変わる途中）なので使いません。
- **TypeScript は 7.0 ではなく 6.0 を使います。** Vite のひな型は TypeScript 7.0 と oxlint を使いますが、ESLint で TypeScript を扱う `typescript-eslint` が 6.0 までしか対応していないためです。`typescript-eslint` が 7.0 に対応したら上げます。

## 4. データベース

| 技術 | バージョン | 役割 |
|---|---|---|
| PostgreSQL | 18（Docker イメージ `postgres:18`） | データベース |
| Docker ＋ Docker Compose | 開発では Docker 29.9 ＋ Compose 5.6 を使用 | 自分のパソコンで PostgreSQL を1つのコマンドで起動する |

- `postgres:18` は 18 系の最新版を使うという意味です（2026-12-05 時点では 18.7）。

## 5. 開発中の動かし方

| 動かすもの | 場所 | コマンドの例 |
|---|---|---|
| PostgreSQL | `localhost:5432`（`.env` の `DB_PORT` で変えられる） | `docker compose up -d` |
| バックエンド | `localhost:8080` | `./gradlew bootRun` |
| フロントエンド | `localhost:5173` | `npm run dev` |

- フロントエンドから `/api/...` へのアクセスは、Vite の設定（proxy）でバックエンドへ転送します。こうすると、画面とサーバーの場所（ポート）が違っても、CORS の設定をしなくて済みます。
- ポートは決めたものだけを使います。ほかのアプリと重なったときの決まりは [CLAUDE.md](../CLAUDE.md) の「開発サーバーのポート」を参照してください。

## 6. フォルダの分け方

| フォルダ・ファイル | 中身 |
|---|---|
| `backend/` | Spring Boot のプロジェクト（Java のコード、Flyway の SQL ファイル） |
| `frontend/` | React のプロジェクト（Vite で作る） |
| `compose.yaml` | PostgreSQL を起動するための Docker Compose の設定 |
| `docs/` | 要件定義書・設計書などのドキュメント |
| `.github/workflows/ci.yml` | GitHub Actions の CI。Pull Request と `main` への push のときに、フロントエンドとバックエンドのチェック・テストを動かす |
| `mock/` | 画面モック |
| `infra/` | AWS のインフラを作る Terraform のコード（7 章） |
| `deploy/` | EC2 にアプリを載せるスクリプトと、Nginx・systemd の設定（7 章） |

## 7. AWS に載せるとき（本番の構成）

講座の練習として、AWS の東京リージョン（ap-northeast-1）に載せられます。
インフラは Terraform で作り（IaC）、アプリはスクリプトで置きます。手順は [infra/README.md](../infra/README.md) と [deploy/README.md](../deploy/README.md) を参照してください。

```mermaid
flowchart LR
    A["ブラウザ<br>（自分の PC の IP だけ）"] -- "80 番" --> N
    subgraph EC2["EC2（パブリックサブネット）"]
        N["Nginx"] -- "/" --> F["画面のファイル<br>（React をビルドしたもの）"]
        N -- "/api/" --> S["Spring Boot<br>（127.0.0.1:8080）"]
    end
    S -- "SQL（TLS）" --> D[("RDS PostgreSQL<br>（プライベートサブネット）")]
```

| 部分 | 使う技術 | バージョン | 役割 |
|---|---|---|---|
| IaC | Terraform ＋ AWS プロバイダ | 1.17.2（1.10 以上）＋ 6.75.0（6.x） | AWS のインフラをコードで作る。バージョンは `infra/versions.tf`・`infra/.terraform.lock.hcl` |
| サーバー | EC2 t3.micro ＋ Amazon Linux 2023 | ― | アプリを動かす。CPU 2 つ・メモリ 1GB（スワップ 2GB） |
| Java | Amazon Corretto | 25（作ったときは 25.0.5.1） | Spring Boot を動かす |
| Node.js | Node.js | 22.24.0 | EC2 に入れてある（今はビルドを手元でするので使っていない） |
| Web サーバー | Nginx | Amazon Linux 2023 の版（作ったときは 1.30.8） | 画面のファイルを返し、`/api/` を Spring Boot へ取り次ぐ（開発での Vite の proxy の代わり） |
| データベース | RDS for PostgreSQL db.t4g.micro | 18.7 | 開発での Docker の PostgreSQL の代わり。マイナーバージョンの自動更新は止めて、手元と同じ版にそろえる |
| パスワードの管理 | Secrets Manager ＋ IAM ロール | ― | RDS のパスワードを置く。EC2 は IAM ロールの権限で、起動のたびに読む |
| プロセスの管理 | systemd | ― | Spring Boot をずっと動かし、EC2 の起動時にも自動で起動する |
| チェックの道具 | ShellCheck | 0.12.0 | シェルスクリプトのチェック（`brew install shellcheck`） |

- アプリのコードは、開発と本番で同じです。本番の設定（RDS の接続先など）は、環境変数で `application.yml` の値を上書きして渡します
- バージョンは、作ったとき（2026-12-13）の値です。Java の細かい版と Nginx は、EC2 を作り直すと Amazon Linux の新しいものになります

※ バージョンは、それぞれの環境を作ったとき（2026-12-04〜05）の最新の安定版を確認して決めました。上げるときは、このドキュメントも一緒に直します。
