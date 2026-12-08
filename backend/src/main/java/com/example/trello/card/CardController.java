package com.example.trello.card;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/**
 * カードを扱う API。
 */
@RestController
@RequestMapping("/api")
public class CardController {

	private final CardService cardService;

	public CardController(CardService cardService) {
		this.cardService = cardService;
	}

	/** カードを新しく作る（UC-02 カードを追加する）。作ったカードを 201 Created で返す。 */
	@PostMapping("/lists/{listId}/cards")
	@ResponseStatus(HttpStatus.CREATED)
	public CardResponse create(@PathVariable Long listId, @Valid @RequestBody CreateCardRequest request) {
		return cardService.create(listId, request);
	}

	/** カードのタイトル・詳細・優先順位・期限を書き換える（UC-08 カードを編集する）。変えたあとのカードを返す。 */
	@PatchMapping("/cards/{id}")
	public CardResponse update(@PathVariable Long id, @Valid @RequestBody UpdateCardRequest request) {
		return cardService.update(id, request);
	}

	/** カードを別のリストや、同じリストの中の別の位置へ移す（UC-04 カードを移動する）。移動元と移動先のリストのカードを返す。 */
	@PutMapping("/cards/{id}/move")
	public MoveCardResponse move(@PathVariable Long id, @Valid @RequestBody MoveCardRequest request) {
		return cardService.move(id, request);
	}

	/** リストのカードを、送られた id の順に並べ直す（UC-09 カードを並び替える）。並べ直したリストのカードを返す。 */
	@PutMapping("/lists/{listId}/card-order")
	public ReorderCardsResponse reorder(@PathVariable Long listId, @Valid @RequestBody ReorderCardsRequest request) {
		return cardService.reorder(listId, request);
	}

	/** カードを消す（UC-03 カードを削除する）。消したら 204 No Content を返す（本文なし）。 */
	@DeleteMapping("/cards/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		cardService.delete(id);
	}

}
