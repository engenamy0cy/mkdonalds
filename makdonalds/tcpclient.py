import asyncio

async def listen_kitchen(reader):
    while True:
        data = await reader.readline()
        if not data:
            break
        print("\n" + data.decode("utf-8").strip())

async def main():
    reader, writer = await asyncio.open_connection("127.0.0.1", 8888)
    asyncio.create_task(listen_kitchen(reader))

    while True:
        dish = await asyncio.to_thread(input, "Введите заказ: ")
        if dish == "exit":
            break
        writer.write((dish + "\n").encode("utf-8"))
        await writer.drain()

    writer.close()
    await writer.wait_closed()

asyncio.run(main())
