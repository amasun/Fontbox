# 自建 WOFF2 预览子集与 Cloudflare R2 CDN

这套脚本每周自动通过 GitHub Actions 从 Nerd Fonts 与 Free Font 拉取上游字体，使用 `fonttools` 提取轻量 WOFF2 预览子集并生成 `index.json`，然后同步到 Cloudflare R2（配合自定义域名免出口流量费分发）。

## 1. 目录与 `index.json` 结构

```text
dist-previews/
├── index.json
├── nerd/
│   └── JetBrainsMono.woff2
└── freefont/
    └── 3a9f1c2e4b01.woff2
```

`index.json` 示例：

```json
{
  "schemaVersion": 1,
  "generatedAt": 1764260000,
  "charsetVersion": "v1",
  "items": {
    "nerd:JetBrainsMono": {
      "file": "nerd/JetBrainsMono.woff2",
      "bytes": 18432,
      "sha256": "...",
      "sourceHash": "..."
    },
    "freefont:siyuansongti": {
      "file": "freefont/3a9f1c2e4b01.woff2",
      "bytes": 41200,
      "sha256": "...",
      "sourceHash": "..."
    }
  }
}
```

## 2. Cloudflare R2 配置步骤

1. 在 Cloudflare 控制台创建 R2 Bucket（例如 `zfontmanager-previews`）。
2. 在 Bucket 设置中绑定自定义域名（例如 `previews.example.com`），Cloudflare 会自动开启 CDN 缓存且免出口流量费。
3. 在 R2 -> Manage R2 API Tokens 创建一个具备该 Bucket **Object Read & Write** 权限的 API Token，记录 `Account ID`、`Access Key ID`、`Secret Access Key`。

## 3. GitHub Actions Secrets 配置

在仓库 `Settings -> Secrets and variables -> Actions` 添加以下 5 个 Secret：

- `R2_ACCOUNT_ID`：Cloudflare Account ID
- `R2_BUCKET`：R2 Bucket 名称
- `R2_ACCESS_KEY_ID`：R2 API Token Access Key ID
- `R2_SECRET_ACCESS_KEY`：R2 API Token Secret Access Key
- `PREVIEW_CDN_BASE_URL`：自定义域名根地址（如 `https://previews.example.com`），用于增量构建时读取线上 `index.json` 跳过未变更字体

## 4. 本地测试

```bash
pip install -r scripts/preview-cdn/requirements.txt
python3 scripts/preview-cdn/build_previews.py --limit 3
```
