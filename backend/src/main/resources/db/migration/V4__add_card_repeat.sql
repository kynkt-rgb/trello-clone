-- カードを毎日繰り返せるようにする（docs/functions.md の UC-10、docs/data.md の「2. テーブルの項目」を参照）。
-- repeat：毎日繰り返すか。true なら、「完了」に入れた次の日に「やること」へ戻す
-- list_entered_at：今のリストに入った日時。戻すかどうか（「完了」に入ったのが今日より前か）の判断に使う
ALTER TABLE cards
    ADD COLUMN repeat          BOOLEAN     NOT NULL DEFAULT false,
    ADD COLUMN list_entered_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 今あるカードは、いつ今のリストに入ったか分からないので、最後に変えた日時を使う
UPDATE cards SET list_entered_at = updated_at;
