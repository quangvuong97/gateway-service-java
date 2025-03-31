# Sử dụng image đang chạy phiên bản node 16.14
FROM node:20.10.0 as build

# Tạo thư mục làm việc trong container
WORKDIR /app

# Copy file package.json và yarn.lock vào container
COPY package*.json yarn.lock ./

# Cài đặt các package cần thiết bằng Yarn
RUN yarn install

# Copy source code vào container
COPY . .

# Khởi động ứng dụng - dev
FROM build as dev

ENV NODE_ENV=development

RUN yarn build

CMD [ "node", "dist/main.js" ]

# Khởi động ứng dụng - prod
FROM build as prod

ENV NODE_ENV=production

RUN yarn build

CMD [ "node", "dist/main.js" ]