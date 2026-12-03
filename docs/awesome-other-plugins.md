# Awesome other plugins

pstack と併用できる OMP プラグインです。pstack には同梱していません。マーケットプレイスを登録済みなら、`omp plugin marketplace add` を省略できます。

## yomiyasu

[yomiyasu（よみやす）](https://github.com/nanaism/yomiyasu)は、AI が生成した日本語を、意味や条件を保ったまま読みやすく推敲するスキルです。

```sh
omp plugin marketplace add nanaism/yomiyasu
omp plugin install yomiyasu@yomiyasu
```

インストール後は、日本語の文書や PR 本文の作成・推敲を `skill:poteto-mode` に頼むと `yomiyasu` を使います。`skill:yomiyasu` を直接指定することもできます。

## imozuru

[imozuru](https://github.com/MaryCache/imozuru) は、文献の引用や記事のリンクをたどって一次資料を集め、原文と出典を残す調査スキルです。

```sh
omp plugin marketplace add MaryCache/imozuru
omp plugin install imozuru@imozuru
```

インストール後は、原典や先行研究の調査を `skill:poteto-mode` に頼むと `imozuru` を使います。`skill:imozuru` を直接指定することもできます。同梱のスクリプトには Python 3.10 以上が必要です。PDF や動画を扱う場合の追加コマンドは、[上流の要件](https://github.com/MaryCache/imozuru#必要なもの)を参照してください。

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
