package com.example.trello.list;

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

	/** 作った日時。作るときにデータベースの時計で入れる。 */
	@CreationTimestamp(source = SourceType.DB)
	@Column(name = "created_at", nullable = false, updatable = false)
	private OffsetDateTime createdAt;

	/** 最後に変えた日時。作るときと、中身が変わって保存するときに、データベースの時計で入れる。 */
	@UpdateTimestamp(source = SourceType.DB)
	@Column(name = "updated_at", nullable = false)
	private OffsetDateTime updatedAt;

	protected BoardList() {
	}

	public BoardList(String name, int position) {
		this.name = name;
		this.position = position;
	}

	/** 名前を書き換える（並び順は変えない）。最後に変えた日時は保存するときに入る。 */
	public void rename(String name) {
		this.name = name;
	}

	/** 並び順を変える。変わらないときは何もしない（保存されないので、最後に変えた日時も変わらない）。 */
	public void moveTo(int position) {
		if (this.position == position) {
			return;
		}
		this.position = position;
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
