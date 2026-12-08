# SPEC — техническая спецификация

## Стек

| Слой          | Выбор                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Фреймворк     | Next.js 15 (App Router, Route Handlers), React 19, TypeScript                                                                                                      |
| Стили         | Tailwind CSS 4, токены в `globals.css`                                                                                                                             |
| Анимации      | `motion` (`motion/react`)                                                                                                                                          |
| Иконки        | `lucide-react`                                                                                                                                                     |
| БД            | Neon Postgres через HTTP-драйвер `@neondatabase/serverless` (`drizzle-orm/neon-http`); локальный Postgres для тестов через `pg`; миграции `drizzle-kit`; `pg_trgm` |
| Работа с Neon | `neonctl` (CLI): проект, строка подключения, одноразовые ветки для e2e (`scripts/e2e-db.ts`)                                                                       |
| ИИ            | Gemini `gemini-3.1-flash-lite` (REST), запасной Groq (`openai/gpt-oss-120b`, OpenAI-совместимый API)                                                               |
| Валидация     | `zod`                                                                                                                                                              |
| Тесты         | Vitest (unit), Playwright (e2e)                                                                                                                                    |
| Telegram      | Bot API (webhook), Telegram Web App SDK                                                                                                                            |

## Дизайн

Направление (из скиллов `frontend-design` и `unslop`):

- **Продукт.** Ремонт и обслуживание авто в Ташкенте с ценой до начала работ.
- **Характер.** Честный, точный, рабочий.
- **Мир.** Мастерская: бетонный пол, сталь подъёмника, бланк заказ-наряда, бирюза ташкентской плитки.
- **Момент.** Живой заказ-наряд в hero: номер авто, работы отмечаются по очереди, итог в сумах пересчитывается.
- **Подпись.** Узбекский госномер (`01 A 777 AA` с флагом UZ) — в заказ-наряде, в заявке и в админке у заявок.

Токены: нейтрали «бетон» (`#f2f3f1` фон, `#ffffff` карточки, `#e7e9e6` raised, текст `#151917 / #4d5450 / #6b726e`), акцент бирюза `#0b7471`. Шрифты Onest (интерфейс) и JetBrains Mono (номера, цифры в заказ-наряде). Одна кривая `cubic-bezier(0.22, 1, 0.36, 1)`. Админка — графитовая нейтраль.

## Структура

```
autoservice/
  src/app/(site)/page.tsx          публичный лендинг
  src/app/tg/page.tsx              Telegram Mini App
  src/app/admin/...                админка (login, content, services, reviews, qa, chats, feedback)
  src/app/api/chat/...             ассистент
  src/app/api/feedback/route.ts    заявки
  src/app/api/admin/...            CRUD админки
  src/app/api/telegram/webhook     webhook бота
  src/components/site|chat|admin   UI
  src/lib/db/                      схема drizzle, клиент, репозитории
  src/lib/ai/                      провайдеры Gemini/Groq, промпт, агент
  src/lib/format.ts                сумы и телефоны
  src/lib/telegram.ts              Bot API, проверка initData
  drizzle/                         SQL-миграции
  scripts/                         seed, setup telegram
```

## Модель данных

