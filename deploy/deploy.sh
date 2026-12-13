#!/bin/bash
# 手元の Mac から EC2 にアプリをデプロイする
#
# 使い方（リポジトリの直下で）: ./deploy/deploy.sh
#
# 前もって必要なこと
# - infra/ で terraform apply 済み（EC2・RDS・IAM ロールがある）
# - SSH の鍵 ~/.ssh/trello-ec2 がある・80 番と 22 番が今の PC の IP に開いている（infra/terraform.tfvars の my_ip）
# - frontend/ で npm install 済み
#
# すること
# 1. Terraform の outputs から、EC2 の IP・RDS の接続先・金庫の場所を読む
# 2. 手元でビルドする（バックエンドの jar・フロントエンドの画面のファイル）
# 3. EC2 の設定ファイル（trello.env。秘密は入れない）を作る
# 4. EC2 に送る（rsync）
# 5. EC2 で setup.sh を動かし、jar・画面のファイル・設定を置いて、バックエンドを起動し直す
# 6. 動いているか確かめる

set -euo pipefail

# リポジトリの直下に移る（どこから動かしても同じになるように）
cd "$(dirname "$0")/.."

SSH_KEY="$HOME/.ssh/trello-ec2"
SSH_OPTS=(-i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=10)
REMOTE_STAGE=trello-deploy # EC2 の ec2-user のホームの下に、送ったものを一時的に置く

echo "== 1. Terraform の outputs を読む"
tf_out() { terraform -chdir=infra output -raw "$1"; }
EC2_IP="$(tf_out public_ip)"
DB_ADDRESS="$(tf_out db_address)"
DB_NAME="$(tf_out db_name)"
DB_SECRET_ARN="$(tf_out db_secret_arn)"
AWS_REGION="$(cut -d: -f4 <<<"$DB_SECRET_ARN")" # ARN の 4 番目がリージョン
echo "EC2: $EC2_IP / RDS: $DB_ADDRESS / DB: $DB_NAME / リージョン: $AWS_REGION"

echo "== 2. 手元でビルドする"
(cd backend && ./gradlew --quiet bootJar)
# できた jar を探す（-plain.jar は依存ライブラリが入っていない版なので使わない）
JAR=""
for f in backend/build/libs/*.jar; do
  [[ "$f" == *-plain.jar ]] && continue
  JAR="$f"
done
[[ -f "$JAR" ]] || { echo "jar が見つかりません（backend/build/libs）" >&2; exit 1; }
(cd frontend && npm run build --silent)
echo "jar: $JAR / 画面: frontend/dist"

echo "== 3. 送るものをまとめる"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT # このスクリプトが終わったら、手元の一時フォルダを消す
cp deploy/setup.sh deploy/start.sh deploy/trello.service deploy/nginx.conf "$STAGE/"
cp "$JAR" "$STAGE/app.jar"
cp -R frontend/dist "$STAGE/dist"
# EC2 の設定ファイル（秘密は入れない。パスワードは start.sh が起動のたびに金庫から読む）
cat >"$STAGE/trello.env" <<EOF
# deploy.sh が作ったファイル。手で書き換えても、次のデプロイで上書きされる
AWS_REGION=$AWS_REGION
DB_SECRET_ARN=$DB_SECRET_ARN
SPRING_DATASOURCE_URL=jdbc:postgresql://$DB_ADDRESS:5432/$DB_NAME?sslmode=verify-full&sslrootcert=/opt/trello/certs/rds-global-bundle.pem
SERVER_ADDRESS=127.0.0.1
JAVA_OPTS="-Xmx384m -XX:+UseSerialGC"
EOF

echo "== 4. EC2 に送る"
# rsync: 前回と違うところだけを送る。--delete は、手元にないファイルを EC2 側からも消す
rsync -a --delete -e "ssh ${SSH_OPTS[*]}" "$STAGE/" "ec2-user@$EC2_IP:$REMOTE_STAGE/"

echo "== 5. EC2 で置いて、起動し直す"
ssh "${SSH_OPTS[@]}" "ec2-user@$EC2_IP" REMOTE_STAGE="$REMOTE_STAGE" bash -s <<'REMOTE'
set -euo pipefail
cd "$HOME/$REMOTE_STAGE"
sudo bash ./setup.sh
sudo install -o root -g root -m 644 trello.env /etc/trello/trello.env
sudo install -o root -g root -m 644 app.jar /opt/trello/app.jar
# 画面のファイルを入れかえる（古いファイルは消す。持ち主は root、だれでも読める）
sudo rsync -a --delete --chown=root:root --chmod=D755,F644 dist/ /var/www/trello/
sudo systemctl restart trello
echo "バックエンドを起動し直しました"
REMOTE

echo "== 6. 動いているか確かめる（起動に 1 分くらいかかる）"
for i in $(seq 1 36); do
  if curl -fsS --max-time 5 "http://$EC2_IP/api/health" >/dev/null 2>&1; then
    echo "OK: http://$EC2_IP/api/health に答えました（約 $((i * 5)) 秒）"
    echo
    echo "デプロイできました。ブラウザで開いてください: http://$EC2_IP/"
    exit 0
  fi
  sleep 5
done
echo "NG: 3 分待っても答えませんでした。EC2 で次のコマンドを打って、ログを見てください" >&2
echo "  ssh -i $SSH_KEY ec2-user@$EC2_IP 'sudo journalctl -u trello -n 100 --no-pager'" >&2
exit 1
