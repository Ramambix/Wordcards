const jwt = require('jsonwebtoken');
const { HttpError } = require('../lib/httpError');

function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new HttpError(401, 'Нужен заголовок Authorization: Bearer <token>');
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new HttpError(401, 'Токен не передан');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new HttpError(500, 'JWT_SECRET не задан');
    }

    req.user = jwt.verify(token, secret);
    next();
  } catch (error) {
    if (error instanceof HttpError) {
      return next(error);
    }

    if (error.name === 'TokenExpiredError') {
      return next(new HttpError(401, 'Срок действия токена истёк'));
    }

    return next(new HttpError(401, 'Недействительный токен'));
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return next(new HttpError(401, 'Требуется аутентификация'));
  }

  if (req.user.role !== 'admin') {
    return next(new HttpError(403, 'Доступ только для администратора'));
  }

  next();
}

module.exports = { requireAuth, requireAdmin };
