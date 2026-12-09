package com.example.trello.list;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface BoardListRepository extends JpaRepository<BoardList, Long> {

	/** その名前のリストのうち、一番左のものを返す（繰り返しのカードを戻すとき、「完了」「やること」を探すのに使う）。 */
	Optional<BoardList> findFirstByNameOrderByPositionAsc(String name);

	/** すべてのリストを左から順（position の小さい順）に返す。 */
	List<BoardList> findAllByOrderByPositionAsc();

	/**
	 * リストを取り出し、トランザクションが終わるまでその行をロックする（SELECT ... FOR UPDATE）。
	 * 同じリストにカードを同時に足したとき、position がぶつからないように順番待ちさせるために使う。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<BoardList> findWithLockById(Long id);

	/**
	 * すべてのリストを id の小さい順に取り出し、トランザクションが終わるまでその行をロックする（SELECT ... FOR UPDATE）。
	 * カードの移動と同じく id の順でロックするので、ロックを取り合って待ち続けることはない。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	List<BoardList> findAllWithLockByOrderByIdAsc();

	/**
	 * lists テーブル全体を、トランザクションが終わるまでロックする（ほかの「リストの追加」はここで順番待ちになる）。
	 * リストを足すときに数えた position が、同時に足したリストとぶつからないようにするために使う。
	 * カードの操作が使う行のロック（SELECT ... FOR UPDATE）とはぶつからないモードにしている。
	 */
	@Modifying
	@Query(value = "LOCK TABLE lists IN SHARE ROW EXCLUSIVE MODE", nativeQuery = true)
	void lockTable();

}
