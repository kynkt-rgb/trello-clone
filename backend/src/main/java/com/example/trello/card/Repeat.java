package com.example.trello.card;

import com.fasterxml.jackson.annotation.JsonValue;

/**
 * カードの繰り返し（UC-10）。繰り返さないときは、この型ではなく null で表す。
 * JSON とデータベースでは {@link #value()} の文字（"daily"・"every_other_day"）で表す（docs/data.md）。
 */
public enum Repeat {

	/** 毎日。「完了」に入れた次の日に「やること」へ戻す */
	DAILY("daily", 1),

	/** 1日おき。「完了」に入れた日の 2 日後に「やること」へ戻す */
	EVERY_OTHER_DAY("every_other_day", 2);

	private final String value;

	private final int intervalDays;

	Repeat(String value, int intervalDays) {
		this.value = value;
		this.intervalDays = intervalDays;
	}

	/** JSON とデータベースでの表し方。JSON を読むときも、この文字と同じものだけを受け付ける。 */
	@JsonValue
	public String value() {
		return value;
	}

	/** 「完了」に入れた日から何日後に「やること」へ戻すか */
	public int intervalDays() {
		return intervalDays;
	}

	/**
	 * 文字から繰り返しを探す。
	 *
	 * @throws IllegalArgumentException "daily"・"every_other_day" のどちらでもないとき
	 */
	public static Repeat fromValue(String value) {
		for (Repeat repeat : values()) {
			if (repeat.value.equals(value)) {
				return repeat;
			}
		}
		throw new IllegalArgumentException("繰り返しではない値です: " + value);
	}

}
