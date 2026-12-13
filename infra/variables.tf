# 入力（変数）。値を変えたいときは terraform.tfvars に書く

variable "region" {
  description = "AWS のリージョン（東京）"
  type        = string
  default     = "ap-northeast-1"
}

variable "project" {
  description = "作るものの名前の頭につける文字"
  type        = string
  default     = "trello-clone"
}

variable "my_ip" {
  description = "今使っている PC の IP アドレス。SSH・HTTP はここからだけ入れる（curl https://checkip.amazonaws.com で調べる）"
  type        = string
  # default は書かない（人によって違い、GitHub に載せたくないので terraform.tfvars に書く）

  validation {
    condition     = can(regex("^\\d{1,3}(\\.\\d{1,3}){3}$", var.my_ip))
    error_message = "my_ip は 203.0.113.10 のような IPv4 アドレスで書いてください（/32 はつけない）。"
  }
}

# --- EC2 ---

variable "instance_type" {
  description = "EC2 の大きさ（無料プランの対象で小さい t3.micro。CPU 2 つ・メモリ 1GB）"
  type        = string
  default     = "t3.micro"
}

variable "public_key_path" {
  description = "EC2 に登録する SSH 公開鍵の場所（ssh-keygen -t ed25519 -f ~/.ssh/trello-ec2 で作る）"
  type        = string
  default     = "~/.ssh/trello-ec2.pub"
}

variable "java_version" {
  description = "Java（Amazon Corretto）のバージョン（docs/tech-stack.md の JDK 25 に合わせる）"
  type        = string
  default     = "25"
}

variable "node_version" {
  description = "Node.js のバージョン（22 系の最新。https://nodejs.org/dist/latest-v22.x/ で調べる）"
  type        = string
  default     = "22.24.0"
}

# --- RDS ---

variable "db_name" {
  description = "最初に作るデータベースの名前（手元の .env の POSTGRES_DB に合わせる）"
  type        = string
  default     = "trello"
}

variable "db_username" {
  description = "DB にログインするユーザー名（手元の .env の POSTGRES_USER に合わせる）"
  type        = string
  default     = "trello"
}

variable "db_engine_version" {
  # "18" のように大きい番号だけにすると、最新ではなく AWS の「標準の版」（2026-12 の時点では 18.3）が選ばれる
  description = "PostgreSQL のバージョン（手元の Docker の postgres:18 と同じ 18.7。使える版は aws rds describe-db-engine-versions --engine postgres で調べる）"
  type        = string
  default     = "18.7"
}

variable "db_instance_class" {
  description = "RDS の大きさ（無料プランの対象で小さい db.t4g.micro。CPU 2 つ・メモリ 1GB）"
  type        = string
  default     = "db.t4g.micro"
}
