FROM node:22-alpine AS arma
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY servidor/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=arma /app/dist /usr/share/nginx/html
EXPOSE 80
