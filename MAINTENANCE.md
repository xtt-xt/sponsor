# 赞助页维护手册

日常只改 [`data/sponsors.json`](data/sponsors.json)。头像放在 `assets/avatars/`，没有这个目录就新建；只有换赞赏码或站点配置时才需要改 [`data/config.json`](data/config.json)。不用改网页代码，也不用手算累计金额、次数或排名。

## 新增赞助者

1. 把头像保存为 `assets/avatars/azhe.jpg`。建议用小写英文字母命名，并确认扩展名和大小写与实际文件一致。
2. 在 `data/sponsors.json` 的最外层 `[]` 里新增一个对象。下方是**只有一位赞助者时的完整文件**；已有数据时只加 `{ ... }` 那一项，不要再加一对方括号。条目之间用英文逗号隔开，最后一项后不要加逗号。

```json
[
  {
    "id": "azhe",
    "name": "阿哲",
    "avatar": "assets/avatars/azhe.jpg",
    "records": [
      { "amount": 20, "date": "2026-12-06", "note": "请你喝杯咖啡！" },
      { "amount": 66, "date": "2026-12-08", "note": "" }
    ]
  }
]
```

- `id`：为每位赞助者设置一个固定且不重复的标识。改名或换头像不用改 `id`。
- `name`：公开显示的名字。留空 `""` 显示为「匿名」。
- `avatar`：填写 `assets/avatars/azhe.jpg` 这样的相对路径，**开头不要加 `/`**。也支持 HTTPS 图片直链，但优先把头像放进仓库，避免外链失效。留空或加载失败会显示名字首字或匿名剪影。
- `records`：每笔赞助一条；`amount` 填数字（不写 `¥`），`date` 用 `YYYY-MM-DD`，没有备注就填 `"note": ""`。
- 完全匿名时，名字和头像都留空；`id`、头像文件名和备注也不要包含可识别信息。网站、公开仓库及 API 都能被外部访问，只录入允许公开的信息。

## 同一个人再次赞助

找到原来的 `id`，在他的 `records` 里补一笔，不要新建一张卡。示例的 `20 + 66` 会自动显示为 **¥86、2 次、¥66 档**。档位按累计金额匹配最高达到的门槛：`3 / 6 / 10 / 20 / 66 / 100`；低于 ¥3 使用普通底板。要更正记录就修改对应条目，要删除整张卡就删除该赞助者对象。

## 首次上线与日常更新

- **首次上线**：仓库初始数据为 `[]`，`data/config.json` 的 `demo` 已设为 `false`。没有真实记录可直接上线，之后再补录。部署设置见 [README](README.md#部署到-github-pages)。
- **日常更新**：在 GitHub 网页上传头像并编辑 `data/sponsors.json`，或者在本地改好两个文件一起提交、推送。GitHub Pages 配置好后，等 Actions 部署成功，赞助页和 API 会一起更新。不要手改 `api/` 里的生成文件。
- **本地预览**：在项目目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，再打开 `http://127.0.0.1:8000/`。直接双击 `index.html` 只会使用内置空榜单，不适合确认刚改的记录。页面读不到数据时，先运行 `python3 -m json.tool data/sponsors.json` 检查 JSON 语法。

## 更换微信赞赏码

推荐直接替换 `assets/wechat-qr-light.jpg` 和 `assets/wechat-qr-dark.jpg`。如果改了文件名或扩展名，也要同步修改 `data/config.json` 的 `qrcodes` 中对应的 `image`（浅色）和 `imageDark`（深色）。只有一张图片时，可以省略 `imageDark`。

外部应用接入看 [API.md](API.md)。赞助页不展示 API 链接，但发布后的接口仍可直接访问。

## 圣诞雪景

在 `data/config.json` 中将 `christmas.enabled` 设为 `true` 开启，节后改成 `false` 关闭。开关不按日期自动变化。双击离线预览时要同步修改 `index.html` 里的 `christmas`。无需修改赞助记录。

刷新后等约 10 秒，积雪只会出现在赞助者卡片上沿，点击对应卡片即可抖落。系统开启「减少动态效果」时不播放雪景；页面切到后台时暂停。
