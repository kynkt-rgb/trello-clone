# データ設計：トレロクローン

[要件定義書](requirements.md)に戻る

保存するデータは「リスト」と「カード」の2種類です。
データは PostgreSQL（データベース）の2つのテーブル（表）に保存し、画面（React）とはサーバー（Spring Boot）の API を通してやりとりします（全体の構成は[技術スタック](tech-stack.md)を参照）。

## 1. ER図

ER図は「どんなデータのまとまり（エンティティ）があって、それぞれがどうつながっているか」を表す図です。
ここでは、データベースのテーブルをそのまま表しています。

```mermaid
erDiagram
    lists ||--o{ cards : "入っている"

    lists {
        bigint id PK "リストを見分ける番号"
        varchar name "名前"
        integer position "並び順"
        timestamptz created_at "作った日時"
        timestamptz updated_at "最後に変えた日時"
    }

    cards {
        bigint id PK "カードを見分ける番号"
        bigint list_id FK "入っているリストの id"
        varchar text "文字（タイトル）"
        varchar description "詳細（なしは NULL）"
        integer position "リストの中での並び順"
        varchar priority "優先順位（なしは NULL）"
        date due "期限（なしは NULL）"
        varchar repeat "繰り返し（しないは NULL）"
        timestamptz list_entered_at "今のリストに入った日時"
        timestamptz created_at "作った日時"
        timestamptz updated_at "最後に変えた日時"
    }
```

**読み方**
- `lists ||--o{ cards` は「1つのリストに、カードが0枚以上入る」という意味です（1対多）。
  - `||` の側（リスト）は「ちょうど1つ」
  - `o{` の側（カード）は「0個以上」
- **PK**（主キー）：そのデータを1つに決めるための番号
- **FK**（外部キー）：別のテーブルの PK を指す項目。カードの `list_id` を見れば、どのリストに入っているかがわかる

## 2. テーブルの項目

**リスト（lists テーブル）**

| 列 | 型 | 決まり | 意味 | 例 |
|---|---|---|---|---|
| id | BIGINT | 主キー。データベースが自動で番号を振る | リストを見分ける番号 | `1` |
| name | VARCHAR(100) | 必須 | リストの名前 | `やること` |
| position | INTEGER | 必須 | 左から何番目か（0から数える） | `0` |
| created_at | TIMESTAMPTZ | 必須 | 作った日時 | `2026-12-03 10:00:00+09` |
| updated_at | TIMESTAMPTZ | 必須 | 最後に変えた日時 | `2026-12-03 10:05:00+09` |

**カード（cards テーブル）**

| 列 | 型 | 決まり | 意味 | 例 |
|---|---|---|---|---|
| id | BIGINT | 主キー。データベースが自動で番号を振る | カードを見分ける番号 | `1` |
| list_id | BIGINT | 必須。lists.id を指す外部キー。リストが消えたらカードも消える（ON DELETE CASCADE） | 入っているリストの id | `1` |
| text | VARCHAR(500) | 必須 | カードの文字（タイトル） | `買い物に行く` |
| description | VARCHAR(2000) | 設定していなければ NULL | 詳細（長めの説明） | `牛乳と卵も買う` |
| position | INTEGER | 必須 | リストの中で上から何番目か（0から数える） | `0` |
| priority | VARCHAR(10) | `high`・`medium`・`low` のどれか（CHECK 制約）。設定していなければ NULL | 優先順位（高・中・低） | `high` |
| due | DATE | 設定していなければ NULL | 期限 | `2026-12-10` |
| repeat | VARCHAR(20) | `daily`・`every_other_day` のどれか。繰り返さなければ NULL | 繰り返し（UC-10）。`daily`（毎日）なら「完了」に入れた次の日に、`every_other_day`（1日おき）なら 2 日後に「やること」へ戻す | `daily` |
| list_entered_at | TIMESTAMPTZ | 必須 | 今のリストに入った日時（作ったとき・別のリストへ移したときに、データベースの時計で入れる）。繰り返しのカードを戻すかどうかの判断に使う。API では返さない | `2026-12-09 21:00:00+09` |
| created_at | TIMESTAMPTZ | 必須 | 作った日時 | `2026-12-03 10:00:00+09` |
| updated_at | TIMESTAMPTZ | 必須 | 最後に変えた日時 | `2026-12-03 10:05:00+09` |

