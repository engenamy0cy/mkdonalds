import asyncio
import json
import websockets

Menu = {
    "Пицца": 10,
    "Шаурма": 12,
    "Курник": 14,
    "Пюре": 15,
    "Сок": 12,
    "Борщ": 17,
    "Блины": 16,
    "Чай": 11,
    "Кофе": 12
}

users = {"admin": "1234"}
orders = 0

order_lock = asyncio.Lock()
kitchen_semaphore = asyncio.Semaphore(3)
order_queue = asyncio.Queue()

async def send_json(ws, payload):
    try:
        await ws.send(json.dumps(payload, ensure_ascii=False))
    except websockets.ConnectionClosed:
        pass

async def cook_task(ws, order_id, dish, cook_time):
    async with kitchen_semaphore:
        await send_json(ws, {"type": "status", "message": f"Готовится №{order_id}: {dish} ({cook_time} сек.)"})
        await asyncio.sleep(cook_time)
        await send_json(ws, {"type": "status", "message": f"Готово: №{order_id} {dish}"})

async def kitchen_worker():
    while True:
        ws, order_id, dish, cook_time = await order_queue.get()
        asyncio.create_task(cook_task(ws, order_id, dish, cook_time))
        order_queue.task_done()

async def handle_client(ws):
    global orders
    try:
        async for raw_message in ws:
            data = json.loads(raw_message)
            action = data.get("action")

            if action == "register":
                username = data.get("username", "").strip()
                password = data.get("password", "").strip()
                if not username or not password:
                    await send_json(ws, {"type": "auth_error", "message": "Введите логин и пароль"})
                elif username in users:
                    await send_json(ws, {"type": "auth_error", "message": "Пользователь уже существует"})
                else:
                    users[username] = password
                    await send_json(ws, {"type": "auth_success", "username": username, "menu": list(Menu.keys())})

            elif action == "login":
                username = data.get("username", "").strip()
                password = data.get("password", "").strip()
                if users.get(username) == password:
                    await send_json(ws, {"type": "auth_success", "username": username, "menu": list(Menu.keys())})
                else:
                    await send_json(ws, {"type": "auth_error", "message": "Неверный логин или пароль"})

            elif action == "order":
                dish = data.get("dish", "").strip().capitalize()
                if not dish:
                    continue
                if dish not in Menu:
                    await send_json(ws, {"type": "status", "message": "Такого блюда нет"})
                    continue

                cook_time = Menu[dish]

                async with order_lock:
                    orders += 1
                    current_order = orders

                await send_json(ws, {"type": "status", "message": f"Принято: №{current_order} {dish}"})
                await order_queue.put((ws, current_order, dish, cook_time))

    except websockets.ConnectionClosed:
        pass

async def main():
    asyncio.create_task(kitchen_worker())
    async with websockets.serve(handle_client, "127.0.0.1", 8888):
        print("Сервер запущен на ws://127.0.0.1:8888")
        await asyncio.Future()

asyncio.run(main())




# handle_client() - обраюатывает отдельное подключение на человека
# writer - Объект для чтения данных
# rider - Объект для записи данных
# await reader.readline() - Ожидание строки от клиента(данные)
# writer.write() - Передача данных или буферу отправки
# await writer.drain() - Ожидание освобождения буфера при необходимости
# .encode() - Преобразует строку в байты
# .decode() - преобразует байты в строку
# writer.close() - Инициация закрытия соединения (обязательная)
# await writer.wait_closed() - Ожидание закрытия соединения 
# server_forever() - Поддерожка работы сервера
# 
# Каждый полуичвшийся клиент полчает отдельную задачу обработки соединения
# Когда первый клиент ниче не отправляет его обработчик ожидает на строке
# data = await reader.readline()
# Но второй третий и тд клиенты продолжают при этом работать
# Именно так создаются все асинхронные чаты игровые сервера сетевые приложения
# и внутренняя асинх микро сервисы




# Задание: написать программу с сетевухой, asyncio и Lock, Mutex, Semaphore и Queue