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
