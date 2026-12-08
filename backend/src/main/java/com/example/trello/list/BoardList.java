package com.example.trello.list;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * リスト（lists テーブル）。
 * Java の {@code java.util.List} と名前がぶつからないように、クラス名は BoardList にしている。
 */
@Entity
@Table(name = "lists")
public class BoardList {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String name;

	@Column(nullable = false)
	private int position;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private OffsetDateTime createdAt;

	@Column(name = "updated_at", nullable = false, insertable = false)
	private OffsetDateTime updatedAt;

	protected BoardList() {
	}

	public BoardList(String name, int position) {
		this.name = name;
		this.position = position;
	}

	/** 名前を書き換え、最後に変えた日時を今にする（並び順は変えない）。 */
	public void rename(String name) {
		this.name = name;
		this.updatedAt = OffsetDateTime.now();
	}

	/** 並び順を変える。変わらないときは何もしない（最後に変えた日時も変えない）。 */
	public void moveTo(int position) {
		if (this.position == position) {
			return;
		}
		this.position = position;
		this.updatedAt = OffsetDateTime.now();
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public int getPosition() {
		return position;
	}

	public OffsetDateTime getCreatedAt() {
		return createdAt;
	}

	public OffsetDateTime getUpdatedAt() {
		return updatedAt;
	}

}
