package com.example.trello.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import com.example.trello.card.Priority;

import tools.jackson.databind.exc.MismatchedInputException;

/**
 * API のエラーを、docs/data.md の「エラーのとき」の形（{@code { "message": "..." }}）にそろえて返す。
 * 個別に受けていない例外も、最後の {@link #handleOther(Exception)} で同じ形にする。
 */
@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	/** 入力のチェック（Bean Validation）に引っかかったとき。最初の1つの理由を返す。 */
	@ExceptionHandler(MethodArgumentNotValidException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ErrorResponse handleValidation(MethodArgumentNotValidException e) {
		String message = e.getBindingResult()
			.getFieldErrors()
			.stream()
			.map(error -> error.getDefaultMessage())
			.findFirst()
			.orElse("送られたデータが正しくありません");
		return new ErrorResponse(message);
	}

	/** JSON として読めない、優先順位が決まった値でない、繰り返すかが true・false でない、期限が正しい日付でない、など。 */
	@ExceptionHandler(HttpMessageNotReadableException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ErrorResponse handleNotReadable(HttpMessageNotReadableException e) {
		if (e.getCause() instanceof MismatchedInputException mismatch) {
			if (mismatch.getTargetType() == Priority.class) {
				return new ErrorResponse("優先順位は high・medium・low のどれかにしてください");
			}
			if (mismatch.getTargetType() == Boolean.class && isField(mismatch, "repeat")) {
				return new ErrorResponse("繰り返すかは true か false にしてください");
			}
		}
		return new ErrorResponse("送られたデータの形が正しくありません（期限は 2026-12-10 の形の日付にしてください）");
	}

	/** 読めなかった値が、その名前の項目のものか */
	private static boolean isField(MismatchedInputException e, String name) {
		var path = e.getPath();
		return !path.isEmpty() && name.equals(path.get(path.size() - 1).getPropertyName());
	}

	/** URL の id が数字でないとき（/api/lists/abc/cards など）。 */
	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ErrorResponse handleTypeMismatch(MethodArgumentTypeMismatchException e) {
		return new ErrorResponse("URL の id が正しくありません");
	}

	@ExceptionHandler(BadRequestException.class)
	@ResponseStatus(HttpStatus.BAD_REQUEST)
	public ErrorResponse handleBadRequest(BadRequestException e) {
		return new ErrorResponse(e.getMessage());
	}

	@ExceptionHandler(NotFoundException.class)
	@ResponseStatus(HttpStatus.NOT_FOUND)
	public ErrorResponse handleNotFound(NotFoundException e) {
		return new ErrorResponse(e.getMessage());
	}

	/**
	 * 上で受けていない例外すべて。
	 * Spring MVC が投げる例外（存在しない URL・使えないメソッドなど）は、決まっているステータスコードのまま返す。
	 * それ以外はサーバーの中の問題として 500 にする。中身はログにだけ出し、画面には決まったメッセージだけを返す。
	 */
	@ExceptionHandler(Exception.class)
	public ResponseEntity<ErrorResponse> handleOther(Exception e) {
		if (e instanceof org.springframework.web.ErrorResponse springError) {
			HttpStatusCode status = springError.getStatusCode();
			return ResponseEntity.status(status).body(new ErrorResponse(messageFor(status)));
		}
		log.error("API の処理中に、想定していないエラーが起きました", e);
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
			.body(new ErrorResponse("サーバーで問題が起きました。しばらくしてからもう一度お試しください"));
	}

	private static String messageFor(HttpStatusCode status) {
		return switch (status.value()) {
			case 404 -> "指定した URL が見つかりません";
			case 405 -> "この URL では、そのメソッドは使えません";
			case 415 -> "送られたデータの形式が正しくありません（Content-Type を application/json にしてください）";
			default -> status.is4xxClientError() ? "リクエストが正しくありません"
					: "サーバーで問題が起きました。しばらくしてからもう一度お試しください";
		};
	}

}
