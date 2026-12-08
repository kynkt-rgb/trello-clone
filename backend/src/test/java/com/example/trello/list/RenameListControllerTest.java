package com.example.trello.list;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
 * {@code PATCH /api/lists/{id}} が、リストの名前を書き換えてデータベースに保存し、設計どおりの形で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）のリストは「やること」(id 1)「作業中」(id 2)「完了」(id 3)。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class RenameListControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void renamesListAndKeepsPosition() throws Exception {
		jdbc.update("UPDATE lists SET updated_at = '2000-01-01 00:00:00+00'");

		renameList(2, "{ \"name\": \"  進行中  \" }")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.id").value(2))
			.andExpect(jsonPath("$.name").value("進行中"))
			.andExpect(jsonPath("$.position").value(1));

		assertThat(namesWithPosition()).containsExactly("やること:0", "進行中:1", "完了:2");
		// 最後に変えた日時が新しくなるのは、書き換えたリストだけ
		assertThat(jdbc.queryForList("SELECT id FROM lists WHERE updated_at > '2000-01-01 00:00:00+00'", Long.class))
			.containsExactly(2L);
	}

	@Test
	void doesNotChangeCards() throws Exception {
		renameList(1, "{ \"name\": \"今日やる\" }").andExpect(status().isOk());

		assertThat(jdbc.queryForList("SELECT text FROM cards WHERE list_id = 1 ORDER BY position", String.class))
			.containsExactly("買い物に行く", "レポートを書く", "部屋の掃除");
	}

	@Test
	void acceptsNameOf100Characters() throws Exception {
		String name = "😀".repeat(100);
		renameList(1, "{ \"name\": \"" + name + "\" }").andExpect(status().isOk())
			.andExpect(jsonPath("$.name").value(name));
	}

	@Test
	void rejectsNameLongerThan100Characters() throws Exception {
		renameList(1, "{ \"name\": \"" + "あ".repeat(101) + "\" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前は100文字以内で入力してください"));
		assertUnchanged();
	}

	@Test
	void rejectsBlankOrMissingName() throws Exception {
		renameList(1, "{ \"name\": \"   \" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前を入力してください"));
		renameList(1, "{}").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前を入力してください"));
		assertUnchanged();
	}

	@Test
	void returnsNotFoundForUnknownList() throws Exception {
		renameList(999, "{ \"name\": \"進行中\" }").andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定したリストが見つかりません"));
		assertUnchanged();
	}

	@Test
	void returnsBadRequestForNonNumericId() throws Exception {
		mockMvc
			.perform(patch("/api/lists/abc").contentType(MediaType.APPLICATION_JSON).content("{ \"name\": \"進行中\" }"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("URL の id が正しくありません"));
	}

	/** リストを「名前:position」の形で、左から順に返す。 */
	private List<String> namesWithPosition() {
		return jdbc.queryForList("SELECT name || ':' || position FROM lists ORDER BY position", String.class);
	}

	private void assertUnchanged() {
		assertThat(namesWithPosition()).containsExactly("やること:0", "作業中:1", "完了:2");
	}

	private ResultActions renameList(long id, String json) throws Exception {
		return mockMvc.perform(patch("/api/lists/{id}", id).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
