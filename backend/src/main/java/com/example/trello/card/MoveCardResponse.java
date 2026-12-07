package com.example.trello.card;

import java.util.List;

/**
 * {@code PUT /api/cards/{id}/move} が返すデータ。
 * 移動元と移動先のリストに入っているカードすべて（リストの id の順、リストの中は上から順）。同じリストの中の入れ替えなら、そのリストの分だけ。
 * 画面は、この 2 つのリストのカードを丸ごと置き換えればよい。
 */
public record MoveCardResponse(List<CardResponse> cards) {
}
