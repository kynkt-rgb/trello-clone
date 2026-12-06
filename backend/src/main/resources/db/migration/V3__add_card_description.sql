-- カードに「詳細」を足す（docs/data.md の「2. テーブルの項目」を参照）。
-- 新規登録フォームで、タイトル（text）とは別に長めの説明を書けるようにする。設定していなければ NULL
ALTER TABLE cards ADD COLUMN description VARCHAR(2000);
