function flashMiddleware(req, res, next) {
  const messages = Array.isArray(req.session.flash) ? req.session.flash : [];
  res.locals.flash = messages;
  delete req.session.flash;

  req.flash = (type, message) => {
    if (!req.session.flash) {
      req.session.flash = [];
    }

    req.session.flash.push({ type, message });
  };

  next();
}

module.exports = flashMiddleware;
