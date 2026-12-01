# Fontbox 上游同步与维护架构说明

为了既能持续同步上游 `TheHolyOneZ/ZFontManager` 的新功能与修复，又不覆盖 Fontbox 本地的定制改动，本仓库采用**双分支隔离 + 模块解耦**的维护结构。

## 1. 分支职责

| 分支 | 对应远程 | 作用 | 操作规则 |
| :--- | :--- | :--- | :--- |
| `main` | `origin/main` | **Fontbox 主分支**（含所有定制功能） | 永远不要在 GitHub 网页点 `Sync fork`（否则会被上游强制覆盖）。 |
| `upstream-sync` | `origin/upstream-sync` | **上游只读镜像分支**（1:1 跟踪 `upstream/main`） | 仅由同步脚本自动快进更新，不直接在此分支写代码。 |
| `merge/upstream-YYYYMMDD` | 本地临时分支 | 批量合并上游时的安全沙盒 | 解决完冲突并跑通测试后，再合回 `main`。 |

## 2. 代码隔离原则

- **样式隔离**：Fontbox 独有的样式覆盖与新组件样式统一放在 `src/fontbox.css`（在 `src/main.tsx` 中紧跟 `src/app.css` 之后加载），尽量不往 `src/app.css` 末尾堆砌代码，降低合并冲突。
- **功能模块化**：新增独立功能尽量放在独立文件（例如 `src/components/CommunityBrowser.tsx`、`src/components/MarqueeSelect.tsx`、`src-tauri/src/online/community.rs`、`scripts/preview-cdn/`），在原文件只留少量入口挂载代码。

## 3. 日常同步流程

1. **查看上游有什么新提交**（完全不影响当前 `main`）：
   ```bash
   ./scripts/sync-upstream.sh check
   ```
2. **推荐：按需摘取想要的提交**（比如上游修了某个 Bug 或加了某个小功能）：
   ```bash
   ./scripts/sync-upstream.sh cherry <commit-sha>
   ```
3. **如果某次要批量合并上游**：
   ```bash
   ./scripts/sync-upstream.sh merge
   ```
   脚本会从 `main` 切出一个临时分支 `merge/upstream-YYYYMMDD` 再合并 `upstream/main`，即使有冲突也完全不会弄脏 `main`。
