package com.example.trello.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * 個別に受けていないエラーも、docs/data.md の「エラーのとき」の形（{@code { "message": "..." }}）で返すことを確かめる。
 */
@WebMvcTest(ApiExceptionHandlerTest.TestController.class)
@Import(ApiExceptionHandlerTest.TestController.class)
class ApiExceptionHandlerTest {

	@Autowired
	private MockMvc mockMvc;

	/** このテストのためだけの API。想定していない例外を投げる */
	@RestController
	static class TestController {

		@GetMapping("/api/test/broken")
		String broken() {
			throw new IllegalStateException("データベースのパスワードなど、画面に出してはいけない中身");
		}

		@PostMapping("/api/test/echo")
		Map<String, String> echo(@RequestBody Map<String, String> body) {
			return body;
		}

	}

	@Test
	void unknownUrlReturns404WithMessage() throws Exception {
		mockMvc.perform(get("/api/nothing"))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.message").value("指定した URL が見つかりません"));
	}

	@Test
	void wrongMethodReturns405WithMessage() throws Exception {
		mockMvc.perform(put("/api/test/broken"))
			.andExpect(status().isMethodNotAllowed())
			.andExpect(jsonPath("$.message").value("この URL では、そのメソッドは使えません"));
	}

	@Test
	void wrongContentTypeReturns415WithMessage() throws Exception {
		mockMvc.perform(post("/api/test/echo").contentType(MediaType.APPLICATION_PDF).content("abc"))
			.andExpect(status().isUnsupportedMediaType())
			.andExpect(jsonPath("$.message")
				.value("送られたデータの形式が正しくありません（Content-Type を application/json にしてください）"));
	}

	@Test
	void unexpectedExceptionReturns500WithoutDetails() throws Exception {
		mockMvc.perform(get("/api/test/broken"))
			.andExpect(status().isInternalServerError())
			.andExpect(jsonPath("$.message").value("サーバーで問題が起きました。しばらくしてからもう一度お試しください"))
			.andExpect(jsonPath("$.length()").value(1));
	}

}
