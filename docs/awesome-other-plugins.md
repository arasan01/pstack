# stack と一緒に使う外部ツール

[セットアップ](../skills/arasan01-help/references/setup.md)では、日本語の推敲に [yomiyasu](https://github.com/nanaism/yomiyasu)、資料調査に [imozuru と imogui](https://github.com/MaryCache/imozuru) を導入します。stack 自体には同梱していません。AWS は希望した場合だけ追加します。

## ChatGPT デスクトップの Codex / Codex CLI

3つともユーザー単位のスキルとして導入します。`npx skills list -g -a codex` と `~/.agents/skills/` で既存のスキルと配布元を確認し、未導入のものだけを指定してください。別の配布元や管理方法で導入済みのものは上書きしません。

```sh
npx skills add nanaism/yomiyasu -g -a codex --skill yomiyasu
npx skills add MaryCache/imozuru -g -a codex --skill imozuru imogui
```

更新時も上の `add` コマンドで `-g -a codex` を指定します。同じ配布元からこの方法で導入し、手元で変更していないスキルだけを `--skill` に指定してください。対象がなければ実行しません。`~/.agents/skills/` を共有するほかのツールにも更新内容は反映されます。

`npx` が使えない場合は、各配布元の `skills/` 内にある同名のフォルダを、付属ファイルごと `~/.agents/skills/` にコピーできます。既存のフォルダは置き換えません。

## Oh My Pi（OMP）

現在のプロファイルで `omp plugin marketplace list` と `omp plugin list` を確認します。以下の `add` は未登録の配布元だけ、`install` は未導入のプラグインだけに実行します。`imozuru` プラグインには `imogui` も含まれます。

```sh
omp plugin marketplace add nanaism/yomiyasu
omp plugin install --scope user yomiyasu@yomiyasu
omp plugin marketplace add MaryCache/imozuru
omp plugin install --scope user imozuru@imozuru
```

同じ配布元を登録済みなら `omp plugin marketplace update <マーケットプレイス名>` で一度だけ更新します。導入済みなら `omp plugin upgrade --scope user --dry-run <プラグイン名@マーケットプレイス名>` で確認し、新しい版がある場合だけ `--dry-run` を外します。AWS を選んだ場合も同じ手順です。

## Agent Toolkit for AWS（任意）

AWS を使うかまだ聞いていなければ、ここで確認します。不要・未回答・取り消しなら、この節の操作はすべて省きます。既存の AWS プラグインも変更しません。

[Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws) のうち、設計・構築・運用には `aws-core`、スタートアップ向けの構成や費用の相談もする場合はさらに `aws-startup-advisor` を使います。以下は両方を選んだ例です。依頼を受けた環境で、未登録なら配布元を一度だけ追加し、選んだプラグインの行だけを実行します。ほかのプラグインは導入しません。

**Codex**：`codex plugin marketplace list` と `codex plugin list` で登録元と導入状況を確認します。

```sh
codex plugin marketplace add aws/agent-toolkit-for-aws
codex plugin add aws-core@agent-toolkit-for-aws
codex plugin add aws-startup-advisor@agent-toolkit-for-aws
```

Git から登録済みなら `codex plugin marketplace upgrade agent-toolkit-for-aws` の後、`/plugins` で選んだものだけ更新します。CLI がなければ、デスクトップのプラグイン管理画面で公式リポジトリのルートをローカルマーケットプレイスとして追加し、選んだものだけを導入するよう案内します。

**OMP**：

```sh
omp plugin marketplace add aws/agent-toolkit-for-aws
omp plugin install --scope user aws-core@agent-toolkit-for-aws
omp plugin install --scope user aws-startup-advisor@agent-toolkit-for-aws
```

AWS の MCP サーバーの起動には [uvx](https://docs.astral.sh/uv/getting-started/installation/) が必要です。導入確認のために AWS へサインインしたり、アカウントのリソースを操作したりする必要はありません。[AWS の利用ガイド](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/)

## 導入後の確認

- Codex はプラグイン管理画面か `codex plugin list --marketplace arasan01` で `stack@arasan01` が有効か確認します。新しいセッションのスキル一覧では `stack:arasan01-help`、`stack:arasan01-mode`、`yomiyasu`、`imozuru`、`imogui` を探します。画面によっては `stack:` が省略されます。
- OMP は `omp plugin list` で導入状況を確認し、`omp read skill://arasan01-help` のように `stack:` を付けずに5つのスキルを読み込みます。
- AWS を選んだ場合だけ、`aws-core` は `aws-serverless`、`aws-startup-advisor` は `architect-for-startups` を目印に確認します。
- `imozuru` と `imogui` のスクリプトには Python 3.10 以上が必要です。スキルの検出と、[PDF や動画向けの追加コマンド](https://github.com/MaryCache/imozuru#必要なもの)の有無は分けて報告します。
