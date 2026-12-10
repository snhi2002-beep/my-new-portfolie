const { randomBytes, timingSafeEqual } = require("node:crypto");

function safeCompare(left, right) {
  if (typeof left !== "string" || typeof right !== "string") {
    return false;
  }

  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

function csrfProtection(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString("base64url");
  }

  res.locals.csrfToken = req.session.csrfToken;

  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(req.method)) {
    return next();
  }

  const submittedToken = req.body && req.body._csrf
    ? req.body._csrf
    : req.get("x-csrf-token");

  if (!safeCompare(req.session.csrfToken, submittedToken)) {
    return res.status(403).render("errors/error", {
      title: "Request could not be verified",
      statusCode: 403,
      message: "This form has expired or could not be verified. Please go back, refresh the page, and try again.",
    });
  }

  return next();
}

module.exports = csrfProtection;
