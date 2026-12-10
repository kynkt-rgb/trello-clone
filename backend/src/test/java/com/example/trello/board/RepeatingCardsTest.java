package com.example.trello.board;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.TestcontainersConfiguration;

/**
 * {@code GET /api/board} のとき、繰り返しのカードを「完了」から「やること」の一番上へ戻すことを確かめる（UC-10）。
 * テストデータ（dev/seed-test-data.sql）：リスト 1「やること」に 3 枚、2「作業中」に 2 枚、3「完了」に 1 枚。
 * テストごとにトランザクションを取り消すので、テストで入れたデータは残らない。
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Transactional
@Sql(scripts = "file:dev/seed-test-data.sql")
class RepeatingCardsTest {

	/** 日本時間で、今日の 0 時（データベースの時刻） */
	private static final String TODAY_START = "(date_trunc('day', now() AT TIME ZONE 'Asia/Tokyo') AT TIME ZONE 'Asia/Tokyo')";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	/** カードを 1 枚入れる。enteredAt は、今のリストに入った日時を表す SQL の式 */
	private void insertCard(long listId, String text, int position, String repeat, String enteredAt) {
		jdbc.update("INSERT INTO cards (list_id, text, position, repeat, list_entered_at) VALUES (?, ?, ?, ?, "
				+ enteredAt + ")", listId, text, position, repeat);
	}

	private List<String> titlesOf(long listId) {
		return jdbc.queryForList("SELECT text FROM cards WHERE list_id = ? ORDER BY position", String.class, listId);
	}

	private List<Integer> positionsOf(long listId) {
		return jdbc.queryForList("SELECT position FROM cards WHERE list_id = ? ORDER BY position", Integer.class,
				listId);
	}

	@Test
	void returnsRepeatingCardsFinishedBeforeTodayToTopOfTodoInDoneOrder() throws Exception {
		jdbc.update("UPDATE cards SET list_entered_at = now() - interval '3 days'");
		insertCard(3, "ストレッチ", 1, "daily", "now() - interval '1 day'");
		insertCard(3, "今日やった日記", 2, "daily", "now()");
		insertCard(3, "日記", 3, "daily", "now() - interval '5 days'");
		// 「完了」以外のリストにある繰り返しのカードは動かさない
		insertCard(2, "作業中の繰り返し", 2, "daily", "now() - interval '1 day'");

		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			// 返すデータは、戻したあとのもの
			.andExpect(jsonPath("$.cards[0].text").value("ストレッチ"))
			.andExpect(jsonPath("$.cards[0].listId").value(1))
			.andExpect(jsonPath("$.cards[0].position").value(0))
			.andExpect(jsonPath("$.cards[0].repeat").value("daily"));

		assertThat(titlesOf(1)).containsExactly("ストレッチ", "日記", "買い物に行く", "レポートを書く", "部屋の掃除");
		assertThat(positionsOf(1)).containsExactly(0, 1, 2, 3, 4);
		// 繰り返さないカードと、今日「完了」に入れたカードは残り、上に詰める
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する", "今日やった日記");
		assertThat(positionsOf(3)).containsExactly(0, 1);
		assertThat(titlesOf(2)).containsExactly("アプリを作る", "API の設計を見直す", "作業中の繰り返し");

		// 戻したカードは「今のリストに入った日時」が今になる。ほかのカードは変えない
		assertThat(jdbc.queryForList("SELECT text FROM cards WHERE list_entered_at = now()", String.class))
			.containsExactlyInAnyOrder("ストレッチ", "日記", "今日やった日記");
	}

	@Test
	void returnsEveryOtherDayCardsTwoDaysAfterTheyWereFinished() throws Exception {
		// 1日おきのカードは、完了に入れた日の 2 日後に戻す。次の日（日本時間で昨日入れたもの）はまだ戻さない
		insertCard(3, "昨日の夜の1日おき", 1, "every_other_day", TODAY_START + " - interval '1 second'");
		insertCard(3, "おとといの朝の1日おき", 2, "every_other_day",
				TODAY_START + " - interval '2 days' + interval '1 second'");
		insertCard(3, "昨日の毎日", 3, "daily", TODAY_START + " - interval '1 second'");

		mockMvc.perform(get("/api/board"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.cards[0].text").value("おとといの朝の1日おき"))
			.andExpect(jsonPath("$.cards[0].repeat").value("every_other_day"));

		assertThat(titlesOf(1)).startsWith("おとといの朝の1日おき", "昨日の毎日");
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する", "昨日の夜の1日おき");
	}

	@Test
	void comparesDatesInJapanTime() throws Exception {
		// 日本時間で昨日の 23:59:59 に入れたものは戻し、今日の 0:00:01 に入れたものは戻さない
		insertCard(3, "昨日の夜", 1, "daily", TODAY_START + " - interval '1 second'");
		insertCard(3, "今日の朝", 2, "daily", TODAY_START + " + interval '1 second'");

		mockMvc.perform(get("/api/board")).andExpect(status().isOk());

		assertThat(titlesOf(1)).first().isEqualTo("昨日の夜");
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する", "今日の朝");
	}

	@Test
	void returnsOnlyOnceEvenIfLoadedAgain() throws Exception {
		insertCard(3, "ストレッチ", 1, "daily", "now() - interval '1 day'");

		mockMvc.perform(get("/api/board")).andExpect(status().isOk());
		mockMvc.perform(get("/api/board")).andExpect(status().isOk());

		assertThat(titlesOf(1)).containsExactly("ストレッチ", "買い物に行く", "レポートを書く", "部屋の掃除");
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する");
	}

	@Test
	void doesNothingWhenDoneOrTodoListIsMissing() throws Exception {
		insertCard(3, "ストレッチ", 1, "daily", "now() - interval '1 day'");
		jdbc.update("UPDATE lists SET name = 'おわり' WHERE id = 3");

		mockMvc.perform(get("/api/board")).andExpect(status().isOk());
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する", "ストレッチ");

		jdbc.update("UPDATE lists SET name = '完了' WHERE id = 3");
		jdbc.update("UPDATE lists SET name = 'あとで' WHERE id = 1");

		mockMvc.perform(get("/api/board")).andExpect(status().isOk());
		assertThat(titlesOf(3)).containsExactly("開発環境を用意する", "ストレッチ");
	}

	@Test
	void usesLeftmostListWhenNamesAreDuplicated() throws Exception {
		// テストデータは id を 1 から振り直しているので、足したリストは 4「やること」と 5「完了」になる
		jdbc.update("INSERT INTO lists (name, position) VALUES ('やること', 3), ('完了', 4)");
		insertCard(5, "右の完了の繰り返し", 0, "daily", "now() - interval '1 day'");
		insertCard(3, "左の完了の繰り返し", 1, "daily", "now() - interval '1 day'");

		mockMvc.perform(get("/api/board")).andExpect(status().isOk());

		assertThat(titlesOf(1)).first().isEqualTo("左の完了の繰り返し");
		assertThat(titlesOf(4)).isEmpty();
		assertThat(titlesOf(5)).containsExactly("右の完了の繰り返し");
	}

}
