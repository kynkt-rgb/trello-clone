package com.example.trello.common;

import static java.lang.annotation.ElementType.ANNOTATION_TYPE;
import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.METHOD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/**
 * 文字の長さの上限を確かめる入力のチェック（Bean Validation）。docs/data.md の「6. 入力のチェック」の数え方にそろえる。
 * <ul>
 * <li>前後の空白を取り除いたあとで数える（保存するときも取り除くため）</li>
 * <li>絵文字なども 1 文字として数える（PostgreSQL の VARCHAR(n) と同じ数え方）</li>
 * </ul>
 * 標準の {@code @Size} は、前後の空白を含め、絵文字などを 2 文字として数えるので使わない。null はチェックしない。
 */
@Documented
@Constraint(validatedBy = MaxCharsValidator.class)
@Target({ FIELD, METHOD, PARAMETER, ANNOTATION_TYPE })
@Retention(RUNTIME)
public @interface MaxChars {

	/** 文字の数の上限 */
	int value();

	String message();

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};

}
