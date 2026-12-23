FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DATOS=/datos
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY servidor.js ./
COPY lib ./lib
COPY public ./public
EXPOSE 3000
CMD ["node", "--no-warnings", "servidor.js"]
