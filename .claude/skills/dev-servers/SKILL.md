---
name: dev-servers
description: このリポジトリの開発サーバー（PostgreSQL・バックエンド・フロントエンド）を、決められたポートで起動・再起動する。ポートが競合していたら、このプロジェクトのサーバーなら止めて起動し直し、ほかのアプリならユーザーに確認する。「サーバーを起動して」「画面を見たい」「ポートが使われている」「5174 で起動した」などのときに使う。
---

# 開発サーバーを決められたポートで起動する

CLAUDE.md の「開発サーバーのポート」のルールを実行する手順です。
**別のポートにずらして起動してはいけません。** フロントエンドの proxy（`/api` → 8080）やブラウザの URL がずれるためです。

## ポート

| 動かすもの | ポート |
|---|---|
| PostgreSQL（Docker） | リポジトリ直下の `.env` の `DB_PORT`（書いていなければ 5432） |
| バックエンド（Spring Boot） | 8080 |
| フロントエンド（Vite） | 5173 |

DB のポートは `.env` から読む:

```sh
grep '^DB_PORT=' .env   # 何も出なければ 5432
```

## 手順

リポジトリ直下で、DB → バックエンド → フロントエンドの順に進める。
すでに目的のサーバーが決められたポートで正しく動いていれば、そのサーバーは起動し直さなくてよい（手順 3 の確認だけする）。

### 1. ポートを使っているプロセスを調べる

```sh
lsof -nP -iTCP:8080 -sTCP:LISTEN
lsof -nP -iTCP:5173 -sTCP:LISTEN
lsof -nP -iTCP:<DB_PORT> -sTCP:LISTEN
```

何か出たら、それが **このプロジェクトのサーバーかどうか** を確かめる:

```sh
ps -o pid=,command= -p <PID>          # 何のコマンドか
lsof -a -p <PID> -d cwd -Fn | tail -1  # どのフォルダで動いているか（先頭の n を除いたもの）
docker compose ps                      # このプロジェクトの DB コンテナが動いているか
```

| ポート | このプロジェクトのサーバーと判断できるもの |
|---|---|
| 5173 | `node` で、フォルダが `<リポジトリ>/frontend`（`vite` を動かしている） |
| 8080 | `java` で、コマンドやフォルダに `<リポジトリ>/backend` が含まれる（`gradlew bootRun` で起動したもの） |
| DB_PORT | `docker compose ps` に `db` サービスが出ていて、その公開ポートが DB_PORT（Docker Desktop のプロセスが待ち受けている） |

### 2. 競合していたら

- **このプロジェクトのサーバー** → 止めてから起動し直す
  - Vite・バックエンド: `kill <PID>`。止まったことを `lsof` で確かめる（数秒待っても残るときだけ、ユーザーに伝えてから `kill -9`）
  - DB: `docker compose down`（`-v` は付けない。付けるとデータが消える）
- **それ以外のアプリ**（Homebrew の PostgreSQL、別のプロジェクトのサーバーなど） → **止めない**。
  何が（コマンド・PID・フォルダ）そのポートを使っているかをユーザーに伝え、どうするか確認する。
  - DB だけは、ユーザーの了解を得て `.env` の `DB_PORT` を空いているポート（5433 など）に変える方法もある。
    コードや `compose.yaml`・`application.yml`・`vite.config.ts` のポートは変えない

### 3. 起動して確かめる

**DB**

```sh
docker compose up -d --wait
```

**バックエンド**（長く動き続けるので、バックグラウンドで実行する）

```sh
cd backend && ./gradlew bootRun
```

起動を待って確認:

```sh
curl -s http://localhost:8080/api/health   # {"status":"ok"}
```

**フロントエンド**（バックグラウンドで実行する）

```sh
cd frontend && npm run dev
```

`vite.config.ts` に `strictPort: true` があるので、5173 が使われていると別のポートにはならずエラーで止まる。そのときは手順 1 に戻る。

- `Error: Port 5173 is already in use` … 5173 を何かが使っている。手順 1 で何かを調べる
- `Error: Found another Vite dev process for this project at http://localhost:5173/ (PID ...)` … このプロジェクトの Vite がすでに動いている。そのまま使うか、`kill <PID>` で止めて起動し直す（`--bypass-lock` は使わない）

起動を待って確認（proxy も通ることを確かめる）:

```sh
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:5173/   # 200
curl -s http://localhost:5173/api/health                          # {"status":"ok"}
```

`/api/health` が JSON ではなく HTML（`<!doctype html>`）を返すときは、Vite が `vite.config.ts` なしで動いている（ブランチを切り替えたときに起こる）。
このプロジェクトの Vite なので、止めて起動し直す。

### 4. 伝える

どのサーバーをどのポートで起動したか、止めたプロセスがあればそれも、ユーザーに伝える。
