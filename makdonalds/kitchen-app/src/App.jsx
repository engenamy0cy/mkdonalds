import { useState, useEffect, useRef } from 'react'

export default function App() {
  const [user, setUser] = useState(null)
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')

  const [menu, setMenu] = useState([])
  const [customDish, setCustomDish] = useState('')
  const [logs, setLogs] = useState([])

  const ws = useRef(null)

  useEffect(() => {
    ws.current = new WebSocket('ws://127.0.0.1:8888')
    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data)

      if (data.type === 'auth_success') {
        setUser(data.username)
        setMenu(data.menu)
        setAuthError('')
      } else if (data.type === 'auth_error') {
        setAuthError(data.message)
      } else if (data.type === 'status') {
        setLogs((prev) => [data.message, ...prev])
      }
    }
    return () => ws.current?.close()
  }, [])

  const handleAuth = (e) => {
    e.preventDefault()
    ws.current.send(JSON.stringify({
      action: isRegister ? 'register' : 'login',
      username,
      password
    }))
  }

  const sendOrder = (dishName) => {
    if (!dishName.trim()) return
    ws.current.send(JSON.stringify({
      action: 'order',
      dish: dishName
    }))
    setCustomDish('')
  }

  if (!user) {
    return (
      <div style={{ maxWidth: 320, margin: '50px auto', fontFamily: 'sans-serif' }}>
        <h2>{isRegister ? 'Регистрация' : 'Вход в систему'}</h2>
        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            placeholder="Логин"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {authError && <div style={{ color: 'red', fontSize: 14 }}>{authError}</div>}
          <button type="submit">{isRegister ? 'Зарегистрироваться' : 'Войти'}</button>
        </form>
        <button
          onClick={() => { setIsRegister(!isRegister); setAuthError('') }}
          style={{ marginTop: 10, background: 'none', border: 'none', color: 'blue', cursor: 'pointer' }}
        >
          {isRegister ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
        </button>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 500, margin: '30px auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Касса (Пользователь: {user})</h2>
        <button onClick={() => setUser(null)}>Выйти</button>
      </div>
      <h4>Меню (нажмите для заказа)</h4>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {menu.map((item) => (
          <button key={item} onClick={() => sendOrder(item)} style={{ padding: '8px 12px', cursor: 'pointer' }}>
            {item}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input
          placeholder="Или введите свое блюдо"
          value={customDish}
          onChange={(e) => setCustomDish(e.target.value)}
        />
        <button onClick={() => sendOrder(customDish)}>Заказать</button>
      </div>
      <h4>Статус кухни:</h4>
      <div style={{ background: '#f5f5f5', padding: 15, borderRadius: 8, minHeight: 150 }}>
        {logs.length === 0 ? <p style={{ color: '#888' }}>Заказов пока нет</p> : null}
        {logs.map((log, index) => (
          <div key={index} style={{ marginBottom: 6 }}>{log}</div>
        ))}
      </div>
    </div>
  )
}