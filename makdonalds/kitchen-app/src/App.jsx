import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import './App.css'

const SETTINGS_KEY = 'makdonaldson.settings'
const DEFAULT_SETTINGS = { sound: true, toasts: true, shimmer: true }
const ORDER_STATUS = {
  accepted: { label: 'Принят', cls: 'accepted' },
  cooking: { label: 'Готовится', cls: 'cooking' },
  ready: { label: 'Готов', cls: 'ready' },
}

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function wsUrl() {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${proto}://${window.location.host}/ws`
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {}
}

export default function App() {
  const [user, setUser] = useState(null)
  const [brand, setBrand] = useState('МакДональдсон')
  const [menu, setMenu] = useState([])
  const [stations, setStations] = useState({})
  const [orders, setOrders] = useState([])
  const [queues, setQueues] = useState({})
  const [connected, setConnected] = useState(false)

  const [authMode, setAuthMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')

  const [view, setView] = useState('menu')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Все')
  const [qty, setQty] = useState({})
  const [orderError, setOrderError] = useState('')

  const [settings, setSettings] = useState(loadSettings)
  const [settingsMsg, setSettingsMsg] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const [toasts, setToasts] = useState([])

  const wsRef = useRef(null)
  const credentialsRef = useRef(null)
  const newPasswordRef = useRef('')
  const prevOrdersRef = useRef([])
  const settingsRef = useRef(settings)
  const userRef = useRef(user)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    userRef.current = user
  }, [user])

  const pushToast = useCallback((text) => {
    if (!settingsRef.current.toasts) return
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, text }])
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000)
  }, [])

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    let closed = false
    let retry = null

    function connect() {
      const ws = new WebSocket(wsUrl())
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        if (credentialsRef.current) {
          ws.send(JSON.stringify({ action: 'login', ...credentialsRef.current }))
        }
      }

      ws.onclose = () => {
        setConnected(false)
        if (!closed) retry = setTimeout(connect, 1500)
      }

      ws.onerror = () => {}

      ws.onmessage = (event) => {
        let data
        try {
          data = JSON.parse(event.data)
        } catch {
          return
        }

        if (data.type === 'auth_success') {
          setUser(data.username)
          if (data.brand) setBrand(data.brand)
          setMenu(data.menu || [])
          setStations(data.stations || {})
          setAuthError('')
          setSettingsMsg('')
          pushToast(`Добро пожаловать, ${data.username}!`)
        } else if (data.type === 'auth_error') {
          setAuthError(data.message)
          setSettingsMsg(data.message)
        } else if (data.type === 'logged_out') {
          setUser(null)
        } else if (data.type === 'orders') {
          const prev = prevOrdersRef.current
          setOrders(data.orders || [])
          setQueues(data.queues || {})
          if (data.stations) setStations(data.stations)
          const prevStatus = new Map(prev.map((o) => [o.id, o.status]))
          for (const order of data.orders || []) {
            if (
              order.status === 'ready' &&
              prevStatus.get(order.id) !== 'ready' &&
              order.user === userRef.current
            ) {
              if (settingsRef.current.sound) beep()
              pushToast(`Заказ №${order.id} готов! ${order.items.map((i) => i.dish).join(', ')}`)
            }
          }
          prevOrdersRef.current = data.orders || []
        } else if (data.type === 'order_accepted') {
          setOrderError('')
          pushToast(data.message)
        } else if (data.type === 'order_error') {
          setOrderError(data.message)
        } else if (data.type === 'password_changed') {
          setSettingsMsg(data.message)
          setOldPassword('')
          setNewPassword('')
          if (credentialsRef.current) credentialsRef.current.password = newPasswordRef.current
        }
      }
    }

    connect()
    return () => {
      closed = true
      if (retry) clearTimeout(retry)
      wsRef.current?.close()
    }
  }, [pushToast])

  const send = useCallback((payload) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload))
      return true
    }
    return false
  }, [])

  const handleAuth = (e) => {
    e.preventDefault()
    setAuthError('')
    const uname = username.trim()
    if (!uname || !password) return
    credentialsRef.current = { username: uname, password }
    send({ action: authMode, username: uname, password })
  }

  const logout = () => {
    send({ action: 'logout' })
    credentialsRef.current = null
    setUser(null)
    setView('menu')
    setAuthMode('login')
  }

  const sendOrder = (name, count) => {
    setOrderError('')
    send({ action: 'order', dish: name, qty: count })
  }

  const changeQty = (name, delta) => {
    setQty((prev) => {
      const next = Math.max(1, Math.min(99, (prev[name] || 1) + delta))
      return { ...prev, [name]: next }
    })
  }

  const changePassword = (e) => {
    e.preventDefault()
    setSettingsMsg('')
    if (!oldPassword || !newPassword) return
    newPasswordRef.current = newPassword
    send({ action: 'change_password', old_password: oldPassword, new_password: newPassword })
  }

  const categories = useMemo(() => {
    const set = new Set(menu.map((item) => item.category))
    return ['Все', ...Array.from(set)]
  }, [menu])

  const filteredMenu = useMemo(() => {
    const query = search.trim().toLowerCase()
    return menu.filter((item) => {
      const matchesCategory = category === 'Все' || item.category === category
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      return matchesCategory && matchesQuery
    })
  }, [menu, search, category])

  const myOrders = useMemo(() => orders.filter((o) => o.user === user), [orders, user])

  const stationList = useMemo(() => Object.entries(stations), [stations])

  if (!user) {
    return (
      <div className={settings.shimmer ? 'app shimmer' : 'app'}>
        <div className="auth-wrap">
          <div className="card auth-card">
            <div className="brand-mark">{brand}</div>
            <h1>{authMode === 'register' ? 'Регистрация' : 'Вход'}</h1>
            <p className="muted">
              {authMode === 'register'
                ? 'Создайте аккаунт и соберите свой первый заказ'
                : 'Войдите, чтобы заказать еду'}
            </p>
            <form onSubmit={handleAuth} className="stack">
              <input
                placeholder="Логин"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                minLength={3}
                required
              />
              <input
                type="password"
                placeholder="Пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                minLength={4}
                required
              />
              {authError && <div className="error">{authError}</div>}
              <button type="submit" className="btn primary wide">
                {authMode === 'register' ? 'Зарегистрироваться' : 'Войти'}
              </button>
            </form>
            <button
              className="btn ghost wide"
              onClick={() => {
                setAuthMode(authMode === 'register' ? 'login' : 'register')
                setAuthError('')
              }}
            >
              {authMode === 'register' ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
            </button>
            <div className={connected ? 'conn on' : 'conn off'}>
              {connected ? 'Соединение с кухней установлено' : 'Подключение к серверу…'}
            </div>
          </div>
        </div>
        <Toasts toasts={toasts} />
      </div>
    )
  }

  return (
    <div className={settings.shimmer ? 'app shimmer' : 'app'}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">{brand}</span>
          <span className={connected ? 'dot on' : 'dot off'} />
        </div>
        <nav className="tabs">
          <button className={view === 'menu' ? 'tab active' : 'tab'} onClick={() => setView('menu')}>
            Меню
          </button>
          <button className={view === 'orders' ? 'tab active' : 'tab'} onClick={() => setView('orders')}>
            Мои заказы{myOrders.length ? ` (${myOrders.length})` : ''}
          </button>
          <button className={view === 'kitchen' ? 'tab active' : 'tab'} onClick={() => setView('kitchen')}>
            Кухня
          </button>
          <button className={view === 'settings' ? 'tab active' : 'tab'} onClick={() => setView('settings')}>
            Настройки
          </button>
        </nav>
        <div className="userbox">
          <span className="muted">{user}</span>
          <button className="btn ghost small" onClick={logout}>
            Выйти
          </button>
        </div>
      </header>

      <main className="content">
        {view === 'menu' && (
          <section>
            <div className="toolbar">
              <input
                className="search"
                placeholder="Поиск по меню…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="chips">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    className={category === cat ? 'chip active' : 'chip'}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            {orderError && <div className="error">{orderError}</div>}
            {filteredMenu.length === 0 ? (
              <div className="card empty">Ничего не найдено. Попробуйте другое слово.</div>
            ) : (
              <div className="grid">
                {filteredMenu.map((item) => {
                  const count = qty[item.name] || 1
                  return (
                    <div className="card dish" key={item.name}>
                      <div className="dish-head">
                        <div className="dish-name">{item.name}</div>
                        <div className="price">{item.price} ₽</div>
                      </div>
                      <div className="dish-meta">
                        <span className="tag">{item.category}</span>
                        <span className="tag">{item.station_name}</span>
                        <span className="tag">~{item.time} сек</span>
                      </div>
                      <div className="dish-actions">
                        <div className="stepper">
                          <button className="btn step" onClick={() => changeQty(item.name, -1)} aria-label="Меньше">
                            −
                          </button>
                          <span className="qty">{count}</span>
                          <button className="btn step" onClick={() => changeQty(item.name, 1)} aria-label="Больше">
                            +
                          </button>
                        </div>
                        <button className="btn primary" onClick={() => sendOrder(item.name, count)}>
                          Заказать
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {view === 'orders' && (
          <section>
            <h2>Мои заказы</h2>
            {myOrders.length === 0 ? (
              <div className="card empty">Пока нет заказов. Загляните в меню!</div>
            ) : (
              <div className="list">
                {myOrders.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'kitchen' && (
          <section>
            <h2>Кухня</h2>
            <div className="stations">
              {stationList.map(([key, name]) => (
                <div className="card station" key={key}>
                  <div className="station-name">{name}</div>
                  <div className="station-queue">в очереди: {queues[key] || 0}</div>
                </div>
              ))}
            </div>
            <h3>Активные заказы</h3>
            {orders.filter((o) => o.status !== 'ready').length === 0 ? (
              <div className="card empty">Все заказы выполнены</div>
            ) : (
              <div className="list">
                {orders
                  .filter((o) => o.status !== 'ready')
                  .map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
              </div>
            )}
            <h3>Готовые</h3>
            <div className="list">
              {orders
                .filter((o) => o.status === 'ready')
                .slice(0, 20)
                .map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
            </div>
          </section>
        )}

        {view === 'settings' && (
          <section className="settings">
            <h2>Настройки</h2>
            <div className="card stack">
              <h3>Аккаунт</h3>
              <div>
                Вы вошли как <b>{user}</b>
              </div>
              <button className="btn ghost" onClick={logout}>
                Выйти из аккаунта
              </button>
            </div>

            <div className="card stack">
              <h3>Смена пароля</h3>
              <form onSubmit={changePassword} className="stack">
                <input
                  type="password"
                  placeholder="Текущий пароль"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <input
                  type="password"
                  placeholder="Новый пароль"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={4}
                  required
                />
                <button type="submit" className="btn primary">
                  Изменить пароль
                </button>
              </form>
              {settingsMsg && <div className="notice">{settingsMsg}</div>}
            </div>

            <div className="card stack">
              <h3>Интерфейс</h3>
              <label className="row">
                <input
                  type="checkbox"
                  checked={settings.shimmer}
                  onChange={(e) => setSettings({ ...settings, shimmer: e.target.checked })}
                />
                Переливающийся фон
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={settings.sound}
                  onChange={(e) => setSettings({ ...settings, sound: e.target.checked })}
                />
                Звук при готовности заказа
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={settings.toasts}
                  onChange={(e) => setSettings({ ...settings, toasts: e.target.checked })}
                />
                Всплывающие уведомления
              </label>
              <button className="btn ghost" onClick={() => setSettings({ ...DEFAULT_SETTINGS })}>
                Сбросить настройки
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <span>{brand} · быстро, просто, вкусно</span>
        <span className={connected ? 'conn on' : 'conn off'}>
          {connected ? 'на связи' : 'переподключение…'}
        </span>
      </footer>

      <Toasts toasts={toasts} />
    </div>
  )
}

function OrderCard({ order }) {
  const status = ORDER_STATUS[order.status] || ORDER_STATUS.accepted
  return (
    <div className={`card order ${status.cls}`}>
      <div className="order-head">
        <b>Заказ №{order.id}</b>
        <span className={`badge ${status.cls}`}>{status.label}</span>
      </div>
      <div className="order-body">
        {order.items.map((item, index) => (
          <span key={index}>
            {item.dish} ×{item.qty}
          </span>
        ))}
      </div>
      <div className="order-meta">
        <span>{order.user}</span>
        <span>{order.station_name}</span>
        <span>{order.total} ₽</span>
        <span>
          готово {order.ready_units}/{order.total_units}
        </span>
      </div>
    </div>
  )
}

function Toasts({ toasts }) {
  return (
    <div className="toasts">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id}>
          {toast.text}
        </div>
      ))}
    </div>
  )
}
