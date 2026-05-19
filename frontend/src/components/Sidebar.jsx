export default function Sidebar({
  user,
  chats,
  selectedChatId,
  limits,
  sidebarOpen,
  onCreateChat,
  onSelectChat,
  onDeleteChat,
  onLogout
}) {
  const initials = (user?.name || 'U').charAt(0).toUpperCase()

  return (
    <aside id="chat-sidebar" className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-top">
        <div className="user-info">
          <div className="user-avatar">{initials}</div>
          <span className="user-name">{user?.name || 'User'}</span>
        </div>

        <button className="new-chat-btn" type="button" onClick={onCreateChat}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          New chat
        </button>
      </div>

      <div className="chat-list" role="list">
        <p className="chat-list-label">Recents — {chats.length}/{limits.maxChatsPerUser}</p>

        {chats.map((chat) => {
          const active = chat.id === selectedChatId
          return (
            <div key={chat.id} className={`chat-item ${active ? 'active' : ''}`} role="listitem">
              <button type="button" onClick={() => onSelectChat(chat.id)} className="chat-select">
                <strong>{chat.title}</strong>
                <span>{chat.user_message_count}/{limits.maxUserMessagesPerChat}</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteChat(chat.id)}
                className="chat-delete"
                title="Delete chat"
                aria-label={`Delete chat: ${chat.title}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18" /><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                </svg>
              </button>
            </div>
          )
        })}
      </div>

      <button className="link-btn" type="button" onClick={onLogout}>
        Log out
      </button>
    </aside>
  )
}
