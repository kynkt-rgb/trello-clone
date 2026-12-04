-- 開発用のテストデータ。lists と cards の中身を全部消してから入れ直す。
-- Flyway のマイグレーションではないので、サーバーを起動しても自動では実行されない。
-- 入れ方は backend/README.md の「テストデータを入れる」を参照。
--
-- 注意: 開発用 DB にある今のリストとカードはすべて消える。
-- 途中で失敗したときに中途半端に消えないよう、psql の --single-transaction を付けて流す
-- （テストからも使うので、このファイルには BEGIN / COMMIT を書かない）。

-- id も 1 から振り直す
TRUNCATE cards, lists RESTART IDENTITY;

INSERT INTO lists (name, position) VALUES
    ('やること', 0),
    ('作業中',   1),
    ('完了',     2);

-- 並び順・優先順位・期限のパターン（NULL を含む）がそろうようにしている
INSERT INTO cards (list_id, text, position, priority, due) VALUES
    (1, '買い物に行く',         0, 'low',    '2026-12-05'),
    (1, 'レポートを書く',       1, 'high',   '2026-12-03'),
    (1, '部屋の掃除',           2, NULL,     NULL),
    (2, 'アプリを作る',         0, NULL,     NULL),
    (2, 'API の設計を見直す',   1, 'medium', '2026-12-10'),
    (3, '開発環境を用意する',   0, 'high',   '2026-12-01');
