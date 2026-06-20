FROM postgres:16-alpine

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    POSTGRES_USER=mockhis \
    POSTGRES_PASSWORD=mockhis_dev_only \
    POSTGRES_DB=mock_his \
    TZ=Asia/Shanghai

# 时区
RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/Asia/Shanghai /etc/localtime && \
    echo "Asia/Shanghai" > /etc/timezone

# init 脚本：容器首次起来时会自动按文件名顺序执行
COPY init/ /docker-entrypoint-initdb.d/

HEALTHCHECK --interval=10s --timeout=5s --retries=10 \
  CMD pg_isready -U mockhis -d mock_his || exit 1
