# WordCards API

Лабораторные работы: REST API на Node.js + Express.js + PostgreSQL/Sequelize для курсового проекта «Разработка приложения для изучения иностранных слов».

## Клиент (лабораторные №4–5)

React-приложение на Vite. Лаба 4 хранила данные в `localStorage`. Лаба 5 ходит в REST API на порту 3000.

Нужны **два** терминала:

```powershell
npm.cmd run db:start
npm.cmd run dev
```

```powershell
cd client
npm.cmd install
npm.cmd run dev
```

Клиент: http://127.0.0.1:5173  
API и Socket.IO: http://localhost:3000  

Чтобы менять карточки, войдите как `admin@wordcards.local` / `Admin123!`. Поиск идёт на сервер с debounce 400 мс.

После входа клиент подключается к Socket.IO с JWT. Если открыть приложение в нескольких окнах, создание, изменение или удаление карточек сразу обновит каталоги других пользователей. Подписка использует общую комнату либо комнату выбранного языка; индикатор показывает число участников и уведомления о подключении/отключении.

## Запуск сервера (лабораторные №1–3)

1. Локальная PostgreSQL (порт 5433, база `wordcards`):

```powershell
npm.cmd run db:start
```

2. Миграции и тестовые данные:

```powershell
npm.cmd run db:migrate
npm.cmd run db:seed
```

3. Сервер:

```powershell
npm.cmd install
npm.cmd run dev
```

- тестовая страница: http://localhost:3000/
- описание API: http://localhost:3000/api
- коллекция запросов: `cards.http`

Скопируйте `.env.example` в `.env`, если файла ещё нет. В `.env` должен быть `JWT_SECRET`.

Тестовые пользователи после `npm.cmd run db:seed`:

- админ: `admin@wordcards.local` / `Admin123!`
- студент: `student@wordcards.local` / `Student123!`

## Эндпоинты

| Метод  | URL               | Описание                                      |
|--------|-------------------|-----------------------------------------------|
| POST   | `/auth/register`  | Регистрация                                   |
| POST   | `/auth/login`     | Вход, JWT на 1 час                            |
| GET    | `/profile`        | Текущий пользователь (Bearer JWT)             |
| GET    | `/users`          | Список пользователей (только admin)           |
| GET    | `/cards`          | Список карточек                               |
| GET    | `/cards/:id`      | Одна карточка                                 |
| POST   | `/cards`          | Создать карточку (admin)                      |
| PUT    | `/cards/:id`      | Полное обновление (admin)                     |
| PATCH  | `/cards/:id`      | Частичное обновление (admin)                  |
| DELETE | `/cards/:id`      | Удаление (admin)                              |
| GET    | `/progress/me`    | Личный прогресс текущего пользователя         |
| PUT    | `/progress/me/:cardId` | Отметить карточку выученной или снять отметку |
| GET    | `/decks`          | Список колод                                  |
| GET    | `/decks/:id`      | Колода и её карточки                          |
| GET    | `/mongo/cards`    | Карточки в MongoDB                            |
| GET    | `/mongo/cards/:id`| Одна карточка MongoDB                         |
| POST   | `/mongo/cards`    | Создать карточку в MongoDB                    |
| PUT    | `/mongo/cards/:id`| Полное обновление                             |
| PATCH  | `/mongo/cards/:id`| Частичное обновление                          |
| DELETE | `/mongo/cards/:id`| Удаление                                      |
| POST   | `/mongo/cards/:id/notes` | Добавить заметку в массив `notes`      |
| POST   | `/mongo/cards/:id/tags`  | Добавить тег в массив `tags`           |
| PATCH  | `/mongo/cards/:id/progress` | Увеличить `progress.repetitions`    |

Фильтры списка карточек: `language`, `partOfSpeech`, `status`, `q`, `deckId`, `difficulty`, `limit`, `offset`.
Для MongoDB: `language`, `tag`, `q`.

## Модели

- `Deck` hasMany `Card`
- `Card` belongsTo `Deck`, hasOne `Progress`
- `User` — email, passwordHash, role (`user` / `admin`)
- отдельная миграция добавляет поле `difficulty` в `Cards`

Дополнительный механизм ЛР №3: **RBAC**. Каталог карточек читают все, менять его может только администратор.

## MongoDB (лабораторная №6)

В PostgreSQL карточка, прогресс и колода — разные таблицы. В MongoDB это **один документ** с вложенными `progress`, `conjugation`, массивами `tags` и `notes`.

Код: `mongo/models/WordCard.js`, `mongo/routes/cards.js`, подключение в `mongo/db.js`.
Маршруты: `/mongo/cards` (без JWT, чтобы удобно тестировать в REST Client).

### Вариант A: MongoDB Atlas (удобно для скриншотов отчёта)

1. Зарегистрируйся на https://www.mongodb.com/atlas и создай бесплатный кластер M0.
2. Database Access → пользователь и пароль.
3. Network Access → Add IP Address → `0.0.0.0/0` (для учёбы).
4. Connect → Drivers → скопируй URI в `.env`:

```env
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster.mongodb.net/wordcards
```

### Вариант B: локальный mongod

Поставь [MongoDB Community](https://www.mongodb.com/try/download/community), затем:

```powershell
npm.cmd run mongo:start
npm.cmd run db:start
npm.cmd run dev
```

Запросы — в конце `cards.http`. Данные смотри в MongoDB Compass (`mongodb://127.0.0.1:27017`) или Atlas Data Explorer. Коллекция: `wordcards.wordcards`.

## Docker (лабораторная №8)

Compose поднимает PostgreSQL, MongoDB, одноразовый сервис миграций, Express + Socket.IO и собранный React-клиент на Nginx. Для баз данных используются постоянные Docker volumes, а healthchecks задают порядок запуска.

1. Создай локальный env-файл:

```powershell
Copy-Item .env.docker.example .env.docker
```

2. Собери и запусти приложение:

```powershell
docker compose --env-file .env.docker up --build -d
```

3. Создай демонстрационные карточки и пользователей один раз:

```powershell
docker compose --env-file .env.docker run --rm migrate npm run db:seed
```

4. Открой клиент на http://localhost:8080. API доступен на http://localhost:3000, проверка готовности: `/health`.

Полезные команды:

```powershell
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f backend
docker compose --env-file .env.docker down
```

`docker compose down` сохраняет данные в volumes; `docker compose down -v` удалит базы данных. Замени `JWT_SECRET` в `.env.docker` перед публикацией или развёртыванием вне локальной учебной среды.
