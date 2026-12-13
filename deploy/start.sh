#!/bin/bash
# バックエンド（Spring Boot）を起動するスクリプト。systemd（trello.service）が trello ユーザーで動かす
#
# 1. Secrets Manager（金庫）から DB のユーザー名とパスワードを読む
#    EC2 に持たせた IAM ロールの権限で読むので、アクセスキーはいらない
# 2. それを環境変数にして、java を起動する
#    パスワードはファイルに書かず、このプロセスの環境変数にだけ置く
#    （環境変数を読めるのは、同じユーザー（trello）と root だけ）
#
# 使う設定（/etc/trello/trello.env。deploy.sh が作り、systemd が環境変数として渡す）
#   AWS_REGION / DB_SECRET_ARN / SPRING_DATASOURCE_URL / SERVER_ADDRESS / JAVA_OPTS

set -euo pipefail

# 金庫の中身（{"username": "...", "password": "..."} という形の JSON）を読む
secret_json="$(aws secretsmanager get-secret-value \
  --region "$AWS_REGION" --secret-id "$DB_SECRET_ARN" \
  --query SecretString --output text)"

# JSON から取り出して、application.yml が読む名前の環境変数にする
POSTGRES_USER="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["username"])' <<<"$secret_json")"
POSTGRES_PASSWORD="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["password"])' <<<"$secret_json")"
export POSTGRES_USER POSTGRES_PASSWORD
unset secret_json

# exec: このスクリプトを java に置き換える（systemd が java を直接見守れるように）
# JAVA_OPTS はわざと "" で囲まない（-Xmx384m -XX:+UseSerialGC のように、空白で分けて渡したいため）
# shellcheck disable=SC2086
exec java $JAVA_OPTS -jar /opt/trello/app.jar
