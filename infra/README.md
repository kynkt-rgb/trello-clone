# infra（AWS のインフラを Terraform で作る）

このアプリを AWS に載せるためのインフラ（ネットワーク・サーバー・データベース）を、Terraform で作ります。
画面をクリックして作るのではなく、コード（`.tf` ファイル）に書いて作るので、何度でも同じものを作り直せます（IaC：Infrastructure as Code）。

アプリを EC2 に置く作業（デプロイ）は [deploy/README.md](../deploy/README.md) を見てください。

> **注意**：このアプリにはログイン機能がありません。そのため、80 番（画面）と 22 番（SSH）は、自分の PC の IP アドレスからだけ開けています。誰にでも公開したいときは、先にログイン機能などを考えてください。

## 構成

```mermaid
flowchart TB
    PC["自分の PC<br>（terraform.tfvars の my_ip）"]
    subgraph AWS["AWS 東京リージョン（ap-northeast-1）"]
        IGW["インターネットゲートウェイ"]
        SM[("Secrets Manager<br>DB のパスワード")]
        subgraph VPC["VPC 10.0.0.0/16"]
            subgraph PUB["パブリックサブネット 10.0.1.0/24（1a）"]
                EC2["EC2 t3.micro<br>Nginx ＋ Spring Boot"]
            end
            subgraph PRI1["プライベートサブネット 10.0.11.0/24（1a）"]
                RDS[("RDS PostgreSQL 18.7<br>db.t4g.micro")]
            end
            PRI2["プライベートサブネット 10.0.12.0/24（1c）<br>（RDS の決まりで用意。空）"]
        end
    end
    PC -- "80（HTTP）・22（SSH）" --> IGW --> EC2
    EC2 -- "5432（TLS）" --> RDS
    EC2 -. "IAM ロールで読む" .-> SM
```

- **NAT Gateway・ロードバランサー・Elastic IP は使いません**（料金を抑えるため）。EC2 はパブリックサブネットに置き、自動でつく公開 IP を使います
- RDS はプライベートサブネットに置き、インターネットからは届きません。EC2 からだけつながります

## ファイル

| ファイル | 中身 |
|---|---|
| `versions.tf` | Terraform と AWS プロバイダのバージョン、リージョン、全部につける札（タグ） |
| `variables.tf` | 変数（リージョン・自分の IP・EC2 や RDS の大きさ・バージョンなど） |
| `network.tf` | VPC・サブネット（パブリック 1 つ、プライベート 2 つ）・インターネットゲートウェイ・ルートテーブル |
| `security.tf` | セキュリティグループ（EC2 用・RDS 用） |
| `ec2.tf` | EC2・SSH の鍵の登録 |
| `user_data.sh` | EC2 を作ったときに 1 回だけ動く準備（スワップ 2GB・Java 25・Node.js 22・Nginx） |
| `iam.tf` | EC2 に持たせる IAM ロール（DB のパスワードの金庫を読む権限だけ） |
| `rds.tf` | RDS（PostgreSQL）と、置き場所のサブネットのまとまり |
| `outputs.tf` | apply のあとに表示する値（EC2 の IP・RDS の接続先など） |
| `terraform.tfvars.example` | 自分の値を書くファイル（`terraform.tfvars`）のひな形 |
| `.shellcheckrc` | ShellCheck の設定（`user_data.sh` の Terraform の印を、まちがいとみなさない） |

## 作るもの

| もの | 中身 |
|---|---|
| VPC | `10.0.0.0/16` |
| パブリックサブネット | `10.0.1.0/24`（1a）。インターネットゲートウェイへの道があり、起動した EC2 に公開 IP がつく |
| プライベートサブネット | `10.0.11.0/24`（1a）・`10.0.12.0/24`（1c）。外への道がない |
| EC2 | Amazon Linux 2023・t3.micro（CPU 2 つ・メモリ 1GB）・gp3 20GB（暗号化）・IMDSv2 のみ |
| RDS | PostgreSQL 18.7・db.t4g.micro・1 台（マルチ AZ なし）・gp3 20GB（暗号化）・公開なし・自動バックアップ 1 日 |
| DB のパスワード | RDS が作って Secrets Manager にしまう（`manage_master_user_password`）。コードにも tfstate にも残らない。**7 日ごとに自動で変わる** |
| IAM ロール | EC2 用。できるのは「RDS のパスワードの金庫 1 つを読むこと」だけ |

