# pstack の導入と更新

pstack だけを使う場合は、ほかのプラグインや設定を変更する必要はありません。OMP が起動し、モデルと会話できるプロファイルで作業してください。

## pstack だけを導入する

```sh
omp plugin marketplace add arasan01/pstack
omp plugin install --scope user pstack@pstack
```

マーケットプレイスを登録済みなら `omp plugin marketplace list` で登録元を確認し、同じ登録元なら `add` を省きます。pstack も導入済みなら、再インストールせず下の更新手順を使います。導入後は `omp plugin list` と `omp read skill://poteto-help` で、使いたいプロファイルから読み込めるか確認します。

[最初の相談例](recipes.md#最初の相談と作業依頼)では、相談から作業依頼までの流れを紹介しています。

## pstack だけを更新する

```sh
omp plugin marketplace update pstack
omp plugin upgrade --scope user --dry-run pstack@pstack
```

新しい版に更新できる場合は、2つ目のコマンドから `--dry-run` を外して実行します。`omp plugin list` で導入済みの版を確認します。

## OMP に環境全体のセットアップと更新を依頼する

以下の依頼は pstack のほかに、[外部プラグイン一覧](https://github.com/arasan01/pstack/blob/main/docs/awesome-other-plugins.md)の全項目と [arasan01 のベース設定](https://github.com/arasan01/pstack/blob/main/config.yml)を対象にします。ベース設定は組み込みの `personality` を無効にし、OMP とプラグインの自動更新を有効にします。既存のモデルやサブエージェントの設定も置き換わる可能性があります。現在の設定を残すなら、上の pstack だけの手順を使ってください。

環境全体を揃えたい場合は、対象のプロファイルで OMP を開き、次の依頼を送ります。初回と更新で同じ文を使えます。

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
