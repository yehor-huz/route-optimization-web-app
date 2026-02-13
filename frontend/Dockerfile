FROM node:18-slim
WORKDIR /app
COPY package.json ./
# Видаляємо package-lock якщо він скопіювався і ставимо все начисто
RUN rm -rf package-lock.json node_modules
# Додаємо --verbose щоб бачити помилки
RUN npm install --verbose

COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]