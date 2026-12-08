package com.example.trello.list;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
 * {@code POST /api/lists} が、一番右にリストを作ってデータベースに保存し、設計どおりの形で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで変えたデータは残らない。
 * テストデータ（dev/seed-test-data.sql）のリストは「やること」(0)「作業中」(1)「完了」(2) の 3 つ。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class CreateListControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void createsListAtRightEnd() throws Exception {
		createList("{ \"name\": \"  あとで  \" }")
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.id").isNumber())
			.andExpect(jsonPath("$.name").value("あとで"))
			.andExpect(jsonPath("$.position").value(3));

		assertThat(namesWithPosition()).containsExactly("やること:0", "作業中:1", "完了:2", "あとで:3");
	}

	@Test
	void createsListsOneAfterAnother() throws Exception {
		createList("{ \"name\": \"1つ目\" }").andExpect(jsonPath("$.position").value(3));
		createList("{ \"name\": \"2つ目\" }").andExpect(jsonPath("$.position").value(4));
	}

	@Test
	void createsFirstListWhenBoardIsEmpty() throws Exception {
		jdbc.update("DELETE FROM lists");

		createList("{ \"name\": \"やること\" }").andExpect(status().isCreated())
			.andExpect(jsonPath("$.position").value(0));
	}

	@Test
	void showsNewListOnBoard() throws Exception {
		createList("{ \"name\": \"あとで\" }").andExpect(status().isCreated());

		mockMvc.perform(get("/api/board"))
			.andExpect(jsonPath("$.lists.length()").value(4))
			.andExpect(jsonPath("$.lists[3].name").value("あとで"));
	}

	@Test
	void acceptsNameOf100Characters() throws Exception {
		// 絵文字も 1 文字として数える
		String name = "😀".repeat(100);
		createList("{ \"name\": \"" + name + "\" }").andExpect(status().isCreated())
			.andExpect(jsonPath("$.name").value(name));
	}

	@Test
	void rejectsNameLongerThan100Characters() throws Exception {
		createList("{ \"name\": \"" + "あ".repeat(101) + "\" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前は100文字以内で入力してください"));
		assertUnchanged();
	}

	@Test
	void rejectsBlankOrMissingName() throws Exception {
		createList("{ \"name\": \"   \" }").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前を入力してください"));
		createList("{}").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.message").value("リストの名前を入力してください"));
		assertUnchanged();
	}

	@Test
	void rejectsBrokenJson() throws Exception {
		createList("{ \"name\": ").andExpect(status().isBadRequest());
		assertUnchanged();
	}

	/** リストを「名前:position」の形で、左から順に返す。 */
	private List<String> namesWithPosition() {
		return jdbc.queryForList("SELECT name || ':' || position FROM lists ORDER BY position", String.class);
	}

	private void assertUnchanged() {
		assertThat(namesWithPosition()).containsExactly("やること:0", "作業中:1", "完了:2");
	}

	private ResultActions createList(String json) throws Exception {
		return mockMvc.perform(post("/api/lists").contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
