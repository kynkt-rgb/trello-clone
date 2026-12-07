# CLAUDE.md

このリポジトリで作業するときに **必ず守る** ルールです。例外はありません。

## やりとりの言葉

- ユーザーへの返事・説明・質問（選択肢を含む）・作業の途中の報告は、すべて**日本語**で書く
- コード中の名前（変数・関数・ファイル名など）やコマンドは、そのままでよい
- Issue・PR・コミットメッセージ・コメント・ドキュメントも、これまでどおり日本語で書く

## GitHub 運用ルール

### 1. 作業は必ず Issue から始める
- コードでもドキュメントでも設定でも、変更を始める前に必ず Issue を作る（対応する Issue がすでにあればそれを使う）
- Issue がない状態でブランチを切ったり、コミットしたりしない
- Issue のタイトルは日本語で、何をするかが分かるように書く。本文は「目的 / やること / 完了条件」（`.github/ISSUE_TEMPLATE/task.md` の形）

### 2. ブランチ名のルール
`<type>/<Issue番号>-<短い説明>` の形にする。説明は英小文字のケバブケース。

| type | 用途 |
|---|---|
| `feature` | 機能の追加 |
| `fix` | 不具合の修正 |
| `docs` | ドキュメントのみの変更 |
| `refactor` | 動きを変えないコードの整理 |
| `test` | テストの追加・修正 |
| `chore` | 設定・ツール・依存関係など |

例: `feature/12-get-board-api`、`fix/15-card-order-reset`、`docs/20-update-api-spec`

ブランチは必ず最新の `main` から切る。

### 3. main を直接変更しない
- `main` に直接コミット・push しない。変更は必ず作業ブランチ → PR で入れる
- force push（`--force` / `-f` / `--force-with-lease`）をしない
- `main` ブランチを削除しない
- GitHub 側でもルールセットで禁止している（PR 必須・force push 禁止・削除禁止、管理者も例外なし）

### 4. コミット
- コミットメッセージは日本語。1 行目に変更の要約、必要なら空行のあとに箇条書きで詳細
- 1 つのブランチには 1 つの Issue の変更だけを入れる

### 5. Pull Request
- 作業が終わったら必ず PR を作る。タイトルは日本語
- 本文の先頭に `Closes #<Issue番号>` を書き、Issue と紐付ける（`.github/pull_request_template.md` の形）
- **PR のマージはユーザーが行う。Claude はマージしない**

## 開発サーバーのポート

### 1. 決められたポートで起動する
| 動かすもの | ポート | 決めている場所 |
|---|---|---|
| PostgreSQL（Docker） | `.env` の `DB_PORT`（書いていなければ 5432） | `compose.yaml`・`backend/src/main/resources/application.yml` |
| バックエンド（Spring Boot） | 8080 | `application.yml` |
| フロントエンド（Vite） | 5173 | `frontend/vite.config.ts`（`strictPort: true`） |

- 別のポートにずらして起動しない（`--port` を変える、Vite に空いているポートを選ばせる、などはしない）。フロントエンドの proxy やブラウザの URL がずれるため
- 起動は `/dev-servers` スキル（`.claude/skills/dev-servers/SKILL.md`）の手順で行う

### 2. ポートが競合したら
起動する前に `lsof -nP -iTCP:<ポート> -sTCP:LISTEN` で、そのポートを使っているプロセスを調べる。
- **このプロジェクトのサーバー**（このリポジトリの Vite・`gradlew bootRun` の Java・`trello-clone` の DB コンテナ）なら、止めてから決められたポートで起動し直す
- **それ以外のアプリ**なら止めずに、何が使っているかをユーザーに伝えて、どうするか確認する
- PostgreSQL のポートを変えたいときは、ユーザーの了解を得てから `.env` の `DB_PORT` を変える（コードや設定ファイルのポートは変えない）

## 作業の流れ（コマンド例）

```sh
# 1. Issue を作る
gh issue create --title "ボード取得 API を追加する" --body "..."
#   → 番号を確認（例: #12）

# 2. 最新の main からブランチを切る
git switch main
git pull --ff-only
git switch -c feature/12-get-board-api

# 3. 変更してコミット
git add <ファイル>
git commit -m "ボード取得 API を追加"

# 4. push して PR を作る
git push -u origin feature/12-get-board-api
gh pr create --title "ボード取得 API を追加" --body "Closes #12 ..."
```