| Таблица         | Поля                                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site_settings` | `key` PK, `value` jsonb, `updated_at`                                                                                                                               |
| `services`      | `id`, `category`, `title`, `description`, `price_from` int (сум), `price_to` int?, `duration`, `sort`, `is_active`                                                  |
| `reviews`       | `id`, `author`, `car`, `text`, `rating` 1–5, `is_published`, `created_at`                                                                                           |
| `qa_entries`    | `id`, `question`, `answer`, `source` (`admin`/`ai`), `is_published`, `hits`, `created_at`, `updated_at`                                                             |
| `chat_sessions` | `id` uuid, `channel` (`web`/`telegram`), `telegram_chat_id`?, `created_at`, `last_message_at`                                                                       |
| `chat_messages` | `id`, `session_id` FK cascade, `role` (`user`/`assistant`), `content`, `source` (`base`/`ai`/`fallback`)?, `qa_id`?, `reply_to`?, `edited_at`?, `created_at`        |
| `feedback`      | `id`, `name`, `phone`, `car`?, `plate`?, `service`?, `message`?, `channel` (`web`/`telegram`), `status` (`new`/`in_progress`/`done`), `telegram_sent`, `promo_code`?, `discount`?, `created_at` |
| `promos`        | `id`, `code` (уникальный, `USTA5-XXXXX`), `discount` (5/10/15), `score`, `created_at` |

Индексы: GIN `gin_trgm_ops` на `lower(question)`.

## Алгоритм ассистента

1. `normalize(q)`: нижний регистр, `ё→е`, убрать пунктуацию и лишние пробелы.
2. SQL: `greatest(similarity(lower(question), q), word_similarity(q, lower(question)))` по опубликованным записям; приоритет `admin` над `ai` при равном счёте. Порог `QA_MATCH_THRESHOLD` (по умолчанию 0.55).
3. Найдено → ответ из базы, `hits + 1`, `source = base`.
4. Не найдено → агент: системный промпт с прайсом, контактами, часами, 5 близких записями из базы как примерами. Провайдер `AI_PROVIDER` (`gemini` по умолчанию), при ошибке — второй провайдер. Ответ сохраняется в `qa_entries` (`source = ai`), `source = ai`.
5. Нет ключей / оба провайдера упали → вежливый ответ с телефоном (`source = fallback`), в базу не пишется.
6. `AI_MOCK=1` — детерминированный ответ для тестов.
7. Агент возвращает JSON `{answer, reusable, question}`; в базу пишется обобщённая формулировка вопроса. Не сохраняются только короткие реплики и благодарности (`shouldStore`).

Редактирование сообщения пользователем: `PATCH /api/chat/messages/:id` → обновить текст, удалить ответ ассистента на него, сгенерировать новый. Удаление: `DELETE` удаляет сообщение и ответ на него. Владение — по cookie `chat_sid`.

## API

| Метод                | Путь                                       | Назначение                                                   |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| GET                  | `/api/chat`                                | история текущей сессии                                       |
| POST                 | `/api/chat`                                | `{ message }` → `{ user, assistant }`                        |
| PATCH/DELETE         | `/api/chat/messages/:id`                   | правка / удаление своего сообщения                           |
| POST                 | `/api/feedback`                            | заявка с сайта или Mini App (`initData` для TG), `promoCode`? |
| POST                 | `/api/promo`                               | `{ score, seconds }` → промокод игры, если очков хватает      |
| POST                 | `/api/admin/login`, `/api/admin/logout`    | сессия админа                                                |
| GET/PUT              | `/api/admin/settings`                      | контент сайта                                                |
| GET/POST, PUT/DELETE | `/api/admin/services[/:id]`                | услуги                                                       |
| GET/POST, PUT/DELETE | `/api/admin/reviews[/:id]`                 | отзывы                                                       |
| GET/POST, PUT/DELETE | `/api/admin/qa[/:id]`                      | база ответов                                                 |
| GET                  | `/api/admin/chats`, `/api/admin/chats/:id` | диалоги                                                      |
| PUT/DELETE           | `/api/admin/messages/:id`                  | правка / удаление сообщения                                  |
| GET, PATCH/DELETE    | `/api/admin/feedback[/:id]`                | заявки                                                       |
| POST                 | `/api/telegram/webhook`                    | Bot API webhook, заголовок `X-Telegram-Bot-Api-Secret-Token` |

Все ответы — JSON, ошибки `{ error }` с HTTP-кодом. Ввод валидируется zod. Лимит частоты для `/api/chat`, `/api/feedback` и `/api/promo` (в памяти, по IP).

### Игра «Дорога к скидке»

Логика: `src/lib/game/engine.ts` (без DOM), отрисовка: `src/components/game`. Сервер не верит очкам на слово: `judgeRun` сравнивает их с максимумом, который даёт идеальная езда за заявленное время (`maxScoreAt`), и только тогда выпускает код. Тест `tests/game.test.ts` прогоняет бота с перебором ходов и проверяет, что генератор не строит непроезжих участков.

## Безопасность

- Админ-cookie: `HMAC-SHA256(ADMIN_SECRET, expires)`, httpOnly, SameSite=Lax, 7 дней. `middleware.ts` закрывает `/admin/*` и `/api/admin/*`.
- Telegram `initData` проверяется по HMAC с токеном бота.
- Webhook проверяет секрет `TELEGRAM_WEBHOOK_SECRET`.

## Переменные окружения

`DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SECRET`, `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `AI_MOCK`, `QA_MATCH_THRESHOLD`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEON_PROJECT_ID` (для e2e-веток), `RATE_LIMIT_OFF` (только e2e).

## Форматы

- Сумы: `formatSum(350000)` → `350 000 сум` (неразрывные пробелы).
- Телефон: `formatPhoneUz("901234567")` → `+998 90 123-45-67`; валидны 9 цифр после 998, коды операторов 20, 33, 50, 55, 61–79, 77, 88, 90, 91, 93–95, 97–99.
