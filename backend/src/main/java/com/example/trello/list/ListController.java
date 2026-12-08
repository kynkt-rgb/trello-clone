package com.example.trello.list;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/**
 * リストを扱う API。
 */
@RestController
@RequestMapping("/api/lists")
public class ListController {

	private final ListService listService;

	public ListController(ListService listService) {
		this.listService = listService;
	}

	/** リストを一番右に新しく作る（UC-05 リストを追加する）。作ったリストを 201 Created で返す。 */
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ListResponse create(@Valid @RequestBody CreateListRequest request) {
		return listService.create(request);
	}

	/** リストの名前を書き換える（UC-06 リストの名前を変える）。変えたあとのリストを返す。 */
	@PatchMapping("/{id}")
	public ListResponse rename(@PathVariable Long id, @Valid @RequestBody UpdateListRequest request) {
		return listService.rename(id, request);
	}

	/** リストを中のカードごと消す（UC-07 リストを削除する）。消したら 204 No Content を返す（本文なし）。 */
	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		listService.delete(id);
	}

}
