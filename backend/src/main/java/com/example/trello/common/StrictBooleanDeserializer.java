package com.example.trello.common;

import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

/**
 * JSON の true・false だけを Boolean として読む（null は、ここを通らずに null になる）。
 * Jackson はふつう "true" などの文字や 1・0 の数も Boolean に変えてしまうので、それを受け付けないようにする。
 * 受け付けないときは MismatchedInputException になり、{@link ApiExceptionHandler} が 400 にする。
 */
public class StrictBooleanDeserializer extends ValueDeserializer<Boolean> {

	@Override
	public Boolean deserialize(JsonParser parser, DeserializationContext context) {
		JsonToken token = parser.currentToken();
		if (token == JsonToken.VALUE_TRUE) {
			return Boolean.TRUE;
		}
		if (token == JsonToken.VALUE_FALSE) {
			return Boolean.FALSE;
		}
		return (Boolean) context.handleUnexpectedToken(Boolean.class, parser);
	}

}
