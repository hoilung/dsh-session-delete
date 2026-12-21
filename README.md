# dsh-session-delete

[![npm version](https://img.shields.io/npm/v/@hoilung/dsh-session-delete.svg)](https://www.npmjs.com/package/@hoilung/dsh-session-delete)

一个 DeepSeek Harness（DSH）插件：在工作区的会话右键菜单里增加 **「删除会话」** 选项，默认只把会话从列表移除，勾选后可**物理删除**磁盘上该会话的数据。

已发布到 npm：[`@hoilung/dsh-session-delete`](https://www.npmjs.com/package/@hoilung/dsh-session-delete)。

> A DSH plugin that adds a **Delete session** action to the workspace session menu. By default it only removes the session from the list; an opt-in checkbox also erases the session's on-disk data.

---

## 背景

DSH 内置的会话菜单只有 **归档**（隐藏但保留数据），没有「删除」。本插件补上这个能力，并且把「仅移除」和「彻底删除」做成显式二选一，避免误删。

## 功能

- **独立的菜单项**：在会话 `···` 菜单中，位于常规操作与「归档」之间，带一条分隔线隔开，使用垃圾桶图标和危险色。
- **确认弹窗信息完整**：显示会话标题、**完整会话 ID**（等宽、可选中复制），以及「同时从磁盘物理删除」勾选项（默认不勾选）。
- **两种模式**
  - **默认（不勾选）**：清理归档/置顶标记，从所有工作区解除会话归属，列表立即消失；**磁盘数据完整保留**。
  - **勾选物理删除**：在完成上述移除后，额外删除该会话 ID 在磁盘上的内容（不可恢复）。
- **多语言**：通过 DSH locale 服务注册，内置 zh / en / ja / es / fr / de / ru / pt 八种语言，跟随界面语言实时切换。

## 物理删除会删掉什么

勾选「同时从磁盘物理删除」后，会删除下列与**该会话 ID** 对应的内容：

```
~/.dsh/sessions/<项目路径编码目录>/<编码后的会话ID>/     # 会话日志目录（session.v4.jsonl.zstd 等）
~/.dsh/storages/session_projcache/sessions/<会话ID>.json  # 该会话的投影缓存
```

删除前会尽力停止该会话正在运行的工作（`workspace/session-stop`、取消活动的 agent），所有等待都有**超时上限**，不会让弹窗卡死。

不会删除：工作区里的项目文件、以及其他会话共用的附件。

## 安装

### 方式一：npm 安装（已发布）

```bash
dsh plugin --profile desktop add @hoilung/dsh-session-delete
```

或在 DSH 插件管理器中搜索包名 `@hoilung/dsh-session-delete` 安装。

### 方式二：本地目录安装（开发用）

```bash
# 在 DSH 中通过插件管理器安装本地目录，或让其链接进当前 profile
# 目标目录：<本仓库路径>
```

安装后如提示 `restart-required`，完全退出并重启 DSH 即可加载 Host 端插件。

### 方式三：手动登记到 profile

1. 把本仓库放到任意位置。
2. 在 profile 的 `package.json` 中把它加入 `dsh.profile.bundles`，并在 `dependencies` 里添加 `"@hoilung/dsh-session-delete": "link:<本仓库绝对路径>"`。
3. 安装依赖并重启 DSH。

> 本插件**没有第三方运行时依赖**（不依赖 zod，Remote 描述符用内置的惰性空壳），因此安装时不需要额外的依赖解析。

## 使用

1. 在左侧工作区列表找到目标会话，点击行尾的 `···`。
2. 选择 **删除会话**。
3. 在弹窗中核对**会话标题与会话 ID**。
   - 只想从列表移除 → 直接点「移除」（默认）。
   - 要彻底清理磁盘数据 → 勾选「同时从磁盘物理删除」，按钮会变成「物理删除」。
4. 确认后该会话从所有工作区消失。

## 实现说明

| 文件 | 作用 |
| --- | --- |
| `index.js` | Host 端：一个 Typert Remote 服务 `sessionDelete`，暴露 `sessionDelete/delete`。完成注册表解除归属，并在请求 `physical: true` 时执行磁盘清理。 |
| `client.js` | Client 端：手写 Remote 描述符并 `$mount`，向 `sidebar.workspaces.session.menu.item` 注册菜单项、向 `shell.overlay` 注册确认弹窗，同时注册多语言字典。 |
| `cordis.patch.yml` | Bundle patch，插入一行 `session-delete` 插件。 |
| `locale/*.json` | 插件在插件管理器中的标题与描述。 |
| `icon.svg` | 插件图标。 |
| `docs/DETAIL.md` | 插件详情页文档。 |

### Remote 接口

```ts
// 请求
{ sessionId: string, physical?: boolean }
// 返回
{ ok: boolean, sessionId: string, removed: string[], deleted?: string[], error?: string }
```

- `removed`：被解除归属的工作区 id 列表。
- `deleted`：物理删除成功的路径列表（仅 `physical: true`）。
- `error`：失败原因。

## 注意事项

- **物理删除不可恢复**，请确认会话 ID 无误后再勾选。
- 若目标会话正在当前标签页打开，建议先切换到其他会话再执行物理删除；插件会停止其运行中的工作并移除文件，但常驻内存的 Session 对象可能持续到 DSH 重启。
- 会话存储路径约定来自 `@deepseek-ai/dsh-session-persistence-jsonl` 的 `encodeSegment` / `projectKey` 规则；若 DSH 调整存储布局，插件中的路径推断可能需要同步更新。
- 本插件依赖 DSH 的 Extension 点：`sidebar.workspaces.session.menu.item`、`shell.overlay`、`ctx.locale`、`ctx.remote.$mount`、`ctx.workspaceRegistry`。

## 兼容性

- `engines.dsh`: `^0.3.0-rc.3`（在 DSH 0.3.0-rc.3 上开发与验证）。

## License

MIT
