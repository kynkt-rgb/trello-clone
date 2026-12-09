package com.example.trello.card;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;

import com.example.trello.common.MaxChars;
import com.example.trello.common.StrictBooleanDeserializer;

import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * {@code PATCH /api/cards/{id}} で送られてくるデータ。
 * 4 つの項目をすべて、送られた値に置き換える。text（タイトル）だけが必須で、ほかは省略するか null にすると「設定なし」になる。
 * 入力のルールはカードの追加（{@link CreateCardRequest}）と同じ。docs/data.md の「6. 入力のチェック」を参照。
 *
 * @param text タイトル。空・空白だけは不可。500 文字まで（前後の空白を取り除いたあとの文字の数）
 * @param description 詳細。2000 文字まで（前後の空白を取り除いたあとの文字の数）
 * @param priority 優先順位。"high"・"medium"・"low" のどれか（ほかの値は JSON を読む段階で 400 になる）
 * @param due 期限。"2026-12-10" の形の正しい日付（形がおかしいと JSON を読む段階で 400 になる）
 * @param repeat 毎日繰り返すか。true・false・null だけ（文字や数は JSON を読む段階で 400）。省略・null は false
 */
public record UpdateCardRequest(
		@NotBlank(message = "タイトルを入力してください") @MaxChars(value = 500,
				message = "タイトルは500文字以内で入力してください") String text,
		@MaxChars(value = 2000, message = "詳細は2000文字以内で入力してください") String description,
		Priority priority,
		LocalDate due, @JsonDeserialize(using = StrictBooleanDeserializer.class) Boolean repeat) {
}
