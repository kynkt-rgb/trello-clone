package com.example.trello.board;

import java.util.List;

import com.example.trello.card.CardResponse;
import com.example.trello.list.BoardList;

/**
 * {@code GET /api/board} が返すデータ。形は docs/data.md の「4. API」を参照。
 */
public record BoardResponse(List<ListItem> lists, List<CardResponse> cards) {

	public record ListItem(Long id, String name, int position) {

		static ListItem from(BoardList list) {
			return new ListItem(list.getId(), list.getName(), list.getPosition());
		}

	}

}
