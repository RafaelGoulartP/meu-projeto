# Meu Curso

Aplicação de cursos e vídeos feita com AdonisJS, SQLite e Redis.

## Requisitos

- Node.js 24 ou superior e npm.
- Redis instalado.
- Uma conta SMTP para enviar os e-mails.

## Configuração inicial

Na pasta do projeto, instale as dependências e copie o arquivo de ambiente:

```bash
npm ci
cp .env.example .env
```

No `.env`, adicione as credenciais do administrador e preencha as configurações
de e-mail. Exemplo para Gmail:

```env
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=1234!
MAIL_FROM_NAME=Meu Curso
MAIL_FROM_ADDRESS=seuemail@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=seuemail@gmail.com
SMTP_PASSWORD=sua_senha_de_app
```

Substitua os dados de exemplo pelos seus. Para Gmail, utilize uma senha de app.

Gere a chave da aplicação, crie as tabelas e carregue os dados demonstrativos:

```bash
node ace generate:key
node ace migration:run
node ace db:seed
```

## Iniciar

Execute cada comando em um terminal separado, mantendo os três abertos:

```bash
# Terminal 1: Redis
redis-server --bind 127.0.0.1 --port 6379
```

```bash
# Terminal 2: aplicação
npm run dev
```

```bash
# Terminal 3: consumidor dos avisos por e-mail (uma única instância)
npm run worker:avisos
```

Acesse **http://localhost:3333**.

O administrador utiliza o e-mail e a senha definidos no `.env`. A conta de
demonstração do Professor João é `prof@gmail.com`, com senha inicial `Aprender123!`.
Os vídeos dos seeders são demonstrativos, sem conteúdo didático.

Para verificar os e-mails, inscreva outro usuário em um curso do professor e,
depois, crie um novo curso pela conta dele, com o consumidor ativo. O Redis
Pub/Sub não guarda avisos publicados enquanto o consumidor está desligado.
