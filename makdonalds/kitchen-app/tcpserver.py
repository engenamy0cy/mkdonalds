import asyncio
import hashlib
import json
import os
import sys
import time

import websockets

BRAND = "МакДональдсон"
HOST = "127.0.0.1"
PORT = 8888

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
USERS_FILE = os.path.join(BASE_DIR, "users.json")

STATIONS = {
    "grill": "Гриль",
    "fryer": "Фритюр",
    "cold": "Холодный цех",
    "dessert": "Десерты",
    "drinks": "Бар",
}

STATION_WORKERS = {
    "grill": 2,
    "fryer": 3,
    "cold": 2,
    "dessert": 2,
    "drinks": 2,
}

MENU = [
    {"name": "Биг Мак", "category": "Бургеры", "price": 149, "time": 6, "station": "grill"},
    {"name": "Чизбургер", "category": "Бургеры", "price": 99, "time": 5, "station": "grill"},
    {"name": "МакЧикен", "category": "Бургеры", "price": 119, "time": 5, "station": "grill"},
    {"name": "Воппер", "category": "Бургеры", "price": 179, "time": 7, "station": "grill"},
    {"name": "Воппер Джуниор", "category": "Бургеры", "price": 139, "time": 6, "station": "grill"},
    {"name": "Чикен Ройал", "category": "Бургеры", "price": 149, "time": 6, "station": "grill"},
    {"name": "Роял Чикен", "category": "Бургеры", "price": 149, "time": 6, "station": "grill"},
    {"name": "Дабл Чизбургер", "category": "Бургеры", "price": 139, "time": 6, "station": "grill"},
    {"name": "Мясной Микс", "category": "Бургеры", "price": 199, "time": 7, "station": "grill"},
    {"name": "Куриный филе-бургер", "category": "Бургеры", "price": 129, "time": 5, "station": "grill"},
    {"name": "Цыплёнок", "category": "Курица", "price": 159, "time": 7, "station": "fryer"},
    {"name": "Куриное ведро", "category": "Курица", "price": 499, "time": 9, "station": "fryer"},
    {"name": "Крылья острые", "category": "Курица", "price": 189, "time": 8, "station": "fryer"},
    {"name": "Наггетсы", "category": "Курица", "price": 119, "time": 6, "station": "fryer"},
    {"name": "Попкорн из курицы", "category": "Курица", "price": 139, "time": 6, "station": "fryer"},
    {"name": "Стрипсы", "category": "Курица", "price": 149, "time": 6, "station": "fryer"},
    {"name": "Твистер", "category": "Курица", "price": 139, "time": 5, "station": "grill"},
    {"name": "Бисквит куриный", "category": "Курица", "price": 99, "time": 5, "station": "fryer"},
    {"name": "Картофель фри", "category": "Картошка и снеки", "price": 79, "time": 4, "station": "fryer"},
    {"name": "Кинг Фрайз", "category": "Картошка и снеки", "price": 99, "time": 4, "station": "fryer"},
    {"name": "Картофель по-деревенски", "category": "Картошка и снеки", "price": 89, "time": 5, "station": "fryer"},
    {"name": "Луковые кольца", "category": "Картошка и снеки", "price": 89, "time": 4, "station": "fryer"},
    {"name": "Салат с курицей", "category": "Салаты", "price": 159, "time": 3, "station": "cold"},
    {"name": "Греческий салат", "category": "Салаты", "price": 149, "time": 3, "station": "cold"},
    {"name": "Салат Цезарь", "category": "Салаты", "price": 169, "time": 4, "station": "cold"},
    {"name": "Фреш салат", "category": "Салаты", "price": 99, "time": 3, "station": "cold"},
    {"name": "Мороженое", "category": "Десерты", "price": 59, "time": 2, "station": "dessert"},
    {"name": "МакФлурри", "category": "Десерты", "price": 89, "time": 3, "station": "dessert"},
    {"name": "Эпл Пай", "category": "Десерты", "price": 69, "time": 3, "station": "dessert"},
    {"name": "Пирожок с яблоком", "category": "Десерты", "price": 49, "time": 3, "station": "dessert"},
    {"name": "Бисквит шоколадный", "category": "Десерты", "price": 59, "time": 3, "station": "dessert"},
    {"name": "Молочный коктейль", "category": "Десерты", "price": 99, "time": 3, "station": "cold"},
    {"name": "Шейк", "category": "Десерты", "price": 109, "time": 3, "station": "cold"},
    {"name": "Кофе", "category": "Напитки", "price": 79, "time": 2, "station": "drinks"},
    {"name": "Капучино", "category": "Напитки", "price": 99, "time": 2, "station": "drinks"},
    {"name": "Латте", "category": "Напитки", "price": 109, "time": 2, "station": "drinks"},
    {"name": "Чай", "category": "Напитки", "price": 49, "time": 2, "station": "drinks"},
    {"name": "Какао", "category": "Напитки", "price": 89, "time": 2, "station": "drinks"},
    {"name": "Сок", "category": "Напитки", "price": 59, "time": 1, "station": "drinks"},
    {"name": "Газировка", "category": "Напитки", "price": 59, "time": 1, "station": "drinks"},
    {"name": "Кола", "category": "Напитки", "price": 69, "time": 1, "station": "drinks"},
    {"name": "Вода", "category": "Напитки", "price": 39, "time": 1, "station": "drinks"},
    {"name": "Американо", "category": "Напитки", "price": 79, "time": 2, "station": "drinks"},
    {"name": "Сосиска в тесте", "category": "Завтраки", "price": 49, "time": 4, "station": "grill"},
    {"name": "Бутерброд с ветчиной", "category": "Завтраки", "price": 79, "time": 3, "station": "grill"},
    {"name": "Овсянка", "category": "Завтраки", "price": 59, "time": 3, "station": "drinks"},
    {"name": "Яичница", "category": "Завтраки", "price": 69, "time": 4, "station": "grill"},
    {"name": "Блины", "category": "Завтраки", "price": 89, "time": 5, "station": "grill"},
]

