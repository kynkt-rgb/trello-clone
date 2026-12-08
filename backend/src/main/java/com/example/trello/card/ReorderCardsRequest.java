package com.example.trello.card;

import java.util.List;

import jakarta.validation.constraints.NotNull;

/**
 * {@code PUT /api/lists/{listId}/card-order} で送られてくるデータ。入力のルールは docs/data.md の「6. 入力のチェック」を参照。
 *
 * @param cardIds 並べ終わった順（上から）のカードの id。そのリストのカードすべてを、過不足なく 1 回ずつ入れる
 */
public record ReorderCardsRequest(
		@NotNull(message = "並べる順のカードの id を指定してください") List<@NotNull(message = "カードの id が正しくありません") Long> cardIds) {
}
