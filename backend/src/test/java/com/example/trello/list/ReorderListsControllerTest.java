package com.example.trello.list;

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
 * {@code PUT /api/board/list-order} が、リストを送られた順に並べ直して保存することを確かめる（UC-11）。
 * テストデータ（dev/seed-test-data.sql）：リスト 1「やること」・2「作業中」・3「完了」の順。
 * テストごとにトランザクションを取り消すので、テストで入れたデータは残らない。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class ReorderListsControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void reordersAllListsAndReturnsThemFromLeft() throws Exception {
		reorder("{ \"listIds\": [3, 1, 2] }").andExpect(status().isOk())
			.andExpect(jsonPath("$.lists[0].id").value(3))
			.andExpect(jsonPath("$.lists[0].name").value("完了"))
			.andExpect(jsonPath("$.lists[0].position").value(0))
			.andExpect(jsonPath("$.lists[1].id").value(1))
			.andExpect(jsonPath("$.lists[1].position").value(1))
			.andExpect(jsonPath("$.lists[2].id").value(2))
			.andExpect(jsonPath("$.lists[2].position").value(2));

		assertThat(namesFromLeft()).containsExactly("完了", "やること", "作業中");
		// 中のカードはそのリストに入ったまま
		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE list_id = 1", Integer.class)).isEqualTo(3);
	}

	@Test
	void updatesTimestampOnlyOfListsThatMoved() throws Exception {
		jdbc.update("UPDATE lists SET updated_at = '2000-01-01 00:00:00+00'");

		reorder("{ \"listIds\": [2, 1, 3] }").andExpect(status().isOk());

		assertThat(jdbc.queryForList("SELECT id FROM lists WHERE updated_at > '2000-01-01 00:00:00+00' ORDER BY id",
				Long.class)).containsExactly(1L, 2L);
	}

	@Test
	void rejectsIdsThatDoNotMatchAllLists() throws Exception {
		for (String json : List.of("{ \"listIds\": [1, 2] }", "{ \"listIds\": [1, 2, 3, 99] }",
				"{ \"listIds\": [1, 2, 99] }")) {
			reorder(json).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("並べるリストが、ボードのリストと合っていません。ボードを読み込み直してください"));
		}
		reorder("{ \"listIds\": [1, 2, 2, 3] }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("同じリストが 2 回以上入っています"));

		assertThat(namesFromLeft()).containsExactly("やること", "作業中", "完了");
	}

	@Test
	void rejectsMissingIds() throws Exception {
		reorder("{}").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("並べる順のリストの id を指定してください"));
		reorder("{ \"listIds\": [1, null, 3] }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの id が正しくありません"));
	}

	private List<String> namesFromLeft() {
		return jdbc.queryForList("SELECT name FROM lists ORDER BY position", String.class);
	}

	private ResultActions reorder(String json) throws Exception {
		return mockMvc.perform(put("/api/board/list-order").contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
