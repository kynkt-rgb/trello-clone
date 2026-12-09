package com.example.trello.card;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SourceType;
import org.hibernate.annotations.UpdateTimestamp;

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

	/** 詳細。設定していなければ null。 */
	@Column(length = 2000)
	private String description;

	/** 優先順位。設定していなければ null。データベースには "high"・"medium"・"low" で入れる（{@link PriorityConverter}）。 */
	@Column(length = 10)
	private Priority priority;

	/** 期限。設定していなければ null。 */
	private LocalDate due;

	/** 作った日時。作るときにデータベースの時計で入れる。 */
	@CreationTimestamp(source = SourceType.DB)
	@Column(name = "created_at", nullable = false, updatable = false)
	private OffsetDateTime createdAt;

	/** 最後に変えた日時。作るときと、中身が変わって保存するときに、データベースの時計で入れる。 */
	@UpdateTimestamp(source = SourceType.DB)
	@Column(name = "updated_at", nullable = false)
	private OffsetDateTime updatedAt;

	protected Card() {
	}

	/**
	 * 新しいカードを作る。id はデータベースが、作った日時・最後に変えた日時は保存するときに入る。
	 */
	public Card(Long listId, String text, String description, int position, Priority priority, LocalDate due) {
		this.listId = listId;
		this.text = text;
		this.description = description;
		this.position = position;
		this.priority = priority;
		this.due = due;
	}

	/**
	 * タイトル・詳細・優先順位・期限を書き換える（UC-08 カードを編集する）。最後に変えた日時は保存するときに入る。
	 * 入っているリストと並び順は変えない。
	 */
	public void update(String text, String description, Priority priority, LocalDate due) {
		this.text = text;
		this.description = description;
		this.priority = priority;
		this.due = due;
	}

	/**
	 * 入っているリストと並び順を変える（UC-04 カードを移動する）。
	 * 本当に変わったときだけ書き換える。変わらなければ保存されないので、最後に変えた日時も変わらない（並び順を振り直しただけで動かなかったカード）。
	 */
	public void placeAt(Long listId, int position) {
		if (this.listId.equals(listId) && this.position == position) {
			return;
		}
		this.listId = listId;
		this.position = position;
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

	public String getDescription() {
		return description;
	}

	public Priority getPriority() {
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
