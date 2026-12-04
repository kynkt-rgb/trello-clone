package com.example.trello.card;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * カード（cards テーブル）。
 * どのリストに入っているかは、リストのオブジェクトではなく id（listId）で持つ。
 */
@Entity
@Table(name = "cards")
public class Card {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "list_id", nullable = false)
	private Long listId;

	@Column(nullable = false, length = 500)
	private String text;

	@Column(nullable = false)
	private int position;

	/** 優先順位。"high"・"medium"・"low" のどれか。設定していなければ null。 */
	@Column(length = 10)
	private String priority;

	/** 期限。設定していなければ null。 */
	private LocalDate due;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private OffsetDateTime createdAt;

	@Column(name = "updated_at", nullable = false, insertable = false)
	private OffsetDateTime updatedAt;

	protected Card() {
	}

	public Long getId() {
		return id;
	}

	public Long getListId() {
		return listId;
	}

	public String getText() {
		return text;
	}

	public int getPosition() {
		return position;
	}

	public String getPriority() {
		return priority;
	}

	public LocalDate getDue() {
		return due;
	}

	public OffsetDateTime getCreatedAt() {
		return createdAt;
	}

	public OffsetDateTime getUpdatedAt() {
		return updatedAt;
	}

}
