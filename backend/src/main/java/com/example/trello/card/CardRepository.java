package com.example.trello.card;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CardRepository extends JpaRepository<Card, Long> {

	/** すべてのカードを、リストごと・リストの中の並び順で返す。 */
	List<Card> findAllByOrderByListIdAscPositionAsc();

	/** そのリストに入っているカードの数。 */
	int countByListId(Long listId);

}
