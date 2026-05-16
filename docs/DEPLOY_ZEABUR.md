# Zeabur 部署说明

当前项目推荐拆成 2 个 Zeabur 服务部署：

## 1. 后端 API 服务

- 类型：Dockerfile
- Dockerfile：`Dockerfile.api`
- 暴露端口：`3000`
- 启动命令：使用 Dockerfile 内默认 CMD

建议环境变量：

```text
PORT=3000
USE_HF_ASR=1
USE_HF_SUMMARY=1
FRONTEND_ORIGIN=https://你的前端域名
HF_ASR_MODEL=jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn
HF_SUMMARY_MODEL=IDEA-CCNL/Randeng-Pegasus-238M-Summary-Chinese
```

说明：

- 容器内会安装 `python3`、`pip`、`ffmpeg`。
- 后端依赖 Node + Python + HuggingFace，本项目建议至少 `2 vCPU / 4GB RAM`，更稳妥是 `4 vCPU / 8GB RAM`。
- 如果仓库里不提交模型目录，首次启动会很慢，需要额外设计模型下载流程。

## 2. 前端 Web 服务

- 类型：Dockerfile
- Dockerfile：`Dockerfile.web`
- 暴露端口：`5173`
- 启动命令：使用 Dockerfile 内默认 CMD

建议环境变量：

```text
FRONTEND_PORT=5173
API_BASE_URL=https://你的后端域名
```

## 3. 部署顺序

1. 先部署后端 API。
2. 记录后端域名。
3. 部署前端服务，并把 `API_BASE_URL` 指向后端域名。
4. 回到后端服务，把 `FRONTEND_ORIGIN` 改成前端域名。

## 4. 健康检查

后端：

```text
/api/health
```

前端：

```text
/
```

## 5. 注意事项

- Zeabur 的容器磁盘和启动时长有限，HuggingFace 模型体积较大时要重点关注构建时间和运行磁盘。
- 如果后续需要进一步瘦身，可以把模型从仓库剥离，改成持久卷或外部对象存储 + 启动预热。