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
