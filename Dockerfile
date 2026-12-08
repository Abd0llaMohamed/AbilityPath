FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --include=dev
COPY . .
RUN npm run build
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node
ENV NODE_ENV=production \
    PORT=7860 \
    JWT_EXPIRE=30d \
    SMTP_HOST=smtp.gmail.com \
    SMTP_PORT=465 \
    SMTP_SECURE=true \
    SMTP_USER=mailtestappo815@gmail.com \
    EMAIL_FROM=mailtestappo815@gmail.com
EXPOSE 7860
CMD ["npm", "start"]
