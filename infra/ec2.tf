# ⑥ EC2：借りるサーバー 1 台
# Amazon Linux 2023・t3.micro（無料プランの対象）
# 起動したときに Java・Node.js・Nginx を入れる（user_data.sh）。アプリはまだ入れない（デプロイはあとで）
# Elastic IP（固定の公開 IP）は使わない。止めていても料金がかかるため

# いちばん新しい Amazon Linux 2023（x86_64 用）のイメージ（AMI）を探す
# data なので、作るのではなく AWS に聞いて読むだけ
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"] # Amazon が公開しているものだけ（知らない人が作ったものは使わない）

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

# PC で作った SSH の公開鍵を AWS に登録する（秘密鍵は PC から出さない）
resource "aws_key_pair" "main" {
  key_name   = "${var.project}-key"
  public_key = file(pathexpand(var.public_key_path))
}

resource "aws_instance" "app" {
  ami           = data.aws_ami.al2023.id
  instance_type = var.instance_type

  # ②のパブリックサブネットに置き、⑤の門番をつける
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.app.id]

  # SSH で入るときに使う鍵
  key_name = aws_key_pair.main.key_name

  # ⑪の権限の札（DB のパスワードを読んでよい）を持たせる。つけ外ししても EC2 は作り直さない
  iam_instance_profile = aws_iam_instance_profile.app.name

  # 起動したときに 1 回だけ動く準備の手順（スワップ・Java・Node.js・Nginx を入れる）
  user_data = templatefile("${path.module}/user_data.sh", {
    java_version = var.java_version
    node_version = var.node_version
  })
  # user_data は最初の起動でしか動かないので、書き換えたら EC2 を作り直す
  user_data_replace_on_change = true

  # ディスク（gp3 は今の標準の種類。無料プランの対象は 30GB まで）
  root_block_device {
    volume_type = "gp3"
    volume_size = 20
    encrypted   = true # 中身を暗号化して保存する
  }

  # サーバーの中から自分の情報を読む仕組み（IMDS）を、安全な方式（v2）だけにする
  metadata_options {
    http_tokens = "required"
  }

  tags = { Name = "${var.project}-ec2" }

  # 新しい AMI が出ても、勝手に EC2 を作り直さない（作り直すと中身が消えるため）
  lifecycle {
    ignore_changes = [ami]
  }
}
