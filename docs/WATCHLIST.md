# 外部项目观察备忘录（Watchlist）

## `TheHolyOneZ/ZFontStudio`

- **仓库地址**：https://github.com/TheHolyOneZ/ZFontStudio
- **记录日期**：2026-12-06（当前基线版本：`v0.1.1`，与上游 `ZFontManager` 同作者）
- **当前决策**：**暂不集成**，仅定期观察开发进度。
  - 暂不引入上游 `v0.20.0` 的 ZFontStudio 桥接。
  - 当前本地版本仅保留已移植的 `v0.21.0` 外部字体编辑器能力（如 FontForge / 自定义编辑器）。

### 定期观察重点（里程碑检查项）

- 轮廓 / 贝塞尔曲线编辑与撤销重做稳定性
- 字距（Kerning）、度量（Metrics）与 OpenType 特性（GSUB/GPOS）编辑
- 可变字体（Variable Font / Multi-Master）支持
- CJK 大字库加载与编辑性能
- 导出 OTF/TTF/WOFF2 时对原有表结构的保留与可靠性

### 快速检查命令

```bash
gh release list -R TheHolyOneZ/ZFontStudio --limit 5
```
