package com.example.trello.board;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

import com.example.trello.list.ListService;
import com.example.trello.list.ReorderListsRequest;
import com.example.trello.list.ReorderListsResponse;

/**
 * ボード全体を扱う API（UC-01 ボードを見る、UC-11 リストを並べ替える）。
 */
@RestController
@RequestMapping("/api")
public class BoardController {

	private final BoardService boardService;

	private final ListService listService;

	public BoardController(BoardService boardService, ListService listService) {
		this.boardService = boardService;
		this.listService = listService;
	}

	@GetMapping("/board")
	public BoardResponse getBoard() {
		return boardService.getBoard();
	}

	/** リストを、送られた id の順（左から）に並べ直す（UC-11 リストを並べ替える）。並べ直したあとのすべてのリストを返す。 */
	@PutMapping("/board/list-order")
	public ReorderListsResponse reorderLists(@Valid @RequestBody ReorderListsRequest request) {
		return listService.reorder(request);
	}

}
