# Windows · NavigationView とコマンドのスコープ

Microsoft の NavigationView では、左の展開ペイン、コンパクトなアイコン列、最小表示、上部ナビゲーションを選べる。画面をどこまで狭くするかに加えて、長い項目名、階層、利用者がアイコンを見分けられるかで選ぶ。公式の展開・コンパクト表示を[カタログ](../catalog.md)で比較できる。

**設計例**　録音管理ツールで「ライブラリ」「デバイス」「設定」は目的地、「デバイスを再検出」はデバイスページに属する操作。再検出をナビゲーションに入れると、選択中のページと実行中の処理を同じ表示で表すことになる。ページ内のコマンドから開始し、検出中・完了・該当なしの状態は一覧側に示す。

**戻る・フォーカス**　階層項目の展開、ページの選択、戻る履歴を個別に扱う。ペインで矢印キーを押すたびに重いページを読み込む設計では、キーボードで目的地まで通過しづらい。選択をフォーカスに追従させるかはページ切替のコストに合わせる。縮小時にラベルが消えるなら、名前を読み上げと展開操作で取得できるようにする。

**確認**　ウィンドウをスナップして狭め、キーボードだけで子ページを開き、戻ってから幅を広げる。ページ見出し・選択表示・フォーカスが一致するか、コントラストテーマで選択とフォーカスを区別できるかを確認する。

[Microsoft Learn · NavigationView](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview) · [Navigation history and backwards navigation](https://learn.microsoft.com/en-us/windows/apps/develop/ui/navigation/navigation-history-and-backwards-navigation)
