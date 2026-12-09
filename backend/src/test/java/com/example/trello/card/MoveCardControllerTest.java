package com.example.trello.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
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
 * {@code PUT /api/cards/{id}/move} が、カードを移して並び順をデータベースに保存し、設計どおりの形で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 *
 * テストデータ（dev/seed-test-data.sql）:
 * リスト 1「やること」= 1 買い物に行く / 2 レポートを書く / 3 部屋の掃除、
 * リスト 2「作業中」= 4 アプリを作る / 5 API の設計を見直す、
 * リスト 3「完了」= 6 開発環境を用意する
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class MoveCardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void movesCardToAnotherList() throws Exception {
		// 「レポートを書く」を「作業中」の 2 番目へ
		moveCard(2, """
				{ "listId": 2, "position": 1 }
				""")
			.andExpect(status().isOk())
			// 移動元（リスト 1）と移動先（リスト 2）のカードを、リストの id の順・上から順に返す
			.andExpect(jsonPath("$.cards[*].id", contains(1, 3, 4, 2, 5)))
			.andExpect(jsonPath("$.cards[*].listId", contains(1, 1, 2, 2, 2)))
			.andExpect(jsonPath("$.cards[*].position", contains(0, 1, 0, 1, 2)))
			// ほかの項目もそのまま返す
			.andExpect(jsonPath("$.cards[3].text").value("レポートを書く"))
			.andExpect(jsonPath("$.cards[3].priority").value("high"));

		assertThat(textsIn(1)).containsExactly("買い物に行く", "部屋の掃除");
		assertThat(textsIn(2)).containsExactly("アプリを作る", "レポートを書く", "API の設計を見直す");
	}

	@Test
	void movesCardToTopAndBottomOfAnotherList() throws Exception {
		moveCard(1, """
				{ "listId": 3, "position": 0 }
				""").andExpect(status().isOk());
		// 一番下は「今のカードの数」の位置
		moveCard(3, """
				{ "listId": 3, "position": 2 }
				""").andExpect(status().isOk());

		assertThat(textsIn(1)).containsExactly("レポートを書く");
		assertThat(textsIn(3)).containsExactly("買い物に行く", "開発環境を用意する", "部屋の掃除");
	}

	@Test
	void movesLastCardOutOfList() throws Exception {
		moveCard(6, """
				{ "listId": 2, "position": 0 }
				""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cards[*].id", contains(6, 4, 5)));

		assertThat(textsIn(3)).isEmpty();
	}

	@Test
	void reordersCardInSameList() throws Exception {
		// 「買い物に行く」を「やること」の一番下へ。同じリストなら、そのリストの分だけ返す
		moveCard(1, """
				{ "listId": 1, "position": 2 }
				""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cards[*].id", contains(2, 3, 1)))
			.andExpect(jsonPath("$.cards[*].position", contains(0, 1, 2)));

		assertThat(textsIn(1)).containsExactly("レポートを書く", "部屋の掃除", "買い物に行く");
	}

	@Test
	void reordersCardUpwardInSameList() throws Exception {
		moveCard(3, """
				{ "listId": 1, "position": 0 }
				""").andExpect(status().isOk());

		assertThat(textsIn(1)).containsExactly("部屋の掃除", "買い物に行く", "レポートを書く");
	}

	@Test
	void updatesTimestampOnlyOfCardsThatChanged() throws Exception {
		jdbc.update("UPDATE cards SET updated_at = '2000-01-01 00:00:00+00'");

		moveCard(2, """
				{ "listId": 2, "position": 1 }
				""").andExpect(status().isOk());

		// 動かしたカード（2）と、位置がずれたカード（3・5）だけ。位置が変わらないカード（1・4・6）はそのまま
		List<Long> changed = jdbc.queryForList(
				"SELECT id FROM cards WHERE updated_at > '2000-01-01 00:00:00+00' ORDER BY id", Long.class);
		assertThat(changed).containsExactly(2L, 3L, 5L);
	}

	@Test
	void updatesListEnteredAtOnlyOfCardMovedToAnotherList() throws Exception {
		jdbc.update("UPDATE cards SET list_entered_at = '2000-01-01 00:00:00+00'");

		// 同じリストの中の入れ替えでは変えない
		moveCard(1, """
				{ "listId": 1, "position": 2 }
				""").andExpect(status().isOk());
		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE list_entered_at > '2000-01-01 00:00:00+00'",
				Integer.class)).isZero();

		// 別のリストへ移したカードだけ、データベースの時計で今にする（位置がずれただけのカードは変えない）
		moveCard(2, """
				{ "listId": 3, "position": 0 }
				""").andExpect(status().isOk());
		assertThat(jdbc.queryForList("SELECT id FROM cards WHERE list_entered_at = now()", Long.class))
			.containsExactly(2L);
	}

	@Test
	void rejectsPositionBeyondEndOfAnotherList() throws Exception {
		// 「作業中」は 2 枚なので、入れられる位置は 0〜2
		moveCard(1, """
				{ "listId": 2, "position": 3 }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("移動先の位置が正しくありません（0〜2 にしてください）"));

		assertUnchanged();
	}

	@Test
	void rejectsPositionBeyondEndOfSameList() throws Exception {
		// 同じリストの中なら、動かすカードを除いた 2 枚が数え方の元になるので、入れられる位置は 0〜2
		moveCard(1, """
				{ "listId": 1, "position": 3 }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("移動先の位置が正しくありません（0〜2 にしてください）"));

		assertUnchanged();
	}

	@Test
	void rejectsNegativePosition() throws Exception {
		moveCard(1, """
				{ "listId": 2, "position": -1 }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("移動先の位置は 0 以上にしてください"));
	}

	@Test
	void rejectsMissingFields() throws Exception {
		moveCard(1, """
				{ "position": 0 }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("移動先のリストを指定してください"));
		moveCard(1, """
				{ "listId": 2 }
				""")
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("移動先の位置を指定してください"));
	}

	@Test
	void returnsNotFoundForUnknownCard() throws Exception {
		moveCard(999, """
				{ "listId": 1, "position": 0 }
				""")
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したカードが見つかりません"));
	}

	@Test
	void returnsNotFoundForUnknownList() throws Exception {
		moveCard(1, """
				{ "listId": 999, "position": 0 }
				""")
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したリストが見つかりません"));

		assertUnchanged();
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc
			.perform(put("/api/cards/abc/move").contentType(MediaType.APPLICATION_JSON)
				.content("{ \"listId\": 1, \"position\": 0 }"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** そのリストのカードのタイトル（上から順）。 */
	private List<String> textsIn(long listId) {
		return jdbc.queryForList("SELECT text FROM cards WHERE list_id = ? ORDER BY position", String.class, listId);
	}

	/** テストデータの並びのままであること。 */
	private void assertUnchanged() {
		assertThat(textsIn(1)).containsExactly("買い物に行く", "レポートを書く", "部屋の掃除");
		assertThat(textsIn(2)).containsExactly("アプリを作る", "API の設計を見直す");
		assertThat(textsIn(3)).containsExactly("開発環境を用意する");
	}

	private ResultActions moveCard(long id, String json) throws Exception {
		return mockMvc.perform(put("/api/cards/{id}/move", id).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