### セキュリティグループ（門番）

| 相手 | ポート | 入ってよい相手 |
|---|---|---|
| EC2 | 22（SSH） | 自分の PC の IP だけ |
| EC2 | 80（HTTP） | 自分の PC の IP だけ |
| RDS | 5432（PostgreSQL） | EC2 のセキュリティグループがついたものだけ |

8080（Spring Boot）は開けていません。EC2 の中の Nginx が取り次ぎます。

## 料金の目安（東京リージョン・24 時間動かした場合）

| 項目 | 1 か月 |
|---|---|
| EC2 t3.micro | 約 $10 |
| EC2 の公開 IPv4 アドレス | 約 $3.6 |
| EC2 のディスク gp3 20GB | 約 $1.9 |
| RDS db.t4g.micro | 約 $18 |
| RDS のディスク gp3 20GB | 約 $2.8 |
| Secrets Manager（パスワード 1 つ） | 約 $0.4 |
| **合計** | **約 $37（1 日 約 $1.2）** |

- 無料プランのアカウントでは、クレジットから引かれます。残りは次のコマンドで見られます
  ```sh
  aws freetier get-account-plan-state --region us-east-1
  ```
- 使わない期間は `terraform destroy` で消すのがいちばんの節約です。コードが残っているので、あとで同じものを作り直せます
- VPC・サブネット・インターネットゲートウェイ・ルートテーブル・セキュリティグループ・IAM は無料です

## はじめての準備（1 回だけ）

```sh
# 1. AWS CLI の認証を設定する（アクセスキーを入れる）。できたか確かめる
aws configure
aws sts get-caller-identity

# 2. EC2 に入るための SSH の鍵を作る（秘密鍵 ~/.ssh/trello-ec2 は PC から出さない）
ssh-keygen -t ed25519 -f ~/.ssh/trello-ec2 -C "trello-ec2"

# 3. 自分の値を書くファイルを作り、今の PC の IP を書く
cd infra
cp terraform.tfvars.example terraform.tfvars
curl https://checkip.amazonaws.com   # 出てきた IP を terraform.tfvars の my_ip に書く

# 4. Terraform の準備（AWS プロバイダをダウンロードする）
terraform init
```

## 作る・見る・消す

```sh
cd infra
terraform plan      # 何が作られる・変わる・消えるかを見るだけ（AWS は変わらない）
terraform apply     # 実際に作る（yes と打つと始まる。RDS は 10 分くらいかかる）
terraform output    # EC2 の IP・SSH のコマンド・RDS の接続先などを見る
terraform destroy   # 全部消す（yes と打つと始まる）
```

- plan の記号：`+` 作る / `~` その場で変える / `-` 消す / `-/+` 消して作り直す
- **apply の前に、必ず plan の結果を見てください**。特に `-/+`（作り直し）や `-`（消す）がないか
- `terraform.tfstate`（Terraform が何を作ったかの記録）は消さないでください。消すと、Terraform で管理できなくなります（`.gitignore` で Git には入れていません）

## 困ったとき・気をつけること

| こんなとき | どうする |
|---|---|
| SSH やブラウザでつながらなくなった | 家の IP アドレスが変わったかもしれません。`curl https://checkip.amazonaws.com` で調べて `terraform.tfvars` の `my_ip` を直し、`terraform apply` |
| EC2 を止めて起動し直したら、IP が変わった | Elastic IP を使っていないので、停止→起動で IP は変わります（再起動なら変わりません）。新しい IP は `terraform apply -refresh-only` のあと `terraform output public_ip` |
| `user_data.sh` を書き換えたら、plan で EC2 が作り直しになった | user_data は最初の起動でしか動かないので、書き換えると EC2 を作り直す設定にしています。作り直すと IP が変わり、アプリも消えるので、もう一度デプロイが必要です |
| RDS の PostgreSQL を新しくしたい | `variables.tf` の `db_engine_version` を上げて apply。版を手元とそろえるため、AWS による自動の更新は止めています（`auto_minor_version_upgrade = false`） |
| 使える PostgreSQL の版を知りたい | `aws rds describe-db-engine-versions --engine postgres --query "DBEngineVersions[].EngineVersion"` |
