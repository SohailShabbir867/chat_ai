export default function ChatHeader({
  sidebarOpen,
  onToggleSidebar,
  selectedChat,
  currentUserMessageCount,
  maxUserMessagesPerChat
}) {
  return (
    <header className="chat-header">
      <button
        type="button"
        className={`sidebar-toggle ${sidebarOpen ? 'is-open' : ''}`}
        onClick={onToggleSidebar}
        aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        aria-expanded={sidebarOpen}
        aria-controls="chat-sidebar"
      >
        <span className="hamburger" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <div>
        <h3>{selectedChat?.title || 'Chat AI'}</h3>
      </div>

      {selectedChat && (
        <p className="limit-text">
          {currentUserMessageCount}/{maxUserMessagesPerChat}
        </p>
      )}
    </header>
  )
}
