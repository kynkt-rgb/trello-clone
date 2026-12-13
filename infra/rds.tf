# RDS（PostgreSQL 18）1 台。db.t4g.micro・シングル AZ・gp3 20GB・インターネットに公開しない

# ⑨ DB サブネットグループ：RDS を置いてよいサブネットのまとまり（⑦のプライベートサブネット 2 つ）
resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-db-subnets"
  subnet_ids = aws_subnet.private[*].id # [*] は「count で作った全部」

  tags = { Name = "${var.project}-db-subnets" }
}

# ⑩ RDS 本体
resource "aws_db_instance" "main" {
  identifier     = "${var.project}-db"
  engine         = "postgres"
  engine_version = var.db_engine_version
  instance_class = var.db_instance_class

  db_name  = var.db_name
  username = var.db_username

  # パスワードは AWS が作って Secrets Manager（パスワードの金庫）にしまう
  # コードにも tfstate にもパスワードが残らない
  manage_master_user_password = true

  # ディスク（最小の 20GB。無料プランの対象も 20GB まで）
  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true

  # 置き場所：プライベートサブネット、EC2 と同じ AZ、外には公開しない
  db_subnet_group_name   = aws_db_subnet_group.main.name
  availability_zone      = aws_subnet.public.availability_zone
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = false # 予備の DB は置かない（料金が 2 倍になるため）

  # 版を手元と同じに保つため、AWS に勝手に上げさせない
  # （勝手に上がると、コードの版と違ってしまい、次の apply で下げようとしてエラーになる）
  # 安全のための修正を入れたいときは、db_engine_version を上げて apply する
  auto_minor_version_upgrade = false

  # 自動バックアップは 1 日分（無料プランのアカウントでは、これより長くできない）
  backup_retention_period = 1

  # 練習用なので、消すときに最後のバックアップは取らない・削除保護もしない
  skip_final_snapshot = true
  deletion_protection = false
  apply_immediately   = true

  tags = { Name = "${var.project}-db" }
}
