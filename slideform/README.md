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
- `/dev/gallery` — 16 макетов × 5 стилей, стресс-тест переполнения, демо-колода.

## Архитектура вёрстки

- `src/core/model` — типы колоды, слайда и элементов (холст 1920×1080), zod-схемы.
- `src/core/text` — измерение текста, перенос по словам с неразрывными связками, auto-fit.
- `src/core/layout` — макеты: смысловое содержимое → элементы с рамками.
- `src/core/styles` — 5 встроенных стилей (Editorial, Swiss, Noir, Atelier, Data).
- `src/core/overflow` — каскад: уменьшение шрифта → компактная плотность → другой макет → перенос на новый слайд.
- `src/core/charts`, `src/core/diagram`, `src/core/table` — векторная геометрия для экрана и экспорта.
- `src/store` — IndexedDB (`idb`): проекты, ассеты, стили, снимки версий; zustand-стор списка проектов.
- `src/components/home` — главная: карточки с живыми превью, переименование, дублирование, удаление с отменой, история версий.
