# PROGRESS — журнал для продолжения работы

Файл обновляется после каждого этапа и перед сжатием контекста. Здесь — всё, что нужно, чтобы продолжить без истории чата.

## Задача пользователя (кратко)

Сайт автосервиса (Ташкент) с ИИ-ассистентом справа снизу (Gemini 3.1 Flash Lite или Groq), админка (контент + база ответов ассистента + заявки + диалоги), БД Neon через CLI, правка и удаление сообщений, анимации motion, цены в сумах, телефоны +998, Telegram Mini App, заявки в админку и в того же бота. Этапы по TASKS.md, коммит + push после каждого этапа, в конце e2e/Playwright/линтеры/сборка. После визуальной части обновить TASKS.md.

## Окружение

- Репозиторий `uzbekv788-bot/project7`, ветка `claude/zealous-wright-0abi2q`. В корне лежит другой проект (SMM Spark) — не трогать.
- Проект: `autoservice/`. Node 22, Next 15.5.29, React 19.1, Tailwind 4, motion 15, drizzle 0.45 + pg, Playwright 1.63.0 (браузер предустановлен в /opt/pw-browsers).
- Скиллы: `autoservice/.claude/skills/frontend-design` (anthropics/skills), `autoservice/.claude/skills/unslop` (heydamir/unslop, CC BY 4.0).
- Локальный Postgres 16: `/usr/lib/postgresql/16/bin` — для тестов, если нет Neon.

## Решения по дизайну

См. SPEC.md → «Дизайн». Бетонные нейтрали, акцент бирюза #0b7471, Onest + JetBrains Mono, момент — живой заказ-наряд, подпись — узбекский госномер.

## Состояние

- Этапы 1–3 готовы: лендинг (src/components/site), чат-виджет (src/components/chat, хук useChat → /api/chat), админка (src/app/admin/(panel)/*, UI-примитивы src/components/admin/ui.tsx). API ещё нет.

## БД Neon (этап 4)

- Проект Neon `usta-servis`, id `morning-term-52727566`, регион aws-eu-central-1, PG 18, БД `usta`, ветка `main`. Создан через `neonctl` (ключ подставляет прокси окружения, в командах `NEON_API_KEY=proxy-injected`).
- Строка подключения (pooled) в `autoservice/.env.local` (не в git). Там же сгенерированные `ADMIN_PASSWORD`, `ADMIN_SECRET`.
- Из контейнера закрыт TCP 5432 → Neon используется через HTTP-драйвер `@neondatabase/serverless` + `drizzle-orm/neon-http`. Локальный Postgres — через `pg`. Выбор в `src/lib/db/factory.ts` по хосту `*.neon.tech`. Транзакции не использовать (neon-http их не поддерживает).
- Миграции: `npm run db:generate` (drizzle-kit) → `npm run db:migrate`; первая миграция включает `CREATE EXTENSION pg_trgm`. Seed: `npm run db:seed` (идемпотентный, `RESET=1` очищает).
- Поиск ответа: `findSimilarQa` в `src/lib/db/repo.ts` (pg_trgm, кириллица работает в C.UTF-8).

## API и ассистент (этап 5)

- Маршруты: `src/app/api/chat`, `src/app/api/chat/messages/[id]`, `src/app/api/feedback`, `src/app/api/admin/*`. Защита — `src/middleware.ts` + `src/lib/auth.ts` (HMAC cookie `usta_admin`).
- Агент: `src/lib/assistant/agent.ts` (поиск в базе → `generate()` из `src/lib/ai/providers.ts` → запись в `qa_entries` с source=ai). Промпт и парсер JSON — `src/lib/assistant/prompt.ts`. `AI_MOCK=1` для тестов.
- Groq: модель `llama-3.3-70b-versatile` снята, по умолчанию `openai/gpt-oss-120b` (reasoning_effort low). Ключ Groq подставляет прокси (в `.env.local` `GROQ_API_KEY=proxy-injected`). Ключа Gemini в окружении нет — форма секретов не умеет заголовок `x-goog-api-key`; на хостинге задать `GEMINI_API_KEY`.
- В этом контейнере `fetch` Node ходит мимо прокси: dev-сервер запускать с `NODE_USE_ENV_PROXY=1`, иначе Groq отдаёт 401 (и чат уходит в резервный ответ).
- Сообщения сортируются по `coalesce(reply_to, id), id`, чтобы ответ после правки оставался под своим вопросом.
- Основная база Neon очищена от тестовых данных (`RESET=1 npm run db:seed`).

## Telegram (этап 6)

- Webhook `src/app/api/telegram/webhook/route.ts` (секрет в заголовке `X-Telegram-Bot-Api-Secret-Token`): `/start` с кнопкой web_app, `/id` для получения chat id администратора, текст → тот же ассистент, диалог пишется в `chat_sessions` (channel=telegram, telegram_chat_id).
- Mini App `/tg` (`src/components/tg/MiniApp.tsx`): вкладки Цены / Запись / Вопрос, тема из `themeParams`, haptic. Заявка из Mini App шлёт `initData`, сервер проверяет HMAC (`verifyInitData`) и подписывает заявку ником.
- Заявки с сайта и Mini App → `notifyFeedback` → `TELEGRAM_ADMIN_CHAT_ID` через того же бота.
- `npm run telegram:setup` — setWebhook + меню-кнопка + команды (нужен https-адрес сайта). Токена бота в окружении нет: токен идёт в URL, прокси его не подставит.

## Качество (этап 7)

- `npm run check` — всё зелёное. `npm run e2e` создаёт ветку Neon `e2e-*` через neonctl, гоняет Playwright на `next start -p 3200` с `AI_MOCK=1` и `RATE_LIMIT_OFF=1`, затем удаляет ветку.
- Все этапы 1–7 закрыты. Не сделано: деплой (не просили), реальный токен бота (нужен от @BotFather).
