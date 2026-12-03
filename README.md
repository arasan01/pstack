# pstack for Oh My Pi

Oh My Pi（OMP）で調査、設計、実装、レビューを進めるためのスキル集です。`skill:poteto-mode` に目的を伝えると、依頼に合う手順と補助スキルを使って作業を進めます。

## インストール

```sh
omp plugin marketplace add arasan01/pstack
omp plugin install pstack@pstack
```

## 更新

```sh
omp plugin marketplace update && omp plugin upgrade
```

arasan01 のモデル割り当てや作業時の設定を使う場合は、[任意の OMP プロフィール](profiles/README.md)を指定して起動します。インストール時には適用されません。

## arasan01向けの追加プロンプト

pstack を読み込むと、OMP は同梱の [arasan01 向けルール](rules/arasan01-working-policy.md)をメインセッションと `task` で起動したサブエージェントのシステムプロンプトに追加します。ルールは日本語でのやり取りと作業方針を指定します。

`APPEND_SYSTEM.md` は変更しません。ファイルに同じ文面がある場合、OMP は同梱ルールの重複を省きます。同梱ルールを無効にするには、OMP の `ttsr.disabledRules` に `arasan01-working-policy` を追加してください。`APPEND_SYSTEM.md` の指示は引き続き有効です。

pstack は同じセッションに [ツール選択ルール](rules/tool-routing.md)も読み込みます。ファイル操作やデータ処理には専用ツールを使います。`bash` が `Blocked:` を返したら、指定されたツールに切り替え、シェルでは再試行しません。このルールは `bashInterceptor` の設定を変更しません。ルールだけを無効にするには、`ttsr.disabledRules` に `tool-routing` を追加してください。

## Awesome other plugins

pstackとあわせて使う外部プラグインです。pstackには同梱していないため、別途インストールします。

### yomiyasu

[yomiyasu（よみやす）](https://github.com/nanaism/yomiyasu)は、AIが生成した日本語を、意味や条件を保ちながら読みやすく推敲するスキルです。

```sh
omp plugin marketplace add nanaism/yomiyasu
omp plugin install yomiyasu@yomiyasu
```

marketplaceを登録済みの場合は、`marketplace add`を省略してください。インストール後は、OMPで `skill:yomiyasu` を指定して推敲を依頼できます。

## 使い方

スキルコマンドが有効なOMPセッションでは `/skill:poteto-mode` を使います。無効にしている場合は、通常の依頼文で `skill:poteto-mode` を指定します。

動作や構造を変える前に、`skill:how`で機能全体と変更領域の現状をラフスケッチにし、責務や共有状態との整合を確認してから方針を立てます。`skill:architect`は、その現状図を再利用して変更後の構造を設計します。小さな変更では短い境界の整理に留め、毎回全体調査をやり直しません。

```text
/skill:poteto-mode この設定がどこで上書きされるか調べて。
```

```text
/skill:poteto-mode まず機能全体と変更領域をラフスケッチで示し、入力検証を追加する方針を立てて。今回は計画だけお願い。
```

```text
/skill:poteto-mode ページを切り替えると検索条件が消える不具合を直して。
```

個別のスキルもnative IDで指定できます。現状の俯瞰・変更前のラフスケッチには `skill:how`、変更後の設計には `skill:architect`、変更のレビューには `skill:interrogate` を使います。

```text
/skill:how この機能の入口、状態の所有者、他の利用箇所をラフスケッチで説明して。今回は現状図と制約の整理まで。
```

作りたいものをうまく言い表せないときは `skill:reframe` を使います。説明や手元のファイルから分野の用語を調べ、出典を確認したうえで、その用語を使って説明を書き直します。

設計をサブエージェントへ任せる場合は、同梱の `architect` agent を使えます。`skill:architect` を使い、依頼時の範囲と停止条件に従います。agentの選択とスキルの参照は別です。

詳しい手順は [playbook 一覧](skills/poteto-mode/SKILL.md#playbooks)と[スキルのリファレンス](docs/reference.md)を参照してください。

## 標準レビューへの観点追加

OMPの `/review` が使う `reviewer` に、`nuclear-code-quality-review` の構造・保守性の観点を追加します。標準agentの差し替えや `poteto-mode` の起動は不要です。

同梱の [rule](rules/nuclear-review.md) が `reviewer` のsystem promptにスキルを読む指示を追加します。スキル本文の読み込みはagentが行います。`/review` 以外で起動する `reviewer` にも適用し、メインセッションや他のagentには適用しません。

標準のレビュー範囲、証拠の要件、出力形式と読み取り専用の制約は維持します。nuclearスキルのレポートファイル作成は行いません。無効化や検証方法は[リファレンス](docs/reference.md#additional-review-criteria)を参照してください。

## Advisorのセットアップ

メインエージェントが終了しようとした時に、すぐ続行できる未完了作業だけを指摘する [Scope & Completion Guardian](advisors/scope-completion/WATCHDOG.yml) を同梱しています。パッケージのインストールだけでは有効になりません。

新規導入で、プロジェクトに同名エントリがなく、標準の設定先 `~/.omp/agent` に `WATCHDOG.yml`・`WATCHDOG.yaml` がない場合は、次のコマンドでユーザーレベルに配置します。

```sh
mkdir -p "$HOME/.omp/agent" && \
	test ! -e "$HOME/.omp/agent/WATCHDOG.yml" && \
	test ! -e "$HOME/.omp/agent/WATCHDOG.yaml" && \
	curl --fail --location --remove-on-error \
		https://raw.githubusercontent.com/arasan01/pstack/main/advisors/scope-completion/WATCHDOG.yml \
		--output "$HOME/.omp/agent/WATCHDOG.yml"
```

既存の設定を更新する場合は、`pstack-scope-completion` が定義されている元の `WATCHDOG.yml` または `WATCHDOG.yaml` を直接編集します。プロジェクト側のエントリはプロジェクト側で更新してください。同梱例に合わせて更新し、既存の `enabled` と `model` の指定や他の Advisor エントリは残します。

新規導入で既存のユーザーロスターがある場合は、その `advisors` リストに同梱エントリを追加します。名前付きプロファイルや `PI_CODING_AGENT_DIR` を使っている場合は、その設定先のロスターを編集してください。

OMPを起動し直します。

```sh
omp
```

Advisor を有効にして動作を確認する場合は、OMP内で順に実行します。

```text
/advisor on
/advisor status
/advisor dump raw
```

`status` で実行モデルを、`dump raw` でGuardianの指示が読み込まれていることを確認します。終了時のみ審査するには、グローバル設定ではなくロスターのエントリに `reviewMode: agent-end` が必要です。待機時間と再開条件は[リファレンス](docs/reference.md#scope-and-completion-advisor)を参照してください。

## 開発

checkout の root で `omp -e .` を実行すると、開発中のパッケージを読み込めます。

開発手順は [CONTRIBUTING.md](CONTRIBUTING.md)、動作確認は[検証ガイド](docs/verification.md)を参照してください。

## ライセンス

[Lauren Tan（poteto）の pstack](https://github.com/cursor/plugins/tree/main/pstack) と Michael Denyer の port を元にした fork です。

This package and its modifications are [MIT-licensed](LICENSE), © 2026 Michael Denyer. Original pstack © 2026 Lauren Tan; imported cursor-team-kit skills © 2026 Cursor. Japanese prose rules from stop-ai-slop-jp are © 2026 Daichi Nagashima under [MIT](LICENSE-stop-ai-slop-jp). See [LICENSE-cursor-team-kit](LICENSE-cursor-team-kit) and [NOTICE.md](NOTICE.md).
