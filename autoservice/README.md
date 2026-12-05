# Usta Servis — сайт автосервиса с ИИ-ассистентом

Лендинг автосервиса в Ташкенте, ИИ-ассистент в углу экрана, админ-панель, база Neon и Telegram Mini App.

Документы: [PRD](docs/PRD.md) · [SPEC](docs/SPEC.md) · [TASKS](TASKS.md) · [журнал работы](docs/PROGRESS.md)

## Что внутри

- **Сайт** `/` — hero с живым заказ-нарядом (motion), прайс в сумах с фильтром, процесс, отзывы, контакты, форма заявки с маской `+998`.
- **Ассистент** — кнопка справа снизу. Сначала ищет похожий вопрос в базе ответов (pg_trgm), если нет — спрашивает агента (Gemini 3.1 Flash Lite, запасной Groq) и сохраняет вопрос и ответ в базу. Свои сообщения можно править (ответ пересчитывается) и удалять.
- **Админка** `/admin` — заявки со статусами, диалоги (правка и удаление любых сообщений), база ответов (ответы ИИ помечены, их можно подтвердить), контент сайта, услуги и цены, отзывы.
- **Telegram** — бот отвечает тем же ассистентом, `/start` открывает Mini App `/tg` (прайс, запись, чат). Все заявки уходят в админку и в чат администратора через этого бота.

Скиллы для дизайна лежат в `.claude/skills`: `frontend-design` (anthropics/skills) и `unslop` (heydamir/unslop, CC BY 4.0).

## Запуск

```bash
npm install
cp .env.example .env.local      # заполните переменные
npm run db:migrate              # схема в Neon (включает pg_trgm)
npm run db:seed                 # услуги, отзывы, стартовая база ответов
npm run dev
```

### База Neon через CLI

```bash
export NEON_API_KEY=...                                   # ключ из консоли Neon
npx neonctl projects create --name usta-servis --region-id aws-eu-central-1 --database usta
npx neonctl connection-string --project-id <id> --database-name usta --pooled
```

Строку подключения положите в `DATABASE_URL`, id проекта — в `NEON_PROJECT_ID`.

## Переменные окружения

| Переменная                       | Описание                                                              |
| -------------------------------- | --------------------------------------------------------------------- |
| `DATABASE_URL`                   | строка подключения Neon (pooled)                                      |
| `ADMIN_PASSWORD`                 | пароль админки                                                        |
| `ADMIN_SECRET`                   | секрет подписи cookie, от 16 символов                                 |
| `AI_PROVIDER`                    | `gemini` (по умолчанию) или `groq` — какой провайдер пробовать первым |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | ключ Google AI Studio, модель `gemini-3.1-flash-lite`                 |
| `GROQ_API_KEY`, `GROQ_MODEL`     | ключ Groq, модель `openai/gpt-oss-120b`                               |
| `QA_MATCH_THRESHOLD`             | порог похожести вопроса для ответа из базы, по умолчанию `0.55`       |
| `TELEGRAM_BOT_TOKEN`             | токен бота от @BotFather                                              |
| `TELEGRAM_ADMIN_CHAT_ID`         | чат, куда приходят заявки (узнать: написать боту `/id`)               |
| `TELEGRAM_WEBHOOK_SECRET`        | случайная строка для проверки webhook                                 |
| `NEXT_PUBLIC_SITE_URL`           | публичный https-адрес сайта                                           |
| `AI_MOCK`                        | `1` — тестовые ответы без вызова ИИ                                   |

Достаточно ключа одного из провайдеров. Без ключей ассистент всё равно отвечает из базы, а на новые вопросы предлагает позвонить.

## Telegram Mini App

1. Создайте бота у @BotFather, запишите токен в `TELEGRAM_BOT_TOKEN`.
2. Задеплойте сайт на https-адрес и укажите его в `NEXT_PUBLIC_SITE_URL`.
3. `npm run telegram:setup` — webhook, кнопка меню с Mini App, команды.
4. Напишите боту `/start` из чата администратора и выполните `npm run telegram:chat-id` (до установки webhook) — id запишется в `.env.local`. После webhook то же самое даёт команда `/id` в боте.

## Проверки

```bash
npm run check     # prettier + eslint (0 предупреждений) + tsc + vitest + next build
npm run e2e       # ветка Neon для тестов → build → Playwright (desktop + mobile) → удаление ветки
```

Для e2e без Neon задайте `E2E_DATABASE_URL` (например, локальный Postgres) и выполните `npm run e2e:db && npm run build && npm run test:e2e`.

## Запуск в чате Claude (артефакт)

`npm run artifact:build` собирает `artifact/dist/index.html`: один файл с сайтом, чатом, админкой и Mini App.
Вместо API Next.js работает встроенный бэкенд `artifact/backend.ts` с тем же контрактом `/api/*`:
данные хранятся в базе артефакта (или в localStorage), ответы ИИ даёт Claude через возможность `sample`.
Отправка заявок в Telegram в артефакте недоступна: браузер артефакта не пускает запросы к внешним хостам.
