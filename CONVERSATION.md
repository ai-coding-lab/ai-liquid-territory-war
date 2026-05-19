# CONVERSATION

## 決定事項

- **試合長**: 45 秒（段階的盛り上がり）
- **ポート**: 8888 (Claude Code 開発機)
- **AI 対決構造**: 青=Claude (高圧突破型) / 橙=Codex (圧力均等型)
- **物理モデル**: 簡易グリッド流体（密度+速度場、advect-diffuse、Gauss-Seidel 風 1 反復）
- **AI 自走インターフェース**: `bot.plan(observation, elapsed, phase)` 同期関数。差し替えは `claudeBot` / `codexBot` のみ。
- **フェーズ設計**:
    - 0–15s PUMP PHASE
    - 15–30s VORTEX UNLOCKED
    - 30–40s HIGH-PRESSURE
    - 40–45s FINAL SURGE

## 廃止検討

- ~~SPH 風パーティクル~~ → セル数とのバランスでグリッド方式を採用（描画安定・収束予測しやすい）
- ~~Codex を 8887 で別コンテナ~~ → 観戦 UI は同一ページ内で両 Bot を同時実行するため単一コンテナで完結

## TODO / 残課題

- ~~本番対戦時に `claudeBot` / `codexBot` を実モデル呼び出しに差し替え~~ → `?live=1` で `/api/plan` 経由の Anthropic 呼び出しに対応済み
- 録画モード（試合ログを localStorage に保存）の拡張
- live モードでの試合ログ収集（latency / model / decision を残してナレーション素材化）

## live モード設計メモ

- ~~Anthropic API 直叩き~~ → **CLI 起動方式に変更**。`claude -p "<prompt>"` と `codex exec "<prompt>"` を Node から `child_process.spawn` で都度起動。
- 認証は CLI 側に任せる（API キー管理不要、ユーザーの既存ログインを利用）。
- Bot は async 化せず、`pickTarget` の代わりに `fetchLivePlan` を `.then()` で発火。CLI レイテンシ（5〜15 秒）の間も前 target で移動継続するので動きが止まらない。
- 呼び出し頻度 6 秒/手 × 2 体 × 45 秒 ≒ 15 リクエスト/試合。CLI 起動コストを考えるとこれが下限目安。
- ホスト側で `node api/server.js` を起動し、コンテナ内 nginx から `host.docker.internal:3000` へリバプロ。
- 出力 JSON 抽出は (1) ```json フェンスブロック → (2) 最後の `{...}` の順で耐性持たせ。Codex の冒頭メタ情報や Claude のフレーバーテキストを許容する。
