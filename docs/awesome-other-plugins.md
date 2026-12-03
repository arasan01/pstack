# Awesome other plugins

pstack と併用できる OMP プラグインです。pstack には同梱していません。マーケットプレイスを登録済みなら、`omp plugin marketplace add` を省略できます。

## yomiyasu

[yomiyasu（よみやす）](https://github.com/nanaism/yomiyasu)は、AI が生成した日本語を、意味や条件を保ったまま読みやすく推敲するスキルです。

```sh
omp plugin marketplace add nanaism/yomiyasu
omp plugin install yomiyasu@yomiyasu
```

インストール後、OMP で `skill:yomiyasu` を指定して推敲を依頼します。

## Agent Toolkit for AWS

[Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws/) は、AWS が提供するスキルと MCP のプラグイン集です。マーケットプレイスを一度登録し、`aws-core` と `aws-startup-advisor` をインストールします。

```sh
omp plugin marketplace add aws/agent-toolkit-for-aws
omp plugin install aws-core@agent-toolkit-for-aws
omp plugin install aws-startup-advisor@agent-toolkit-for-aws
```

- `aws-core` は AWS のサービス選定、構成、デプロイ向けです。サーバーレス構成の相談なら `skill:aws-serverless` を指定します。
- `aws-startup-advisor` はスタートアップ向けの構成、コスト、AWS Activate の相談に使えます。構成の相談なら `skill:architect-for-startups` を指定します。

同梱の AWS MCP サーバーを起動するには、[uv](https://docs.astral.sh/uv/getting-started/installation/) の `uvx` が必要です。スキルの読み込みに AWS 認証は不要です。AWS アカウントのリソースを操作する場合は、[AWS の利用ガイド](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/)に沿って認証と権限を設定してください。
