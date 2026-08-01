# PostFind — Telegram Search API

<img src="https://raw.githubusercontent.com/AlexVoidITO/post-find/master/public/post_find.png" alt="PostFind Logo" width="200" />

**PostFind** — REST API для поиска постов в публичных Telegram-каналах на основе парсинга `https://t.me/s/` без использования официального Telegram API.

# API Documentation

**Base URL:** `http://localhost:3000`

- Swagger: `http://localhost:3000/api/docs`
- Healthcheck: `http://localhost:3000/health`

---

# Быстрый старт

```bash
git clone https://github.com/your-username/postfind.git
cd postfind

#  Cоздайте .env :
# PORT=3000
# NODE_ENV=production

docker-compose up -d --build
```

---

# API

## 1. Health Check

### `GET /health`

Проверяет работоспособность приложения и доступность Redis.

### Пример ответа

```json
{
  "status": "ok",
  "timestamp": "2026-08-01T12:00:00.000Z",
  "services": {
    "redis": "ok"
  }
}
```

---

## 2. Поиск в одном канале

### `GET /search`

Ищет посты в одном Telegram-канале по ключевому слову или хэштегу.

### Query-параметры

| Параметр | Тип | Обязательный | Описание | По умолчанию |
|----------|-----|:------------:|----------|--------------|
| `channel` | `string` | ✅ | Username без `@` или ссылка `https://t.me/...` | — |
| `keyword` | `string` | ✅ | Ключевое слово или хэштег | — |
| `limit` | `number` | ❌ | Максимальное количество проверяемых постов. `0` — без ограничений | `50` |
| `exactWord` | `boolean` | ❌ | Искать только полное совпадение слова | `false` |
| `unique` | `boolean` | ❌ | Удалять похожие посты | `false` |
| `fromDate` | `string (ISO)` | ❌ | Начало диапазона дат | — |
| `toDate` | `string (ISO)` | ❌ | Конец диапазона дат | — |

### Пример запроса

```http
GET /search?channel=bredymalishonnogo&keyword=art&limit=20&exactWord=true&unique=false
```

### Пример с диапазоном дат

```http
GET /search?channel=https://t.me/VoidHubPortal&keyword=XXZ&fromDate=2026-07-01T00:00:00.000Z&toDate=2026-07-31T23:59:59.999Z
```

### Пример ответа

```json
{
  "count": 1,
  "posts": [
    {
      "id": "VoidHubPortal_1371",
      "text": "#art",
      "date": "2026-07-23T13:17:27.000Z",
      "views": 21,
      "hashtags": [
        "#art"
      ],
      "images": [
        "https://cdn4.telesco.pe/file/example.jpg"
      ],
      "videos": []
    }
  ]
}
```

### Возможные ошибки

| Статус | Причина |
|--------|----------|
| `400 Bad Request` | Не переданы `channel` или `keyword` |
| `400 Bad Request` | `limit` не является неотрицательным целым числом |
| `400 Bad Request` | Некорректный формат `fromDate` или `toDate` |
| `400 Bad Request` | Ошибка поиска |

---

## 3. Поиск в нескольких каналах

### `POST /search/multiple`

Выполняет поиск одновременно в нескольких каналах.

### Тело запроса

| Поле | Тип | Обязательный | Описание |
|------|-----|:------------:|----------|
| `channels` | `string[]` | ✅ | Список каналов (username или ссылка) |
| `keyword` | `string` | ✅ | Ключевое слово или хэштег |
| `maxPostsPerChannel` | `number` | ❌ | Максимум проверяемых постов на канал |
| `exactWord` | `boolean` | ❌ | Искать только полное совпадение |
| `unique` | `boolean` | ❌ | Удалять дубликаты между всеми каналами |
| `fromDate` | `string (ISO)` | ❌ | Начало диапазона дат |
| `toDate` | `string (ISO)` | ❌ | Конец диапазона дат |

### Пример запроса

```http
POST /search/multiple
Content-Type: application/json
```

```json
{
  "channels": [
    "https://t.me/VoidHubPortal",
    "bredymalishonnogo"
  ],
  "keyword": "XXZ",
  "maxPostsPerChannel": 20,
  "exactWord": false,
  "unique": false,
  "fromDate": "2026-07-30T00:00:00.000Z",
  "toDate": "2026-08-10T23:59:59.999Z"
}
```

### Возможные ошибки

| Статус | Причина |
|--------|----------|
| `400 Bad Request` | Массив `channels` отсутствует или пуст |
| `400 Bad Request` | Некорректный формат `fromDate` или `toDate` |
| `400 Bad Request` | Ошибка поиска |

---

## 4. Очистка кэша

### `DELETE /cache/clear`

Очищает кэш приложения.

### Query-параметры

| Параметр | Тип | Обязательный | Описание |
|----------|-----|:------------:|----------|
| `key` | `string` | ✅ | Ключ для очистки кэша (генерируется при запуске приложения и выводится в логах) |

### Пример запроса

```bash
curl -X DELETE \
"http://localhost:3000/cache/clear?key=a1b2c3d4e5f67890abcdef1234567890"
```

### Ответ

```http
204 No Content
```

---

# Параметры поиска

## `exactWord`

Если включён (`true`), поиск выполняется только по полному совпадению слова.

Пример:

- `art` найдёт `art`;
- `artist` найден не будет.

При `false` поиск выполняется по подстроке.

---

## `unique`

При значении `true` удаляются повторяющиеся и похожие посты.

Порог схожести текста — **30%**.
Проверка происходит по математическому коэффициент Жаккара.
---

## `fromDate` / `toDate`

Ограничивают поиск диапазоном дат.

Формат:

```text
2026-07-01T00:00:00.000Z
```

При некорректном формате API возвращает `400 Bad Request`.

---

# Обработка ошибок

Все ошибки поиска преобразуются в `400 Bad Request`.

При возникновении исключения:

- ошибка логируется;
- клиент получает сообщение об ошибке.

Примеры логов:

```text
Search failed: ...
Multi-search failed: ...
```