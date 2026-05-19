import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AuthView from './components/AuthView'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import MessageList from './components/MessageList'
import Composer from './components/Composer'

const API_BASE = import.meta.env.VITE_API_URL || '/api'
const MAX_INPUT_LENGTH = 2000
const FALLBACK_MODELS = [
  { key: 'ollama-local', label: 'Ollama Local (llama3.1:8b)' },
  { key: 'groq-fast', label: 'Groq Fast (llama-3.1-8b-instant)' }
]

function readToken() {
  return localStorage.getItem('chat_ai_token') || ''
}

function readUser() {
  const raw = localStorage.getItem('chat_ai_user')
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function createTitleFromPrompt(text) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim()
  if (!normalized) return 'New Chat'

  const words = normalized.split(' ')
  const head = words.slice(0, 8).join(' ')
  return head.length > 60 ? `${head.slice(0, 57)}...` : head
}

async function api(path, { method = 'GET', token, body } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      cache: method === 'GET' ? 'no-store' : 'default',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch (err) {
    throw new Error('Cannot connect to backend API. Please check your network connection.')
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return null
  }

  let data = null
  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const message = data?.error || `Request failed with status ${response.status}`
    const err = new Error(message)
    err.status = response.status
    err.code = data?.code
    throw err
  }

  return data
}