**補足**
- 並び順の列は `order` ではなく `position` という名前にしています。`ORDER` は SQL の予約語（`ORDER BY` などで使う決まった言葉）なので、列の名前に使うと書き間違いやエラーの元になるためです。
- カードを「リストの中の順番どおり」に取り出すことが多いので、`cards(list_id, position)` にインデックス（本の索引のように、探すのを速くする仕組み）を付けます。
- 列の名前は、データベースではスネークケース（`list_id`）、API の JSON ではキャメルケース（`listId`）で書きます。変換は Spring Boot 側で行います。

## 3. テーブルの作り方（Flyway）

テーブルは、Flyway という仕組みで SQL ファイルから作ります。サーバーを起動すると、まだ実行していない SQL ファイルが番号の順に自動で実行されます。

| ファイル（`backend/src/main/resources/db/migration/`） | 中身 |
|---|---|
| `V1__create_tables.sql` | `lists` と `cards` のテーブル、インデックスを作る |
| `V2__insert_default_lists.sql` | 最初の3つのリスト（「やること」「作業中」「完了」）を入れる |
| `V3__add_card_description.sql` | `cards` に `description`（詳細）の列を足す |
| `V4__add_card_repeat.sql` | `cards` に `repeat`（毎日繰り返すか）と `list_entered_at`（今のリストに入った日時）の列を足す。今あるカードの `list_entered_at` は `updated_at` にする |
| `V5__change_card_repeat_to_interval.sql` | `cards.repeat` を true・false から `daily`・`every_other_day`・NULL に変える（「1日おき」を足すため）。true だったカードは `daily`、false だったカードは NULL にする |

- 最初の3つのリストは、データベースを初めて作ったときに1回だけ入ります。リストを全部消しても、自動で作り直すことはありません。
- テーブルを変えたくなったときは、前のファイルを書き換えずに、`V3__...sql` のように新しいファイルを足します。

## 4. API

画面とサーバーは、API を通して JSON（データを文字で表す書き方）でやりとりします。URL はすべて `/api` から始まります。

| 操作 | ユースケース | メソッド・URL | 送るデータ | 返すデータ |
|---|---|---|---|---|
| ボードを読み込む | UC-01・UC-10 | `GET /api/board` | なし | すべてのリストとカード（下の例を参照）。返す前に、戻す時期が来た繰り返しのカードを「やること」へ戻す |
| カードを追加 | UC-02 | `POST /api/lists/{listId}/cards` | `{ "text": "...", "description": "...", "priority": "high", "due": "2026-12-10", "repeat": "daily" }`（`text` 以外は省略・null 可。`repeat` の省略・null は「繰り返さない」） | 作ったカード（201 Created） |
| カードを削除 | UC-03 | `DELETE /api/cards/{id}` | なし | なし（204 No Content） |
| カードを移動 | UC-04 | `PUT /api/cards/{id}/move` | `{ "listId": 2, "position": 0 }`（移動先のリストと、その中の位置。0 が一番上） | `{ "cards": [...] }`：移動元と移動先のリストのカード一覧（200 OK） |
| リストを追加 | UC-05 | `POST /api/lists` | `{ "name": "..." }` | 作ったリスト `{ "id": 4, "name": "...", "position": 3 }`（201 Created） |
| リスト名を変更 | UC-06 | `PATCH /api/lists/{id}` | `{ "name": "..." }` | 変えたあとのリスト `{ "id": 2, "name": "...", "position": 1 }`（200 OK） |
| リストを削除 | UC-07 | `DELETE /api/lists/{id}` | なし | なし（204 No Content） |
| カードを編集 | UC-08 | `PATCH /api/cards/{id}` | `{ "text": "...", "description": "...", "priority": "high", "due": "2026-12-10", "repeat": null }`（5 つとも置き換える。`text` 以外は省略・null で「設定なし」） | 変えたあとのカード（200 OK） |
| リストを並べ替え | UC-11 | `PUT /api/board/list-order` | `{ "listIds": [3, 1, 2] }`（並べ終わった順＝左からの id） | `{ "lists": [...] }`：すべてのリスト（左から順、200 OK） |
| カードを並び替え | UC-09 | `PUT /api/lists/{listId}/card-order` | `{ "cardIds": [3, 1, 2] }`（並べ終わった順の id） | `{ "cards": [...] }`：そのリストのカード一覧（上から順、200 OK） |

