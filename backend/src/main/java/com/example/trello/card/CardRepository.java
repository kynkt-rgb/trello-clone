package com.example.trello.card;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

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

	/**
	 * いくつかのリストに入っているカードを id の小さい順に取り出し、トランザクションが終わるまでその行をロックする。
	 * 繰り返しのカードを戻すとき（「完了」と「やること」の 2 つのリスト）に使う。
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	List<Card> findWithLockByListIdInOrderByIdAsc(Collection<Long> listIds);

	/**
	 * カードの「今のリストに入った日時」（list_entered_at）を、データベースの時計で今にする。
	 * 書き込む前に、ほかの変更をデータベースへ書き出しておく（flushAutomatically）。
	 */
	@Modifying(flushAutomatically = true)
	@Query(value = "UPDATE cards SET list_entered_at = now() WHERE id IN (:ids)", nativeQuery = true)
	void touchListEnteredAt(Collection<Long> ids);

	/**
	 * そのリストにある、戻す時期が来た繰り返しのカードの id を、上から順に返す（UC-10）。
	 * 繰り返しが毎日なら今のリストに入った日の次の日以降、1日おきなら 2 日後以降（どちらも日本時間）のカード。
	 */
	@Query(value = REPEATING_CARDS_TO_RETURN + " ORDER BY position", nativeQuery = true)
	List<Long> findRepeatingCardIdsToReturn(Long listId);

	/** そのリストに、戻す時期が来た繰り返しのカードがあるか（UC-10）。ないときはロックせずに済ませるために使う。 */
	@Query(value = "SELECT EXISTS (" + REPEATING_CARDS_TO_RETURN + ")", nativeQuery = true)
	boolean existsRepeatingCardToReturn(Long listId);

	/** 戻す時期が来た繰り返しのカードを探す SQL（並び順は付けない）。日付は日本時間で比べる。 */
	String REPEATING_CARDS_TO_RETURN = """
			SELECT id FROM cards
			WHERE list_id = :listId
			  AND repeat IS NOT NULL
			  AND (list_entered_at AT TIME ZONE 'Asia/Tokyo')::date
			      + CASE repeat WHEN 'every_other_day' THEN 2 ELSE 1 END
			      <= (now() AT TIME ZONE 'Asia/Tokyo')::date""";

}
