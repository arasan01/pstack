# OBS and live production

OBS Studio Mode exposes two views because preparing a scene and switching the live output are different actions. The operator can inspect and edit the preview before invoking a transition. Preserve that distinction even when a custom dock is much smaller than the main window.

| Decision | Use when | Design and verification |
| --- | --- | --- |
| Separate preview from program | Editing or selecting can affect a live audience | Name both states. Label the transition by its effect. Rehearse preview selection separately from edits to sources shared with program. Verify the affected object and actual output for each action. |
| Anchor actions to scope | A scene, source, filter, or output can be selected | Keep the target named next to its control. If the target disappears or changes in OBS, invalidate the pending action instead of silently retargeting it. |
| Monitor audio beside controls | Operators must identify a problem before acting | Keep source name, readout, mute state, and gain input distinct. Check silence, mute, clipping, and disconnected input separately. |
| Fit dock and properties to different tasks | The plugin has both live controls and infrequent setup | Expose time-sensitive monitoring and commands in the dock. Put per-source or per-filter settings in the host surface that owns them. Test narrow dock, floating, close and reopen. |

## Build the host contract before styling

Treat OBS as the source of truth for scene, output, and source state. If the host reports pending, stopped, reconnecting, unsupported, or missing target, show what actually happened instead of drawing a local toggle as the truth. For custom frontend docks, check the target OBS version, surfaces and UI-thread requirements in the frontend API. Test external changes made through OBS controls or hotkeys, not just changes originating from the plugin.

**Worked example.** An input-health dock monitors the current program sources and offers an explicit mute for one named source. Selecting a row does not mute it. A missing source is shown as unavailable rather than silent. The compact dock keeps program scope, source identity and mute visible, while diagnostics can move into details.

Sources: [OBS Studio Overview](https://obsproject.com/kb/obs-studio-overview), [Audio Mixer Guide](https://obsproject.com/kb/audio-mixer-guide), and [OBS Frontend API](https://docs.obsproject.com/reference-frontend-api).

## Studio Mode の落とし穴 — シーン項目と共有ソースの作用範囲

番組シーン A と待機中の B が、同じ入力ソース Mic を参照する例で考える。B を Preview に選んでも Program のシーンは A のまま。一方、Mic 自体のミュートは共有ソースに作用する。Preview 内の行から押したという理由で「本番にはまだ反映されない」と表示すると危険な誤案内になる。OBS API では scene item の表示と source のミュートは操作するオブジェクトが違う。[Scene API](https://docs.obsproject.com/reference-scenes) · [Source API](https://docs.obsproject.com/reference-sources)

| ドックからの操作 | 宛先 | 成功表示を出す根拠 |
| --- | --- | --- |
| 次のシーンに B を選ぶ | Preview のシーン | ホスト側の Preview が B。Program の A はそのまま表示 |
| B だけのロゴを隠す | B 内の対象 scene item | その項目の可視状態。別シーンにある同じソースの項目は別に観察 |
| Mic をミュート | 共有 source | ソースの mute 状態。配信中の経路が使う入力なら「本番にも適用」と操作前に明示 |
| B を本番に出す | ホストの transition | 要求送信と切替完了を別状態にし、実際の Program を再読込 |

**設計を棄却する条件**　A/B のプレビュー画像だけを並べた案では、共有 Mic が見えない。ライブ経路との共有を判定できなければ「Preview専用」の表示は使わず、「入力 Mic をミュート」と作用先を表示する。練習用シーンで同じソースを参照する構成と独立ソースを参照する構成を作り、切替前の音声を記録して確認する。
