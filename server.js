require('dotenv').config({ quiet: true });

const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { Op } = require('sequelize');
const { sequelize, Card, Deck, LearningProgress, Progress, User } = require('./models');
const { HttpError } = require('./lib/httpError');
const { requireAuth, requireAdmin } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const { connectMongo } = require('./mongo/db');
const { seedMongoCards } = require('./mongo/seed');
const mongoCardRoutes = require('./mongo/routes/cards');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins
}));
app.use(express.json());
app.use(express.static('public'));
app.use('/auth', authRoutes);
app.use('/mongo/cards', mongoCardRoutes);

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

const ALLOWED_LANGUAGES = ['en', 'fr', 'de', 'es', 'it'];
const ALLOWED_PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];
const ALLOWED_PROGRESS_STATUSES = ['new', 'learning', 'review', 'mastered'];
const ALLOWED_DIFFICULTIES = ['easy', 'medium', 'hard'];
const io = new Server(server, { cors: { origin: allowedOrigins } });

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
      return next(new Error('Требуется действительный токен'));
    }

    socket.data.user = jwt.verify(token, secret);
    next();
  } catch {
    next(new Error('Требуется действительный токен'));
  }
});

function catalogRoom(language) {
  return `catalog:${language}`;
}

async function emitPresenceCount(room) {
  const sockets = await io.in(room).fetchSockets();
  io.to(room).emit('presence:update', { count: sockets.length });
}

function notifyPresence(room, user, status) {
  io.to(room).emit('presence:changed', {
    user: { id: user.id, email: user.email },
    status
  });
}

