# ---------- Stage 1: build ----------
FROM node:20-alpine AS build
WORKDIR /build

COPY package.json ./
# --ignore-scripts: 跳过 @antv 包的 postinstall (它会调用 bun 但 alpine 没装)
RUN npm install --no-audit --no-fund --ignore-scripts

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
RUN npm run build

# ---------- Stage 2: runtime ----------
FROM nginx:1.27-alpine
COPY --from=build /build/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD wget --quiet --spider http://127.0.0.1/healthz || exit 1
