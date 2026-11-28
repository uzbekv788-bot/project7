# SMM Spark ✦

AI-генератор постов для Instagram, Telegram, VK, TikTok и X на базе **Gemini 3.1 Flash Lite**.

- 🌐 Прод: https://smm-spark-ai.netlify.app
- 📄 Документация: [PRD](docs/PRD.md) · [SPEC](docs/SPEC.md) · [TASKS](TASKS.md)

## Возможности

- Пошаговый мастер: платформа → тема → тон и параметры → результат
- Превью поста в стиле выбранной соцсети, счётчик символов с учётом лимита платформы
- Копирование, редактирование, перегенерация
- История последних 20 постов в localStorage, без регистрации
- Режим «Из моего текста»: черновик обычным текстом превращается в пост
- Голосовой ввод на русском (кнопка микрофона, Web Speech API)
- Фото к каждому посту через Gemini (`gemini-3.1-flash-lite-image`)
- RU / EN, светлая и тёмная тема, glassmorphism, Manrope

## Запуск

```bash
npm install
cp .env.example .env.local   # впишите GEMINI_API_KEY
npm run dev
```

Без ключа можно запустить mock-режим: `GEMINI_MOCK=1 npm run dev`.

## Переменные окружения

| Переменная       | Описание                                         |
| ---------------- | ------------------------------------------------ |
| `GEMINI_API_KEY` | ключ Google AI Studio (обязательно)              |
| `GEMINI_MODEL`   | модель, по умолчанию `gemini-3.1-flash-lite`     |
| `GEMINI_MOCK`    | `1` — отдавать тестовые ответы без вызова Gemini |

## Проверки

```bash
npm run check        # prettier + eslint + tsc + vitest + next build
npm run test:e2e     # Playwright: desktop + mobile, mock Gemini
```

## Деплой (Netlify)

```bash
npx netlify deploy --prod
```

В настройках Netlify задайте `GEMINI_API_KEY` (Project configuration → Environment variables), затем сделайте повторный деплой.
