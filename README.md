# Liquid Territory War — Claude vs Codex

青と橙の液体粒子が盤面で押し合う AI 対決 Web アプリ。

- 9:16 縦長キャンバス（YouTube ショート向け）
- 45 秒の自走バトル：青 = Claude Code（高圧突破型）／橙 = Codex（圧力均等型）
- フェーズ進行：PUMP → VORTEX UNLOCKED → HIGH-PRESSURE → FINAL SURGE

## 起動

```bash
# ダミーAI（ローカル実装）で動作
docker compose up -d --build
open http://localhost:8888

# 実 CLI (Claude Code / Codex) で AI vs AI
#   1. ホストで CLI plan server を起動（要 `claude` と `codex` 認証済み）
node api/server.js &
#   2. コンテナ起動
docker compose up -d --build
open 'http://localhost:8888/?live=1'
```

### モード

- 既定: ダミー JS Bot（戦術ロジックを手書き、約 1.6〜2.4 秒ごとに target 再選択）
- `?live=1`: `/api/plan` 経由で **実 CLI** が target を返す
    - 青陣営 = `claude -p` (Claude Code CLI)
    - 橙陣営 = `codex exec` (OpenAI Codex CLI)
    - 約 6 秒ごとに非同期呼び出し、応答待ち中は前 target で移動継続

### アーキテクチャ

```text
[Browser] ──HTTP──> [nginx :8888 (container)] ──proxy──> [Node :3000 (host)]
                                                              ↓ spawn
                                                         [claude -p] / [codex exec]
```

### ヘルスチェック

```bash
curl http://localhost:8888/api/health
# → {"ok":true,"mode":"cli","backends":{"blue":"claude -p","orange":"codex exec"}}
```

### ヘルスチェック

```bash
curl http://localhost:8888/api/health
```

## 構成

詳細は `doc/` を参照。

- `doc/RULEBOOK.md` — ゲームルール
- `doc/BOT_API.md` — Bot 差し替え用 API
- `doc/MATCH_FLOW.md` — 自走ループ

---

# Liquid Territory War (EN)

A 9:16 fluid-territory AI battle. Blue (Claude) vs Orange (Codex), 45-second auto-run match.
