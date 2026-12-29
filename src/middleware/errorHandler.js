module.exports = (err, req, res, _next) => {
  console.error('[ERROR]', err);

  if (err.code === 'P2025') {
    return res.status(404).json({ success: false, error: 'Ресурс не найден' });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({ success: false, error: 'Конфликт: запись уже существует' });
  }

  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: err.message || 'Внутренняя ошибка сервера',
  });
};