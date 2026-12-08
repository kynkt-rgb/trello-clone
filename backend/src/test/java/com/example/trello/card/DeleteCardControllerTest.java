package com.example.trello.card;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.TestcontainersConfiguration;

/**
 * {@code DELETE /api/cards/{id}} が、カードをデータベースから消し、同じリストの残りのカードの並び順を詰めることを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）は、リスト 1 に「買い物に行く」(id 1)「レポートを書く」(id 2)「部屋の掃除」(id 3)、
 * リスト 2 に「アプリを作る」(id 4)「API の設計を見直す」(id 5)、リスト 3 に「開発環境を用意する」(id 6)。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class DeleteCardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void deletesCardAndRenumbersRestOfList() throws Exception {
		deleteCard(1).andExpect(status().isNoContent()).andExpect(content().string(""));

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE id = 1", Integer.class)).isZero();
		// 後ろのカードが繰り上がり、position が 0 から詰まる
		assertThat(positionsIn(1)).containsExactly("レポートを書く:0", "部屋の掃除:1");
	}

	@Test
	void doesNotChangeOtherLists() throws Exception {
		deleteCard(2).andExpect(status().isNoContent());

		assertThat(positionsIn(1)).containsExactly("買い物に行く:0", "部屋の掃除:1");
		assertThat(positionsIn(2)).containsExactly("アプリを作る:0", "API の設計を見直す:1");
		assertThat(positionsIn(3)).containsExactly("開発環境を用意する:0");
	}

	@Test
	void updatesTimestampOnlyOfCardsThatMoved() throws Exception {
		// 最後に変えた日時が新しくなるかを見るため、先に昔の日時にしておく
		jdbc.update("UPDATE cards SET updated_at = '2000-01-01 00:00:00+00'");

		deleteCard(2).andExpect(status().isNoContent());

		assertThat(jdbc.queryForList("""
				SELECT text FROM cards WHERE updated_at > '2000-01-01 00:00:00+00' ORDER BY id""", String.class))
			.containsExactly("部屋の掃除");
	}

	@Test
	void deletesLastCardOfList() throws Exception {
		deleteCard(3).andExpect(status().isNoContent());
		assertThat(positionsIn(1)).containsExactly("買い物に行く:0", "レポートを書く:1");

		// リストに 1 枚しかないカードを消すと、空のリストになる（リストは残る）
		deleteCard(6).andExpect(status().isNoContent());
		assertThat(positionsIn(3)).isEmpty();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM lists WHERE id = 3", Integer.class)).isOne();
	}

	@Test
	void returnsNotFoundForUnknownCard() throws Exception {
		deleteCard(999).andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したカードが見つかりません"));

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards", Integer.class)).isEqualTo(6);
	}

	@Test
	void returnsNotFoundWhenDeletedTwice() throws Exception {
		deleteCard(1).andExpect(status().isNoContent());
		deleteCard(1).andExpect(status().isNotFound());
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc.perform(delete("/api/cards/abc"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** そのリストのカードを「タイトル:position」の形で、上から順に返す。 */
	private List<String> positionsIn(long listId) {
		return jdbc.queryForList("SELECT text || ':' || position FROM cards WHERE list_id = ? ORDER BY position",
				String.class, listId);
	}

	private ResultActions deleteCard(long id) throws Exception {
		return mockMvc.perform(delete("/api/cards/{id}", id));
	}

}
