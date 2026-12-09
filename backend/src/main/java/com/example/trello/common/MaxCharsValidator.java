package com.example.trello.common;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/**
 * {@link MaxChars} のチェックの中身。前後の空白を取り除いた文字の数が、上限以下かを確かめる。
 */
public class MaxCharsValidator implements ConstraintValidator<MaxChars, String> {

	private int max;

	@Override
	public void initialize(MaxChars annotation) {
		this.max = annotation.value();
	}

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		if (value == null) {
			return true;
		}
		String stripped = value.strip();
		return stripped.codePointCount(0, stripped.length()) <= max;
	}

}
