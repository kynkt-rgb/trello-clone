package com.example.trello.card;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.common.BadRequestException;
import com.example.trello.common.NotFoundException;
import com.example.trello.list.BoardListRepository;

@Service
public class CardService {

	/** 並べ替えで送られた id が、リストのカードと合わないときのメッセージ。 */
	private static final String MISMATCH_MESSAGE = "並べるカードが、リストのカードと合っていません。ボードを読み込み直してください";

	private final BoardListRepository listRepository;

	private final CardRepository cardRepository;

	public CardService(BoardListRepository listRepository, CardRepository cardRepository) {
		this.listRepository = listRepository;
		this.cardRepository = cardRepository;
	}

	/**
	 * リストの一番下にカードを作って保存する（UC-02 カードを追加する）。
	 * position は、そのリストに今入っているカードの数にする（0 から数えるので一番下になる）。
	 * 同じリストへの追加が同時に来ても position がぶつからないよう、先にリストの行をロックしてから数える。
	 *
	 * @throws NotFoundException 指定した id のリストがないとき
	 */
	@Transactional
	public CardResponse create(Long listId, CreateCardRequest request) {
		listRepository.findWithLockById(listId)
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		int position = cardRepository.countByListId(listId);
		var card = new Card(listId, request.text().strip(), blankToNull(request.description()), position,
				request.priority(), request.due(), Boolean.TRUE.equals(request.repeat()));
		return CardResponse.from(cardRepository.save(card));
	}

	/**
	 * カードのタイトル・詳細・優先順位・期限・繰り返すかを、送られた値に置き換えて保存する（UC-08 カードを編集する）。
	 * 5 つの項目はすべて置き換える。text 以外で省略・null のものは「設定なし」（繰り返すかは false）になる。
	 * 入っているリストと並び順は変えない。
	 *
	 * @throws NotFoundException 指定した id のカードがないとき
	 */
	@Transactional
	public CardResponse update(Long id, UpdateCardRequest request) {
		Card card = cardRepository.findById(id)
			.orElseThrow(() -> new NotFoundException("指定したカードが見つかりません"));

		card.update(request.text().strip(), blankToNull(request.description()), request.priority(), request.due(),
				Boolean.TRUE.equals(request.repeat()));
		// すぐにデータベースへ書き込み、書き込めなかったときはここでエラーにする
		return CardResponse.from(cardRepository.saveAndFlush(card));
	}

