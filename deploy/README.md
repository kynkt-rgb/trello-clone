# deploy（EC2 にアプリをデプロイする）

[infra/](../infra/README.md) で作った EC2 と RDS に、このアプリ（Spring Boot ＋ React）を載せる手順です。
手元の Mac で 1 つのコマンドを動かすと、ビルドから EC2 での起動までを行います。

## デプロイのしかた

前もって必要なこと

- `infra/` で `terraform apply` 済み（EC2・RDS・IAM ロールがある）
- SSH の鍵 `~/.ssh/trello-ec2` がある
- 今の PC の IP が、`infra/terraform.tfvars` の `my_ip` と同じ（違うと、EC2 につながらない）
- `frontend/` で `npm install` 済み

リポジトリの直下で動かします。

```sh
./deploy/deploy.sh
```

最後に `デプロイできました。ブラウザで開いてください: http://<EC2 の IP>/` と出れば完了です（1 分くらい）。
コードを直したときも、同じコマンドを動かすだけです。

## 構成

```mermaid
flowchart LR
    B["ブラウザ<br>（自分の PC）"] -- "80 番" --> N
    subgraph EC2
        N["Nginx<br>（80 番）"]
        W["画面のファイル<br>/var/www/trello"]
        S["Spring Boot<br>（127.0.0.1:8080・trello ユーザー）"]
        N -- "/" --> W
        N -- "/api/" --> S
    end
    SM[("Secrets Manager<br>DB のパスワード")]
    R[("RDS<br>PostgreSQL 18.7")]
    S -. "起動のとき読む<br>（IAM ロール）" .-> SM
    S -- "5432 番・TLS" --> R
```

手元の開発では Vite が「画面を返す」「`/api` をバックエンドへ取り次ぐ」をしています（`frontend/vite.config.ts`）。本番では、その役を **Nginx** がします。
画面と API が同じ場所（80 番）に見えるので、CORS の設定はいりません。アプリのコードは、手元と本番で同じです。

## deploy.sh がすること

| 段階 | 場所 | すること |
|---|---|---|
| 1 | 手元 | `terraform output` で、EC2 の IP・RDS の接続先・金庫の場所を読む |
| 2 | 手元 | ビルドする（`./gradlew bootJar`・`npm run build`）。EC2 はメモリが少ないので、ビルドは手元でする |
| 3 | 手元 | 送るものを一時フォルダにまとめ、EC2 の設定ファイル `trello.env`（秘密は入れない）を作る |
| 4 | 手元 → EC2 | `rsync` で EC2 の `~/trello-deploy/` に送る（変わったところだけ） |
| 5 | EC2 | `setup.sh` で準備をし、設定・jar・画面のファイルを置いて、バックエンドを起動し直す |
| 6 | 手元 | `http://<EC2 の IP>/api/health` に答えるまで待つ（最大 3 分） |

## ファイル

| ファイル | 中身 | EC2 での置き場所 |
|---|---|---|
| `deploy.sh` | 手元で動かすデプロイのスクリプト | （手元だけ） |
| `setup.sh` | EC2 の準備。デプロイのたびに動き、何度動かしても同じ結果になる | （送ったフォルダから動かす） |
| `start.sh` | バックエンドの起動スクリプト。金庫からパスワードを読んで java を起動する | `/opt/trello/bin/start.sh` |
| `trello.service` | systemd の設定。バックエンドをずっと動かし、EC2 の起動時にも自動で起動する | `/etc/systemd/system/trello.service` |
| `nginx.conf` | Nginx の設定。画面を返し、`/api/` を取り次ぐ | `/etc/nginx/conf.d/trello.conf` |

`setup.sh` がすること：psql を入れる・アプリ専用のユーザー `trello` を作る（ログインできない）・フォルダを作る・RDS の証明書を取る・`start.sh` と systemd の設定を置く・Nginx の設定を置いて読み直す。
Java・Node.js・Nginx 本体・スワップは、EC2 を作ったときの `infra/user_data.sh` で入れてあります。

## EC2 の中の置き場所

| 場所 | 中身 | 持ち主・権限 |
|---|---|---|
| `/opt/trello/app.jar` | バックエンド（Spring Boot） | root・だれでも読める（`trello` ユーザーは書き換えられない） |
| `/opt/trello/bin/start.sh` | 起動スクリプト | root・だれでも動かせる |
| `/opt/trello/certs/rds-global-bundle.pem` | RDS の証明書（AWS 公式） | root・だれでも読める |
| `/var/www/trello/` | 画面のファイル（`frontend/dist`） | root・だれでも読める |
| `/etc/trello/trello.env` | 設定（秘密なし） | root |
| `~ec2-user/trello-deploy/` | deploy.sh が送ったもの（次のデプロイで上書きされる） | ec2-user |

## 設定とパスワードの渡し方

`/etc/trello/trello.env`（deploy.sh が作る。**秘密は入れない**）

