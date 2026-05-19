# ARCHITECTURE

## ディレクトリ構成

```text
ai-liquid-territory-war/
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── README.md
├── CONVERSATION.md
├── PROMPT.md
├── doc/
│   ├── ARCHITECTURE.md
│   ├── RULEBOOK.md
│   ├── BOT_API.md
│   └── MATCH_FLOW.md
└── src/
    └── index.html        # 単一ファイル（HTML/CSS/JS統合）
```

## 使用ライブラリ

| 種別 | 名称 | バージョン | 用途 |
|------|------|----------|------|
| ランタイム | nginx (alpine) | latest | 静的配信 |
| フロント | Vanilla JS | — | 物理シミュレーション・描画・AI Bot |
| 描画 | Canvas 2D API | — | 流体グリッド・境界線・チャート |

外部 JS ライブラリ依存はゼロ（単一 HTML で完結）。

## コンテナレベルのデータフロー

```mermaid
flowchart LR
  User[視聴者ブラウザ] -->|HTTP :8888| Nginx[nginx:alpine]
  Nginx -->|static files| Page[/index.html/]
  Page -->|内部関数呼び出し| Bot1[claudeBot.plan]
  Page -->|内部関数呼び出し| Bot2[codexBot.plan]
```

## モジュールレベルのデータフロー

```mermaid
flowchart TB
  Loop[step ループ rAF] --> Phase[updatePhase]
  Loop --> Bot{0.6s経過?}
  Bot -->|Yes| Obs[observe blue/orange]
  Obs --> Claude[claudeBot.plan]
  Obs --> Codex[codexBot.plan]
  Claude --> Apply[applyAction]
  Codex --> Apply
  Apply --> Field[dBlue/dOran/vx/vy フィールド]
  Loop --> Sim[diffuse → advectVel → bounds → advect density]
  Sim --> Field
  Field --> Analyze[analyze 占領率/境界長/流速/圧力]
  Analyze --> HUD[HUD更新 + 逆転判定]
  Analyze --> Chart[chart描画]
  Field --> Render[render: グリッド + 発光境界]
  Loop -->|elapsed≥45s| Finish[finishMatch → 飲み込み演出]
```
