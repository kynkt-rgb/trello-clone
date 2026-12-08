package com.example.trello.list;

import org.springframework.http.HttpStatus;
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

}
