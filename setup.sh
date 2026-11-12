#!/bin/bash

set -e

echo "Configurando RMS na pasta atual..."

# ================================================
# Workspace
# ================================================

if [ ! -f package.json ]; then
  echo "Workspace - Criando package.json..."

  cat > package.json <<'EOF'
{
  "name": "rms",
  "private": true,
  "scripts": {
    "dev": "docker compose up -d && concurrently \"pnpm dev:api\" \"pnpm dev:web\"",
    "dev:api": "pnpm --dir apps/api start:dev",
    "dev:web": "pnpm --dir apps/web dev",
    "build": "pnpm build:api && pnpm build:web",
    "build:api": "pnpm --dir apps/api build",
    "build:web": "pnpm --dir apps/web build"
  }
}
EOF
else
  echo "Workspace - package.json já existe, pulando..."
fi

if [ ! -f pnpm-workspace.yaml ]; then
  echo "Workspace - Criando pnpm-workspace.yaml..."

  cat > pnpm-workspace.yaml <<'EOF'
packages:
  - "apps/*"
EOF
else
  echo "Workspace - pnpm-workspace.yaml já existe, pulando..."
fi

mkdir -p apps

# ================================================
# NestJS
# ================================================

if [ ! -d apps/api ]; then
  echo "API - Criando NestJS..."

  cd apps

  pnpm dlx @nestjs/cli new api \
    --package-manager pnpm \
    --skip-git

  cd ..
else
  echo "API - NestJS já existe, pulando..."
fi

# ================================================
# Next.js
# ================================================

if [ ! -d apps/web ]; then
  echo "WEB - Criando Next.js..."

  cd apps

  pnpm create next-app web \
    --ts \
    --eslint \
    --tailwind \
    --app \
    --src-dir \
    --import-alias "@/*" \
    --use-pnpm

  cd ..
else
  echo "WEB - Next.js já existe, pulando..."
fi

# ================================================
# API - Dependências
# ================================================

if ! grep -q '"@nestjs/swagger"' apps/api/package.json 2>/dev/null; then
  echo "API - Instalando Swagger..."

  pnpm --dir apps/api add @nestjs/swagger
else
  echo "API - Swagger já instalado, pulando..."
fi

if ! grep -q '"@nestjs/config"' apps/api/package.json 2>/dev/null; then
  echo "API - Instalando ConfigModule..."

  pnpm --dir apps/api add @nestjs/config
else
  echo "API - ConfigModule já instalado, pulando..."
fi

if ! grep -q '"class-validator"' apps/api/package.json 2>/dev/null || \
   ! grep -q '"class-transformer"' apps/api/package.json 2>/dev/null; then
  echo "API - Instalando Validation Pipe..."

  pnpm --dir apps/api add class-validator class-transformer
else
  echo "API - Validation Pipe já instalado, pulando..."
fi

# ================================================
# Workspace - Concurrently
# ================================================

if ! grep -q '"concurrently"' package.json 2>/dev/null; then
  echo "Workspace - Instalando Concurrently..."

  pnpm add -D concurrently
else
  echo "Workspace - Concurrently já instalado, pulando..."
fi

# ================================================
# PostgreSQL
# ================================================

if [ ! -f docker-compose.yml ]; then
  echo "DB - Configurando PostgreSQL..."

  cat > docker-compose.yml <<'EOF'
services:
  postgres:
    image: postgres:17-alpine
    container_name: rms-postgres
    restart: unless-stopped

    environment:
      POSTGRES_USER: rms
      POSTGRES_PASSWORD: rms
      POSTGRES_DB: rms

    ports:
      - "5432:5432"

    volumes:
      - rms_postgres_data:/var/lib/postgresql/data

    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U rms -d rms"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  rms_postgres_data:
EOF
else
  echo "DB - docker-compose.yml já existe, pulando..."
fi

# ================================================
# Environment
# ================================================

if [ ! -f .env ]; then
  echo "ENV - Criando .env..."

  cat > .env <<'EOF'
