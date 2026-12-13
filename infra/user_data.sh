#!/bin/bash
# EC2 が初めて起動したときに 1 回だけ、root（管理者）で自動で動く準備の手順
# Terraform の templatefile() で、ドル記号と波かっこで囲んだ部分に値を入れてから EC2 に渡す
#   java_version … Java のバージョン（variables.tf の java_version）
#   node_version … Node.js のバージョン（variables.tf の node_version）
# シェルの変数は $NAME と書く（波かっこをつけると Terraform の置き換えとまちがえられるため。コメントの中でも同じ）
# 結果は EC2 の中の /var/log/user-data.log に残る

# -e: どこかで失敗したら止まる / -u: 未定義の変数を使ったら止まる
# -x: 実行したコマンドをログに書く / -o pipefail: パイプの途中の失敗も見逃さない
set -euxo pipefail
exec > >(tee /var/log/user-data.log) 2>&1

# 1. スワップ 2GB（t3.micro はメモリが 1GB しかないので、足りないときにディスクを代わりに使う）
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Java（Amazon Corretto。Amazon が無料で出している Java）
#    devel は JDK（javac などのビルドの道具も入っている版）
#    Amazon Linux の標準の置き場（リポジトリ）になければ、Corretto の公式の置き場を足してから入れる
JAVA_PKG="java-${java_version}-amazon-corretto-devel"
if ! dnf install -y "$JAVA_PKG"; then
  rpm --import https://yum.corretto.aws/corretto.key
  curl -fsSL -o /etc/yum.repos.d/corretto.repo https://yum.corretto.aws/corretto.repo
  dnf install -y "$JAVA_PKG"
fi

# 3. Node.js（公式サイトの版をそのまま /usr/local に入れる）
cd /tmp
NODE_FILE="node-v${node_version}-linux-x64.tar.xz"
curl -fsSLO "https://nodejs.org/dist/v${node_version}/$NODE_FILE"
curl -fsSLO "https://nodejs.org/dist/v${node_version}/SHASUMS256.txt"
# ダウンロードしたファイルが壊れていないか、公式のチェック用の一覧（ハッシュ値）と照らし合わせる
grep " $NODE_FILE\$" SHASUMS256.txt | sha256sum -c -
tar -xJf "$NODE_FILE" -C /usr/local --strip-components=1 --no-same-owner
rm -f "$NODE_FILE" SHASUMS256.txt

# 4. Nginx（Web サーバー。今は初期画面を出すだけ。あとでアプリへの取り次ぎに使う）
dnf install -y nginx
# enable: EC2 を起動し直しても自動で動くようにする / --now: 今すぐ動かす
systemctl enable --now nginx

# 5. 入ったものを記録する（ログで確かめられるように）
java -version
/usr/local/bin/node -v
/usr/local/bin/npm -v
nginx -v
free -h
echo "user_data done"
