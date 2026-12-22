FROM node:24-alpine

RUN addgroup -S app && adduser -S app -G app

WORKDIR /usr/src/app

# Install as app, so the node_modules volume in the dev setup is writable.
RUN chown app:app /usr/src/app
USER app

COPY --chown=app:app package*.json ./
RUN npm ci --omit=dev

COPY --chown=app:app . .

EXPOSE 3001
CMD ["node", "server.js"]