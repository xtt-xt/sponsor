# sponsor

轻量、克制的个人赞赏页面与静态开放赞助接口仓库，可直接托管在 **GitHub Pages**。

- **纸感杂志风**：暖白纸面、衬线标题、双栏排版；深色外观用暖炭灰纸面，同步展示深色版赞赏码。首次打开按系统配色显示；右上角按钮只在浅色和深色之间切换，赞赏码同步切换，选择保存在本机。赞助卡首次滚动进入视口时淡入，尊重系统的「减少动态效果」设置。
- **赞助底板**：按累计金额匹配最高达到的门槛 `3 / 6 / 10 / 20 / 66 / 100` 元，低于 3 元显示普通底板。档位只影响赞助者卡片，不是网页支付按钮。
- **赞助榜与接口**：支持中英切换、按累计金额和最近时间排序、多笔赞助可展开或收起明细；单笔直接显示信息，点击时有金属扫光。GitHub Actions 可自动生成静态 JSON 并部署。

## 文档

- [维护手册](MAINTENANCE.md)：新增赞助者、上传头像、补录明细、更换赞赏码和预览。
- [API 接入文档](API.md)：供其他应用读取赞赏码、赞助明细和排行榜。赞助页不展示 API 入口。

## 站点地址

- 正式站点（自定义域名）：<https://sponsor.xtt.p8.ink/>
- 仓库默认地址：<https://xtt-xt.github.io/sponsor/>（会 301 跳转到上面的自定义域名）

绑定自定义域名后，站点直接发布在域名根路径，接口地址形如 `https://sponsor.xtt.p8.ink/api/index.json`，不再需要 `/sponsor` 前缀。

## 部署到 GitHub Pages
1. 在 GitHub 新建名为 `sponsor` 的公开仓库并推送代码。
2. 进入仓库 **Settings → Pages**，在 **Build and deployment → Source** 选择 **GitHub Actions**。
3. 每次你修改 `data/sponsors.json` 并 `git push`（或直接在 GitHub 网页端编辑保存），Workflow 会自动运行 `scripts/build_api.py`，将包含完整 HTTPS 直链的接口发布到 Pages。

Actions 只发布 `index.html`、`assets/`、`data/` 和生成的 `api/`。维护文档和接口说明留在仓库，不进入 Pages 站点。
