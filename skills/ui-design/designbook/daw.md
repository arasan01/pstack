# DAW and audio plugin editors

Design for listening, fast experimentation, and exact recall. The plugin editor is one view of host and processor state, not the owner of the session.

## Decide what a parameter means

- Define a stable parameter identity, range, unit, default, step, normalization mapping, and display formatting. Use a meaningful scale for the quantity, such as logarithmic frequency on a wide spectrum axis. Keep graph, keyboard, and typed input consistent. Do not change published parameter identity or mapping without considering saved sessions and automation.
- Give frequent parameters both quick coarse movement and an exact path. Include fine adjustment and reset when appropriate. Make the hit area and label readable without depending on tooltips. Choose a knob when its compact footprint helps, a fader when direct comparison or sweep matters, and a field when exact entry dominates.
- For direct manipulation, pair the graph handle with readable values and an equivalent control path. Keep measured signals and editable parameters visually distinct. An analyzer is a readout, not the authoritative control state.
- Separate UI-only preferences from host-automatable and preset state. Follow format and host conventions for parameter changes and gesture begin/end. Specify what updates the view during automation playback, user gestures, preset load, and session restore. Reflect the host's actual policy for manual override and resume instead of inventing local automation state.

## Work within the host

The host, plugin format, SDK and supported OS versions affect sizing, scale, focus, and automation behavior. Verify the editor at its minimum size, with HiDPI, and with resize disallowed or restricted. Verify entry in a focused field does not unexpectedly toggle transport or steal the host's keys when idle. Reopen the editor and session, test multiple instances, and confirm there is no cross-instance editor state.

Keep drawing and UI work out of the audio callback. Pass measurements through a bounded real-time-safe handoff. When DSP can outpace the display, preserve events or extrema the user needs and coalesce presentation updates on the UI side. Check editor close/reopen and CPU or frame-time impact under audio load.

**Worked example.** For a parametric EQ, drag a band handle for broad moves, then enter frequency or gain exactly in its fields. The host captures one continuous gesture when appropriate. During playback with an envelope, the handle and field reflect the value being presented. The spectrum remains visibly separate from the response curve and the controls.

Sources: [Ableton automation and envelopes](https://www.ableton.com/en/manual/automation-and-editing-envelopes/), [FabFilter Pro-Q display and workflow](https://www.fabfilter.com/help/pro-q/using/eqdisplay), [Pro-Q resizing and scaling](https://www.fabfilter.com/help/pro-q/using/fullscreenandresize), and [JUCE parameter API](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html). JUCE illustrates a contract, not a required toolkit.

## EQをドラッグしている最中にホストから値が来る

周波数軸を 20 Hz–20 kHz、描画幅を 600 論理ピクセルとする。左端からの位置 x と周波数の対応は f = 20 × 1000^(x/600)。x = 200 で 200 Hz、400 で 2 kHz。1オクターブは約60.2 pxなので、どの帯域でも右へ約60 pxのドラッグでほぼ倍になる。算術中点の 10,010 Hz を中央に描くと、低域の操作点が左端に密集する。グラフの座標写像とホストの正規化値の写像は別契約。既存パラメータの保存値までこの式に合わせて変更すると、保存済みセッションの音が変わり得る。

| イベント | UI とホスト間で確認する動作 |
| --- | --- |
| automation が 1 kHz を供給 | 表示を更新。同じ値をユーザー操作としてホストに送り返さない |
| ハンドルをつかんで 2 kHz へ | 1回の編集開始、ユーザー由来の値更新。自分宛ての通知を新しいジェスチャとして再入させない |
| ドラッグ中に外部更新が届く | ホストの automation モードに従う。表示・読み出し・実際に効いている値の意味を揃える。手元の表示だけを永久に優先しない |
| リリース、またはキャプチャを失う | 開始済みジェスチャを一度だけ終了。受理された値を再同期する。閉じたエディタにコールバックで描画しない |
| 再生しながら数値欄に「12」を入力中 | 編集バッファと再生値を分け、入力をサンプル更新で上書きしない。Escapeなら保留入力を破棄し、現在のホスト値を表示 |

**反証用の試験**　200 Hz を入力して操作点が左から 1/3 に来ること、横へ約60 px動かすと約400 Hzになることを確認。次にホストの自動化だけで同じ値列を再生し、プラグイン由来の書き戻しがゼロかを記録する。ドラッグ途中でエディタを閉じても編集開始・終了の件数が一致するか確認する。ホストやフォーマットによってオーバーライド復帰の規約が違うため、期待値には検証したホストとモードを併記する。[JUCE parameter gestures](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html) · [Ableton automation](https://www.ableton.com/en/manual/automation-and-editing-envelopes/)
