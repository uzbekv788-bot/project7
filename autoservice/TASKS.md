# TASKS — Usta Servis

Статусы: `[ ]` не начато, `[~]` в работе, `[x]` готово.
После каждого этапа — коммит и push в `claude/zealous-wright-0abi2q`.

## Этап 1. Основа

- [x] Папка проекта `autoservice/`, скиллы `frontend-design` и `unslop` в `.claude/skills`
- [x] PRD, SPEC, TASKS
- [x] Каркас Next.js 15 + TypeScript + Tailwind 4 + motion + ESLint + Prettier
- [x] `docs/PROGRESS.md` — журнал решений и состояния (для продолжения после compact)
- [x] Первый push в GitHub

## Этап 2. Визуальная часть сайта

- [x] Токены дизайна, шрифты Onest + JetBrains Mono, базовый layout
- [x] Форматирование сумов и телефонов `+998` (`src/lib/format.ts`) + unit-тесты
- [x] Шапка, hero с живым заказ-нарядом (motion)
- [x] Прайс услуг с фильтром категорий
- [x] Процесс работы, отзывы, контакты, подвал
- [x] Форма заявки с маской телефона
- [x] Виджет ИИ-ассистента справа снизу: открытие, история, подсказки, набор, правка и удаление сообщений
- [x] Контент на статических данных-заглушках (`src/lib/content/defaults.ts`)

## Этап 3. Визуальная часть админки

- [x] Логин, layout с сайдбаром
- [x] Экраны: контент, услуги, отзывы, база ответов, диалоги, заявки
- [x] Обновить TASKS.md

> Визуальная часть готова (этапы 2–3). Сайт и админка уже обращаются к API из SPEC: `/api/chat*`, `/api/feedback`, `/api/admin/*`. Следующий шаг — БД Neon через `neonctl`, затем реализация этих маршрутов.

## Этап 4. База данных Neon (CLI)

- [x] `neonctl`: проект, база, строка подключения в `.env.local`
- [x] Схема drizzle, миграции, `pg_trgm`, индексы
- [x] Seed: настройки, услуги, отзывы, базовые ответы
- [x] Репозитории данных, сайт читает контент из БД (с запасным вариантом по умолчанию)

## Этап 5. API и логика

- [x] Админ-авторизация (HMAC cookie, middleware)
- [x] CRUD админки: настройки, услуги, отзывы, QA, диалоги/сообщения, заявки
- [x] Ассистент: поиск в базе → агент Gemini/Groq → запись в базу
- [x] Правка/удаление сообщений пользователем
- [x] Заявки: запись в БД + отправка в Telegram
- [x] Rate limit

## Этап 6. Telegram Mini App

- [ ] `src/lib/telegram.ts`: sendMessage, проверка initData
- [ ] Webhook бота: `/start` с кнопкой Mini App, ответы ассистента
- [ ] Страница `/tg`: прайс, заявка, чат, тема Telegram
- [ ] Скрипт `scripts/telegram-setup.ts` (webhook, menu button)

## Этап 7. Качество

- [ ] Unit-тесты (format, normalize, auth, telegram initData, matcher)
- [ ] E2E Playwright: сайт, чат, заявка, админка, Mini App
- [ ] ESLint, Prettier, TypeScript, production build
- [ ] README с запуском и переменными
