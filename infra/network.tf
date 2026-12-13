# ネットワーク
# NAT Gateway は使わない（EC2 をパブリックサブネットに置くので不要。月 45 ドルくらいかかるため）

# ① VPC：AWS の中に作る、自分専用のネットワーク
resource "aws_vpc" "main" {
  # このネットワークで使う IP アドレスの範囲（10.0.0.0 〜 10.0.255.255 の 65,536 個）
  cidr_block = "10.0.0.0/16"

  # VPC の中で名前解決（ドメイン名 → IP アドレス）を使えるようにする
  enable_dns_support = true
  # EC2 に「ip-10-0-1-23.ap-northeast-1.compute.internal」のような名前をつける
  enable_dns_hostnames = true

  tags = { Name = "${var.project}-vpc" }
}

# ③ インターネットゲートウェイ：VPC とインターネットをつなぐ出入り口
# VPC 1 つにつき 1 つだけつけられる
resource "aws_internet_gateway" "main" {
  # ①の VPC に取りつける
  vpc_id = aws_vpc.main.id

  tags = { Name = "${var.project}-igw" }
}

# 東京リージョンで、今使える AZ（データセンターの場所）の一覧を AWS に聞く
# data は「作る」のではなく「調べて読む」だけ
data "aws_availability_zones" "available" {
  state = "available"
}

# ② パブリックサブネット：VPC の中の区画。EC2 を置く
# 「パブリック」になるのは、このあとのルートテーブルでインターネットゲートウェイへの道をつないだとき
resource "aws_subnet" "public" {
  # ①の VPC の中に作る
  vpc_id = aws_vpc.main.id

  # VPC の範囲（10.0.0.0/16）の一部を切り出す（10.0.1.0 〜 10.0.1.255 の 256 個）
  cidr_block = "10.0.1.0/24"

  # 一覧の 1 番目の AZ（ふつうは ap-northeast-1a）に置く
  availability_zone = data.aws_availability_zones.available.names[0]

  # ここで起動した EC2 に、インターネットから届く公開 IP アドレスを自動でつける
  # NAT Gateway を使わずに EC2 が外とやりとりするために必要
  map_public_ip_on_launch = true

  tags = { Name = "${var.project}-public" }
}

# ④ ルートテーブル：通信の行き先の道案内（パブリックサブネット用）
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  # VPC の外あて（0.0.0.0/0 ＝ どこでも）の通信は、③のインターネットゲートウェイへ送る
  # VPC の中どうし（10.0.0.0/16 → local）の道は、AWS が自動で入れるので書かない
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = { Name = "${var.project}-public-rt" }
}

# ルートテーブルとサブネットを結びつける
# これで②のサブネットが、④の道案内を使うようになる（＝ 本当の意味でパブリックになる）
resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# ⑦ プライベートサブネット：RDS を置く、インターネットとつながらない区画
# RDS は「別々の AZ にあるサブネットを 2 つ以上」求めるので 2 つ作る（RDS 本体は 1 台だけ）
# ルートテーブルを結びつけないので、メインルートテーブル（local だけ）を使う
# → VPC の中どうしの道しかなく、インターネットとは行き来できない
resource "aws_subnet" "private" {
  # 同じ形のものを 2 つ作る。count.index は 0、1 と順に変わる
  count = 2

  vpc_id = aws_vpc.main.id

  # 1 つ目は 10.0.11.0/24、2 つ目は 10.0.12.0/24
  cidr_block = "10.0.${11 + count.index}.0/24"

  # 1 つ目は一覧の 1 番目の AZ（EC2 と同じ）、2 つ目は 2 番目の AZ
  availability_zone = data.aws_availability_zones.available.names[count.index]

  # 公開 IP はつけない（map_public_ip_on_launch は書かない＝ false）

  tags = { Name = "${var.project}-private-${count.index + 1}" }
}
