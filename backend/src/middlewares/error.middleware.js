export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    data: null
  });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  if (status >= 500) console.error(err);
  const message = status === 500 ? 'Error interno del servidor' : err.message;
  res.status(status).json({
    success: false,
    message,
    data: null
  });
};
