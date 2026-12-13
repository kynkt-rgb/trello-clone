# Terraform 本体と、AWS を操作する部品（プロバイダ）のバージョンを決める
terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0" # 6.x の中で新しいものを使う（7.0 には勝手に上げない）
    }
  }
}

# どの AWS に、どのリージョンで作るか
# 認証は ~/.aws/credentials（aws configure で設定した鍵）を使う。コードには鍵を書かない
provider "aws" {
  region = var.region

  # 作ったものすべてに同じ札（タグ）をつけて、AWS の画面や CLI で見分けやすくする
  default_tags {
    tags = {
      Project   = var.project
      ManagedBy = "terraform"
    }
  }
}
