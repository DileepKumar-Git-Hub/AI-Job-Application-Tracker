FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_BACKEND_BASE_API=http://localhost:8000/api/v1
ENV VITE_BACKEND_BASE_API=$VITE_BACKEND_BASE_API

# copy package manifests
COPY frontend/my-react-app/package.json frontend/my-react-app/package-lock.json* ./
RUN npm ci

# copy source and build
COPY frontend/my-react-app/ .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/my-react-app/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
