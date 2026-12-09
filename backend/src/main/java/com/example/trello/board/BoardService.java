package com.example.trello.board;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.card.CardRepository;
import com.example.trello.card.CardResponse;
import com.example.trello.card.RepeatingCardService;
import com.example.trello.list.BoardListRepository;

@Service
public class BoardService {

	private final BoardListRepository listRepository;

	private final CardRepository cardRepository;

	private final RepeatingCardService repeatingCardService;

	public BoardService(BoardListRepository listRepository, CardRepository cardRepository,
			RepeatingCardService repeatingCardService) {
		this.listRepository = listRepository;
		this.cardRepository = cardRepository;
		this.repeatingCardService = repeatingCardService;
	}

	/**
	 * ボード全体（すべてのリストとカード）を読み込む。
	 * 先に、戻す時期が来た繰り返しのカードを「やること」へ戻す（UC-10）。
	 * 戻したあとのリストとカードを同じ時点のデータで返すため、1つのトランザクションの中で行う。
	 */
	@Transactional
	public BoardResponse getBoard() {
		repeatingCardService.returnRepeatingCards();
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
