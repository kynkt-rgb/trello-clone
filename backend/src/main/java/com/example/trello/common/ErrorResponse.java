package com.example.trello.common;

/**
 * エラーのときに返すデータ。{@code { "message": "..." }} の形（docs/data.md の「エラーのとき」）。
 */
public record ErrorResponse(String message) {
}
