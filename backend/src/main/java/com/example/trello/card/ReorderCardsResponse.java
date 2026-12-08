package com.example.trello.card;

import java.util.List;

/**
 * {@code PUT /api/lists/{listId}/card-order} が返すデータ。並べ直したリストのカードすべて（上から順）。
 * 画面は、このリストのカードを丸ごと置き換えればよい。
 */
public record ReorderCardsResponse(List<CardResponse> cards) {
}
