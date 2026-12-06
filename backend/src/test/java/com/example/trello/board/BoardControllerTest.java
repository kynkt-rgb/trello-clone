package com.example.trello.board;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.TestcontainersConfiguration;

/**
 * {@code GET /api/board} が、データベースのリストとカードを設計どおりの形・順番で返すことを確かめる。
 * テストごとにトランザクションを取り消すので、テストで入れたデータは残らない。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
class BoardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void returnsDefaultListsAndNoCardsAtFirst() throws Exception {
		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.lists", hasSize(3)))
			.andExpect(jsonPath("$.lists[0].name").value("やること"))
			.andExpect(jsonPath("$.lists[1].name").value("作業中"))
			.andExpect(jsonPath("$.lists[2].name").value("完了"))
			.andExpect(jsonPath("$.cards", hasSize(0)));
	}

	/** 開発用のテストデータ（dev/seed-test-data.sql）をそのまま入れて確かめる。 */
	@Test
	@Sql(scripts = "file:dev/seed-test-data.sql")
	void returnsSeededListsAndCards() throws Exception {
		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.lists", hasSize(3)))
			.andExpect(jsonPath("$.lists[0].id").value(1))
			.andExpect(jsonPath("$.lists[0].name").value("やること"))
			.andExpect(jsonPath("$.lists[0].position").value(0))
			.andExpect(jsonPath("$.cards", hasSize(6)))
			.andExpect(jsonPath("$.cards[0].text").value("買い物に行く"))
			.andExpect(jsonPath("$.cards[0].listId").value(1))
			.andExpect(jsonPath("$.cards[0].position").value(0))
			.andExpect(jsonPath("$.cards[0].priority").value("low"))
			.andExpect(jsonPath("$.cards[0].due").value("2026-12-05"))
			.andExpect(jsonPath("$.cards[0].description").value(nullValue()))
			// 優先順位・期限がないカードは null で返す
			.andExpect(jsonPath("$.cards[2].text").value("部屋の掃除"))
			.andExpect(jsonPath("$.cards[2].priority").value(nullValue()))
			.andExpect(jsonPath("$.cards[2].due").value(nullValue()));
	}

	@Test
	void returnsCardDescription() throws Exception {
		Long firstListId = jdbc.queryForObject("SELECT id FROM lists WHERE position = 0", Long.class);
		jdbc.update("INSERT INTO cards (list_id, text, description, position) VALUES (?, '買い物', '牛乳と卵', 0)",
				firstListId);

		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cards[0].description").value("牛乳と卵"));
	}

	@Test
	void returnsListsAndCardsInPositionOrder() throws Exception {
		// わざと position を逆の順番で入れる
		jdbc.update("UPDATE lists SET position = 2 - position");
		Long firstListId = jdbc.queryForObject("SELECT id FROM lists WHERE position = 0", Long.class);
		jdbc.update("INSERT INTO cards (list_id, text, position) VALUES (?, '2番目', 1)", firstListId);
		jdbc.update("INSERT INTO cards (list_id, text, position) VALUES (?, '1番目', 0)", firstListId);

		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.lists[0].name").value("完了"))
			.andExpect(jsonPath("$.lists[2].name").value("やること"))
			.andExpect(jsonPath("$.cards[0].text").value("1番目"))
			.andExpect(jsonPath("$.cards[1].text").value("2番目"));
	}

}
