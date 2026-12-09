# backend

Trello クローンのバックエンド（Spring Boot 4 / Java 25 / Gradle）です。
データは PostgreSQL 18 に保存します。PostgreSQL は Docker Compose で起動します。

## 必要なもの

- JDK 25（例: `brew install openjdk@25`）
- Docker（Docker Desktop など。起動しておく）

`JAVA_HOME` が JDK 25 を指していない場合は、先に設定します。

```sh
export JAVA_HOME=$(brew --prefix openjdk@25)/libexec/openjdk.jdk/Contents/Home
```

## データベースの準備（初回だけ）

リポジトリ直下で、接続情報のファイル `.env` を作ります。`.env` は Git に入りません。

```sh
cp .env.example .env
# .env を開いて POSTGRES_PASSWORD を自分で決めた値に変える
```

パソコンにほかの PostgreSQL（Homebrew など）が入っていて 5432 番ポートを使っている場合は、
`.env` の `DB_PORT` を `5433` などに変えます。Docker 側とバックエンド側の両方がこの値を使います。

## 起動

1. PostgreSQL を起動する（リポジトリ直下で）

   ```sh
   docker compose up -d
   ```

2. バックエンドを起動する

   ```sh
   cd backend
   ./gradlew bootRun
   ```

`http://localhost:8080` で起動します。動作確認:

```sh
curl http://localhost:8080/api/health
# {"status":"ok"}
```

起動すると、Flyway が `src/main/resources/db/migration/` の SQL ファイルのうち、まだ実行していないものを実行します。
初めて起動したときに `lists`・`cards` テーブルと、最初の3つのリスト（やること・作業中・完了）が作られます。

テーブルの中身は psql で見られます（リポジトリ直下で）。

```sh
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
# select * from lists order by position;
```

PostgreSQL を止めるときは `docker compose down` です。

## テストデータを入れる

API の動作確認用に、リストとカードのテストデータを入れられます（リポジトリ直下で）。
**開発用 DB にある今のリストとカードはすべて消えて、`backend/dev/seed-test-data.sql` の内容に置き換わります。**

```sh
docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 --single-transaction -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < backend/dev/seed-test-data.sql
```

このファイルは Flyway のマイグレーションではないので、サーバーを起動しても自動では入りません。

## API

| 操作 | メソッド・URL |
|---|---|
| 起動確認 | `GET /api/health` |
| ボードを読み込む（すべてのリストとカード） | `GET /api/board` |
| カードを追加する（リストの一番下に作る） | `POST /api/lists/{listId}/cards` |
| カードを編集する（タイトル・詳細・優先順位・期限を置き換える） | `PATCH /api/cards/{id}` |
| カードを移動する（別のリストや、同じリストの中の別の位置へ） | `PUT /api/cards/{id}/move` |
| カードを削除する（元には戻せない） | `DELETE /api/cards/{id}` |
| カードを並び替える（リストのカードを送った id の順に並べ直す） | `PUT /api/lists/{listId}/card-order` |
| リストを追加する（一番右に作る） | `POST /api/lists` |
| リストの名前を変える | `PATCH /api/lists/{id}` |
| リストを削除する（中のカードも一緒に消える。元には戻せない） | `DELETE /api/lists/{id}` |

返すデータの形は [docs/data.md](../docs/data.md) の「4. API」を参照してください。

```sh
curl http://localhost:8080/api/board
# {"lists":[{"id":1,"name":"やること","position":0},...],"cards":[{"id":1,"text":"買い物に行く","description":null,"listId":1,"position":0,"priority":"low","due":"2026-12-05"},...]}
```

- リストは `position` の小さい順（左から）に並びます。
- カードは `listId` ごとに、`position` の小さい順（上から）に並びます。
- 詳細・優先順位・期限を設定していないカードは、`description`・`priority`・`due` が `null` になります。

カードを追加する例（リスト 1 の一番下に作る）:

