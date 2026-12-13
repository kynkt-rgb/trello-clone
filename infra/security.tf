# ⑤ セキュリティグループ：EC2 の門番（ファイアウォール）
# 入ってくる通信は、ここで「許可」したものだけが通る。書いていないものは全部止まる
#
# - 22 番（SSH・サーバーにリモートで入る）：自分の PC の IP アドレスからだけ
# - 80 番（HTTP・Web 画面）：まだアプリを置かないので、今は自分の PC の IP アドレスからだけ
#   （このアプリにはログイン機能がないため。誰に公開するかは、デプロイのときに決める）
# - 8080 番（Spring Boot）・5432 番（PostgreSQL）は開けない（あとで EC2 の中だけで使う）

resource "aws_security_group" "app" {
  name        = "${var.project}-app-sg"
  description = "SSH and HTTP only from my IP"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-app-sg" }
}

# 入ってくる通信（インバウンド）のルール：SSH
resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.app.id
  description       = "SSH from my IP"
  cidr_ipv4         = "${var.my_ip}/32" # /32 は「この IP アドレス 1 つだけ」
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

# 入ってくる通信（インバウンド）のルール：HTTP
resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.app.id
  description       = "HTTP from my IP"
  cidr_ipv4         = "${var.my_ip}/32"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

# 出ていく通信（アウトバウンド）のルール：全部許可
# EC2 がソフトをダウンロードしたり、OS を更新したりするのに使う
resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.app.id
  description       = "All outbound"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1" # -1 は「すべての種類の通信」
}

# --- RDS 用 ---
# ⑧ RDS の門番：5432 番（PostgreSQL）に入れるのは、上の EC2 の門番（app）がついたものだけ
# IP アドレスではなく「門番の名前」で指定するので、EC2 を作り直して IP が変わってもそのまま使える
# 自分の PC の IP やインターネット（0.0.0.0/0）からのルールは書かない
# 出ていくルール（egress）も書かない（RDS から外へ話しかけることはないため）

resource "aws_security_group" "db" {
  name        = "${var.project}-db-sg"
  description = "PostgreSQL only from the app EC2"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project}-db-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  description                  = "PostgreSQL from app EC2 only"
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
