# arasan01/pstack

Oh My Pi（OMP）で調査、設計、実装、レビューを進めるためのスキル集です。`skill:poteto-mode` に目的を伝えると、依頼に合う手順と補助スキルを使って作業を進めます。

## インストールと更新

```sh
omp plugin marketplace add arasan01/pstack
omp plugin install pstack@pstack
```

### OMP 自身にセットアップと更新を依頼する

OMP が起動してモデルと会話できるようになったら、対象のプロファイルで OMP を開き、次のプロンプトを入力欄に貼り付けます。初回セットアップにも、その後の更新にも同じプロンプトを使えます。

```text
今開いている OMP を、このセッションから https://github.com/arasan01/pstack に沿ってセットアップしてください。導入済みのものは更新してください。手順の説明だけで終わらず、実行できる操作は自分で実行してください。

1. 現在の OMP プロファイルを確認し、同じプロファイルで全コマンドを実行する。
   `omp config path` が示すエージェントディレクトリを確認し、その中の `config.yml` を対象にする。プロジェクト設定や起動時のオーバーレイは変更しない。
   対象を特定できない場合や、既存の対象が通常ファイルでない場合は設定を変更しない。シンボリックリンクはたどらない。
2. `omp plugin marketplace list` と `omp plugin list` で既存の登録・導入を確認する。
   pstack のマーケットプレイスが未登録なら `omp plugin marketplace add arasan01/pstack`、登録済みなら `omp plugin marketplace update pstack` を実行する。
   pstack と外部マーケットプレイスのいずれも、記載の登録元と異なる同名の登録は勝手に置き換えない。
   `pstack@pstack` を次の共通手順で導入・更新する。対象はこのプロファイルのユーザースコープだけにする。
   - 未導入なら `omp plugin install --scope user <プラグイン名@マーケットプレイス名>` で導入する。
   - 導入済みなら `omp plugin upgrade --scope user --dry-run <プラグイン名@マーケットプレイス名>` で確認する。新しい版への更新と確認できた場合だけ `--dry-run` を外して実行する。同じ版の再インストールやダウングレードはしない。
3. pstack のマーケットプレイスを登録・更新したら、同じ公式リポジトリの最新版の `docs/awesome-other-plugins.md` と、リポジトリ直下の `config.yml` を取得する。
   一覧に載るマーケットプレイスは、未登録なら記載のコマンドで登録し、登録済みなら `omp plugin marketplace update <マーケットプレイス名>` で一度ずつ更新する。
   続けて、一覧の全プラグインを手順2と同じ方法で導入・更新する。新しく載ったものも対象にする。
   一覧から外れたものや無関係なプラグインは更新・削除しない。最新版を取得できなければ、古い一覧や設定で代用しない。
4. リポジトリの `config.yml` と、適用先の `config.yml` のキーと値をローカルで比較する。既存設定とのマージは行わない。
   `config.yml` がまだなければ、新規作成として扱う。
   内容が同じ場合や、既存ファイルを読み取れず差分を確認できない場合は書き換えない。
   既存のキー・値・コメントを失う場合や、自動更新・権限・同意に関わる設定が変わる場合は、対象パス、追加・変更・削除するキーと影響を示す。
   `ask` で上書きの明示承認を取り、承認を既定の選択肢にしない。秘密値や未加工の差分はチャットやログに出さない。
   却下・取消・未回答の場合は設定を変更しない。`ask` が使えなければ、チャットで明示承認を得るまで設定を変更しない。
5. 設定を適用する場合は、作業中に対象ファイルが変わっていないことを確かめる。
   既存ファイルがあれば、本人だけが読める日時付きバックアップを新規作成する。
   リポジトリの `config.yml` を適用先と同じディレクトリの一時ファイルに書き出す。YAML を検証してから、対象ファイルを原子的に置き換える。
   プロジェクト設定やオーバーレイの影響がない状態で `omp config get task.maxConcurrency --json` と `omp config get personality --json` を実行し、リポジトリの設定と一致することを確認する。
   読み込みに失敗したら、自分が書いたファイルが変更されていないことを確認してから復元する。
   読み込みに失敗し、元ファイルがなかった場合は、自分が作成したファイルがその後変更されていなければ取り除く。
6. `omp plugin marketplace list` と `omp plugin list` で登録・導入・更新結果を、`omp models --json` で設定済みモデルの利用可否を確認する。
   新規導入、更新、変更なし、失敗を分け、適用した設定パス、バックアップ先、残っている作業を報告する。
   認証、システム依存の導入、現在の OMP の再起動は勝手に行わない。
```

## 最初の相談と作業依頼

やりたいことがあれば、まず [`/skill:poteto-help`](skills/poteto-help/SKILL.md) に聞いてみてください。何をしたいか、どこで困っているかを普段の言葉で伝えれば十分です。進め方や完了の目安を相談すると、作業を頼む文案が返ってきます。この時点では作業は始まりません。

```text
/skill:poteto-help ページを切り替えると検索条件が消える。どこから調べるとよさそう？ 修正を頼むときのプロンプトも考えて。
```

進め方が決まったら、必要に応じて文案を直し、作業の依頼として送ります。

```text
/skill:poteto-mode ページを切り替えると検索条件が消える不具合を直して。直したら実際の画面を操作して、ページを切り替えても検索条件が残ることを確認して。
```

スキルコマンドが無効なら、依頼文に `skill:poteto-help` や `skill:poteto-mode` と書いて指定できます。[日本語のプロンプト集](skills/poteto-help/references/recipes.md)にはほかの作業や相談の例もあります。

## pstack だけを手動で更新する

```sh
omp plugin marketplace update pstack
omp plugin upgrade --scope user --dry-run pstack@pstack
```

新しい版に更新できる場合は、2つ目のコマンドから `--dry-run` を外して実行します。

## ドキュメント

arasan01 の[ベース設定](config.yml)は OMP 組み込みの `personality` を無効にします。pstack の[作業方針](rules/personality.md)とツール選択ルールは、メインと `task` の子セッションに適用されます。
[`poteto-mode` の利用指示](rules/poteto-mode.md)はメインセッションにのみ適用されます。

- [スキル一覧・標準ルール](docs/reference.md)
- [Scope & Completion Guardian の設定](docs/advisor-setup.md)
- [外部プラグインの導入](docs/awesome-other-plugins.md)
- [開発・検証](docs/verification.md)

[MIT ライセンス](LICENSE) · [上流プロジェクトと著作権表記](NOTICE.md)