```sh
curl -i -X POST http://localhost:8080/api/lists/1/cards \
  -H 'Content-Type: application/json' \
  -d '{"text":"牛乳を買う","description":"低脂肪のもの","priority":"high","due":"2026-12-24"}'
# HTTP/1.1 201
# {"id":7,"text":"牛乳を買う","description":"低脂肪のもの","listId":1,"position":3,"priority":"high","due":"2026-12-24"}
```

`text`（タイトル）だけが必須です。`description`・`priority`・`due` は省略するか `null` にすると「設定なし」になります。
入力がおかしいときは 400、リストがないときは 404 で、`{"message":"..."}` の形で理由を返します。

カードを削除する例（カード 1 を消す）:

```sh
curl -i -X DELETE http://localhost:8080/api/cards/1
# HTTP/1.1 204
```

データベースから行ごと消すので、元には戻せません。同じリストの残りのカードは、上に詰めて並び直します（`position` を 0 から振り直す）。
カードがないときは 404 で、`{"message":"指定したカードが見つかりません"}` を返します。

カードを並び替える例（リスト 1 のカードを、id 2 → 1 → 3 の順にする）:

```sh
curl -i -X PUT http://localhost:8080/api/lists/1/card-order \
  -H 'Content-Type: application/json' \
  -d '{"cardIds":[2,1,3]}'
# HTTP/1.1 200
# {"cards":[{"id":2,...,"position":0},{"id":1,...,"position":1},{"id":3,...,"position":2}]}
```

`cardIds` には、そのリストのカードの id すべてを、過不足なく 1 回ずつ入れます。
足りない・多い・重複しているときは 400、リストがないときは 404 を返します。

リストを追加する例（一番右に作る）:

```sh
curl -i -X POST http://localhost:8080/api/lists \
  -H 'Content-Type: application/json' \
  -d '{"name":"あとで"}'
# HTTP/1.1 201
# {"id":4,"name":"あとで","position":3}
```

名前は前後の空白を取り除いて保存します。空・空白だけ・100 文字より長いときは 400 を返します。

リストの名前を変える例（リスト 2 を「進行中」にする）:

```sh
curl -i -X PATCH http://localhost:8080/api/lists/2 \
  -H 'Content-Type: application/json' \
  -d '{"name":"進行中"}'
# HTTP/1.1 200
# {"id":2,"name":"進行中","position":1}
```

名前のルールはリストの追加と同じです。リストがないときは 404 を返します。並び順と中のカードは変わりません。

リストを削除する例（リスト 4 を中のカードごと消す）:

```sh
curl -i -X DELETE http://localhost:8080/api/lists/4
# HTTP/1.1 204
```

データベースから行ごと消すので、元には戻せません。中のカードも一緒に消えます。残りのリストは左に詰めて並び直します。
リストがないときは 404 を返します。
`docker compose down -v` にするとデータ置き場（ボリューム）も消え、データが全部なくなります。

## テスト

```sh
./gradlew test
```

データベースを使うテストは、Testcontainers がテスト用の PostgreSQL を Docker で一時的に起動して使います。
そのため Docker が起動している必要があります（`docker compose up` は不要で、開発用のデータには触りません）。

## コードのチェック

```sh
./gradlew check          # 書き方のチェック（Spotless・Checkstyle）とテストをまとめて実行
./gradlew spotlessApply  # Spotless で直せるもの（import の並び・使っていない import・行末の空白など）を直す（ファイルを書き換える）
```

| ツール | 見るもの | 設定 |
|---|---|---|
| Spotless | import の並び（java → org → jakarta → com）、使っていない import、行末の空白、ファイルの最後の改行 | `build.gradle` の `spotless` |
| Checkstyle | Javadoc の位置、空の catch、`{}` のない if、文字列を `==` で比べている、など | `config/checkstyle/checkstyle.xml` |

どちらも 1 件でも見つかると `check` が失敗します。Pull Request では GitHub Actions（`.github/workflows/ci.yml`）でも同じチェックが動きます。
