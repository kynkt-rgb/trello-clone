package com.example.trello.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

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
 * {@code PUT /api/lists/{listId}/card-order} が、リストのカードを送られた順に並べ直して保存することを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）は、リスト 1 に「買い物に行く」(id 1)「レポートを書く」(id 2)「部屋の掃除」(id 3)、
 * リスト 2 に「アプリを作る」(id 4)「API の設計を見直す」(id 5)、リスト 3 に「開発環境を用意する」(id 6)。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class ReorderCardsControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void reordersCardsAndReturnsList() throws Exception {
		reorder(1, "{ \"cardIds\": [2, 1, 3] }")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cards.length()").value(3))
			.andExpect(jsonPath("$.cards[0].id").value(2))
			.andExpect(jsonPath("$.cards[0].position").value(0))
			.andExpect(jsonPath("$.cards[0].listId").value(1))
			.andExpect(jsonPath("$.cards[1].id").value(1))
			.andExpect(jsonPath("$.cards[1].position").value(1))
			.andExpect(jsonPath("$.cards[2].id").value(3))
			.andExpect(jsonPath("$.cards[2].position").value(2));

		assertThat(positionsIn(1)).containsExactly("レポートを書く:0", "買い物に行く:1", "部屋の掃除:2");
	}

	@Test
	void doesNotChangeOtherLists() throws Exception {
		reorder(1, "{ \"cardIds\": [3, 2, 1] }").andExpect(status().isOk());

		assertThat(positionsIn(2)).containsExactly("アプリを作る:0", "API の設計を見直す:1");
		assertThat(positionsIn(3)).containsExactly("開発環境を用意する:0");
	}

	@Test
	void updatesTimestampOnlyOfCardsThatMoved() throws Exception {
		jdbc.update("UPDATE cards SET updated_at = '2000-01-01 00:00:00+00'");

		// 1 と 2 を入れ替える。3 は位置が変わらない
		reorder(1, "{ \"cardIds\": [2, 1, 3] }").andExpect(status().isOk());

		assertThat(jdbc.queryForList("""
				SELECT id FROM cards WHERE updated_at > '2000-01-01 00:00:00+00' ORDER BY id""", Long.class))
			.containsExactly(1L, 2L);
	}

	@Test
	void acceptsEmptyList() throws Exception {
		jdbc.update("DELETE FROM cards WHERE list_id = 3");

		reorder(3, "{ \"cardIds\": [] }").andExpect(status().isOk()).andExpect(jsonPath("$.cards.length()").value(0));
	}

	@Test
	void rejectsMissingCard() throws Exception {
		reorder(1, "{ \"cardIds\": [2, 1] }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("並べるカードが、リストのカードと合っていません。ボードを読み込み直してください"));
		assertUnchanged();
	}

	@Test
	void rejectsCardOfAnotherList() throws Exception {
		reorder(1, "{ \"cardIds\": [1, 2, 3, 4] }").andExpect(status().isBadRequest());
		reorder(1, "{ \"cardIds\": [1, 2, 4] }").andExpect(status().isBadRequest());
		assertUnchanged();
	}

	@Test
	void rejectsUnknownCard() throws Exception {
		reorder(1, "{ \"cardIds\": [1, 2, 3, 999] }").andExpect(status().isBadRequest());
		assertUnchanged();
	}

	@Test
	void rejectsDuplicatedCard() throws Exception {
		reorder(1, "{ \"cardIds\": [1, 2, 3, 3] }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("同じカードが 2 回以上入っています"));
		assertUnchanged();
	}

	@Test
	void rejectsMissingOrNullIds() throws Exception {
		reorder(1, "{}").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("並べる順のカードの id を指定してください"));
		reorder(1, "{ \"cardIds\": [1, null, 3] }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("カードの id が正しくありません"));
		assertUnchanged();
	}

	@Test
	void returnsNotFoundForUnknownList() throws Exception {
		reorder(999, "{ \"cardIds\": [] }").andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したリストが見つかりません"));
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc
			.perform(put("/api/lists/abc/card-order").contentType(MediaType.APPLICATION_JSON)
				.content("{ \"cardIds\": [] }"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** そのリストのカードを「タイトル:position」の形で、上から順に返す。 */
	private List<String> positionsIn(long listId) {
		return jdbc.queryForList("SELECT text || ':' || position FROM cards WHERE list_id = ? ORDER BY position",
				String.class, listId);
	}

	/** テストデータの並びのままであること。 */
	private void assertUnchanged() {
		assertThat(positionsIn(1)).containsExactly("買い物に行く:0", "レポートを書く:1", "部屋の掃除:2");
	}

	private ResultActions reorder(long listId, String json) throws Exception {
		return mockMvc
			.perform(put("/api/lists/{listId}/card-order", listId).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
