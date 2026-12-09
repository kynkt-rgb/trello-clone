package com.example.trello.card;

import com.fasterxml.jackson.annotation.JsonValue;

/**
 * カードの優先順位（高・中・低）。設定していないときは、この型ではなく null で表す。
 * JSON とデータベースでは {@link #value()} の小文字の文字（"high"・"medium"・"low"）で表す（docs/data.md）。
 */
public enum Priority {

	HIGH("high"), MEDIUM("medium"), LOW("low");

	private final String value;

	Priority(String value) {
		this.value = value;
	}

	/** JSON とデータベースでの表し方。JSON を読むときも、この文字と同じものだけを受け付ける。 */
	@JsonValue
	public String value() {
		return value;
	}

	/**
	 * 小文字の文字から優先順位を探す。
	 *
	 * @throws IllegalArgumentException "high"・"medium"・"low" のどれでもないとき
	 */
	public static Priority fromValue(String value) {
		for (Priority priority : values()) {
			if (priority.value.equals(value)) {
				return priority;
			}
		}
		throw new IllegalArgumentException("優先順位ではない値です: " + value);
	}

}
