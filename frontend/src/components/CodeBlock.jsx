import { useState } from 'react'

function fallbackCopy(value) {
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', 'true')
  textarea.style.position = 'fixed'
  textarea.style.top = '-1000px'
  document.body.appendChild(textarea)
  textarea.select()
  const success = document.execCommand('copy')
  document.body.removeChild(textarea)
  return success
}

export default function CodeBlock({ children, className }) {
  const text = String(children).replace(/\n$/, '')
  const isInline = !className
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  if (isInline) {
    return <code className="inline-code">{text}</code>
  }

  const language = className.replace('language-', '')

  const copy = async () => {
    setCopyError(false)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else if (!fallbackCopy(text)) {
        throw new Error('copy failed')
      }

      setCopied(true)
      setTimeout(() => setCopied(false), 1000)
    } catch {
      if (fallbackCopy(text)) {
        setCopied(true)
        setTimeout(() => setCopied(false), 1000)
      } else {
        setCopyError(true)
      }
    }
  }

  return (
    <div className="code-wrap">
      <div className="code-topbar">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Copied' : 'Copy code block'}
          className={`code-copy-btn ${copied ? 'is-copied' : ''}`}
        >
          {copyError ? 'Retry' : copied ? '✓' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  )
}
