FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY scripts ./scripts
COPY src ./src
COPY tests ./tests
COPY examples ./examples

CMD ["npm", "test"]
