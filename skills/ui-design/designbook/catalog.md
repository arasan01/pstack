# 画面例から設計判断を読む

画像を押すと公式の説明と原寸の例を確認できる。各項目の「試す」は、自分の製品に取り入れたときの検証課題。画像は各提供元の公式資料を参照して表示する。

## Windows · ラベルを畳むと、何を覚える必要が生まれるか

| 左ペインを展開 | 左ペインをコンパクトに表示 |
| --- | --- |
| <a href="https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview"><img width="300" alt="Microsoft NavigationView の展開表示。アイコンの横に目的地名が並ぶ" src="https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/images/displaymode-left.png"></a> | <a href="https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview"><img width="300" alt="同じ NavigationView のコンパクト表示。目的地のラベルが畳まれる" src="https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/images/displaymode-leftcompact.png"></a> |

左端の幅と、コンテンツに戻った横幅を見比べる。ラベルを畳むと作業面は広がる一方、似たアイコンの識別には名前を確認する経路が要る。**試す**　初めて使う人が、ウィンドウを狭めた状態で目的地を特定し、ペインを展開して現在地を確認できるか。[判断の手順](platforms/windows.md)

## KDE · Dolphin でフォルダ移動とファイル選択を見分ける

<a href="https://apps.kde.org/dolphin/"><img width="420" alt="KDE公式のDolphin。場所を選ぶサイドパネルとフォルダの内容を扱うファイルビュー" src="https://cdn.kde.org/screenshots/dolphin/dolphin.png"></a>

左の Places、現在位置を示すパス、中央のファイルを順に見る。「どこにいるか」と「どれを変更するか」が別の領域から読み取れる。**試す**　フォルダ A でファイルを選択し、Places からフォルダ B へ移動する。名前変更コマンドが A のファイルに作用しないか。[KDEで設計する](platforms/kde.md)

## Apple · Keynote の左右の選択を追う

[Apple 公式の Keynote 操作例を開く](https://support.apple.com/guide/keynote/change-the-working-view-tanae4979928/mac)。Navigator でサムネイルをクリックすると中央に別のスライドが開く。同じサムネイルをドラッグすると順序が変わる。次にスライド内のオブジェクトを選び、[Format インスペクタ](https://support.apple.com/en-ca/guide/keynote/tan391376b09/mac)の対象を確認する。**試す**　左の選択を保って右側の編集対象だけを切り替えられるか。[macOSで設計する](platforms/macos.md)

## Android · 何を選ぶと、隣のペインが変わるか

<a href="https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts"><img width="380" alt="Android公式のlist-detail構成例。リスト側の項目と詳細領域の対応" src="https://developer.android.com/static/develop/ui/compose/images/layouts/adaptive/canonical-layouts/list-detail_wireframe.png"></a>

これは Android のレイアウト仕様図。自分の画面上で左右それぞれを実際のオブジェクト名で呼んでみる。「録音一覧 → 選んだ録音」なら list-detail、「編集中の波形とツール」なら主従関係が異なる。[Androidで設計する](platforms/android.md)

## オーディオ · グラフ上の点と操作対象の対応

<a href="https://www.fabfilter.com/help/pro-q/using/eqdisplay"><img width="420" alt="FabFilter Pro-Q の実画面。周波数軸、バンドの操作点、EQの応答曲線" src="https://www.fabfilter.com/help_pages/pro-q/images/eqdisplay@2x.jpg"></a>

横軸に沿った移動で周波数、ベル型バンドの上下移動でゲインが変わる。点の移動が聴感の変化と曲線の変化に対応する。**試す**　隣り合う2バンドの片方だけを選び、数値入力後にどの点が動いたかを確認する。[DAWプラグインで設計する](daw.md)

## OBS · 切替の前後で視聴者に何が届くか

<a href="https://obsproject.com/kb/obs-studio-overview"><img width="420" alt="OBS公式ガイドのStudio Mode。PreviewとProgramを同時に表示した配信画面" src="https://i.imgur.com/rhS1Yjv.png?2"></a>

左側に次のシーンを準備し、右側で現在の出力を監視する。**試す**　現在と異なるシーンをプレビューに選んだ時点と、Transition を実行した直後で、それぞれのシーン名を記録する。次の配信先が明確でも、現在の配信先が読めなければ監視画面として不足する。[OBSで設計する](obs.md)
