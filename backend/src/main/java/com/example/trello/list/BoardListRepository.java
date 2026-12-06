package com.example.trello.list;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface BoardListRepository extends JpaRepository<BoardList, Long> {

	/** すべてのリストを左から順（position の小さい順）に返す。 */
	List<BoardList> findAllByOrderByPositionAsc();

	/**
	 * リストを取り出し、トランザクションが終わるまでその行をロックする（SELECT ... FOR UPDATE）。
	 * 同じリストにカードを同時に足したとき、position がぶつからないように順番待ちさせるために使う。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<BoardList> findWithLockById(Long id);

}
