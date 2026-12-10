const express = require('express');
const mongoose = require('mongoose');
const WordCard = require('../models/WordCard');
const { HttpError } = require('../../lib/httpError');

const router = express.Router();

router.use((req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(new HttpError(503, 'MongoDB не подключена. Запусти mongod или укажи Atlas URI в MONGO_URI.'));
  }
  next();
});

async function loadCard(id) {
  const raw = decodeURIComponent(String(id ?? '')).trim().replace(/^["']|["']$/g, '');
  if (!raw) {
    throw new HttpError(400, 'Некорректный идентификатор карточки MongoDB');
  }

  const card = /^[a-fA-F0-9]{24}$/.test(raw)
    ? await WordCard.findById(raw)
    : await WordCard.findOne({ word: raw });

  if (!card) {
    throw new HttpError(404, 'Карточка не найдена');
  }

  return card;
}

router.get('/', async (req, res, next) => {
  try {
    const { language, tag, q } = req.query;
    const filter = {};

    if (language) {
      filter.language = language;
    }
    if (tag) {
      filter.tags = tag;
    }
    if (q) {
      filter.$or = [
        { word: { $regex: q, $options: 'i' } },
        { translation: { $regex: q, $options: 'i' } }
      ];
    }

    const items = await WordCard.find(filter).sort({ createdAt: 1 });
    res.json({ count: items.length, items });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    res.json(await loadCard(req.params.id));
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const card = await WordCard.create(req.body);
    res.status(201).json(card);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const found = await loadCard(req.params.id);
    const card = await WordCard.findByIdAndUpdate(found._id, req.body, {
      new: true,
      runValidators: true
    });
    res.json(card);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const found = await loadCard(req.params.id);
    const card = await WordCard.findByIdAndUpdate(
      found._id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    res.json(card);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const found = await loadCard(req.params.id);
    const card = await WordCard.findByIdAndDelete(found._id);
    res.json({ message: 'Карточка удалена', item: card });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/notes', async (req, res, next) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      throw new HttpError(400, 'Поле text обязательно');
    }

    const card = await loadCard(req.params.id);
    const updated = await card.addNote(text);
    res.status(201).json(updated);
  } catch (error) {
    next(error);
  }
});

router.post('/:id/tags', async (req, res, next) => {
  try {
    const tag = typeof req.body?.tag === 'string' ? req.body.tag.trim() : '';
    if (!tag) {
      throw new HttpError(400, 'Поле tag обязательно');
    }

    const found = await loadCard(req.params.id);
    const card = await WordCard.findByIdAndUpdate(
      found._id,
      { $addToSet: { tags: tag } },
      { new: true }
    );
    res.json(card);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/progress', async (req, res, next) => {
  try {
    const found = await loadCard(req.params.id);
    const card = await WordCard.findByIdAndUpdate(
      found._id,
      {
        $inc: { 'progress.repetitions': 1 },
        $set: {
          'progress.lastReviewed': new Date(),
          'progress.status': 'learning'
        }
      },
      { new: true }
    );
    res.json(card);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
