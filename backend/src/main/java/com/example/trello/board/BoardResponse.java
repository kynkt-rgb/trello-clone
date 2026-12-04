package com.example.trello.board;

import java.time.LocalDate;
import java.util.List;

import com.example.trello.card.Card;
import com.example.trello.list.BoardList;

/**
 * {@code GET /api/board} が返すデータ。形は docs/data.md の「4. API」を参照。
 */
public record BoardResponse(List<ListItem> lists, List<CardItem> cards) {

	public record ListItem(Long id, String name, int position) {

		static ListItem from(BoardList list) {
			return new ListItem(list.getId(), list.getName(), list.getPosition());
		}

	}

	public record CardItem(Long id, String text, Long listId, int position, String priority, LocalDate due) {

		static CardItem from(Card card) {
			return new CardItem(card.getId(), card.getText(), card.getListId(), card.getPosition(),
					card.getPriority(), card.getDue());
		}

	}

}
