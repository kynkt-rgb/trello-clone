package com.example.trello.list;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BoardListRepository extends JpaRepository<BoardList, Long> {

	/** すべてのリストを左から順（position の小さい順）に返す。 */
	List<BoardList> findAllByOrderByPositionAsc();

}
