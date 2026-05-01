FROM node:18-slim
WORKDIR /app
COPY package.json ./
RUN rm -rf package-lock.json node_modules
RUN npm install --verbose

COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]