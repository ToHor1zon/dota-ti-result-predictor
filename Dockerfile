FROM node:20-alpine

WORKDIR /app

# Устанавливаем зависимости отдельным слоем для кэширования
COPY package.json package-lock.json* ./
RUN npm install

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