**`GET /api/board` が返すデータの例**

```json
{
  "lists": [
    { "id": 1, "name": "やること", "position": 0 },
    { "id": 2, "name": "作業中",   "position": 1 },
    { "id": 3, "name": "完了",     "position": 2 }
  ],
  "cards": [
    { "id": 1, "text": "買い物に行く",   "description": "牛乳と卵も買う", "listId": 1, "position": 0, "priority": "low",  "due": "2026-12-05", "repeat": null },
    { "id": 2, "text": "レポートを書く", "description": null,             "listId": 1, "position": 1, "priority": "high", "due": "2026-12-03", "repeat": null },
    { "id": 3, "text": "アプリを作る",   "description": null,             "listId": 2, "position": 0, "priority": null,   "due": null, "repeat": null }
  ]
}
```

**`POST /api/lists/{listId}/cards` の例**

```json
// 送るデータ（text 以外は省略できる）
{ "text": "牛乳を買う", "description": "低脂肪のもの", "priority": "high", "due": "2026-12-24", "repeat": null }

// 返すデータ（201 Created）
{ "id": 7, "text": "牛乳を買う", "description": "低脂肪のもの", "listId": 1, "position": 3, "priority": "high", "due": "2026-12-24", "repeat": null }
```

**`PATCH /api/cards/{id}` の例**

```json
// 送るデータ（5 つの項目をすべて置き換える。text 以外は省略・null で「設定なし」になる）
{ "text": "レポートを仕上げる", "description": "図を 2 枚入れる", "priority": "low", "due": null, "repeat": null }

// 返すデータ（200 OK）
{ "id": 2, "text": "レポートを仕上げる", "description": "図を 2 枚入れる", "listId": 1, "position": 1, "priority": "low", "due": null, "repeat": null }
```

- 送らなかった項目は「そのまま」ではなく「設定なし」になります。画面はいつも 5 つの項目をすべて送ります（`repeat` を送らなかったときは「繰り返さない」（null）になります）。
- 入っているリストと並び順は変わりません（変えるときは「カードを移動」の API を使います）。

**`PUT /api/cards/{id}/move` の例**

```json
// 送るデータ：カード 2「レポートを書く」を、リスト 2「作業中」の上から 2 番目（position 1）へ
{ "listId": 2, "position": 1 }

// 返すデータ（200 OK）：移動元と移動先のリストのカードすべて（リストの id の順、リストの中は上から順）
{
  "cards": [
    { "id": 1, "text": "買い物に行く",       "description": null, "listId": 1, "position": 0, "priority": "low",    "due": "2026-12-05", "repeat": null },
    { "id": 3, "text": "部屋の掃除",         "description": null, "listId": 1, "position": 1, "priority": null,     "due": null, "repeat": null },
    { "id": 4, "text": "アプリを作る",       "description": null, "listId": 2, "position": 0, "priority": null,     "due": null, "repeat": null },
    { "id": 2, "text": "レポートを書く",     "description": null, "listId": 2, "position": 1, "priority": "high",   "due": "2026-12-03", "repeat": null },
    { "id": 5, "text": "API の設計を見直す", "description": null, "listId": 2, "position": 2, "priority": "medium", "due": "2026-12-10", "repeat": null }
  ]
}
```

- `position` は、移すカードを抜いたあとの並びで数えます。一番下に入れるときは、移動先のリストのカードの数（移すカードを除く）を送ります。
- 同じリストの中の入れ替えなら、返すのはそのリストのカードだけです。
- 画面は、返ってきたリストのカードを丸ごと置き換えます。

