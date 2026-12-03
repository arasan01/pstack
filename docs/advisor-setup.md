# Scope & Completion Guardian の設定

Scope & Completion Guardian は、メインエージェントが終了しようとしたときに、追加の確認なしで続行できる未完了作業を指摘します。pstack のインストールだけでは有効になりません。

## ロスターに追加する

同梱の [`WATCHDOG.yml` の例](../advisors/scope-completion/WATCHDOG.yml)を使います。

- すでに `pstack-scope-completion` がある場合は、そのエントリが定義されているロスターを編集します。現在の `enabled` と `model` の指定や、ほかの Advisor は残してください。
- 既存のロスターに追加する場合は、そのファイルの `advisors` リストに同梱エントリを追加します。
- 標準のユーザー設定を使っていてロスターがない場合は、同梱例を `~/.omp/agent/WATCHDOG.yml` として配置します。すでに `WATCHDOG.yml` または `WATCHDOG.yaml` があれば上書きしません。

プロジェクトのロスターを使っている場合はプロジェクト側で設定します。名前付きプロファイルや `PI_CODING_AGENT_DIR` を使っている場合は、その設定先のロスターを編集してください。

## OMP で確認する

OMP を起動し直し、セッション内で次を実行します。

```text
/advisor on
/advisor status
/advisor dump raw
```

`/advisor status` で実行モデルを、`/advisor dump raw` で Guardian の指示が読み込まれたことを確認します。終了時だけ審査する設定と再開条件は[リファレンス](reference.md#scope-and-completion-advisor)を参照してください。
