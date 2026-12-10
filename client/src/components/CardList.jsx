import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  addCard,
  deleteCard as deleteCardRequest,
  fetchCards,
  getErrorMessage,
  TOKEN_KEY,
  updateCard
} from '../api';
import {
  DIFFICULTY_LABELS,
  EMPTY_FORM,
  LANGUAGES,
  PARTS_OF_SPEECH,
  POS_LABELS
} from '../data/seedCards';
import { CardForm } from './CardForm';

function conjugationText(conjugation) {
  if (!conjugation || typeof conjugation !== 'object') {
    return '';
  }
  return Object.entries(conjugation)
    .map(([person, form]) => `${person}: ${form}`)
    .join(' · ');
}

export function CardList({ user }) {
  const isAdmin = user?.role === 'admin';
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [languageFilter, setLanguageFilter] = useState('all');
  const [partOfSpeechFilter, setPartOfSpeechFilter] = useState('all');
  const [sortBy, setSortBy] = useState('word');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [realtimeStatus, setRealtimeStatus] = useState('disconnected');
  const [onlineCount, setOnlineCount] = useState(0);
  const [presenceMessage, setPresenceMessage] = useState('');
  const [catalogRevision, setCatalogRevision] = useState(0);
  const socketRef = useRef(null);
  const languageFilterRef = useRef(languageFilter);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  const loadCards = async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (debouncedQuery) {
        params.q = debouncedQuery;
      }
      if (languageFilter !== 'all') {
        params.language = languageFilter;
      }
      if (partOfSpeechFilter !== 'all') {
        params.partOfSpeech = partOfSpeechFilter;
      }
      const { data } = await fetchCards(params, { signal });
      setCards(data.items);
    } catch (err) {
      const message = getErrorMessage(err);
      if (message) {
        setError(message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadCards(controller.signal);
    return () => controller.abort();
  }, [debouncedQuery, languageFilter, partOfSpeechFilter, catalogRevision]);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!user || !token) {
      setRealtimeStatus('disconnected');
      setOnlineCount(0);
      return undefined;
    }

    const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:3000', {
      auth: { token }
    });
    socketRef.current = socket;
    setRealtimeStatus('connecting');

    socket.on('connect', () => {
      setRealtimeStatus('connected');
      socket.emit('catalog:join', languageFilterRef.current);
    });
    socket.on('disconnect', () => {
      setRealtimeStatus('disconnected');
      setOnlineCount(0);
    });
    socket.on('connect_error', () => setRealtimeStatus('error'));
    socket.on('presence:update', ({ count }) => setOnlineCount(count));
    socket.on('presence:changed', ({ user: participant, status }) => {
      setPresenceMessage(`${participant.email} ${status === 'joined' ? 'подключился' : 'отключился'}`);
    });
    socket.on('cards:changed', () => setCatalogRevision((revision) => revision + 1));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.id]);

  useEffect(() => {
    languageFilterRef.current = languageFilter;
    socketRef.current?.emit('catalog:join', languageFilter);
  }, [languageFilter, user?.id]);

  useEffect(() => {
    document.title = loading
      ? 'WordCards — загрузка'
      : `WordCards — ${cards.length} карточек`;
  }, [cards.length, loading]);

  const visibleCards = useMemo(() => {
    return [...cards].sort((a, b) => {
      if (sortBy === 'difficulty') {
        const order = { easy: 0, medium: 1, hard: 2 };
        return (order[a.difficulty] ?? 1) - (order[b.difficulty] ?? 1);
      }
      return a.word.localeCompare(b.word, 'en');
    });
  }, [cards, sortBy]);

  const stats = useMemo(() => {
    return {
      total: cards.length,
      verbs: cards.filter((card) => card.partOfSpeech === 'verb').length,
      hard: cards.filter((card) => card.difficulty === 'hard').length
    };
  }, [cards]);

  const realtimeLabel = realtimeStatus === 'connected'
    ? 'В сети'
    : realtimeStatus === 'connecting'
      ? 'Подключение…'
      : realtimeStatus === 'error'
        ? 'Ошибка авторизации'
        : user
          ? 'Нет соединения'
          : 'Войдите для live-синхронизации';

  const toPayload = (values) => ({
    word: values.word.trim(),
    translation: values.translation.trim(),
    language: values.language,
    partOfSpeech: values.partOfSpeech,
    example: values.example.trim(),
    difficulty: values.difficulty
  });

  const submitCard = async () => {
    const payload = toPayload(form);
    if (!payload.word || !payload.translation) {
      return;
    }

    setNotice(null);
    setSaving(true);

    if (editingId) {
      const previous = cards.find((card) => card.id === editingId);
      setCards((current) =>
        current.map((card) => (card.id === editingId ? { ...card, ...payload } : card))
      );
      setEditingId(null);
      setForm(EMPTY_FORM);
      try {
        const { data } = await updateCard(editingId, payload);
        setCards((current) => current.map((card) => (card.id === editingId ? data : card)));
      } catch (err) {
        if (previous) {
          setCards((current) => current.map((card) => (card.id === previous.id ? previous : card)));
        }
        setNotice(getErrorMessage(err) || 'Не удалось сохранить карточку');
      } finally {
        setSaving(false);
      }
      return;
    }

    const tempId = Date.now();
    const optimistic = { ...payload, id: tempId };
    setCards((current) => [...current, optimistic]);
    setForm(EMPTY_FORM);
    try {
      const { data } = await addCard(payload);
      setCards((current) => current.map((card) => (card.id === tempId ? data : card)));
    } catch (err) {
      setCards((current) => current.filter((card) => card.id !== tempId));
      setNotice(getErrorMessage(err) || 'Не удалось добавить карточку. Войдите как admin.');
    } finally {
      setSaving(false);
    }
  };

  const editCard = (card) => {
    setEditingId(card.id);
    setForm({
      word: card.word,
      translation: card.translation,
      language: card.language,
      partOfSpeech: card.partOfSpeech,
      example: card.example ?? '',
      difficulty: card.difficulty
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removeCard = async (id) => {
    const previous = cards.find((card) => card.id === id);
    setNotice(null);
    setSaving(true);
    setCards((current) => current.filter((card) => card.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    try {
      await deleteCardRequest(id);
    } catch (err) {
      if (previous) {
        setCards((current) => [...current, previous].sort((a, b) => a.id - b.id));
      }
      setNotice(getErrorMessage(err) || 'Не удалось удалить карточку. Войдите как admin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="workspace">
      <aside className="sidebar">
        <section className="stats">
          <article>
            <strong>{stats.total}</strong>
            <span>карточек</span>
          </article>
          <article>
            <strong>{stats.verbs}</strong>
            <span>глаголов</span>
          </article>
          <article>
            <strong>{stats.hard}</strong>
            <span>сложных</span>
          </article>
          <article>
            <strong>{user ? user.role : 'гость'}</strong>
            <span>роль</span>
          </article>
        </section>

        <section className="panel">
          <CardForm
            form={form}
            onChange={setForm}
            onSubmit={submitCard}
            onCancel={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
            }}
            editingId={editingId}
          />
          {!isAdmin ? (
            <p className="hint">Создание и удаление сохранятся на сервере после входа admin.</p>
          ) : null}
        </section>
      </aside>

      <section className="catalog">
        {saving ? <p className="banner ok">Сохраняем на сервере…</p> : null}
        {notice ? <p className="banner error">{notice}</p> : null}

        <div className="toolbar">
          <div className="catalog-head">
            <h2>Каталог</h2>
            <span className="hint">{visibleCards.length} на экране</span>
          </div>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по слову или переводу"
            aria-label="Поиск"
          />
          <div className="toolbar-row">
            <select
              value={languageFilter}
              onChange={(event) => setLanguageFilter(event.target.value)}
              aria-label="Фильтр по языку"
            >
              <option value="all">Все языки</option>
              {LANGUAGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select
              value={partOfSpeechFilter}
              onChange={(event) => setPartOfSpeechFilter(event.target.value)}
              aria-label="Фильтр по части речи"
            >
              <option value="all">Все части речи</option>
              {PARTS_OF_SPEECH.map((item) => (
                <option key={item} value={item}>
                  {POS_LABELS[item]}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Сортировка"
            >
              <option value="word">По алфавиту</option>
              <option value="difficulty">По сложности</option>
            </select>
          </div>
        </div>

        <div className="live-status" aria-live="polite">
          <span className={`live-indicator ${realtimeStatus === 'connected' ? 'online' : ''}`} />
          <span>{realtimeLabel}</span>
          {realtimeStatus === 'connected' ? <strong>{onlineCount} онлайн</strong> : null}
          {presenceMessage ? <span className="presence-message">{presenceMessage}</span> : null}
        </div>

        {loading ? (
          <div className="empty-state loading-block">
            <div className="spinner" />
            <p>Загружаем карточки с сервера…</p>
          </div>
        ) : null}

        {error ? (
          <div className="banner error">
            <p>{error}</p>
            <button type="button" onClick={() => loadCards()}>
              Повторить
            </button>
          </div>
        ) : null}

        {!loading && !error && visibleCards.length === 0 ? (
          <div className="empty-state">Пока ничего не найдено. Сбрось фильтр или добавь карточку слева.</div>
        ) : null}

        {!loading && !error ? (
          <ul className="card-grid">
            {visibleCards.map((card) => (
              <li className="flashcard" key={card.id}>
                <h3>{card.word}</h3>
                <p className="translation">{card.translation}</p>
                <div className="chips">
                  <span className="chip lang">{card.language}</span>
                  <span className="chip pos">{POS_LABELS[card.partOfSpeech] || card.partOfSpeech}</span>
                  <span className={`chip ${card.difficulty}`}>
                    {DIFFICULTY_LABELS[card.difficulty] || card.difficulty}
                  </span>
                </div>
                {card.example ? <p className="example">{card.example}</p> : null}
                {conjugationText(card.conjugation) ? (
                  <p className="conjugation">{conjugationText(card.conjugation)}</p>
                ) : null}
                <div className="item-actions">
                  <button type="button" className="secondary" onClick={() => editCard(card)}>
                    Изменить
                  </button>
                  <button type="button" className="danger" onClick={() => removeCard(card.id)}>
                    Удалить
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