DATABASE_URL="postgresql://rms:rms@localhost:5432/rms"
POSTGRES_USER=rms
POSTGRES_PASSWORD=rms
POSTGRES_DB=rms
EOF
else
  echo "ENV - .env já existe, pulando..."
fi

if [ ! -f apps/web/.env.local ]; then
  echo "ENV - Criando apps/web/.env.local..."

  cat > apps/web/.env.local <<'EOF'
NEXT_PUBLIC_API_URL=http://localhost:3001
EOF
else
  echo "ENV - apps/web/.env.local já existe, pulando..."
fi

# ================================================
# Nest - porta 3001
# ================================================

if grep -q "process.env.PORT ?? 3000" apps/api/src/main.ts 2>/dev/null; then
  echo "API - Configurando Nest para porta 3001..."

  sed -i 's/process.env.PORT ?? 3000/process.env.PORT ?? 3001/' \
    apps/api/src/main.ts
else
  echo "API - Porta do Nest já configurada ou main.ts diferente, pulando..."
fi

# ================================================
# Nest - Validation Pipe
# ================================================

if ! grep -q "ValidationPipe" apps/api/src/main.ts 2>/dev/null; then
  echo "API - Configurando Validation Pipe..."

  sed -i \
    "/import { NestFactory } from '@nestjs\/core';/a import { ValidationPipe } from '@nestjs\/common';" \
    apps/api/src/main.ts

  sed -i \
    "/const app = await NestFactory.create(AppModule);/a\\  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));" \
    apps/api/src/main.ts
else
  echo "API - Validation Pipe já configurado, pulando..."
fi

# ================================================
# Nest - ConfigModule
# ================================================

if ! grep -R "ConfigModule" apps/api/src/app.module.ts 2>/dev/null; then
  echo "API - Configurando ConfigModule..."

  sed -i \
    "/import { Module } from '@nestjs\/common';/a import { ConfigModule } from '@nestjs\/config';" \
    apps/api/src/app.module.ts

  sed -i \
    "/imports: \\[/a\\    ConfigModule.forRoot({ isGlobal: true })," \
    apps/api/src/app.module.ts
else
  echo "API - ConfigModule já configurado, pulando..."
fi

# ================================================
# Nest - Swagger
# ================================================

if ! grep -q "SwaggerModule" apps/api/src/main.ts 2>/dev/null; then
  echo "API - Configurando Swagger..."

  sed -i \
    "/import { ValidationPipe } from '@nestjs\/common';/a import { DocumentBuilder, SwaggerModule } from '@nestjs\/swagger';" \
    apps/api/src/main.ts

  sed -i \
    "/const app = await NestFactory.create(AppModule);/a\\  const config = new DocumentBuilder().setTitle('RMS API').setDescription('Restaurant Management System API').setVersion('1.0').build();\\n  const document = SwaggerModule.createDocument(app, config);\\n  SwaggerModule.setup('docs', app, document);" \
    apps/api/src/main.ts
else
  echo "API - Swagger já configurado, pulando..."
fi

# ================================================
# Gitignore
# ================================================

if [ ! -f .gitignore ]; then
  echo "GIT - Criando .gitignore..."

  cat > .gitignore <<'EOF'
node_modules
dist
.next
.env
.env.local
coverage
*.log
EOF
else
  echo "GIT - .gitignore já existe, pulando..."
fi

# ================================================
# PostgreSQL
# ================================================

echo "DB - Verificando PostgreSQL..."

if docker compose ps --status running --services | grep -q "^postgres$"; then
  echo "DB - PostgreSQL já está rodando, pulando..."
else
  echo "DB - Subindo PostgreSQL..."

  docker compose up -d
fi

echo ""
echo "================================"
echo " RMS configurado com sucesso!"
echo "================================"
echo ""
echo "API:      http://localhost:3001"
echo "Swagger:  http://localhost:3001/docs"
echo "Frontend: http://localhost:3000"
echo "Postgres: localhost:5432"
echo ""
echo "Para iniciar:"
echo "  pnpm dev       - API + WEB + DB"
echo "  pnpm dev:api   - somente API"
echo "  pnpm dev:web   - somente WEB"
echo ""