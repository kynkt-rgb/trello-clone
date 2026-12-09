package com.example.trello.card;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/**
 * 繰り返しを、データベースの repeat 列の値（"daily"・"every_other_day"。繰り返さないときは NULL）と相互に変える。
 * {@code @Enumerated(EnumType.STRING)} だと大文字の "DAILY" になり、CHECK 制約に合わないため、自分で変える。
 */
@Converter(autoApply = true)
public class RepeatConverter implements AttributeConverter<Repeat, String> {

	@Override
	public String convertToDatabaseColumn(Repeat repeat) {
		return repeat == null ? null : repeat.value();
	}

	@Override
	public Repeat convertToEntityAttribute(String value) {
		return value == null ? null : Repeat.fromValue(value);
	}

}
