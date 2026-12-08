package com.example.trello.list;

/**
 * リスト 1 つ分の、API が返すデータ。形は docs/data.md の「4. API」を参照。
 */
public record ListResponse(Long id, String name, int position) {

	public static ListResponse from(BoardList list) {
		return new ListResponse(list.getId(), list.getName(), list.getPosition());
	}

}
