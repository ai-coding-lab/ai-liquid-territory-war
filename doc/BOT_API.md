# BOT_API — Liquid Territory War

ブラウザ単体で動くため、ネットワーク API ではなく **同一プロセス内の関数境界** で Bot を差し替える。各 Bot は次の interface を満たすオブジェクトとして実装する。

```ts
interface Bot {
  name: string;
  side: 'blue' | 'orange';
  plan(observation, elapsedSec, phase): Action;  // 同期で1アクション返す
  lastLog: string;  // 直近の思考ログ（HUDに表示）
}
```

## observation 形式

```json
{
  "side": "blue",
  "cellsX": 6,
  "cellsY": 10,
  "cw": 6.0,
  "ch": 6.4,
  "map": [
    [{"b":0.12,"o":0.51}, ...]   // 行優先, 各セルに自/敵密度の平均
  ]
}
```

- グリッド座標 (gx, gy) に戻すには `gx = floor((cx+0.5)*cw)`、`gy = floor((cy+0.5)*ch)`。

## Action 形式

`type` で分岐する判別共用体。

### pump

```json
{ "type":"pump", "x":18, "y":40, "dx":0.0, "dy":-1.5, "strength":1.4, "side":"blue", "radius":4 }
```

- `(dx,dy)` は単位ベクトル相当（強さは strength で決まる）
- `side` は自色

### vortex

```json
{ "type":"vortex", "x":18, "y":32, "sign":1, "strength":1.4, "radius":6 }
```

- `sign` は ±1（回転方向）

### wall

```json
{ "type":"wall", "x":12, "y":26, "w":3, "h":2 }
```

## /api/plan 中継エンドポイント（live モード）

`?live=1` でフロントから呼ばれる Node サーバー (`api/server.js`)。**ホスト上で動作**し、CLI (`claude -p` / `codex exec`) を `child_process.spawn` で都度起動して JSON を取得する。docker コンテナの nginx は `host.docker.internal:3000` 経由でアクセス。

**POST /api/plan**

```json
{
  "side": "blue",
  "phase": 1,
  "pos": {"x":18.4, "y":42.1},
  "hp": 0.78,
  "enemyPos": {"x":17.0, "y":24.5},
  "observation": [[{"b":0.6,"o":0.0}, ...]]
}
```

**レスポンス**

```json
{"x":12, "y":18, "log":"左翼から圧をかける", "model":"claude-opus-4-7", "latency_ms":1832}
```

- LLM 応答は厳格 JSON 1 個。`{x,y,log}` 以外は無視。
- 範囲外座標はサーバー側で `[0,COLS-1] × [0,ROWS-1]` にクランプ。
- ANTHROPIC_API_KEY 未設定なら 503 を返し、フロントはローカル戦術にフォールバック。

## エラー / タイムアウト

- `plan()` が例外 → 当該 tick は no-op として扱う
- 不正な type → no-op
- 同期処理。1 tick あたりの計算時間目安は 5ms 以下

## 圧縮状態 JSON

サーバー側（=ホストページ）で計算済みの特徴量を渡す:

- 占領率 (`blueRatio`)
- 境界長 (`boundary`)
- 平均流速 (`blueVel`, `oranVel`)
- 平均圧力 (`bluePres`, `oranPres`)

## 思考ログ送信

`bot.lastLog = '...'` に文字列を代入するだけ。ホスト側が次フレームで HUD に反映する。
