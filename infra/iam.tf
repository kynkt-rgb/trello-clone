# ⑪ IAM ロール：EC2 に持たせる「権限の札」
# EC2 が Secrets Manager から DB のパスワードを読めるようにする
# 札を持った EC2 には、AWS が期限つきの鍵を自動で渡すので、EC2 にアクセスキーを置かなくてよい

# 「この札を使ってよいのは EC2 だけ」という決まり（信頼ポリシー）
data "aws_iam_policy_document" "ec2_assume" {
  statement {
    actions = ["sts:AssumeRole"] # AssumeRole ＝ 札を受け取って、その権限で動く

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "app" {
  name               = "${var.project}-app-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume.json

  tags = { Name = "${var.project}-app-role" }
}

# 札でできること（権限ポリシー）：RDS のパスワードが入った金庫 1 つを読むことだけ
# ほかの金庫を読む・書き換える・消す、などはできない（必要なものだけ許す ＝ 最小権限）
data "aws_iam_policy_document" "read_db_secret" {
  statement {
    actions   = ["secretsmanager:GetSecretValue"]
    resources = [aws_db_instance.main.master_user_secret[0].secret_arn]
  }
}

resource "aws_iam_role_policy" "read_db_secret" {
  name   = "read-db-secret"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.read_db_secret.json
}

# インスタンスプロファイル：札を EC2 に持たせるための入れ物
resource "aws_iam_instance_profile" "app" {
  name = "${var.project}-app-profile"
  role = aws_iam_role.app.name
}
