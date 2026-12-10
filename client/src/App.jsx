import { useEffect, useState } from 'react';
import { fetchProfile, getErrorMessage, login as loginRequest, TOKEN_KEY } from './api';
import { AuthBar } from './components/AuthBar';
import { CardList } from './components/CardList';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();
    fetchProfile({ signal: controller.signal })
      .then((response) => setUser(response.data.user))
      .catch((error) => {
        if (getErrorMessage(error) === null) {
          return;
        }
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      });

    return () => controller.abort();
  }, []);

  const handleLogin = async (email, password) => {
    setAuthError(null);
    try {
      const { data } = await loginRequest(email, password);
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
    } catch (error) {
      setAuthError(getErrorMessage(error) || 'Не удалось войти');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>WordCards</h1>
          <p>Учи иностранные слова по карточкам: поиск, фильтры и весь каталог в одном месте.</p>
        </div>
        <AuthBar user={user} onLogin={handleLogin} onLogout={handleLogout} error={authError} />
      </header>
      <CardList user={user} />
    </div>
  );
}

export default App;
