export default function Composer({
  modelOptions,
  selectedModelKey,
  messageText,
  maxInputLength,
  sending,
  canSendMore,
  hasDraft,
  draftLength,
  onModelChange,
  onChange,
  onSubmit,
  onKeyDown
}) {
  return (
    <form onSubmit={onSubmit} className="composer">
      <div className="composer-toolbar">
        <label className="model-picker-label" htmlFor="model-picker">
          Model
        </label>
        <select
          id="model-picker"
          className="model-picker"
          value={selectedModelKey}
          onChange={(e) => onModelChange(e.target.value)}
          disabled={sending}
        >
          {modelOptions.map((model) => (
            <option key={model.key} value={model.key}>
              {model.label}
            </option>
          ))}
        </select>
      </div>

      <div className="composer-inner">
        <textarea
          value={messageText}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Ask anything"
          disabled={!canSendMore || sending}
          maxLength={maxInputLength}
        />

        <button
          type="submit"
          className={`send-btn ${hasDraft && !sending ? 'ready' : ''}`}
          disabled={!hasDraft || !canSendMore || sending}
          aria-label={sending ? 'Sending message' : 'Send message'}
          title="Send (Enter)"
        >
          <span className="send-arrow" aria-hidden="true">
            {sending ? '···' : '↑'}
          </span>
        </button>
      </div>

      <p className="composer-hint">
        {draftLength}/{maxInputLength} · Enter to send, Shift+Enter for new line
      </p>
    </form>
  )
}
