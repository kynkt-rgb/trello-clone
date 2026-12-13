#!/bin/bash
# EC2 の準備（アプリを動かす前に必要なものをそろえる）
#
# - EC2 の上で、root（管理者）で動かす: sudo bash setup.sh
#   ふだんは deploy.sh が、EC2 にファイルを送ったあとで自動で動かす
# - 何度動かしても同じ結果になるように書く（すでにあるものは作り直さない・上書きしてよいものは上書きする）
#   この性質を「冪等（べきとう）」という
# - Java・Node.js・Nginx・スワップは、EC2 を作ったときの user_data（infra/user_data.sh）で入れてある

set -euo pipefail

APP_USER=trello             # アプリを動かす専用のユーザー
APP_DIR=/opt/trello         # jar・スクリプト・証明書を置く場所
WEB_DIR=/var/www/trello     # 画面のファイル（React をビルドしたもの）を置く場所

# 1. PostgreSQL の接続ツール（psql）
#    アプリには不要だが、EC2 から RDS の中を確かめたいときに使う（RDS と同じ 18）
dnf install -y -q postgresql18

# 2. アプリ専用のユーザー
#    root で動かすと、アプリに穴があったときに EC2 全体を乗っ取られるので、権限の少ないユーザーで動かす
#    --system: 人がログインしない、プログラム用のユーザー / --shell /sbin/nologin: ログインできない
if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --no-create-home --shell /sbin/nologin "$APP_USER"
fi

# 3. フォルダ
#    中身は root のもので、アプリ用のユーザーは読むだけ（アプリが自分の jar を書き換えられないように）
install -d -o root -g root -m 755 "$APP_DIR" "$APP_DIR/bin" "$APP_DIR/certs" "$WEB_DIR"
# 設定ファイル（trello.env。秘密は入れない）を置く場所。deploy.sh が中身を書く
install -d -o root -g root -m 755 /etc/trello

# 4. RDS の証明書（AWS 公式の一覧）
#    アプリが RDS につなぐとき、「本物の RDS か」を確かめるのに使う（sslmode=verify-full）
#    AWS が証明書を新しくすることがあるので、毎回取り直す
curl -fsSL -o "$APP_DIR/certs/rds-global-bundle.pem.new" \
  https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
grep -q "BEGIN CERTIFICATE" "$APP_DIR/certs/rds-global-bundle.pem.new" # 中身が証明書か確かめる
mv "$APP_DIR/certs/rds-global-bundle.pem.new" "$APP_DIR/certs/rds-global-bundle.pem"
chmod 644 "$APP_DIR/certs/rds-global-bundle.pem"

# 5. バックエンドを起動するスクリプトと、systemd の設定
#    deploy.sh が、このスクリプトと同じフォルダにファイルを送っておく
HERE="$(cd "$(dirname "$0")" && pwd)"
install -o root -g root -m 755 "$HERE/start.sh" "$APP_DIR/bin/start.sh"
install -o root -g root -m 644 "$HERE/trello.service" /etc/systemd/system/trello.service
# systemd に「設定ファイルが変わった」と知らせる
systemctl daemon-reload
# EC2 を起動し直したときに、自動で起動するようにする（今すぐ起動はしない。jar を置いてから deploy.sh が起動する）
systemctl enable trello

# 6. Nginx の設定
#    conf.d に置いたファイルは、/etc/nginx/nginx.conf が読み込む
install -o root -g root -m 644 "$HERE/nginx.conf" /etc/nginx/conf.d/trello.conf
# 書き方を確かめてから読み直す（まちがっていたら、ここで止まる。今動いている Nginx は古い設定のまま動き続ける）
nginx -t
systemctl reload nginx

echo "setup: 準備ができました"
