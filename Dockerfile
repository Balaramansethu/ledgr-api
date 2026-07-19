# Ledgr API — standalone Express server (run via tsx).
FROM node:20-slim
WORKDIR /app

# Install production deps (includes the vendored ./shared file: dependency + tsx).
COPY package.json package-lock.json ./
COPY shared ./shared
RUN npm ci --omit=dev

# App source.
COPY src ./src

ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "start"]