**並び替えについて**
- 「優先順位順」「期限順」の並べ方（[機能一覧の UC-09](functions.md)）は画面側で計算し、並べ終わった順の id だけをサーバーに送ります。
- サーバーは、送られてきた id が「そのリストのカードすべてを、過不足なく1回ずつ」含んでいるかを確かめてから保存します。合わないとき（画面が古いままで、別の画面でカードを足した・消したなど）は 400 を返すので、ボードを読み込み直します。
- 返すデータは「カードを移動」と同じ `{ "cards": [...] }` の形で、そのリストのカードだけが入ります。画面は、そのリストのカードを丸ごと置き換えます。

**エラーのとき**

| 状態 | ステータスコード | 例 |
|---|---|---|
| 送られたデータがおかしい | 400 Bad Request | 名前が空、文字が長すぎる、priority が決まった値でない |
| 指定した id のリストやカードがない | 404 Not Found | すでに消したカードを編集しようとした |
| 使えないメソッドで呼んだ | 405 Method Not Allowed | `PUT /api/board` |
| 送るデータが JSON でない | 415 Unsupported Media Type | `Content-Type` が `application/json` でない |
| サーバーの中で問題が起きた | 500 Internal Server Error | データベースにつながらない |

エラーのときは、次の形の JSON を返します。

```json
{ "message": "リストの名前を入力してください" }
```

存在しない URL（404）や、サーバーの中の問題（500）も同じ形で返します。500 のときは、原因の中身はサーバーのログにだけ出し、画面には「サーバーで問題が起きました。しばらくしてからもう一度お試しください」とだけ返します。

## 5. データを書き換えるときのルール

サーバーは、1回の操作で変わるデータを**1つのトランザクション**（「全部成功」か「全部取り消し」のどちらかにする仕組み）の中で書き換えます。途中で失敗しても、並び順が中途半端に崩れることはありません。

| 操作 | API | データベースの変わり方 |
|---|---|---|
| カードを追加 | `POST /api/lists/{listId}/cards` | `cards` に1行足す。`position` はそのリストのカードの数（一番下になる）。同じリストへの追加が同時に来ても `position` がぶつからないよう、先にそのリストの行をロックしてから数える。`description`・`priority`・`due` は送られた値（なければ NULL）、`repeat` は送られた値（なければ NULL）。`list_entered_at` は今の日時 |
| カードを削除 | `DELETE /api/cards/{id}` | `cards` から行ごと消し（物理削除。元には戻せない）、同じリストの残りのカードの `position` を 0 から振り直す。同時に操作しても並び順が崩れないよう、移動と同じく先にカードの行、次にそのリストの行をロックする。`updated_at` は位置が変わったカードだけ変える |
| カードを移動 | `PUT /api/cards/{id}/move` | `list_id` を移動先のリストの id に変え、指定した `position` に入れる。移動元と移動先のリストの `position` を 0 から振り直す（同じリストの中の入れ替えも同じやり方）。同時に動かしても並び順が崩れないよう、先にカードの行、次に移動元と移動先のリストの行を id の小さい順にロックする。`updated_at` は位置が変わったカードだけ変える。別のリストへ移したカードは `list_entered_at` を今の日時にする |
| カードを編集 | `PATCH /api/cards/{id}` | そのカードの `text`・`description`・`priority`・`due`・`repeat` を、送られた値に置き換える（省略したものは NULL になる）。`list_id` と `position` は変えない |
| カードを並び替え | `PUT /api/lists/{listId}/card-order` | 送られた id の順に、そのリストのカードの `position` を 0 から振り直す。同時に操作しても並び順が崩れないよう、移動・削除と同じく先にそのリストのカードの行（id の小さい順）、次にリストの行をロックする。`updated_at` は位置が変わったカードだけ変える |
| リストを追加 | `POST /api/lists` | `lists` に1行足す。`position` はリストの数（一番右になる）。同時に追加されても `position` がぶつからないよう、先に `lists` テーブルをロックしてから数える（カードの操作が使う行のロックとはぶつからないモード）。名前は前後の空白を取り除いて保存する |
| リスト名を変更 | `PATCH /api/lists/{id}` | そのリストの `name` を書き換える（前後の空白は取り除く）。`position` と中のカードは変えない |
| リストを削除 | `DELETE /api/lists/{id}` | `lists` から行ごと消す（物理削除。元には戻せない）。中のカードは ON DELETE CASCADE で一緒に消える。残りのリストの `position` を 0 から振り直す（`updated_at` は位置が変わったリストだけ変える）。同時に操作しても待ち続けたり並び順が崩れたりしないよう、先にそのリストのカードの行、次に `lists` テーブル（リストの追加と順番待ち）、最後にすべてのリストの行を id の順にロックする。その間にカードが出入りしていたら、消さずに 400 を返す（もう一度試してもらう） |
| リストを並べ替え | `PUT /api/board/list-order` | 送られた id の順に、すべてのリストの `position` を 0 から振り直す（`updated_at` は位置が変わったリストだけ変える）。送られた id が、すべてのリストを過不足なく1回ずつ含んでいなければ 400。同時に操作しても並び順が崩れないよう、リストの削除と同じく先に `lists` テーブル（リストの追加と順番待ち）、次にすべてのリストの行を id の順にロックする |
| 繰り返しのカードを戻す | `GET /api/board` | 名前が「完了」のリスト（同じ名前が 2 つ以上なら左のもの）にある、`repeat` が `daily` で `list_entered_at` の日付の次の日以降、または `every_other_day` で `list_entered_at` の日付の 2 日後以降（どちらも日本時間）のカードを、名前が「やること」のリストの一番上へ移す（「完了」での並び順のまま）。両方のリストの `position` を 0 から振り直し、移したカードの `list_entered_at` を今の日時にする。戻すカードがないときは何も書き換えない（ロックもしない）。あるときは、移動と同じく先に両方のリストのカードの行（id の順）、次に 2 つのリストの行を id の順にロックしてから移す。どちらかのリストがないときは何もしない |

