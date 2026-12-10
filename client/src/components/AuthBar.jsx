import { useState } from 'react';

export function AuthBar({ user, onLogin, onLogout, error }) {
  const [email, setEmail] = useState('admin@wordcards.local');
  const [password, setPassword] = useState('Admin123!');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <section className="auth-bar">
        <p>
          {user.email}
          <span className="role">{user.role}</span>
        </p>
        <button type="button" className="secondary" onClick={onLogout}>
          Выйти
        </button>
      </section>
    );
  }

  return (
    <form className="auth-bar" onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Email"
        aria-label="Email"
        required
      />
      <input
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Пароль"
        aria-label="Пароль"
        required
      />
      <button type="submit" disabled={submitting}>
        {submitting ? 'Входим…' : 'Войти'}
      </button>
      {error ? <p className="banner error">{error}</p> : null}
    </form>
  );
}
