const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { HttpError } = require('../lib/httpError');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function parseCredentials(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Тело запроса должно быть JSON-объектом');
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !EMAIL_RE.test(email)) {
    throw new HttpError(400, 'Укажите корректный email');
  }

  if (password.length < 6) {
    throw new HttpError(400, 'Пароль должен быть не короче 6 символов');
  }

  return { email, password };
}

router.post('/register', async (req, res, next) => {
  try {
    const { email, password } = parseCredentials(req.body);
    const existing = await User.findOne({ where: { email } });

    if (existing) {
      throw new HttpError(409, 'Пользователь с таким email уже существует');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      email,
      passwordHash,
      role: 'user'
    });

    res.status(201).json({
      user: user.toSafeJSON()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = parseCredentials(req.body);
    const user = await User.findOne({ where: { email } });

    if (!user) {
      throw new HttpError(401, 'Неверный email или пароль');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new HttpError(401, 'Неверный email или пароль');
    }

    res.json({
      token: createToken(user),
      expiresIn: '1h',
      user: user.toSafeJSON()
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
