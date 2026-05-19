import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import CodeBlock from './CodeBlock'

export default function MessageList({
  selectedChat,
  messages,
  pendingUserMessage,
  sending,
  messagesEndRef
}) {
  const hasMessages = messages.length > 0 || pendingUserMessage

  return (
    <div className="messages" role="log" aria-live="polite">
      {!hasMessages && (
        <p className="empty-state">
          {selectedChat ? 'Ask anything to get started.' : 'What can I help with?'}
        </p>
      )}

      {hasMessages && (
        <div className="messages-inner">
          {messages.map((message, index) => (
            <article key={`${message.role}-${index}`} className={`msg ${message.role}`}>
              <p className="msg-role">{message.role === 'assistant' ? 'AI' : 'You'}</p>
              <div className="msg-content">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ code: CodeBlock }}>
                  {message.content}
                </ReactMarkdown>
              </div>
            </article>
          ))}

          {pendingUserMessage && (
            <article className="msg user pending">
              <p className="msg-role">You</p>
              <div className="msg-content">
                <p>{pendingUserMessage}</p>
              </div>
            </article>
          )}

          {sending && (
            <article className="msg assistant typing-msg">
              <div className="typing-dots" aria-label="Assistant is typing">
                <span />
                <span />
                <span />
              </div>
            </article>
          )}

          <div ref={messagesEndRef} />
        </div>
      )}

      {!hasMessages && <div ref={messagesEndRef} />}
    </div>
  )
}
