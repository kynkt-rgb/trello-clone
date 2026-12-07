package com.example.trello.card;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.common.NotFoundException;
import com.example.trello.list.BoardListRepository;

@Service
public class CardService {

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
				request.priority(), request.due());
		return CardResponse.from(cardRepository.save(card));
	}

	/**
	 * カードのタイトル・詳細・優先順位・期限を、送られた値に置き換えて保存する（UC-08 カードを編集する）。
	 * 4 つの項目はすべて置き換える。text 以外で省略・null のものは「設定なし」になる。
	 * 入っているリストと並び順は変えない。
	 *
	 * @throws NotFoundException 指定した id のカードがないとき
	 */
	@Transactional
	public CardResponse update(Long id, UpdateCardRequest request) {
		Card card = cardRepository.findById(id)
			.orElseThrow(() -> new NotFoundException("指定したカードが見つかりません"));

		card.update(request.text().strip(), blankToNull(request.description()), request.priority(), request.due());
		// すぐにデータベースへ書き込み、書き込めなかったときはここでエラーにする
		return CardResponse.from(cardRepository.saveAndFlush(card));
	}

	/** 前後の空白を取り、何も残らなければ null（設定なし）にする。 */
	private static String blankToNull(String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		return value.strip();
	}

}
