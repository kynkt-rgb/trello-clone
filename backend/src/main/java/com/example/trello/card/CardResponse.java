package com.example.trello.card;

import java.time.LocalDate;

/**
 * API が返すカード1枚分のデータ。{@code GET /api/board} と {@code POST /api/lists/{listId}/cards} で同じ形を使う。
 * 形は docs/data.md の「4. API」を参照。
 */
public record CardResponse(Long id, String text, String description, Long listId, int position, Priority priority,
		LocalDate due, Repeat repeat) {

	public static CardResponse from(Card card) {
		return new CardResponse(card.getId(), card.getText(), card.getDescription(), card.getListId(),
				card.getPosition(), card.getPriority(), card.getDue(), card.getRepeat());
	}

}
