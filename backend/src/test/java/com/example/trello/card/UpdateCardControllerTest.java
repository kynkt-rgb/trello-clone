package com.example.trello.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.TestcontainersConfiguration;

/**
 * {@code PATCH /api/cards/{id}} が、カードを書き換えてデータベースに保存し、設計どおりの形で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）のカード 2 は「レポートを書く」（リスト 1・position 1・high・2026-12-03）。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class UpdateCardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void updatesAllFieldsAndKeepsListAndPosition() throws Exception {
		// 最後に変えた日時が新しくなることを確かめるため、先に昔の日時にしておく
		jdbc.update("UPDATE cards SET updated_at = '2000-01-01 00:00:00+00' WHERE id = 2");

		patchCard(2, """
				{ "text": "  レポートを仕上げる  ", "description": "図を 2 枚入れる", "priority": "low", "due": "2026-12-24" }
				""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.id").value(2))
			.andExpect(jsonPath("$.text").value("レポートを仕上げる"))
			.andExpect(jsonPath("$.description").value("図を 2 枚入れる"))
			.andExpect(jsonPath("$.listId").value(1))
			.andExpect(jsonPath("$.position").value(1))
			.andExpect(jsonPath("$.priority").value("low"))
			.andExpect(jsonPath("$.due").value("2026-12-24"));

		Map<String, Object> row = jdbc.queryForMap("""
				SELECT list_id, text, description, position, priority, due::text AS due,
				       updated_at > '2000-01-01 00:00:00+00' AS updated
				FROM cards WHERE id = 2""");
		assertThat(row).containsEntry("list_id", 1L)
			.containsEntry("text", "レポートを仕上げる")
			.containsEntry("description", "図を 2 枚入れる")
			.containsEntry("position", 1)
			.containsEntry("priority", "low")
			.containsEntry("due", "2026-12-24")
			.containsEntry("updated", true);
	}

	@Test
	void clearsFieldsSentAsNullOrBlank() throws Exception {
		jdbc.update("UPDATE cards SET description = '消す予定の詳細' WHERE id = 2");

		// 空白だけの詳細・null の優先順位と期限は「設定なし」にする
		patchCard(2, """
				{ "text": "レポートを書く", "description": "   ", "priority": null, "due": null }
				""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.description").value(nullValue()))
			.andExpect(jsonPath("$.priority").value(nullValue()))
			.andExpect(jsonPath("$.due").value(nullValue()));

		Map<String, Object> row = jdbc.queryForMap("SELECT description, priority, due FROM cards WHERE id = 2");
		assertThat(row).containsEntry("description", null)
			.containsEntry("priority", null)
			.containsEntry("due", null);
	}

	@Test
	void omittedFieldsBecomeUnset() throws Exception {
		// text 以外を省略したら、null と同じく「設定なし」になる（すべての項目を置き換える）
		patchCard(2, """
				{ "text": "レポートを書く" }
				""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.priority").value(nullValue()))
			.andExpect(jsonPath("$.due").value(nullValue()));
	}

	@Test
	void updatesRepeatAndTurnsItOffWhenOmitted() throws Exception {
		patchCard(2, """
				{ "text": "レポートを書く", "repeat": "every_other_day" }
				""").andExpect(status().isOk()).andExpect(jsonPath("$.repeat").value("every_other_day"));
		assertThat(jdbc.queryForObject("SELECT repeat FROM cards WHERE id = 2", String.class))
			.isEqualTo("every_other_day");

		// 送らなかったら、ほかの項目と同じく「設定なし」（繰り返さない）になる
		patchCard(2, """
				{ "text": "レポートを書く" }
				""").andExpect(status().isOk()).andExpect(jsonPath("$.repeat").value(nullValue()));
		assertThat(jdbc.queryForObject("SELECT repeat FROM cards WHERE id = 2", String.class)).isNull();
	}

	@Test
	void doesNotChangeOtherCards() throws Exception {
		patchCard(2, """
				{ "text": "変えたカード" }
				""").andExpect(status().isOk());

		assertThat(jdbc.queryForList("SELECT text FROM cards WHERE list_id = 1 ORDER BY position", String.class))
			.containsExactly("買い物に行く", "変えたカード", "部屋の掃除");
	}

	@Test
	void rejectsBlankText() throws Exception {
		patchCard(2, """
				{ "text": "   ", "priority": "low" }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルを入力してください"));

		assertCardUnchanged();
	}

	@Test
	void rejectsTooLongText() throws Exception {
		patchCard(2, "{ \"text\": \"" + "あ".repeat(501) + "\" }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルは500文字以内で入力してください"));
	}

	@Test
	void countsEmojiAsOneCharacterAndIgnoresSurroundingSpaces() throws Exception {
		// 絵文字も 1 文字として数え、前後の空白は数えない（docs/data.md「6. 入力のチェック」）
		String emoji = "😀".repeat(500);
		patchCard(2, "{ \"text\": \"  " + emoji + "  \" }").andExpect(status().isOk())
			.andExpect(jsonPath("$.text").value(emoji));
		patchCard(2, "{ \"text\": \"" + "😀".repeat(501) + "\" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルは500文字以内で入力してください"));
	}

	@Test
	void rejectsTooLongDescription() throws Exception {
		patchCard(2, "{ \"text\": \"タイトル\", \"description\": \"" + "あ".repeat(2001) + "\" }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("詳細は2000文字以内で入力してください"));
	}

	@Test
	void rejectsUnknownPriority() throws Exception {
		patchCard(2, """
				{ "text": "タイトル", "priority": "urgent" }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("優先順位は high・medium・low のどれかにしてください"));

		assertCardUnchanged();
	}

	@Test
	void rejectsInvalidDue() throws Exception {
		patchCard(2, """
				{ "text": "タイトル", "due": "2026-02-30" }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").isString());

		assertCardUnchanged();
	}

	@Test
	void returnsNotFoundForUnknownCard() throws Exception {
		patchCard(999, """
				{ "text": "タイトル" }
				""")
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したカードが見つかりません"));
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc
			.perform(patch("/api/cards/abc").contentType(MediaType.APPLICATION_JSON)
				.content("{ \"text\": \"タイトル\" }"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** カード 2 がテストデータのままであること。 */
	private void assertCardUnchanged() {
		Map<String, Object> row = jdbc.queryForMap("SELECT text, priority, due::text AS due FROM cards WHERE id = 2");
		assertThat(row).containsEntry("text", "レポートを書く")
			.containsEntry("priority", "high")
			.containsEntry("due", "2026-12-03");
	}

	private ResultActions patchCard(long id, String json) throws Exception {
		return mockMvc.perform(patch("/api/cards/{id}", id).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
