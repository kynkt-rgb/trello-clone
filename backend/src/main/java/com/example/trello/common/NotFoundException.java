package com.example.trello.common;

/**
 * 指定した id のリストやカードがないときに投げる。{@link ApiExceptionHandler} が 404 Not Found にする。
 */
public class NotFoundException extends RuntimeException {

	public NotFoundException(String message) {
		super(message);
	}

}
