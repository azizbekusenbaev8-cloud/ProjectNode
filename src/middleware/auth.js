const { verifyAccess } = require('../utils/jwt');

module.exports = (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, error: 'Требуется авторизация' });
  }

  try {
    req.user = verifyAccess(token);
    next();
  } catch {
    return res.status(401).json({ success: false, error: 'Невалидный или истёкший токен' });
  }
};