どの操作でも、変えた行の `updated_at` を今の日時にします。`created_at`・`updated_at` は、どちらもデータベースの時計で入れます（同じ操作の中で変えた行は同じ日時になります）。

## 6. 入力のチェック

おかしなデータが保存されないように、画面とサーバーの両方でチェックします。
画面のチェックは使いやすさのため、サーバーのチェック（Bean Validation）は API を直接呼ばれたときにも守るためです。

| 項目 | ルール |
|---|---|
| リストの名前 | 空、または空白だけは不可。1〜100文字（前後の空白を取り除いたあとの文字の数）。前後の空白は取り除いて保存する |
| カードの文字（タイトル） | 空、または空白だけは不可。1〜500文字（前後の空白を取り除いたあとの文字の数）。前後の空白は取り除いて保存する |
| カードの詳細 | 2000文字まで（前後の空白を取り除いたあとの文字の数）。空、または空白だけなら NULL（設定なし）にする |
| priority | `"high"`・`"medium"`・`"low"`・`null` のどれか |
| due | `"年-月-日"`（例：`"2026-12-10"`）の形の正しい日付、または `null` |
| repeat | `"daily"`・`"every_other_day"`・`null` のどれか（省略・`null` は繰り返さない）。それ以外（`true`・`"weekly"`・`1` など）は不可 |
| 移動先の position | 0 以上、移動先のリストのカードの数（移すカードを除く）以下 |
| リストの並べ替えの listIds | 必須。すべてのリストの id を、過不足なく1回ずつ（重複・ないリストは不可） |
| 並び替えの cardIds | 必須。そのリストのカードの id すべてを、過不足なく1回ずつ（重複・別のリストのカード・ないカードは不可） |

「文字の数」は、絵文字なども1文字として数えます（データベースの `VARCHAR(n)` と同じ数え方）。長すぎるときは、画面とサーバーのどちらも「タイトルは500文字以内で入力してください」「詳細は2000文字以内で入力してください」「リストの名前は100文字以内で入力してください」と返します。

## 7. id を持たせる理由

- リストとカードの両方に **id** を持たせています。
  同じ名前のリストやカードがあっても区別できるようにするためです。
- id はデータベースが自動で振る数字です。同じ番号がかぶることはありません。
- カードの「どのリストに入っているか」も、名前ではなく id（`list_id`）で表します。
  こうすると、リストの名前を変えてもカードとのつながりが切れません。
