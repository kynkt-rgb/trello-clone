package com.example.trello.list;

import jakarta.validation.constraints.NotBlank;

import com.example.trello.common.MaxChars;

/**
 * {@code PATCH /api/lists/{id}} で送られてくるデータ。入力のルールは docs/data.md の「6. 入力のチェック」を参照。
 *
 * @param name 新しいリストの名前。空・空白だけは不可。100 文字まで（前後の空白を取り除いたあとで数える）
 */
public record UpdateListRequest(@NotBlank(message = "リストの名前を入力してください") @MaxChars(value = 100,
		message = "リストの名前は100文字以内で入力してください") String name) {
}