MENU_BY_KEY = {}


def normalize(text):
    return " ".join(str(text).strip().casefold().split())


for item in MENU:
    MENU_BY_KEY[normalize(item["name"])] = item

MENU_BY_NAME = {item["name"]: item for item in MENU}

users = {}
users_lock = asyncio.Lock()
order_lock = asyncio.Lock()
order_seq = 0
orders = {}
clients = set()
sessions = {}
queues = {station: asyncio.Queue() for station in STATIONS}


def hash_password(password):
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def load_users():
    global users
    if os.path.exists(USERS_FILE):
        try:
            with open(USERS_FILE, "r", encoding="utf-8") as f:
                users = json.load(f)
        except (OSError, json.JSONDecodeError):
            users = {}
    if not users:
        users = {"admin": hash_password("1234")}
        save_users()


def save_users():
    try:
        with open(USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(users, f, ensure_ascii=False, indent=2)
    except OSError:
        pass


async def send_json(ws, payload):
    try:
        await ws.send(json.dumps(payload, ensure_ascii=False))
    except websockets.ConnectionClosed:
        pass


def public_menu():
    return [
        {
            "name": item["name"],
            "category": item["category"],
            "price": item["price"],
            "time": item["time"],
            "station": item["station"],
            "station_name": STATIONS[item["station"]],
        }
        for item in MENU
    ]


def queue_sizes():
    return {station: queues[station].qsize() for station in STATIONS}


def public_orders():
    return sorted(orders.values(), key=lambda order: order["id"], reverse=True)


def orders_payload():
    return {
        "type": "orders",
        "orders": public_orders(),
        "queues": queue_sizes(),
        "stations": STATIONS,
    }


async def broadcast_orders():
    payload = json.dumps(orders_payload(), ensure_ascii=False)
    dead = []
    for client in list(clients):
        try:
            await client.send(payload)
        except websockets.ConnectionClosed:
            dead.append(client)
    for client in dead:
        clients.discard(client)


async def send_auth_success(ws, username):
    await send_json(
        ws,
        {
            "type": "auth_success",
            "username": username,
            "brand": BRAND,
            "menu": public_menu(),
            "stations": STATIONS,
        },
    )
    await send_json(ws, orders_payload())


async def cook_unit(station, order_id, item):
    order = orders.get(order_id)
    if order is not None and order["status"] == "accepted":
        order["status"] = "cooking"
    await broadcast_orders()
    await asyncio.sleep(item["time"])
    order = orders.get(order_id)
    if order is not None:
        order["ready_units"] += 1
        if order["ready_units"] >= order["total_units"]:
            order["status"] = "ready"
        await broadcast_orders()


async def kitchen_worker(station):
    queue = queues[station]
    while True:
        order_id, item = await queue.get()
        try:
            await cook_unit(station, order_id, item)
        finally:
            queue.task_done()


async def handle_register(ws, data):
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", "")).strip()
    if not username or not password:
        await send_json(ws, {"type": "auth_error", "message": "Введите логин и пароль"})
        return
    if len(username) < 3:
        await send_json(ws, {"type": "auth_error", "message": "Логин не короче 3 символов"})
        return
    if len(password) < 4:
        await send_json(ws, {"type": "auth_error", "message": "Пароль не короче 4 символов"})
        return
    async with users_lock:
        if username in users:
            await send_json(ws, {"type": "auth_error", "message": "Пользователь уже существует"})
            return
        users[username] = hash_password(password)
        save_users()
    sessions[ws] = username
    await send_auth_success(ws, username)


async def handle_login(ws, data):
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", "")).strip()
    if users.get(username) == hash_password(password) and password:
        sessions[ws] = username
        await send_auth_success(ws, username)
    else:
        await send_json(ws, {"type": "auth_error", "message": "Неверный логин или пароль"})


async def handle_change_password(ws, data):
    username = sessions.get(ws)
    if not username:
        await send_json(ws, {"type": "auth_error", "message": "Сначала войдите"})
        return
    old_password = str(data.get("old_password", "")).strip()
    new_password = str(data.get("new_password", "")).strip()
    if users.get(username) != hash_password(old_password):
        await send_json(ws, {"type": "auth_error", "message": "Неверный текущий пароль"})
        return
    if len(new_password) < 4:
        await send_json(ws, {"type": "auth_error", "message": "Новый пароль не короче 4 символов"})
        return
    async with users_lock:
        users[username] = hash_password(new_password)
        save_users()
    await send_json(ws, {"type": "password_changed", "message": "Пароль изменён"})


async def handle_order(ws, data):
    global order_seq
    username = sessions.get(ws)
    if not username:
        await send_json(ws, {"type": "auth_error", "message": "Сначала войдите"})
        return
    dish_key = normalize(data.get("dish", ""))
    item = MENU_BY_KEY.get(dish_key)
    if item is None:
        await send_json(ws, {"type": "order_error", "message": "Такого блюда нет в меню"})
        return
    raw_qty = data.get("qty", 1)
    try:
        qty = int(raw_qty)
    except (TypeError, ValueError):
        qty = 1
    qty = max(1, min(qty, 99))
    async with order_lock:
        order_seq += 1
        order_id = order_seq
        order = {
            "id": order_id,
            "user": username,
            "items": [{"dish": item["name"], "qty": qty}],
            "total": item["price"] * qty,
            "status": "accepted",
            "station": item["station"],
            "station_name": STATIONS[item["station"]],
            "created": time.time(),
            "total_units": qty,
            "ready_units": 0,
        }
        orders[order_id] = order
    await send_json(
        ws,
        {"type": "order_accepted", "order": order, "message": f"Принято: №{order_id} {item['name']} ×{qty}"},
    )
    await broadcast_orders()
    queue = queues[item["station"]]
    for _ in range(qty):
        await queue.put((order_id, item))


async def handle_client(ws):
    clients.add(ws)
    try:
        async for raw_message in ws:
            try:
                data = json.loads(raw_message)
            except json.JSONDecodeError:
                await send_json(ws, {"type": "error", "message": "Некорректный JSON"})
                continue
            if not isinstance(data, dict):
                continue
            action = data.get("action")
            if action == "register":
                await handle_register(ws, data)
            elif action == "login":
                await handle_login(ws, data)
            elif action == "logout":
                sessions.pop(ws, None)
                await send_json(ws, {"type": "logged_out"})
            elif action == "change_password":
                await handle_change_password(ws, data)
            elif action == "order":
                await handle_order(ws, data)
            elif action == "get_menu":
                await send_json(
                    ws,
                    {
                        "type": "menu",
                        "brand": BRAND,
                        "menu": public_menu(),
                        "stations": STATIONS,
                    },
                )
            elif action == "get_orders":
                await send_json(ws, orders_payload())
    except websockets.ConnectionClosed:
        pass
    finally:
        clients.discard(ws)
        sessions.pop(ws, None)


async def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    load_users()
    workers = []
    for station, count in STATION_WORKERS.items():
        for _ in range(count):
            workers.append(asyncio.create_task(kitchen_worker(station)))
    async with websockets.serve(handle_client, HOST, PORT):
        print(f"{BRAND}: сервер запущен на ws://{HOST}:{PORT}")
        print(f"Станции кухни: {', '.join(STATIONS.values())}")
        await asyncio.Future()

asyncio.run(main())