function publishCardChange(action, card, previousLanguage) {
  const rooms = new Set([
    catalogRoom('all'),
    catalogRoom(card.language),
    ...(previousLanguage ? [catalogRoom(previousLanguage)] : [])
  ]);
  io.to([...rooms]).emit('cards:changed', { action, card });
}

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.data.user.email}`);

  socket.on('catalog:join', async (language, acknowledge) => {
    if (language !== 'all' && !ALLOWED_LANGUAGES.includes(language)) {
      if (typeof acknowledge === 'function') {
        acknowledge({ ok: false, error: 'Неизвестный язык каталога' });
      }
      return;
    }

    const previousLanguage = socket.data.catalogLanguage;
    if (previousLanguage === language) {
      if (typeof acknowledge === 'function') acknowledge({ ok: true });
      return;
    }

    if (previousLanguage) {
      const previousRoom = catalogRoom(previousLanguage);
      socket.leave(previousRoom);
      notifyPresence(previousRoom, socket.data.user, 'left');
      await emitPresenceCount(previousRoom);
    }

    const room = catalogRoom(language);
    socket.join(room);
    socket.data.catalogLanguage = language;
    notifyPresence(room, socket.data.user, 'joined');
    await emitPresenceCount(room);
    if (typeof acknowledge === 'function') acknowledge({ ok: true });
  });

  socket.on('disconnect', async () => {
    const language = socket.data.catalogLanguage;
    if (language) {
      const room = catalogRoom(language);
      notifyPresence(room, socket.data.user, 'left');
      await emitPresenceCount(room);
    }
    console.log(`User disconnected: ${socket.data.user.email}`);
  });
});

function parseId(value, entity = 'карточки') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `Некорректный идентификатор ${entity}`);
  }
  return id;
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function defaultProgress() {
  return {
    repetitions: 0,
    ease: 2.5,
    lastReviewed: null,
    status: 'new'
  };
}

function validateProgress(progress) {
  if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
    throw new HttpError(400, 'Поле progress должно быть объектом');
  }

  const result = {
    repetitions: Number(progress.repetitions ?? 0),
    ease: Number(progress.ease ?? 2.5),
    lastReviewed: progress.lastReviewed ?? null,
    status: progress.status ?? 'new'
  };

  if (!Number.isInteger(result.repetitions) || result.repetitions < 0) {
    throw new HttpError(400, 'Поле progress.repetitions должно быть целым числом >= 0');
  }

  if (!Number.isFinite(result.ease) || result.ease < 1.3) {
    throw new HttpError(400, 'Поле progress.ease должно быть числом >= 1.3');
  }

  if (result.lastReviewed !== null && typeof result.lastReviewed !== 'string') {
    throw new HttpError(400, 'Поле progress.lastReviewed должно быть строкой или null');
  }

  if (!ALLOWED_PROGRESS_STATUSES.includes(result.status)) {
    throw new HttpError(
      400,
      `Поле progress.status должно быть одним из: ${ALLOWED_PROGRESS_STATUSES.join(', ')}`
    );
  }

  return result;
}

function validateCardPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Тело запроса должно быть JSON-объектом');
  }

  const requiredFields = ['word', 'translation', 'language', 'partOfSpeech'];
  if (!partial) {
    const missing = requiredFields.filter((field) => body[field] === undefined || body[field] === null);
    if (missing.length > 0) {
      throw new HttpError(400, `Отсутствуют обязательные поля: ${missing.join(', ')}`);
    }
  }

  const payload = {};

  if (body.word !== undefined) {
    payload.word = normalizeText(body.word);
    if (typeof payload.word !== 'string' || payload.word.length === 0) {
      throw new HttpError(400, 'Поле word должно быть непустой строкой');
    }
  }

  if (body.translation !== undefined) {
    payload.translation = normalizeText(body.translation);
    if (typeof payload.translation !== 'string' || payload.translation.length === 0) {
      throw new HttpError(400, 'Поле translation должно быть непустой строкой');
    }
  }

  if (body.language !== undefined) {
    payload.language = normalizeText(body.language);
    if (!ALLOWED_LANGUAGES.includes(payload.language)) {
      throw new HttpError(400, `Поле language должно быть одним из: ${ALLOWED_LANGUAGES.join(', ')}`);
    }
  }

  if (body.partOfSpeech !== undefined) {
    payload.partOfSpeech = normalizeText(body.partOfSpeech);
    if (!ALLOWED_PARTS_OF_SPEECH.includes(payload.partOfSpeech)) {
      throw new HttpError(
        400,
        `Поле partOfSpeech должно быть одним из: ${ALLOWED_PARTS_OF_SPEECH.join(', ')}`
      );
    }
  }

  if (body.example !== undefined) {
    payload.example = body.example === null ? '' : normalizeText(body.example);
    if (typeof payload.example !== 'string') {
      throw new HttpError(400, 'Поле example должно быть строкой');
    }
  }

  if (body.conjugation !== undefined) {
    if (body.conjugation !== null && (typeof body.conjugation !== 'object' || Array.isArray(body.conjugation))) {
      throw new HttpError(400, 'Поле conjugation должно быть объектом или null');
    }
    payload.conjugation = body.conjugation;
  }

  if (body.difficulty !== undefined) {
    payload.difficulty = normalizeText(body.difficulty);
    if (!ALLOWED_DIFFICULTIES.includes(payload.difficulty)) {
      throw new HttpError(
        400,
        `Поле difficulty должно быть одним из: ${ALLOWED_DIFFICULTIES.join(', ')}`
      );
    }
  }

  if (body.deckId !== undefined) {
    if (body.deckId === null) {
      payload.deckId = null;
    } else {
      payload.deckId = parseId(body.deckId, 'колоды');
    }
  }

  if (body.progress !== undefined) {
    payload.progress = validateProgress(body.progress);
  }

  return payload;
}

async function assertDeckExists(deckId) {
  if (deckId === undefined || deckId === null) {
    return;
  }

  const deck = await Deck.findByPk(deckId);
  if (!deck) {
    throw new HttpError(400, `Колода с id=${deckId} не найдена`);
  }
}

async function upsertProgress(cardId, progress) {
  const values = progress ?? defaultProgress();
  const existing = await Progress.findOne({ where: { cardId } });

  if (existing) {
    await existing.update(values);
    return existing;
  }

  return Progress.create({ cardId, ...values });
}

function parsePagination(query) {
  const limit = query.limit === undefined ? undefined : Number(query.limit);
  const offset = query.offset === undefined ? undefined : Number(query.offset);

  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
    throw new HttpError(400, 'Параметр limit должен быть целым числом >= 1');
  }

  if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
    throw new HttpError(400, 'Параметр offset должен быть целым числом >= 0');
  }

  return { limit, offset };
}

app.get('/api', (req, res) => {
  res.json({
    project: 'WordCards API',
    description: 'REST API для приложения изучения иностранных слов',
    storage: 'PostgreSQL + Sequelize и MongoDB + Mongoose',
    endpoints: {
      'POST /auth/register': 'Регистрация',
      'POST /auth/login': 'Вход, выдача JWT',
      'GET /profile': 'Текущий пользователь (JWT)',
      'GET /users': 'Список пользователей (admin)',
      'GET /cards': 'Список карточек (PostgreSQL)',
      'GET /cards/:id': 'Одна карточка',
      'POST /cards': 'Создать карточку (admin)',
      'PUT /cards/:id': 'Полностью обновить карточку (admin)',
      'PATCH /cards/:id': 'Частично обновить карточку (admin)',
      'DELETE /cards/:id': 'Удалить карточку (admin)',
      'GET /progress/me': 'Личный прогресс текущего пользователя',
      'PUT /progress/me/:cardId': 'Отметить карточку выученной или снять отметку',
      'GET /decks': 'Список колод',
      'GET /decks/:id': 'Колода с карточками',
      'GET /mongo/cards': 'Карточки в MongoDB',
      'GET /mongo/cards/:id': 'Одна карточка MongoDB',
      'POST /mongo/cards': 'Создать карточку в MongoDB',
      'PUT /mongo/cards/:id': 'Полностью обновить карточку в MongoDB',
      'PATCH /mongo/cards/:id': 'Частично обновить карточку в MongoDB',
      'DELETE /mongo/cards/:id': 'Удалить карточку в MongoDB',
      'POST /mongo/cards/:id/notes': 'Добавить заметку во вложенный массив',
      'POST /mongo/cards/:id/tags': 'Добавить тег в массив',
      'PATCH /mongo/cards/:id/progress': 'Увеличить повторения во вложенном progress'
    }
  });
});

app.get('/profile', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      throw new HttpError(401, 'Пользователь не найден');
    }

    res.json({ user: user.toSafeJSON() });
  } catch (error) {
    next(error);
  }
});

app.get('/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const users = await User.findAll({ order: [['id', 'ASC']] });
    res.json({
      count: users.length,
      items: users.map((user) => user.toSafeJSON())
    });
  } catch (error) {
    next(error);
  }
});

app.get('/progress/me', requireAuth, async (req, res, next) => {
  try {
    const items = await LearningProgress.findAll({
      where: { userId: req.user.id, learned: true },
      attributes: ['cardId', 'learnedAt'],
      order: [['cardId', 'ASC']]
    });

    res.json({
      items: items.map((item) => ({
        cardId: item.cardId,
        learnedAt: item.learnedAt
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.put('/progress/me/:cardId', requireAuth, async (req, res, next) => {
  try {
    const cardId = parseId(req.params.cardId);
    if (!req.body || typeof req.body.learned !== 'boolean') {
      throw new HttpError(400, 'Поле learned должно быть логическим значением');
    }

    const card = await Card.findByPk(cardId);
    if (!card) {
      throw new HttpError(404, `Карточка с id=${cardId} не найдена`);
    }

    const learnedAt = req.body.learned ? new Date().toISOString().slice(0, 10) : null;
    await LearningProgress.upsert({
      userId: req.user.id,
      cardId,
      learned: req.body.learned,
      learnedAt
    });

    res.json({ cardId, learned: req.body.learned, learnedAt });
  } catch (error) {
    next(error);
  }
});

app.get('/decks', async (req, res, next) => {
  try {
    const decks = await Deck.findAll({
      include: [{ model: Card, as: 'cards' }],
      order: [['id', 'ASC']]
    });

    res.json({
      count: decks.length,
      items: decks
    });
  } catch (error) {
    next(error);
  }
});

app.get('/decks/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, 'колоды');
    const deck = await Deck.findByPk(id, {
      include: [{ model: Card, as: 'cards' }]
    });

    if (!deck) {
      throw new HttpError(404, `Колода с id=${id} не найдена`);
    }

    res.json(deck);
  } catch (error) {
    next(error);
  }
});

app.get('/cards', async (req, res, next) => {
  try {
    const { language, partOfSpeech, status, q, deckId, difficulty } = req.query;
    const { limit, offset } = parsePagination(req.query);
    const where = {};

    if (language) {
      where.language = language;
    }

    if (partOfSpeech) {
      where.partOfSpeech = partOfSpeech;
    }

    if (difficulty) {
      where.difficulty = difficulty;
    }

    if (deckId) {
      where.deckId = parseId(deckId, 'колоды');
    }

    if (q) {
      const query = `%${String(q)}%`;
      where[Op.or] = [
        { word: { [Op.iLike]: query } },
        { translation: { [Op.iLike]: query } }
      ];
    }

    const progressInclude = {
      model: Progress,
      as: 'progress'
    };

    if (status) {
      progressInclude.where = { status };
      progressInclude.required = true;
    }

    const result = await Card.findAndCountAll({
      where,
      include: [
        { model: Deck, as: 'deck' },
        progressInclude
      ],
      order: [['id', 'ASC']],
      limit,
      offset,
      distinct: true
    });

    res.json({
      count: result.count,
      items: result.rows.map((card) => card.toApi())
    });
  } catch (error) {
    next(error);
  }
});

app.get('/cards/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const card = await Card.findByIdWithRelations(id);

    if (!card) {
      throw new HttpError(404, `Карточка с id=${id} не найдена`);
    }

    res.json(card.toApi());
  } catch (error) {
    next(error);
  }
});

app.post('/cards', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const payload = validateCardPayload(req.body);
    await assertDeckExists(payload.deckId);

    const card = await Card.create({
      word: payload.word,
      translation: payload.translation,
      language: payload.language,
      partOfSpeech: payload.partOfSpeech,
      example: payload.example ?? '',
      conjugation: payload.conjugation ?? null,
      difficulty: payload.difficulty ?? 'medium',
      deckId: payload.deckId ?? null
    });

    await upsertProgress(card.id, payload.progress);
    const created = await Card.findByIdWithRelations(card.id);
    const responseCard = created.toApi();
    publishCardChange('created', responseCard);
    res.status(201).json(responseCard);
  } catch (error) {
    next(error);
  }
});

app.put('/cards/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const card = await Card.findByPk(id);

    if (!card) {
      throw new HttpError(404, `Карточка с id=${id} не найдена`);
    }

    const previousLanguage = card.language;
    const payload = validateCardPayload(req.body);
    await assertDeckExists(payload.deckId);

    await card.update({
      word: payload.word,
      translation: payload.translation,
      language: payload.language,
      partOfSpeech: payload.partOfSpeech,
      example: payload.example ?? '',
      conjugation: payload.conjugation ?? null,
      difficulty: payload.difficulty ?? 'medium',
      deckId: payload.deckId ?? null
    });

    await upsertProgress(id, payload.progress ?? defaultProgress());
    const updated = await Card.findByIdWithRelations(id);
    const responseCard = updated.toApi();
    publishCardChange('updated', responseCard, previousLanguage);
    res.json(responseCard);
  } catch (error) {
    next(error);
  }
});

app.patch('/cards/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const card = await Card.findByPk(id);

    if (!card) {
      throw new HttpError(404, `Карточка с id=${id} не найдена`);
    }

    const previousLanguage = card.language;
    const payload = validateCardPayload(req.body, { partial: true });
    const { progress, ...cardFields } = payload;

    if (Object.keys(cardFields).length === 0 && progress === undefined) {
      throw new HttpError(400, 'Нет полей для обновления');
    }

    await assertDeckExists(cardFields.deckId);

    if (Object.keys(cardFields).length > 0) {
      await card.update(cardFields);
    }

    if (progress) {
      await upsertProgress(id, progress);
    }

    const updated = await Card.findByIdWithRelations(id);
  const responseCard = updated.toApi();
  publishCardChange('updated', responseCard, previousLanguage);
  res.json(responseCard);
  } catch (error) {
    next(error);
  }
});

app.delete('/cards/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const card = await Card.findByIdWithRelations(id);

    if (!card) {
      throw new HttpError(404, `Карточка с id=${id} не найдена`);
    }

    const snapshot = card.toApi();
    await card.destroy();
    publishCardChange('deleted', snapshot);

    res.json({
      message: 'Карточка удалена',
      item: snapshot
    });
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Маршрут не найден',
    method: req.method,
    path: req.originalUrl
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors?.[0]?.path;
    const message = field === 'email'
      ? 'Пользователь с таким email уже существует'
      : 'Карточка с таким словом и языком уже существует';
    return res.status(409).json({ error: message });
  }

  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(400).json({
      error: err.message
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Некорректный идентификатор MongoDB' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'Карточка с таким словом и языком уже есть в MongoDB' });
  }

  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Внутренняя ошибка сервера'
  });
});

async function start() {
  await sequelize.authenticate();
  try {
    await connectMongo();
    await seedMongoCards();
  } catch (error) {
    console.error('MongoDB недоступна:', error.message);
    console.error('Запусти mongod (npm.cmd run mongo:start) или пропиши Atlas URI в MONGO_URI.');
  }
  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error('Не удалось подключиться к базе данных:', error.message);
  process.exit(1);
});