| 設定 | 意味 |
|---|---|
| `AWS_REGION`・`DB_SECRET_ARN` | DB のパスワードが入っている金庫の場所（中身ではない） |
| `SPRING_DATASOURCE_URL` | RDS の接続先。`sslmode=verify-full` で、TLS で暗号化し、本物の RDS か証明書で確かめる |
| `SERVER_ADDRESS=127.0.0.1` | Spring Boot は EC2 の中からの通信だけを受ける（外からは Nginx を通してだけ） |
| `JAVA_OPTS` | Java のメモリの上限（384MB。EC2 のメモリは 1GB） |

DB のユーザー名とパスワードは、**起動のたびに `start.sh` が Secrets Manager から読み**、環境変数（`POSTGRES_USER`・`POSTGRES_PASSWORD`）にして java に渡します。
EC2 に持たせた IAM ロールの権限で読むので、EC2 にアクセスキーは置きません。パスワードはディスクのどこにも書きません。

`application.yml` はそのままで、環境変数が値を上書きします（Spring Boot は、環境変数を `application.yml` より優先します）。
接続先だけは、`application.yml` の形（`jdbc:postgresql://${DB_HOST}:${DB_PORT}/${POSTGRES_DB}`）では TLS の設定をつけられないので、`SPRING_DATASOURCE_URL` で丸ごと上書きしています。

### 本番用の設定ファイル（application-production.yml）を使うやり方との違い

本番の設定を `application-production.yml` に書いて EC2 に置き（Git には入れない）、`SPRING_PROFILES_ACTIVE=production` で読ませるやり方もあります。

| | application-production.yml | このリポジトリ（環境変数 ＋ Secrets Manager） |
|---|---|---|
| パスワードの置き場所 | yml の中（EC2 のディスクに残る） | 金庫だけ（起動のたびに読む） |
| 設定の変え方 | ファイルを丸ごと差しかえる | 必要な値だけ上から書きかえる |
| ファイルをなくしたら | 作り直して、手で置き直す | deploy.sh が毎回作る |
| パスワードが変わったら | yml を書き換えて置き直す | アプリを起動し直すだけ |
| 分かりやすさ | 設定が 1 つのファイルにまとまっていて見通しがよい | 設定が trello.env・金庫・systemd に分かれる |

どちらも Spring Boot の「外から設定を渡す」しくみ（Externalized Configuration）です。
このリポジトリでは、RDS がパスワードを金庫に入れてくれるので、それを使ってパスワードをどのファイルにも残さないことを選びました。

## よく使うコマンド

```sh
# EC2 に入る（IP は terraform -chdir=infra output public_ip で見られる）
ssh -i ~/.ssh/trello-ec2 ec2-user@<EC2 の IP>

# ここから下は EC2 の中で打つ
sudo systemctl status trello                  # バックエンドが動いているか
sudo journalctl -u trello -f                  # バックエンドのログを見続ける（Ctrl+C で終わる）
sudo journalctl -u trello -n 100 --no-pager   # 最新の 100 行
sudo systemctl restart trello                 # バックエンドを起動し直す
sudo systemctl status nginx                   # Nginx が動いているか
sudo tail -f /var/log/nginx/access.log /var/log/nginx/error.log   # Nginx のログ
sudo nginx -t                                 # Nginx の設定が正しいか
curl -s http://127.0.0.1:8080/api/health      # Nginx を通さずにバックエンドに聞く
```

## 困ったとき

| こんなとき | 原因と、どうする |
|---|---|
| deploy.sh が SSH や rsync で止まる | 家の IP アドレスが変わったかもしれません。`infra/README.md` の「困ったとき」のとおり `my_ip` を直して `terraform apply` |
| 「3 分待っても答えませんでした」と出る | バックエンドが起動できていません。表示されたコマンドでログを見てください（RDS につながらない・メモリが足りない など） |
| ブラウザで古い画面（Nginx の初期画面など）が出る | ブラウザが前の画面を覚えています。`Command`＋`Shift`＋`R` で強制的に読み直すか、シークレットウィンドウで開いてください |
| しばらく動かしていたら、DB につながらなくなった | RDS のパスワードは 7 日ごとに自動で変わります。アプリは起動したときにしかパスワードを読まないので、`sudo systemctl restart trello` で起動し直してください |
| 80 番を開くと 502 Bad Gateway | Nginx は動いていますが、バックエンドが動いていません。`sudo systemctl status trello` とログを見てください |
| `user_data.sh` を直して EC2 を作り直した | IP が変わり、アプリも消えています。もう一度 `./deploy/deploy.sh` を動かしてください |

## 片付け

使わないときは、`infra/` で `terraform destroy` を動かすと、EC2・RDS などが全部消えて、料金がほぼかからなくなります（RDS のデータも消えます）。
もう一度使うときは、`terraform apply` のあと `./deploy/deploy.sh` を動かせば、同じ状態に戻ります（データは空の状態から）。
