# apply のあとに表示する値（terraform output でもう一度見られる）

output "public_ip" {
  description = "EC2 の公開 IP アドレス（EC2 を止めて起動し直すと変わる）"
  value       = aws_instance.app.public_ip
}

output "ssh_command" {
  description = "EC2 に入るコマンド"
  value       = "ssh -i ${trimsuffix(var.public_key_path, ".pub")} ec2-user@${aws_instance.app.public_ip}"
}

output "db_address" {
  description = "RDS の接続先（EC2 の中からだけつながる）"
  value       = aws_db_instance.main.address
}

output "db_name" {
  description = "データベースの名前"
  value       = aws_db_instance.main.db_name
}

output "db_username" {
  description = "DB のユーザー名"
  value       = aws_db_instance.main.username
}

output "db_secret_arn" {
  description = "DB のパスワードが入っている Secrets Manager の場所（パスワードそのものは表示しない）"
  value       = aws_db_instance.main.master_user_secret[0].secret_arn
}
