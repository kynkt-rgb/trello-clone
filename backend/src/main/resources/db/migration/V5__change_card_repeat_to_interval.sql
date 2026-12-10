-- 繰り返しに「1日おき」を足す（docs/functions.md の UC-10、docs/data.md の「2. テーブルの項目」を参照）。
-- repeat を true・false から、'daily'（毎日）・'every_other_day'（1日おき）・NULL（繰り返さない）に変える。
-- 今「繰り返す」がオン（true）のカードは 'daily'、オフ（false）のカードは NULL にする
ALTER TABLE cards ALTER COLUMN repeat DROP DEFAULT;
ALTER TABLE cards ALTER COLUMN repeat DROP NOT NULL;
ALTER TABLE cards
    ALTER COLUMN repeat TYPE VARCHAR(20) USING CASE WHEN repeat THEN 'daily' END;
ALTER TABLE cards
    ADD CONSTRAINT cards_repeat_check CHECK (repeat IN ('daily', 'every_other_day'));
