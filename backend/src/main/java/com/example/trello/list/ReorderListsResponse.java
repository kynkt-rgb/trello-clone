package com.example.trello.list;

import java.util.List;

/**
 * {@code PUT /api/board/list-order} が返すデータ。並べ直したあとのすべてのリスト（左から順）。
 * 画面は、リストを丸ごと置き換えればよい。
 */
public record ReorderListsResponse(List<ListResponse> lists) {
}
