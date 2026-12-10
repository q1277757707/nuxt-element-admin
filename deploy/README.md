# 部署说明

本目录用于 **Docker Compose** 一键启动：MySQL 8 + MinIO + Redis + Nuxt 服务端渲染应用。

## 目录结构

| 文件 | 说明 |
|------|------|
| `docker-compose.yml` | MySQL + MinIO + Redis + 应用编排 |
| `Dockerfile` | 应用镜像（构建上下文为项目根目录） |
| `.env.example` | 环境变量模板 |

## 快速开始

1. 复制环境变量：

   ```bash
   cd deploy
   copy .env.example .env
   ```

   编辑 `.env`，至少修改 `MYSQL_ROOT_PASSWORD`、`NUXT_MYSQL_PASSWORD`。

2. 启动：

   ```bash
   docker compose up -d --build
   ```

3. 访问：`http://localhost:3000`（端口由 `APP_PUBLISH_PORT` 控制）

MinIO 控制台是 `http://localhost:9001`，接口是 `http://localhost:9000`。默认账号 `minioadmin` / `minioadmin123`。官方镜像已从 Docker Hub 下架，这里用兼容镜像 `pgsty/silo`，接口和 `MINIO_*` 环境变量不变。只启动 MinIO：

```bash
docker compose up -d minio
```

Redis 没有密码，本机地址是 `redis://127.0.0.1:6379`。只启动 Redis：

```bash
docker compose up -d redis
```

首次启动时 MySQL 会执行 `../server/sql/schema.sql` 初始化表结构与基础数据。

## 常用命令

```bash
# 查看日志
docker compose logs -f app

# 停止
docker compose down

# 停止并删除数据卷（清空数据库）
docker compose down -v
```

## 仅使用本机已有 MySQL

若继续使用本机 `mysql8` 容器，只构建并运行应用即可：

```bash
docker build -f deploy/Dockerfile -t nuxt-app ..
docker run --rm -p 3000:3000 \
  -e NUXT_MYSQL_HOST=host.docker.internal \
  -e NUXT_MYSQL_PORT=3306 \
  -e NUXT_MYSQL_USER=root \
  -e NUXT_MYSQL_PASSWORD=你的密码 \
  -e NUXT_MYSQL_DATABASE=nuxt_app \
  nuxt-app
```

Windows / macOS 可用 `host.docker.internal` 访问宿主机 MySQL。

## 非 Docker 部署（简要）

```bash
pnpm install
pnpm build
# 设置与 .env 相同的 NUXT_MYSQL_* 后：
node .output/server/index.mjs
```

生产环境建议前置 Nginx 做 HTTPS 与反向代理。