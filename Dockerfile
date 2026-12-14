FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY --chown=node:node index.html style.css script.js ./
COPY --chown=node:node assets/ assets/
COPY --chown=node:node lib/ lib/
COPY --chown=node:node server/ server/

USER node
EXPOSE 8000
CMD ["node", "server/index.mjs"]
