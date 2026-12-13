# apply のあとに表示する値（terraform output でもう一度見られる）

output "public_ip" {
  description = "EC2 の公開 IP アドレス（EC2 を止めて起動し直すと変わる）"
  value       = aws_instance.app.public_ip
}

output "ssh_command" {
  description = "EC2 に入るコマンド"
  value       = "ssh -i ${trimsuffix(var.public_key_path, ".pub")} ec2-user@${aws_instance.app.public_ip}"
}
