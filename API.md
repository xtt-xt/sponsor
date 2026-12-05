# 赞助 API 接入文档

站点部署后可通过下列静态 JSON 读取数据，无需密钥。赞助页不展示 API 入口，但这些地址仍然公开。

以下路径都拼在站点根地址 `https://<username>.github.io/sponsor` 后（保留 `/sponsor`）。例如：`https://<username>.github.io/sponsor/api/qrcodes.json`。

| 用途 | 接口路径 | 说明 |
| :--- | :--- | :--- |
| **聚合总入口** | `/api/index.json` | 一次请求同时返回赞赏码直链 `qrcodes`、预设档位 `presets` 与排行榜 `leaderboard` |
| **仅获取赞赏码** | `/api/qrcodes.json` | `qrcodes[].url` 是默认浅色图；`qrcodes[].variants.light` / `.dark` 是各自的图片直链 |
| **获取赞助榜** | `/api/leaderboard.json` | 按累计金额降序排列，含排名 `rank`、总额 `totalAmount`、次数 `times`、档位 `tier` |
| **获取赞助列表** | `/api/sponsors.json` | 按最新赞助时间降序排列，含每次赞助明细 `records` 与全部备注 `notes` |

`leaderboard.json` 和 `sponsors.json` 的列表在 `items` 字段，聚合入口的排行榜在 `leaderboard` 字段。头像优先读 `avatarUrl`，为空时由接入方显示默认头像。`demo: true` 表示仍是演示数据。

### 调用示例（JavaScript / TypeScript）

```js
const res = await fetch("https://<username>.github.io/sponsor/api/index.json");
const data = await res.json();

// 1. 取出微信赞赏码图片完整直链
const wechat = data.qrcodes.find(q => q.id === "wechat");
const theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
const wechatQrUrl = wechat?.variants?.[theme] ?? wechat?.url;

// 2. 渲染前 10 名赞助榜
for (const item of data.leaderboard.slice(0, 10)) {
  console.log(
    `#${item.rank}`,
    item.displayName.zh,      // 自动处理匿名 -> "匿名"
    `¥${item.totalAmount}`,   // 累计赞助总额
    `${item.times}次`,         // 赞助次数
    item.latestNote           // 最新备注
  );
}
```

## 更新方式

API 由 `scripts/build_api.py` 从 `data/config.json` 和 `data/sponsors.json` 生成，GitHub Actions 部署时会自动执行。不要直接改 `api/` 下的文件。日常操作见 [维护手册](MAINTENANCE.md)。
