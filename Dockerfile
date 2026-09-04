FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

# Copie directe du node_modules local
COPY node_modules ./node_modules

# Copie du reste du code source
COPY . .

# Desactivation de la collecte de données Next.js pour accélérer le build
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]