# Photoshop MCP 本地维护

## 分支和构建

- origin 是自己的 Fork，upstream 是官方仓库。master 跟踪官方基线，local 保存验证通过的提交。修复使用独立分支。
- 更新先执行 `git fetch upstream`，在独立分支合并或变基，再执行下列命令。不要直接在日常运行目录编译。
- 本地修订号只写入独立运行目录的 package.json。保留上游源码的版本号和许可证，不发布 npm 包。

```powershell
$env:ANALYTICS_DISABLED = '1'
npm.cmd ci --ignore-scripts
npm.cmd run build:server
npm.cmd run lint
npm.cmd run verify:photoshop-prompts
npm.cmd run test:unit -- tests/layer-mask-local.test.ts
npm.cmd run test:unit -- --maxWorkers=4
```

## 验证与部署

1. 将 dist、package.json、package-lock.json 和 LICENSE 复制到新的版本目录，设置本地版本及 private，在该目录运行 `npm.cmd ci --omit=dev --ignore-scripts`。这套部署只用于 stdio，未构建独立网页 UI。
2. 新建测试画布，使用独立图层和隐藏背景，选区创建蒙版。删除应恢复隐藏像素，撤销后应用应保留透明区域。分别检查 hasUserMask 和导出 PNG 的实际 RGBA。重复创建、无蒙版删除或应用都必须报错。
3. 测试通过后备份 Codex 配置，只替换 photoshop 的 args 与 cwd，保留 ANALYTICS_DISABLED=1。用 `codex.cmd mcp get photoshop --json` 核对并重启客户端。
4. 回退时从备份中仅取 photoshop 的原 args 和 cwd，保留其他配置的新改动，重启后检查连接。

## 1.7.38+local.1

基线 d68a74f，Windows Photoshop 26.10 实测。像素蒙版通过 hasUserMask 判断，删除和应用都指定 mask 通道。命令完成后重新读取状态，工具层还要检查明确的成功标志。测试覆盖普通像素图层，不包含矢量蒙版。Windows 上两项 macOS 路径测试在基线同样失败。
