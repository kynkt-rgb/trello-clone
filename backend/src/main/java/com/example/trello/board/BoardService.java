package com.example.trello.board;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.card.CardRepository;
import com.example.trello.card.CardResponse;
import com.example.trello.list.BoardListRepository;

@Service
public class BoardService {

	private final BoardListRepository listRepository;

	private final CardRepository cardRepository;

	public BoardService(BoardListRepository listRepository, CardRepository cardRepository) {
		this.listRepository = listRepository;
		this.cardRepository = cardRepository;
	}

	/**
	 * ボード全体（すべてのリストとカード）を読み込む。
	 * リストとカードを同じ時点のデータで返すため、1つの読み取り専用トランザクションの中で取り出す。
	 */
	@Transactional(readOnly = true)
	public BoardResponse getBoard() {
		var lists = listRepository.findAllByOrderByPositionAsc()
			.stream()
			.map(BoardResponse.ListItem::from)
			.toList();
		var cards = cardRepository.findAllByOrderByListIdAscPositionAsc()
			.stream()
			.map(CardResponse::from)
			.toList();
		return new BoardResponse(lists, cards);
	}

}
