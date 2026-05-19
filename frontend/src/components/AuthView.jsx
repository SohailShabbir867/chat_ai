export default function AuthView({
  authMode,
  authForm,
  error,
  loading,
  onAuthSubmit,
  onAuthFormChange,
  onToggleMode
}) {
  return (
    <main className="auth-page">
      <div className="aurora" />
      <section className="auth-card">
        <p className="eyebrow">Local AI + Oracle Assistant</p>
        <h1>{authMode === 'register' ? 'Create Account' : 'Welcome Back'}</h1>
        <p className="subtext">
          {authMode === 'register'
            ? 'Sign up to start generating Python (cx_Oracle) and Oracle SQL answers through your local model pipeline.'
            : 'Log in to continue your AI-powered coding sessions.'}
        </p>

        <form onSubmit={onAuthSubmit} className="auth-form">
          {authMode === 'register' && (
            <label>
              Name
              <input
                value={authForm.name}
                onChange={(e) => onAuthFormChange((p) => ({ ...p, name: e.target.value }))}
                placeholder="Your name"
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              value={authForm.email}
              onChange={(e) => onAuthFormChange((p) => ({ ...p, email: e.target.value }))}
              placeholder="you@example.com"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={authForm.password}
              onChange={(e) => onAuthFormChange((p) => ({ ...p, password: e.target.value }))}
              placeholder="••••••••"
              required
            />
          </label>

          {error && <p className="error-text">{error}</p>}

          <button disabled={loading} className="primary-btn" type="submit">
            {loading ? 'Please wait...' : authMode === 'register' ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <button className="link-btn" type="button" onClick={onToggleMode}>
          {authMode === 'register' ? 'Already have an account? Sign in' : 'Need an account? Create one'}
        </button>
      </section>
    </main>
  )
}
