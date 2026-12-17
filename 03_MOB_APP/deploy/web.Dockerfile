# Web image of the Peyrang mobile app: the static Expo export served by nginx, which also routes
# /api/ and /media-proxy to the "gateway" container (barang-mobile-gateway).
#
# Build from the 03_MOB_APP folder:
#   docker build -f deploy/web.Dockerfile -t barang-mobile-web .
#   docker build -f deploy/web.Dockerfile --build-arg BASE_PATH=/mobile -t barang-mobile-web .
ARG NODE_IMAGE=docker.arvancloud.ir/node:22-alpine
ARG NGINX_IMAGE=docker.arvancloud.ir/nginx:alpine

# ---------------------------------------------------------------- web build
FROM ${NODE_IMAGE} AS build
WORKDIR /app
# CI stops Expo from waiting for input and from the interactive upgrade prompts
ENV CI=1 \
    EXPO_NO_TELEMETRY=1 \
    EXPO_PUBLIC_API_MODE=gateway
# Dependencies first: package-lock.json changes far less often than the sources
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY mobile/ ./

ARG BASE_PATH=/
ARG COMPANY_ID=42f0e459-6095-45bb-aa13-f38126d91d9c
ENV EXPO_WEB_BASE_PATH=${BASE_PATH} \
    EXPO_PUBLIC_COMPANY_ID=${COMPANY_ID}
RUN npx expo export --platform web --output-dir /export

# ---------------------------------------------------------------- server
FROM ${NGINX_IMAGE} AS runner
ARG BASE_PATH=/
# /etc/nginx/conf.d/default.conf of the base image listens on 80 as root; the app has its own config
RUN rm -f /etc/nginx/conf.d/default.conf
COPY deploy/nginx/ /etc/nginx/mobile/
# BASE_PATH=/       -> the app is served from the domain root
# BASE_PATH=/mobile -> the app is served from that prefix (next to another site on the same domain)
RUN set -eu; \
    prefix="${BASE_PATH%/}"; \
    if [ "$prefix" = "" ]; then \
      cp /etc/nginx/mobile/app-location.root.conf /etc/nginx/mobile/app-location.conf; \
    else \
      sed "s#@BASE_PATH@#${prefix}#g" /etc/nginx/mobile/app-location.subpath.tpl > /etc/nginx/mobile/app-location.conf; \
    fi; \
    rm -f /etc/nginx/mobile/app-location.root.conf /etc/nginx/mobile/app-location.subpath.tpl; \
    mkdir -p /var/lib/mobile-nginx && chown nginx:nginx /var/lib/mobile-nginx; \
    nginx -t -c /etc/nginx/mobile/nginx.conf; \
    rm -rf /var/lib/mobile-nginx/*
# ^ the test run (as root) leaves a root-owned pid file and temp folders that nginx could not reuse as its own user
COPY --from=build /export /usr/share/nginx/html
# The shell links its icons, manifest, fonts and service-worker loader from the domain root
# (mobile/public/index.html); they move under BASE_PATH when the app is not served from the root
RUN set -eu; \
    prefix="${BASE_PATH%/}"; \
    if [ "$prefix" != "" ]; then \
      sed -i \
        -e "s#href=\"/favicon.ico#href=\"${prefix}/favicon.ico#" \
        -e "s#href=\"/icons/#href=\"${prefix}/icons/#" \
        -e "s#href=\"/manifest.webmanifest#href=\"${prefix}/manifest.webmanifest#" \
        -e "s#href=\"/fonts/wizard-fonts.css#href=\"${prefix}/fonts/wizard-fonts.css#" \
        -e "s#src=\"/pwa.js#src=\"${prefix}/pwa.js#" \
        /usr/share/nginx/html/index.html; \
    fi; \
    grep -q "${prefix}/pwa.js" /usr/share/nginx/html/index.html
# The export is public; nginx only has to read it
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["nginx", "-c", "/etc/nginx/mobile/nginx.conf", "-g", "daemon off;"]
