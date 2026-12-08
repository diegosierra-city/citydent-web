# --- Build de Astro (bun) ---------------------------------------------------
FROM oven/bun:1-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
# .env.production no viaja en el repo: los valores públicos llegan como build args.
ARG PUBLIC_CHAT_WIDGET_URL=https://api.unionmolar.com/cc-widget.js
ARG PUBLIC_CHAT_WIDGET_ID=bf64a51d947945e98d74ea66b6a66797
ARG PUBLIC_SALES_WIDGET_ID=537d6351737b4ba0be24d8f47056453a
ARG PUBLIC_CONTACT_ENDPOINT=https://api.unionmolar.com/web/contacto
ARG PUBLIC_COMMERCIAL_ENDPOINT=https://api.unionmolar.com/web/comercial/checkout
ARG PUBLIC_COMMERCIAL_QUOTE_ENDPOINT=https://api.unionmolar.com/web/comercial/cotizar
ARG PUBLIC_COMMERCIAL_CATALOG_ENDPOINT=https://api.unionmolar.com/web/comercial/catalogo
ENV PUBLIC_CHAT_WIDGET_URL=$PUBLIC_CHAT_WIDGET_URL \
    PUBLIC_CHAT_WIDGET_ID=$PUBLIC_CHAT_WIDGET_ID \
    PUBLIC_SALES_WIDGET_ID=$PUBLIC_SALES_WIDGET_ID \
    PUBLIC_CONTACT_ENDPOINT=$PUBLIC_CONTACT_ENDPOINT \
    PUBLIC_COMMERCIAL_ENDPOINT=$PUBLIC_COMMERCIAL_ENDPOINT \
    PUBLIC_COMMERCIAL_QUOTE_ENDPOINT=$PUBLIC_COMMERCIAL_QUOTE_ENDPOINT \
    PUBLIC_COMMERCIAL_CATALOG_ENDPOINT=$PUBLIC_COMMERCIAL_CATALOG_ENDPOINT
RUN bun run build

# --- Servidor: solo estáticos. El formulario vive en la API (api.unionmolar.com).
FROM caddy:2-alpine
COPY --from=build /app/dist /srv
COPY docker/Caddyfile /etc/caddy/Caddyfile
EXPOSE 80