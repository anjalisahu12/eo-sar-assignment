FROM node:18-bullseye

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --silent
COPY . .
EXPOSE 8080
CMD ["node", "index.js"]
