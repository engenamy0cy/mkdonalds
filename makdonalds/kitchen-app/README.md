# МакДональдсон

React + Vite клиент и asyncio + websockets сервер кухни с очередью заказов.

## Запуск

1. Python-сервер:

```powershell
python -m pip install websockets
python tcpserver.py
```

Сервер слушает `ws://127.0.0.1:8888`. Пользователи сохраняются в `users.json`, по умолчанию создаётся `admin` / `1234`.

2. React-клиент:

```powershell
npm install
npm run dev
```

Vite открывает сайт (обычно `http://localhost:5173`) и проксирует `/ws` на сервер кухни. Фронтенд подключается к WebSocket того же origin, поэтому проброс портов VS Code (встроенные Ports / forwarded ports) работает без дополнительной настройки: нужно пробросить только порт Vite (5173/5174). Адрес сервера можно переопределить переменной `VITE_WS_URL`.

## Очередь кухни

Каждый заказ ставится в очередь станции: `grill`, `fryer`, `cold`, `dessert`, `drinks`. Отдельные asyncio-воркеры обслуживают станции независимо, поэтому заказ мороженого готовится другим «сотрудником» параллельно с бургерами. Количество в заказе (`qty`) разворачивается в отдельные единицы в очереди. Статусы заказов (`accepted` → `cooking` → `ready`) рассылаются всем подключённым клиентам.

## Действия WebSocket API

- `register` `{ username, password }`
- `login` `{ username, password }`
- `logout`
- `change_password` `{ old_password, new_password }`
- `order` `{ dish, qty }` — блюдо строго из меню, неизвестные названия отклоняются
- `get_menu`
- `get_orders`

## Сборка

```powershell
npm run build
npm run lint
```
