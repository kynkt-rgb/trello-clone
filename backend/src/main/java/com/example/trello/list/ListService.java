package com.example.trello.list;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.common.BadRequestException;
import com.example.trello.common.NotFoundException;

@Service
public class ListService {

	/** リストの名前の長さの上限（lists.name の VARCHAR(100) と同じ）。 */
	static final int NAME_MAX_LENGTH = 100;

	private final BoardListRepository listRepository;

	public ListService(BoardListRepository listRepository) {
		this.listRepository = listRepository;
	}

	/**
	 * 一番右にリストを作って保存する（UC-05 リストを追加する）。
	 * position は今あるリストの数にする（0 から数えるので一番右になる）。名前は前後の空白を取り除いて保存する。
	 * 同時に追加されても position がぶつからないよう、先に lists テーブルをロックしてから数える。
	 *
	 * @throws BadRequestException 前後の空白を取り除いた名前が 100 文字より長いとき
	 */
	@Transactional
	public ListResponse create(CreateListRequest request) {
		String name = normalizeName(request.name());

		listRepository.lockTable();
		int position = (int) listRepository.count();
		return ListResponse.from(listRepository.save(new BoardList(name, position)));
	}

	/**
	 * リストの名前を書き換えて保存する（UC-06 リストの名前を変える）。名前は前後の空白を取り除いて保存する。
	 * 並び順（position）と中のカードは変えない。
	 *
	 * @throws NotFoundException 指定した id のリストがないとき
	 * @throws BadRequestException 前後の空白を取り除いた名前が 100 文字より長いとき
	 */
	@Transactional
	public ListResponse rename(Long id, UpdateListRequest request) {
		String name = normalizeName(request.name());
		BoardList list = listRepository.findById(id)
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		list.rename(name);
		// すぐにデータベースへ書き込み、書き込めなかったときはここでエラーにする
		return ListResponse.from(listRepository.saveAndFlush(list));
	}

	/**
	 * 名前の前後の空白を取り除き、長さを確かめる（空・空白だけかは、リクエストの @NotBlank で確かめ済み）。
	 *
	 * @throws BadRequestException 前後の空白を取り除いた名前が 100 文字より長いとき
	 */
	private static String normalizeName(String raw) {
		String name = raw.strip();
		// データベースと同じく、文字の数（絵文字なども 1 文字）で数える
		if (name.codePointCount(0, name.length()) > NAME_MAX_LENGTH) {
			throw new BadRequestException("リストの名前は" + NAME_MAX_LENGTH + "文字以内で入力してください");
		}
		return name;
	}

}
