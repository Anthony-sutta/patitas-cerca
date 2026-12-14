export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: 'Los datos enviados no son válidos',
      data: result.error.flatten()
    });
  }

  req.validated = result.data;
  return next();
};
