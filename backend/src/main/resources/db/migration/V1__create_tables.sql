-- リストとカードのテーブルを作る（docs/data.md の「2. テーブルの項目」を参照）

CREATE TABLE lists (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    position   INTEGER      NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE cards (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- リストが消えたら、中のカードも一緒に消す
    list_id    BIGINT       NOT NULL REFERENCES lists (id) ON DELETE CASCADE,
    text       VARCHAR(500) NOT NULL,
    position   INTEGER      NOT NULL,
    -- 優先順位。設定していなければ NULL
    priority   VARCHAR(10)  CHECK (priority IN ('high', 'medium', 'low')),
    -- 期限。設定していなければ NULL
    due        DATE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- リストの中のカードを並び順で取り出すことが多いのでインデックスを付ける
CREATE INDEX idx_cards_list_id_position ON cards (list_id, position);
