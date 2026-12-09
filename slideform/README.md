# Slideform

AI-сервис для создания и редактирования презентаций (Next.js, Gemini + Groq).

Документация: [PRD](docs/PRD.md) · [SPEC](docs/SPEC.md) · [TASKS](docs/TASKS.md)

## Запуск

```bash
cd slideform
npm install
cp .env.example .env.local   # ключи GEMINI_API_KEY и GROQ_API_KEY
npm run dev                  # http://localhost:3300
```

Без ключей: `LLM_MOCK=1 npm run dev`.

## Скрипты

| Команда            | Что делает                                                                 |
| ------------------ | -------------------------------------------------------------------------- |
| `npm run dev`      | dev-сервер на порту 3300                                                   |
| `npm run check`    | prettier + eslint + tsc + vitest + next build                              |
| `npm run test:e2e` | Playwright: desktop 1440, tablet 820, mobile (Pixel 7)                     |
| `npm run fonts`    | пересобрать `public/fonts` и `src/styles/fonts.css` из пакетов @fontsource |

## Страницы для разработки

- `/dev/ui` — витрина компонентов и дизайн-токенов.
