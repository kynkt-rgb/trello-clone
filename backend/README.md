# backend

Trello クローンのバックエンド（Spring Boot 4 / Java 25 / Gradle）です。

## 必要なもの

- JDK 25（例: `brew install openjdk@25`）

`JAVA_HOME` が JDK 25 を指していない場合は、先に設定します。

```sh
export JAVA_HOME=$(brew --prefix openjdk@25)/libexec/openjdk.jdk/Contents/Home
```

## 起動

```sh
cd backend
./gradlew bootRun
```

`http://localhost:8080` で起動します。動作確認:

```sh
curl http://localhost:8080/api/health
# {"status":"ok"}
```

## テスト

```sh
./gradlew test
```
