package com.example.trello.card;

import java.util.List;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface CardRepository extends JpaRepository<Card, Long> {

	/** すべてのカードを、リストごと・リストの中の並び順で返す。 */
	List<Card> findAllByOrderByListIdAscPositionAsc();

	/** そのリストに入っているカードの数。 */
	int countByListId(Long listId);

	/** そのリストに入っているカードを、上から順に返す。 */
	List<Card> findByListIdOrderByPositionAsc(Long listId);

	/**
	 * カードを取り出し、トランザクションが終わるまでその行をロックする（SELECT ... FOR UPDATE）。
	 * 同じカードを同時に動かしたとき、順番待ちさせるために使う。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Card> findWithLockById(Long id);

	/**
	 * そのリストに入っているカードを id の小さい順に取り出し、トランザクションが終わるまでその行をロックする（SELECT ... FOR UPDATE）。
	 * いつも同じ順（id の順）でロックするので、ロックを取り合って待ち続けることはない。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	List<Card> findWithLockByListIdOrderByIdAsc(Long listId);

}
