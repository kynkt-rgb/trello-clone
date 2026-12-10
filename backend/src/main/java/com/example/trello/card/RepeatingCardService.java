package com.example.trello.card;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.list.BoardListRepository;

/**
 * 繰り返しのカードを、「完了」から「やること」へ戻す（UC-10 カードを繰り返す）。
 * ボードを読み込むとき（{@code GET /api/board}）に呼ぶ。何度呼んでも、戻す時期が来たカードを 1 回戻すだけ。
 */
@Service
public class RepeatingCardService {

	/** 繰り返しのカードを入れておくリストの名前 */
	static final String DONE_LIST_NAME = "完了";

	/** 繰り返しのカードを戻す先のリストの名前 */
	static final String TODO_LIST_NAME = "やること";

	private final BoardListRepository listRepository;

	private final CardRepository cardRepository;

	public RepeatingCardService(BoardListRepository listRepository, CardRepository cardRepository) {
		this.listRepository = listRepository;
		this.cardRepository = cardRepository;
	}

	/**
	 * 「完了」にある、戻す時期が来た繰り返しのカード（毎日なら「完了」に入った日の次の日以降、1日おきなら 2 日後以降。日本時間）を、
	 * 「やること」の一番上へ移す。何枚かあるときは「完了」での並び順のまま入れる。
	 * 2 つのリストの position を 0 から振り直し、移したカードの「今のリストに入った日時」を今にする。
	 *
	 * 名前が「完了」「やること」のリストがなければ何もしない（同じ名前が 2 つ以上なら、左のものを使う）。
	 * 戻すカードがなければ、ロックも書き換えもしない（ふだんの読み込みを遅くしない）。
	 * あるときは、カードの移動と同じく、先にカードの行、次にリストの行を id の順にロックしてから移す。
	 *
	 * @return 戻したカードの枚数
	 */
	@Transactional
	public int returnRepeatingCards() {
		var done = listRepository.findFirstByNameOrderByPositionAsc(DONE_LIST_NAME);
		var todo = listRepository.findFirstByNameOrderByPositionAsc(TODO_LIST_NAME);
		if (done.isEmpty() || todo.isEmpty()) {
			return 0;
		}
		Long doneListId = done.get().getId();
		Long todoListId = todo.get().getId();
		if (!cardRepository.existsRepeatingCardToReturn(doneListId)) {
			return 0;
		}

		List<Long> listIds = Stream.of(doneListId, todoListId).sorted().toList();
		cardRepository.findWithLockByListIdInOrderByIdAsc(listIds);
		for (Long listId : listIds) {
			listRepository.findWithLockById(listId);
		}

		// ロックを待っている間に、ほかの読み込みが先に戻しているかもしれないので、ロックしてから探し直す
		List<Long> returningIds = cardRepository.findRepeatingCardIdsToReturn(doneListId);
		if (returningIds.isEmpty()) {
			return 0;
		}
		Map<Long, Card> doneCards = cardRepository.findByListIdOrderByPositionAsc(doneListId)
			.stream()
			.collect(Collectors.toMap(Card::getId, Function.identity()));

		List<Card> todoCards = new ArrayList<>();
		returningIds.forEach(id -> todoCards.add(doneCards.remove(id)));
		todoCards.addAll(cardRepository.findByListIdOrderByPositionAsc(todoListId));
		renumber(todoCards, todoListId);
		renumber(cardRepository.findByListIdOrderByPositionAsc(doneListId)
			.stream()
			.filter(card -> doneCards.containsKey(card.getId()))
			.toList(), doneListId);

		cardRepository.touchListEnteredAt(returningIds);
		return returningIds.size();
	}

	/** カードを、並べた順に 0 から番号を振り直して、そのリストに入れる。 */
	private static void renumber(List<Card> cards, Long listId) {
		for (int i = 0; i < cards.size(); i++) {
			cards.get(i).placeAt(listId, i);
		}
	}

}
