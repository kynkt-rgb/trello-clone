package com.example.trello.card;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * {@code PUT /api/cards/{id}/move} で送られてくるデータ。入力のルールは docs/data.md の「6. 入力のチェック」を参照。
 *
 * @param listId 移動先のリストの id
 * @param position 移動先のリストの中の位置（0 が一番上）。0 以上、移動先のリストのカードの数（移すカードを除く）以下
 */
public record MoveCardRequest(@NotNull(message = "移動先のリストを指定してください") Long listId,
		@NotNull(message = "移動先の位置を指定してください") @Min(value = 0,
				message = "移動先の位置は 0 以上にしてください") Integer position) {
}
