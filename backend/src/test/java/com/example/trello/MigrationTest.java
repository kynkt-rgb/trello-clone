package com.example.trello;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/**
 * Flyway の V1・V2 で、テーブルと最初のリストが設計どおりに作られることを確かめる。
 * テストごとにトランザクションを取り消すので、テストで入れたデータは残らない。
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class MigrationTest {

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void defaultListsAreInserted() {
		List<String> names = jdbc.queryForList("SELECT name FROM lists ORDER BY position", String.class);

		assertThat(names).containsExactly("やること", "作業中", "完了");
	}

	@Test
	void cardCanBeInsertedWithoutPriorityAndDue() {
		Long listId = firstListId();

		jdbc.update("INSERT INTO cards (list_id, text, position) VALUES (?, ?, ?)", listId, "買い物に行く", 0);

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE priority IS NULL AND due IS NULL",
				Integer.class))
			.isEqualTo(1);
	}

	@Test
	void priorityMustBeHighMediumOrLow() {
		Long listId = firstListId();

		assertThatThrownBy(() -> jdbc.update(
				"INSERT INTO cards (list_id, text, position, priority) VALUES (?, ?, ?, ?)", listId, "テスト", 0,
				"urgent"))
			.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void deletingListAlsoDeletesItsCards() {
		Long listId = firstListId();
		jdbc.update("INSERT INTO cards (list_id, text, position) VALUES (?, ?, ?)", listId, "消えるカード", 0);

		jdbc.update("DELETE FROM lists WHERE id = ?", listId);

		assertThat(jdbc.queryForObject("SELECT count(*) FROM cards WHERE list_id = ?", Integer.class, listId))
			.isZero();
	}

	private Long firstListId() {
		return jdbc.queryForObject("SELECT id FROM lists ORDER BY position LIMIT 1", Long.class);
	}

}
