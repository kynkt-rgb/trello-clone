package com.example.trello.card;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/**
 * 優先順位を、データベースの priority 列の値（"high"・"medium"・"low"。設定なしは NULL）と相互に変える。
 * {@code @Enumerated(EnumType.STRING)} だと大文字の "HIGH" になり、CHECK 制約に合わないため、自分で変える。
 */
@Converter(autoApply = true)
public class PriorityConverter implements AttributeConverter<Priority, String> {

	@Override
	public String convertToDatabaseColumn(Priority priority) {
		return priority == null ? null : priority.value();
	}

	@Override
	public Priority convertToEntityAttribute(String value) {
		return value == null ? null : Priority.fromValue(value);
	}

}
