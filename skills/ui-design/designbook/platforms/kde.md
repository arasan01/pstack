# KDE Plasma · Dolphin で領域とコマンドの関係を読む

Dolphin の Places でフォルダを変え、中央のファイル一覧で項目を選ぶ。この2つの選択は別物。前者は表示場所、後者は名前変更・コピーなどが作用する対象を決める。詳細表示や埋め込みターミナルを出すと、同じ場所を保ったまま別の作業ができる。[公式画面例](../catalog.md)

**設計例**　素材管理なら、場所の一覧、現在のパス、素材の選択を別々に持つ。「上へ」は現在の場所、「名前変更」は選択中の素材に作用する。コンテキストメニューに置いた頻用操作には、メニューまたはキーボードからも届くようにする。絞り込みで選択が消えた後は、古い対象への操作を無効にする。

**密度の作り方**　KDE HIG のレイアウト指針に沿い、パネル見出しと所属項目、別のグループの間隔に差を付ける。Kirigami では標準の spacing units を使い、Qt Widgets ではスタイルのメトリクス・パレット・標準部品を出発点にする。Fusion は Qt Widgets の描画スタイル。KDE の操作体系を採用する判断と、Fusion の枠線・余白を選ぶ判断を DESIGN.md に別々に記録できる。

**確認**　キーボードで場所を切り替え、複数ファイルを選択し、対象数を確認して操作を取り消す。文字サイズや配色を変えた後も、現在位置、選択、入力フォーカスの3つを読み取れるかを見る。

[KDE HIG · Layout and navigation](https://develop.kde.org/hig/layout_and_nav/) · [Getting input](https://develop.kde.org/hig/getting_input/) · [Dolphin](https://apps.kde.org/dolphin/) · [Qt Widgets styles](https://doc.qt.io/qt-6/style-reference.html)
