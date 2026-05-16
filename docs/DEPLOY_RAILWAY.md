# Railway 部署说明

当前项目推荐拆成 2 个 Railway Service：

## 1. API 服务

- Source：GitHub Repo
- Runtime：Dockerfile
- Dockerfile Path：`Dockerfile.api`
- Port：`3000`

环境变量：

```text
PORT=3000
USE_HF_ASR=1
USE_HF_SUMMARY=1
HF_ASR_MODEL=jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn
HF_SUMMARY_MODEL=IDEA-CCNL/Randeng-Pegasus-238M-Summary-Chinese
FRONTEND_ORIGIN=https://你的前端域名
```

说明：

- 该镜像会在启动时自动执行 `python3 server/download_models.py`。
- 如果模型还不存在，首次启动会比较慢，这是正常现象。
- 后端建议至少 `2 vCPU / 4GB RAM`，更稳妥是 `4 vCPU / 8GB RAM`。

健康检查：

```text
/api/health
```

## 2. 前端服务

- Source：GitHub Repo
- Runtime：Dockerfile
- Dockerfile Path：`Dockerfile.web`
- Port：`5173`

环境变量：

```text
FRONTEND_PORT=5173
API_BASE_URL=https://你的后端域名
```

## 3. Railway 上的实际操作顺序

1. New Project。
2. 选择你的 GitHub 仓库 `Dennislucky/MeetingHelper`。
3. 先创建 API 服务，Dockerfile 路径填 `Dockerfile.api`。
4. 配好 API 服务环境变量并部署。
5. 等 API 服务启动完成，访问 `/api/health` 检查是否正常。
6. 再创建前端服务，Dockerfile 路径填 `Dockerfile.web`。
7. 将 `API_BASE_URL` 指向 API 服务域名。
8. 拿到前端域名后，回填到 API 服务的 `FRONTEND_ORIGIN`。

## 4. 常见问题

### 首次启动很慢

原因：启动时会下载缺失的 HuggingFace 模型。

### 启动失败或 OOM

原因：Railway 规格太低，CPU 或内存不足。

建议：

- 最低：`2 vCPU / 4GB RAM`
- 推荐：`4 vCPU / 8GB RAM`

### 前端能打开但接口报错

检查：

1. `API_BASE_URL` 是否填成了后端 Railway 域名。
2. `FRONTEND_ORIGIN` 是否填成了前端 Railway 域名。