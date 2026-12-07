package com.example.trello.common;

/**
 * 送られたデータが、入力のチェック（Bean Validation）では見つけられない理由で正しくないときに投げる
 * （移動先の位置が、そのリストのカードの数より大きいときなど）。{@link ApiExceptionHandler} が 400 Bad Request にする。
 */
public class BadRequestException extends RuntimeException {

	public BadRequestException(String message) {
		super(message);
	}

}
