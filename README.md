# pstack for Oh My Pi

Oh My Pi（OMP）で調査、設計、実装、レビューを進めるためのスキル集です。`skill:poteto-mode` に目的を伝えると、依頼に合う手順と補助スキルを使って作業を進めます。

## インストール

```sh
omp plugin marketplace add arasan01/pstack
omp plugin install pstack@pstack
```

## 最初の依頼

OMP で `/skill:poteto-mode` に目的を伝えます。スキルコマンドが無効なら、依頼文で `skill:poteto-mode` を指定します。

```text
/skill:poteto-mode ページを切り替えると検索条件が消える不具合を直して。
```

更新は `omp plugin marketplace update && omp plugin upgrade` で行います。

## ドキュメント

日本語の作業方針とツール選択ルールは、メインと `task` の子セッションに適用されます。

- [スキル一覧・標準ルール](docs/reference.md)
- [arasan01 の OMP 設定リファレンス](profiles/README.md)
- [Scope & Completion Guardian の設定](docs/advisor-setup.md)
- [外部プラグインの導入](docs/awesome-other-plugins.md)
- [開発・検証](CONTRIBUTING.md)

[MIT ライセンス](LICENSE) · [上流プロジェクトと著作権表記](NOTICE.md)
