# MATCH_FLOW — Liquid Territory War

## 試合進行

1. ページロード → イントロ（選手紹介 → ルール → カウントダウン、約 12 秒）
2. `running=true` で物理ループ開始
3. 45 秒経過まで以下を繰り返す
4. 終了時に勝者演出（液体が画面を飲み込む）→ 勝者バナー

## ループ（tick 制リアルタイム）

```text
毎フレーム (requestAnimationFrame):
  elapsed += dt
  updatePhase(elapsed)

  if elapsed - lastBotTick >= 0.6s:
    obsBlue   = observe('blue')
    obsOrange = observe('orange')
    actBlue   = claudeBot.plan(obsBlue,   elapsed, phase)
    actOrange = codexBot.plan (obsOrange, elapsed, phase)
    applyAction(actBlue)
    applyAction(actOrange)
    update think-log HUD

  diffuse → advect velocity → bounds → advect density
  analyze stats → update HUD/chart
  detect reversal
  render

  if elapsed >= 45s:
    finishMatch()
```

## 自分の手番でない時の待機

両プレイヤーは tick ごとに同時に行動するため、待機の概念はない。Bot が「何もしない」場合は `{type:'pump', strength:0, ...}` などを返す。

## 合法手がない時

物理 tick は常に進む。Bot がアクション無しを意図する場合は strength=0 の pump を返す（no-op）。

## エラー時の再試行

- `plan()` が例外 → 当該 tick だけ無効化、次 tick で再度呼び出す。再試行回数の上限なし（45 秒で自然終了するため）。

## 試合終了条件

- elapsed ≥ 45.0 秒
- 同点時は青の勝ち

## ログ保存

- `history[] = {t, blueRatio}` をメモリ上に蓄積
- 終了時に `localStorage.setItem('liquid-war:lastMatch', JSON.stringify({history, reversalCount, blueRatio, oranRatio}))`
  （※ 拡張: 録画用には後段で追加実装）

## モデル運用

| フェーズ | 推奨 |
|---------|------|
| 開発 | ダミー Bot（本ファイル）で挙動検証 |
| テスト対戦 | 軽量モデル or ダミー Bot |
| 本番録画 | Claude Code / Codex を `claudeBot.plan` / `codexBot.plan` に差し替え |

差し替えポイント: `src/index.html` 内の `claudeBot` / `codexBot` オブジェクトのみ。