	/**
	 * カードを、指定したリストの指定した位置へ移す（UC-04 カードを移動する）。
	 * 移動元と移動先のリストの position を 0 から振り直す（同じリストの中の入れ替えも同じやり方）。
	 *
	 * 同時に動かしても並び順が崩れないよう、先にカードの行、次に関わるリストの行を id の小さい順にロックする
	 * （いつも同じ順でロックするので、2 つの操作がお互いを待ち続けることはない）。
	 *
	 * @throws NotFoundException 指定した id のカードやリストがないとき
	 * @throws BadRequestException 位置が移動先のリストのカードの数より大きいとき
	 */
	@Transactional
	public MoveCardResponse move(Long id, MoveCardRequest request) {
		Card card = cardRepository.findWithLockById(id)
			.orElseThrow(() -> new NotFoundException("指定したカードが見つかりません"));
		Long fromListId = card.getListId();
		Long toListId = request.listId();

		for (Long listId : Stream.of(fromListId, toListId).distinct().sorted().toList()) {
			listRepository.findWithLockById(listId)
				.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));
		}

		// 移すカードを抜いた、移動先のリストのカード（上から順）。ここに差し込む
		List<Card> toCards = new ArrayList<>(cardRepository.findByListIdOrderByPositionAsc(toListId));
		toCards.removeIf(c -> c.getId().equals(card.getId()));
		int position = request.position();
		if (position > toCards.size()) {
			throw new BadRequestException("移動先の位置が正しくありません（0〜" + toCards.size() + " にしてください）");
		}
		toCards.add(position, card);
		renumber(toCards, toListId);

		if (!fromListId.equals(toListId)) {
			List<Card> fromCards = new ArrayList<>(cardRepository.findByListIdOrderByPositionAsc(fromListId));
			fromCards.removeIf(c -> c.getId().equals(card.getId()));
			renumber(fromCards, fromListId);
		}

		cardRepository.flush();
		if (!fromListId.equals(toListId)) {
			// 別のリストへ移したので、今のリストに入った日時を今にする（繰り返しのカードを戻すかの判断に使う）
			cardRepository.touchListEnteredAt(List.of(card.getId()));
		}
		List<CardResponse> cards = Stream.of(fromListId, toListId)
			.distinct()
			.sorted()
			.flatMap(listId -> cardRepository.findByListIdOrderByPositionAsc(listId).stream())
			.map(CardResponse::from)
			.toList();
		return new MoveCardResponse(cards);
	}

	/**
	 * カードをデータベースから消す（UC-03 カードを削除する）。物理削除なので元には戻せない。
	 * 消したカードがあったリストの、残りのカードの position を 0 から振り直す。
	 *
	 * 同時に操作しても並び順が崩れないよう、移動（move）と同じく、先にカードの行、次にそのリストの行をロックする
	 * （いつも同じ順でロックするので、2 つの操作がお互いを待ち続けることはない）。
	 *
	 * @throws NotFoundException 指定した id のカードがないとき
	 */
	@Transactional
	public void delete(Long id) {
		Card card = cardRepository.findWithLockById(id)
			.orElseThrow(() -> new NotFoundException("指定したカードが見つかりません"));
		Long listId = card.getListId();
		listRepository.findWithLockById(listId)
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		cardRepository.delete(card);
		cardRepository.flush();

		renumber(cardRepository.findByListIdOrderByPositionAsc(listId), listId);
		// すぐにデータベースへ書き込み、書き込めなかったときはここでエラーにする
		cardRepository.flush();
	}

	/**
	 * リストのカードを、送られた id の順に並べ直す（UC-09 カードを並び替える）。position を上から 0 から振り直す。
	 * 「優先順位順」「期限順」の並べ方は画面で計算し、ここでは送られた順に並べるだけにする。
	 *
	 * 送られた id が、そのリストのカードすべてを過不足なく 1 回ずつ含んでいるかを確かめてから保存する。
	 * 画面が古いまま（別の画面でカードを足した・消したなど）だと合わないので、そのときは 400 にして読み込み直してもらう。
	 *
	 * 同時に操作しても並び順が崩れないよう、移動・削除と同じく、先にカードの行、次にリストの行をロックする
	 * （いつも「カード → リスト」の順でロックするので、2 つの操作がお互いを待ち続けることはない）。
	 *
	 * @throws NotFoundException 指定した id のリストがないとき
	 * @throws BadRequestException 送られた id が、リストのカードと合わないとき
	 */
	@Transactional
	public ReorderCardsResponse reorder(Long listId, ReorderCardsRequest request) {
		if (!listRepository.existsById(listId)) {
			throw new NotFoundException("指定したリストが見つかりません");
		}
		List<Card> locked = cardRepository.findWithLockByListIdOrderByIdAsc(listId);
		listRepository.findWithLockById(listId)
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		// リストをロックしたので、もうカードは出入りしない。カードをロックしてからリストをロックするまでの間に
		// 出入りしていたら、ロックしていないカードを書き換えることになるので、並べ直さずに読み込み直してもらう
		List<Card> cards = cardRepository.findByListIdOrderByPositionAsc(listId);
		if (!ids(cards).equals(ids(locked))) {
			throw new BadRequestException(MISMATCH_MESSAGE);
		}

		List<Long> cardIds = request.cardIds();
		Set<Long> requested = new HashSet<>(cardIds);
		if (requested.size() != cardIds.size()) {
			throw new BadRequestException("同じカードが 2 回以上入っています");
		}
		if (!requested.equals(ids(cards))) {
			throw new BadRequestException(MISMATCH_MESSAGE);
		}

		Map<Long, Card> byId = new HashMap<>();
		cards.forEach(c -> byId.put(c.getId(), c));
		renumber(cardIds.stream().map(byId::get).toList(), listId);
		cardRepository.flush();

		return new ReorderCardsResponse(
				cardRepository.findByListIdOrderByPositionAsc(listId).stream().map(CardResponse::from).toList());
	}

	private static Set<Long> ids(List<Card> cards) {
		Set<Long> ids = new HashSet<>();
		cards.forEach(c -> ids.add(c.getId()));
		return ids;
	}

	/** カードを、並べた順に 0 から番号を振り直して、そのリストに入れる。 */
	private static void renumber(List<Card> cards, Long listId) {
		for (int i = 0; i < cards.size(); i++) {
			cards.get(i).placeAt(listId, i);
		}
	}

	/** 前後の空白を取り、何も残らなければ null（設定なし）にする。 */
	private static String blankToNull(String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		return value.strip();
	}

}
