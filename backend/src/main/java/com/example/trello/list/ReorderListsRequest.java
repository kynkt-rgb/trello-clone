package com.example.trello.list;

import java.util.List;

import jakarta.validation.constraints.NotNull;

/**
 * {@code PUT /api/board/list-order} で送られてくるデータ。入力のルールは docs/data.md の「6. 入力のチェック」を参照。
 *
 * @param listIds 並べ終わった順（左から）のリストの id。すべてのリストを、過不足なく 1 回ずつ入れる
 */
public record ReorderListsRequest(
		@NotNull(message = "並べる順のリストの id を指定してください") List<@NotNull(message = "リストの id が正しくありません") Long> listIds) {
}