function App() {
  const [token, setToken] = useState(readToken)
  const [user, setUser] = useState(readUser)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })

  const [chats, setChats] = useState([])
  const [selectedChatId, setSelectedChatId] = useState(null)
  const [messages, setMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [models, setModels] = useState(FALLBACK_MODELS)
  const [selectedModelKey, setSelectedModelKey] = useState('ollama-local')
  const [pendingUserMessage, setPendingUserMessage] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [limits, setLimits] = useState({ maxChatsPerUser: 10, maxUserMessagesPerChat: 20 })
  const messagesEndRef = useRef(null)

  const closeSidebarOnMobile = () => {
    if (window.matchMedia('(max-width: 768px)').matches) {
      setSidebarOpen(false)
    }
  }

  const selectedChat = useMemo(
    () => chats.find((chat) => chat.id === selectedChatId) || null,
    [chats, selectedChatId]
  )

  const loadChats = useCallback(async (activeToken = token) => {
    if (!activeToken) return
    try {
      const data = await api('/chats', { token: activeToken })
      setChats(data.chats || [])
      setLimits({
        maxChatsPerUser: data.maxChatsPerUser || 10,
        maxUserMessagesPerChat: data.maxUserMessagesPerChat || 20
      })
      if (data.chats?.length) {
        setSelectedChatId((prev) => prev || data.chats[0].id)
      }
    } catch (err) {
      setError(err.message)
    }
  }, [token])

  const loadMessages = useCallback(async (chatId, activeToken = token) => {
    if (!chatId || !activeToken) {
      setMessages([])
      return
    }
    try {
      const data = await api(`/chats/${chatId}/messages`, { token: activeToken })
      setMessages(data.messages || [])
    } catch (err) {
      setError(err.message)
    }
  }, [token])

  const loadModels = useCallback(async (activeToken = token) => {
    if (!activeToken) {
      setModels(FALLBACK_MODELS)
      setSelectedModelKey('ollama-local')
      return
    }

    try {
      const data = await api('/models', { token: activeToken })
      const availableModels = data.models || FALLBACK_MODELS
      const defaultModelKey = data.defaultModelKey || 'ollama-local'

      setModels(availableModels)
      setSelectedModelKey((prev) => {
        if (availableModels.some((item) => item.key === prev)) return prev
        return defaultModelKey
      })
    } catch {
      setModels(FALLBACK_MODELS)
      setSelectedModelKey((prev) => prev || 'ollama-local')
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    loadChats()
    loadModels()
  }, [token, loadChats, loadModels])

  useEffect(() => {
    if (!selectedChatId) return
    loadMessages(selectedChatId)
  }, [selectedChatId, loadMessages])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, pendingUserMessage, sending])

  const onAuthSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const path = authMode === 'register' ? '/auth/register' : '/auth/login'
      const body =
        authMode === 'register'
          ? {
              name: authForm.name.trim(),
              email: authForm.email.trim(),
              password: authForm.password
            }
          : {
              email: authForm.email.trim(),
              password: authForm.password
            }

      const data = await api(path, { method: 'POST', body })
      localStorage.setItem('chat_ai_token', data.token)
      localStorage.setItem('chat_ai_user', JSON.stringify(data.user))
      setToken(data.token)
      setUser(data.user)
      setAuthForm({ name: '', email: '', password: '' })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('chat_ai_token')
    localStorage.removeItem('chat_ai_user')
    setToken('')
    setUser(null)
    setChats([])
    setMessages([])
    setPendingUserMessage('')
    setSelectedChatId(null)
    setMessageText('')
  }

  const createChat = async () => {
    setError('')
    try {
      const title = window.prompt('Enter chat title', 'New Chat') || 'New Chat'
      const data = await api('/chats', {
        method: 'POST',
        token,
        body: { title }
      })
      await loadChats()
      setSelectedChatId(data.chat.id)
      setMessages([])
      setPendingUserMessage('')
      closeSidebarOnMobile()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteChat = async (chatId) => {
    setError('')
    try {
      await api(`/chats/${chatId}`, { method: 'DELETE', token })
      const nextSelected = selectedChatId === chatId ? null : selectedChatId
      setSelectedChatId(nextSelected)
      await loadChats()
      if (nextSelected) {
        await loadMessages(nextSelected)
      } else {
        setMessages([])
      }
      setPendingUserMessage('')
    } catch (err) {
      setError(err.message)
    }
  }

  const submitMessage = async (text) => {
    if (!text) return

    setError('')
    setPendingUserMessage(text)
    setMessageText('')
    setSending(true)
    try {
      let activeChatId = selectedChatId

      if (!activeChatId) {
        const autoTitle = createTitleFromPrompt(text)
        const created = await api('/chats', {
          method: 'POST',
          token,
          body: { title: autoTitle }
        })
        activeChatId = created.chat.id
        setSelectedChatId(activeChatId)
      }

      await api(`/chats/${activeChatId}/messages`, {
        method: 'POST',
        token,
        body: {
          content: text,
          modelKey: selectedModelKey
        }
      })
      setPendingUserMessage('')
      await loadMessages(activeChatId)
      await loadChats()
    } catch (err) {
      setMessageText(text)
      setPendingUserMessage('')
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    const text = messageText.trim()
    await submitMessage(text)
  }

  const handleComposerKeyDown = async (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!sending && canSendMore && messageText.trim()) {
        await submitMessage(messageText.trim())
      }
    }
  }

  const currentUserMessageCount = selectedChat?.user_message_count || 0
  const canSendMore = currentUserMessageCount < limits.maxUserMessagesPerChat
  const hasDraft = Boolean(messageText.trim())
  const draftLength = messageText.length

  if (!token) {
    return (
      <AuthView
        authMode={authMode}
        authForm={authForm}
        error={error}
        loading={loading}
        onAuthSubmit={onAuthSubmit}
        onAuthFormChange={setAuthForm}
        onToggleMode={() => {
          setAuthMode((prev) => (prev === 'register' ? 'login' : 'register'))
          setError('')
        }}
      />
    )
  }

  return (
    <main className={`app-shell ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
      {sidebarOpen && <button className="sidebar-backdrop" type="button" onClick={() => setSidebarOpen(false)} />}

      <Sidebar
        user={user}
        chats={chats}
        selectedChatId={selectedChatId}
        limits={limits}
        sidebarOpen={sidebarOpen}
        onCreateChat={createChat}
        onSelectChat={(chatId) => {
          setSelectedChatId(chatId)
          closeSidebarOnMobile()
        }}
        onDeleteChat={deleteChat}
        onLogout={logout}
      />

      <section className="chat-panel">
        <ChatHeader
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          selectedChat={selectedChat}
          currentUserMessageCount={currentUserMessageCount}
          maxUserMessagesPerChat={limits.maxUserMessagesPerChat}
        />

        <MessageList
          selectedChat={selectedChat}
          messages={messages}
          pendingUserMessage={pendingUserMessage}
          sending={sending}
          messagesEndRef={messagesEndRef}
        />

        {error && <p className="error-text in-chat">{error}</p>}
        {!canSendMore && selectedChat && (
          <p className="warning-text">
            This chat reached 20 user messages. Create a new chat to continue.
          </p>
        )}

        <Composer
          modelOptions={models}
          selectedModelKey={selectedModelKey}
          messageText={messageText}
          maxInputLength={MAX_INPUT_LENGTH}
          sending={sending}
          canSendMore={canSendMore}
          hasDraft={hasDraft}
          draftLength={draftLength}
          onModelChange={setSelectedModelKey}
          onChange={(value) => setMessageText(value.slice(0, MAX_INPUT_LENGTH))}
          onSubmit={sendMessage}
          onKeyDown={handleComposerKeyDown}
        />
      </section>
    </main>
  )
}

export default App
