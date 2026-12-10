package com.example.trello.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
 * {@code POST /api/lists/{listId}/cards} が、カードをデータベースに保存し、設計どおりの形で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで入れたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）では、リスト 1「やること」にカードが 3 枚、リスト 3「完了」に 1 枚入っている。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class CardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void createsCardWithAllFieldsAtBottomOfList() throws Exception {
		postCard(1, """
				{ "text": "牛乳を買う", "description": "低脂肪のもの", "priority": "high", "due": "2026-12-24" }
				""")
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.id").isNumber())
			.andExpect(jsonPath("$.text").value("牛乳を買う"))
			.andExpect(jsonPath("$.description").value("低脂肪のもの"))
			.andExpect(jsonPath("$.listId").value(1))
			// すでに 3 枚あるので、一番下（position 3）に入る
			.andExpect(jsonPath("$.position").value(3))
			.andExpect(jsonPath("$.priority").value("high"))
			.andExpect(jsonPath("$.due").value("2026-12-24"));

		// データベースに保存されている
		Map<String, Object> row = jdbc.queryForMap(
				"SELECT list_id, text, description, position, priority, due::text AS due FROM cards WHERE text = '牛乳を買う'");
		assertThat(row).containsEntry("list_id", 1L)
			.containsEntry("description", "低脂肪のもの")
			.containsEntry("position", 3)
			.containsEntry("priority", "high")
			.containsEntry("due", "2026-12-24");
	}

	@Test
	void createsCardWithOnlyText() throws Exception {
		// 前後の空白は取り除く。空白だけの詳細は「設定なし」にする
		postCard(2, """
				{ "text": "  洗濯をする  ", "description": "   " }
				""")
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.text").value("洗濯をする"))
			.andExpect(jsonPath("$.description").value(nullValue()))
			.andExpect(jsonPath("$.listId").value(2))
			.andExpect(jsonPath("$.position").value(2))
			.andExpect(jsonPath("$.priority").value(nullValue()))
			.andExpect(jsonPath("$.due").value(nullValue()));
	}

	@Test
	void createdCardsAreAddedOneAfterAnother() throws Exception {
		postCard(3, """
				{ "text": "1枚目" }
				""").andExpect(jsonPath("$.position").value(1));
		postCard(3, """
				{ "text": "2枚目" }
				""").andExpect(jsonPath("$.position").value(2));

		assertThat(jdbc.queryForList("SELECT text FROM cards WHERE list_id = 3 ORDER BY position", String.class))
			.containsExactly("開発環境を用意する", "1枚目", "2枚目");
	}

	@Test
	void rejectsBlankText() throws Exception {
		postCard(1, """
				{ "text": "   " }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルを入力してください"));
	}

	@Test
	void rejectsMissingText() throws Exception {
		postCard(1, "{}")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルを入力してください"));
	}

	@Test
	void rejectsTooLongText() throws Exception {
		postCard(1, "{ \"text\": \"" + "あ".repeat(501) + "\" }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルは500文字以内で入力してください"));
	}

	@Test
	void acceptsTextOf500Characters() throws Exception {
		postCard(1, "{ \"text\": \"" + "あ".repeat(500) + "\" }").andExpect(status().isCreated());
	}

	@Test
	void countsEmojiAsOneCharacterAndIgnoresSurroundingSpaces() throws Exception {
		// 絵文字も 1 文字として数え、前後の空白は数えない（docs/data.md「6. 入力のチェック」）
		String emoji = "😀".repeat(500);
		postCard(1, "{ \"text\": \"" + emoji + "\" }").andExpect(status().isCreated())
			.andExpect(jsonPath("$.text").value(emoji));
		postCard(1, "{ \"text\": \"  " + "あ".repeat(500) + "  \" }").andExpect(status().isCreated())
			.andExpect(jsonPath("$.text").value("あ".repeat(500)));
		postCard(1, "{ \"text\": \"" + "😀".repeat(501) + "\" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("タイトルは500文字以内で入力してください"));
	}

	@Test
	void countsDescriptionLengthTheSameWay() throws Exception {
		postCard(1, "{ \"text\": \"タイトル\", \"description\": \"" + "😀".repeat(2000) + "\" }")
			.andExpect(status().isCreated());
		postCard(1, "{ \"text\": \"タイトル\", \"description\": \"" + "😀".repeat(2001) + "\" }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("詳細は2000文字以内で入力してください"));
	}

	@Test
	void rejectsTooLongDescription() throws Exception {
		postCard(1, "{ \"text\": \"タイトル\", \"description\": \"" + "あ".repeat(2001) + "\" }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("詳細は2000文字以内で入力してください"));
	}

	@Test
	void rejectsUnknownPriority() throws Exception {
		postCard(1, """
				{ "text": "タイトル", "priority": "urgent" }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("優先順位は high・medium・low のどれかにしてください"));
	}

	/** 優先順位は小文字の "high"・"medium"・"low" だけ。大文字・空の文字・数（enum の何番目か）などは受け付けない。 */
	@ParameterizedTest
	@ValueSource(strings = { "\"HIGH\"", "\"High\"", "\"\"", "0", "1", "true", "{}", "[]" })
	void rejectsPriorityOtherThanDefinedValues(String priority) throws Exception {
		postCard(1, "{ \"text\": \"タイトル\", \"priority\": " + priority + " }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("優先順位は high・medium・low のどれかにしてください"));

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE text = 'タイトル'", Integer.class)).isZero();
	}

	@Test
	void savesEachPriorityAsLowercaseName() throws Exception {
		for (String priority : new String[] { "high", "medium", "low" }) {
			postCard(1, "{ \"text\": \"" + priority + "\", \"priority\": \"" + priority + "\" }")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.priority").value(priority));
		}

		assertThat(jdbc.queryForList("SELECT priority FROM cards WHERE text = priority ORDER BY id", String.class))
			.containsExactly("high", "medium", "low");
	}

	@Test
	void setsCreatedAtAndUpdatedAtToSameDatabaseTime() throws Exception {
		postCard(1, """
				{ "text": "日時の確認" }
				""").andExpect(status().isCreated());

		// どちらもデータベースの時計（トランザクションの開始時刻）で入る
		assertThat(jdbc.queryForObject("""
				SELECT created_at = updated_at AND created_at = now() FROM cards WHERE text = '日時の確認'""",
				Boolean.class)).isTrue();
	}

	@Test
	void savesRepeatAndTreatsOmittedAsNotRepeating() throws Exception {
		postCard(1, """
				{ "text": "ストレッチ", "repeat": "daily" }
				""").andExpect(status().isCreated()).andExpect(jsonPath("$.repeat").value("daily"));
		postCard(1, """
				{ "text": "水やり", "repeat": "every_other_day" }
				""").andExpect(status().isCreated()).andExpect(jsonPath("$.repeat").value("every_other_day"));
		postCard(1, """
				{ "text": "買い物", "repeat": null }
				""").andExpect(status().isCreated()).andExpect(jsonPath("$.repeat").value(nullValue()));
		postCard(1, """
				{ "text": "洗濯" }
				""").andExpect(status().isCreated()).andExpect(jsonPath("$.repeat").value(nullValue()));

		assertThat(jdbc.queryForList("SELECT text || ':' || repeat FROM cards WHERE repeat IS NOT NULL", String.class))
			.containsExactlyInAnyOrder("ストレッチ:daily", "水やり:every_other_day");
		// 作ったときに、今のリストに入った日時をデータベースの時計で入れる
		assertThat(jdbc.queryForObject("SELECT list_entered_at = now() FROM cards WHERE text = 'ストレッチ'",
				Boolean.class)).isTrue();
	}

	/** 繰り返しは "daily"・"every_other_day"・null だけ。ほかの文字・true・数は受け付けない。 */
	@ParameterizedTest
	@ValueSource(strings = { "\"weekly\"", "\"DAILY\"", "\"\"", "true", "false", "1", "0", "{}" })
	void rejectsUnknownRepeat(String repeat) throws Exception {
		postCard(1, "{ \"text\": \"タイトル\", \"repeat\": " + repeat + " }")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("繰り返しは daily・every_other_day のどちらかにしてください"));

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE text = 'タイトル'", Integer.class)).isZero();
	}

	@Test
	void rejectsInvalidDue() throws Exception {
		postCard(1, """
				{ "text": "タイトル", "due": "2026-02-30" }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").isString());
	}

	@Test
	void rejectsBrokenJson() throws Exception {
		postCard(1, "{ \"text\": ")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").isString());
	}

	@Test
	void returnsNotFoundForUnknownList() throws Exception {
		postCard(999, """
				{ "text": "タイトル" }
				""")
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したリストが見つかりません"));

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE text = 'タイトル'", Integer.class)).isZero();
	}

	@Test
	void returnsBadRequestForNonNumericListId() throws Exception {
		mockMvc
			.perform(post("/api/lists/abc/cards").contentType(MediaType.APPLICATION_JSON)
				.content("{ \"text\": \"タイトル\" }"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	private ResultActions postCard(long listId, String json) throws Exception {
		return mockMvc
			.perform(post("/api/lists/{listId}/cards", listId).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
