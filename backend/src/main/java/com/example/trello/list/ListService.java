package com.example.trello.list;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.trello.card.Card;
import com.example.trello.card.CardRepository;
import com.example.trello.common.BadRequestException;
import com.example.trello.common.NotFoundException;

@Service
public class ListService {

	private final BoardListRepository listRepository;

	private final CardRepository cardRepository;

	public ListService(BoardListRepository listRepository, CardRepository cardRepository) {
		this.listRepository = listRepository;
		this.cardRepository = cardRepository;
	}

	/**
	 * 一番右にリストを作って保存する（UC-05 リストを追加する）。
	 * position は今あるリストの数にする（0 から数えるので一番右になる）。名前は前後の空白を取り除いて保存する。
	 * 同時に追加されても position がぶつからないよう、先に lists テーブルをロックしてから数える。
	 *
	 */
	@Transactional
	public ListResponse create(CreateListRequest request) {
		String name = request.name().strip();

		listRepository.lockTable();
		int position = (int) listRepository.count();
		return ListResponse.from(listRepository.save(new BoardList(name, position)));
	}

	/**
	 * リストの名前を書き換えて保存する（UC-06 リストの名前を変える）。名前は前後の空白を取り除いて保存する。
	 * 並び順（position）と中のカードは変えない。
	 *
	 * @throws NotFoundException 指定した id のリストがないとき
	 */
	@Transactional
	public ListResponse rename(Long id, UpdateListRequest request) {
		String name = request.name().strip();
		BoardList list = listRepository.findById(id)
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		list.rename(name);
		// すぐにデータベースへ書き込み、書き込めなかったときはここでエラーにする
		return ListResponse.from(listRepository.saveAndFlush(list));
	}

	/**
	 * リストを中のカードごと消す（UC-07 リストを削除する）。物理削除なので元には戻せない。
	 * 中のカードは、データベースの ON DELETE CASCADE で一緒に消える。残りのリストの position を 0 から振り直す。
	 *
	 * 同時に操作しても待ち続けたり並び順が崩れたりしないよう、ほかの操作と同じ順番でロックする。
	 * 1. 消すリストのカードの行（カードの移動・削除・並び替えと同じく、カード → リストの順にするため先に取る）
	 * 2. lists テーブル（リストの追加と順番待ちにして、追加したリストの position とぶつからないようにする）
	 * 3. すべてのリストの行を id の順に（カードの移動と同じ順）
	 * カードをロックしてからリストをロックするまでの間にカードが出入りしていたら、ロックしていないカードを消すことになるので、
	 * 消さずにもう一度試してもらう。
	 *
	 * @throws NotFoundException 指定した id のリストがないとき
	 * @throws BadRequestException ロックしている間に、リストのカードが出入りしたとき
	 */
	@Transactional
	public void delete(Long id) {
		if (!listRepository.existsById(id)) {
			throw new NotFoundException("指定したリストが見つかりません");
		}
		List<Card> lockedCards = cardRepository.findWithLockByListIdOrderByIdAsc(id);
		listRepository.lockTable();
		List<BoardList> lists = listRepository.findAllWithLockByOrderByIdAsc();
		BoardList target = lists.stream()
			.filter(l -> l.getId().equals(id))
			.findFirst()
			.orElseThrow(() -> new NotFoundException("指定したリストが見つかりません"));

		List<Long> cardIds = cardRepository.findByListIdOrderByPositionAsc(id).stream().map(Card::getId).sorted().toList();
		if (!cardIds.equals(lockedCards.stream().map(Card::getId).toList())) {
			throw new BadRequestException("リストのカードが変わったため、削除できませんでした。もう一度お試しください");
		}

		listRepository.delete(target);
		listRepository.flush();

		List<BoardList> rest = lists.stream()
			.filter(l -> !l.getId().equals(id))
			.sorted((a, b) -> Integer.compare(a.getPosition(), b.getPosition()))
			.toList();
		for (int i = 0; i < rest.size(); i++) {
			rest.get(i).moveTo(i);
		}
		listRepository.flush();
	}


	/**
	 * リストを、送られた id の順（左から）に並べ直す（UC-11 リストを並べ替える）。position を 0 から振り直す。
	 * 送られた id が、すべてのリストを過不足なく 1 回ずつ含んでいるかを確かめてから保存する。
	 * 画面が古いまま（別の画面でリストを足した・消したなど）だと合わないので、そのときは 400 にして読み込み直してもらう。
	 *
	 * 同時に操作しても並び順が崩れないよう、リストの削除と同じく、先に lists テーブル（リストの追加と順番待ち）、
	 * 次にすべてのリストの行を id の順にロックする。
	 *
	 * @throws BadRequestException 送られた id が、すべてのリストと合わないとき
	 */
	@Transactional
	public ReorderListsResponse reorder(ReorderListsRequest request) {
		listRepository.lockTable();
		List<BoardList> lists = listRepository.findAllWithLockByOrderByIdAsc();

		List<Long> listIds = request.listIds();
		Set<Long> requested = new HashSet<>(listIds);
		if (requested.size() != listIds.size()) {
			throw new BadRequestException("同じリストが 2 回以上入っています");
		}
		Map<Long, BoardList> byId = new HashMap<>();
		lists.forEach(l -> byId.put(l.getId(), l));
		if (!requested.equals(byId.keySet())) {
			throw new BadRequestException("並べるリストが、ボードのリストと合っていません。ボードを読み込み直してください");
		}

		for (int i = 0; i < listIds.size(); i++) {
			byId.get(listIds.get(i)).moveTo(i);
		}
		listRepository.flush();

		return new ReorderListsResponse(
				listRepository.findAllByOrderByPositionAsc().stream().map(ListResponse::from).toList());
	}

}
