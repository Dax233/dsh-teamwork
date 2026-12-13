# dsh-teamwork

DeepSeek Harness（DSH）的团队委托树编排与可视化插件：提供 `/teamwork` 原生技能手势编排引导，以及右侧栏实时 **Teamwork 委托树** 面板（零额外端口占用、零后台轮询、按需同源加载）。

## 功能特点

- **实时委托树面板**：直接追踪当前会话及 `subagentCatalog` 实时多级委托结构，显示运行中 / 空闲 / 已完成状态与角色标签。
- **节点点击直达会话**：内置父会话链溯源，在任意子会话打开面板也能展示完整树结构并高亮当前节点；点击树中节点即可跳转到对应子会话。
- **完整交互细节**：支持按状态/映射/角色筛选、关键词搜索、行高密度切换（紧凑/标准/宽松）以及宽窄自适应详情面板。
- **可选离线 CLI 工具**：`node tools/teamwork.mjs scan|verify|attach|list` 支持扫描并检验离线归档目录（只读）。

## 安装

### 方式一：DSH Desktop 图形界面（推荐）

1. 打开 DSH Desktop **插件 → 添加插件**；
2. 输入 `github:Dax233/dsh-teamwork`（或 `https://github.com/Dax233/dsh-teamwork`）并安装；
3. 重启 DSH Desktop 后即可生效。

### 方式二：CLI 命令行

```powershell
dsh plugin --profile desktop add github:Dax233/dsh-teamwork
```

## 使用

- 输入 `/teamwork <任务描述>` 进入团队委托编排模式（加上 `[skip-interview]` 可跳过前置需求访谈）；
- 打开右侧栏 **引导页 → Teamwork 委托树** 卡片，或输入裸命令 `/teamwork-tree` 打开委托树面板。

## 卸载

```powershell
dsh plugin --profile desktop remove @dsh-agy/dsh-plugin-teamwork
```

可选清理数据目录 `$DSH_HOME/plugin-data/dsh-plugin-teamwork/` 与 `$DSH_HOME/skills/teamwork/`。

## 兼容性与许可

- **DSH**：`>= 0.2.2-rc.3`（已在 `0.2.2-rc.5` 与 **`0.3.0-rc.1`** 桌面端实测通过；0.3.0 的 `window.__ModuleLoader__.load` 客户端契约、`sidebar.right.*` slot 与工具注册表未变）
- **Node.js**：`>= 20`（零外部运行时依赖）
- **可选依赖**：`@deepseek-ai/dsh-client-store`（`try/catch` 引入）未随 DSH 安装包提供；缺失时只关闭面板快照存储，偏好仍由 localStorage 持久化。
- **License**：[MIT](./LICENSE)
