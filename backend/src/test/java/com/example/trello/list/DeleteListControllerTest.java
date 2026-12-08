package com.example.trello.list;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
 * {@code DELETE /api/lists/{id}} が、リストを中のカードごと消し、残りのリストの並び順を詰めることを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）は、リスト「やること」(id 1・カード 3 枚)「作業中」(id 2・カード 2 枚)「完了」(id 3・カード 1 枚)。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class DeleteListControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void deletesListWithCardsAndRenumbersRest() throws Exception {
		deleteList(1).andExpect(status().isNoContent()).andExpect(content().string(""));

		assertThat(namesWithPosition()).containsExactly("作業中:0", "完了:1");
		// 中のカードも一緒に消え、ほかのリストのカードは残る
		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE list_id = 1", Integer.class)).isZero();
		assertThat(jdbc.queryForList("SELECT text FROM cards ORDER BY list_id, position", String.class))
			.containsExactly("アプリを作る", "API の設計を見直す", "開発環境を用意する");
	}

	@Test
	void deletesLastListWithoutChangingOthers() throws Exception {
		jdbc.update("UPDATE lists SET updated_at = '2000-01-01 00:00:00+00'");

		deleteList(3).andExpect(status().isNoContent());

		assertThat(namesWithPosition()).containsExactly("やること:0", "作業中:1");
		// 位置が変わらないリストは、最後に変えた日時も変わらない
		assertThat(jdbc.queryForObject("SELECT count(*) FROM lists WHERE updated_at > '2000-01-01 00:00:00+00'",
				Integer.class))
			.isZero();
	}

	@Test
	void updatesTimestampOnlyOfListsThatMoved() throws Exception {
		jdbc.update("UPDATE lists SET updated_at = '2000-01-01 00:00:00+00'");

		deleteList(2).andExpect(status().isNoContent());

		assertThat(jdbc.queryForList("SELECT name FROM lists WHERE updated_at > '2000-01-01 00:00:00+00'",
				String.class))
			.containsExactly("完了");
	}

	@Test
	void deletesEmptyList() throws Exception {
		jdbc.update("DELETE FROM cards WHERE list_id = 2");

		deleteList(2).andExpect(status().isNoContent());

		assertThat(namesWithPosition()).containsExactly("やること:0", "完了:1");
	}

	@Test
	void deletesAllLists() throws Exception {
		deleteList(1).andExpect(status().isNoContent());
		deleteList(2).andExpect(status().isNoContent());
		deleteList(3).andExpect(status().isNoContent());

		mockMvc.perform(get("/api/board"))
			.andExpect(jsonPath("$.lists.length()").value(0))
			.andExpect(jsonPath("$.cards.length()").value(0));
	}

	@Test
	void returnsNotFoundForUnknownList() throws Exception {
		deleteList(999).andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したリストが見つかりません"));
		assertThat(namesWithPosition()).containsExactly("やること:0", "作業中:1", "完了:2");
	}

	@Test
	void returnsNotFoundWhenDeletedTwice() throws Exception {
		deleteList(1).andExpect(status().isNoContent());
		deleteList(1).andExpect(status().isNotFound());
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc.perform(delete("/api/lists/abc"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** リストを「名前:position」の形で、左から順に返す。 */
	private List<String> namesWithPosition() {
		return jdbc.queryForList("SELECT name || ':' || position FROM lists ORDER BY position", String.class);
	}

	private ResultActions deleteList(long id) throws Exception {
		return mockMvc.perform(delete("/api/lists/{id}", id));
	}

}
