const {
  registerSchema,
  loginSchema,
  emailOnlySchema,
  resetPasswordSchema,
  changePasswordSchema,
  tokenSchema,
} = require("../validators/auth.schemas");
const authService = require("../services/auth.service");
const { sendAuthEmail } = require("../services/email.service");
const { regenerateSession, destroySession } = require("../utils/session");
const env = require("../config/env");

function renderRegister(res, options = {}) {
  return res.status(options.status || 200).render("auth/register", {
    title: "Create your account",
    errors: options.errors || [],
    values: options.values || {},
  });
}

function renderLogin(res, options = {}) {
  return res.status(options.status || 200).render("auth/login", {
    title: "Sign in",
    errors: options.errors || [],
    email: options.email || "",
    showResend: options.showResend || false,
  });
}

async function sendVerificationEmail(user, token) {
  const link = new URL("/auth/verify-email", env.baseUrl);
  link.searchParams.set("token", token);

  await sendAuthEmail({
    to: user.email,
    subject: "Verify your email address",
    text: [
      "Hello " + user.displayName + ",",
      "",
      "Please verify your email address by opening this link:",
      link.toString(),
      "",
      "This link expires in 24 hours. If you did not create this account, you can ignore this email.",
    ].join("\n"),
  });
}

async function sendPasswordResetEmail(user, token) {
  const link = new URL("/auth/reset-password", env.baseUrl);
  link.searchParams.set("token", token);

  await sendAuthEmail({
    to: user.email,
    subject: "Reset your password",
    text: [
      "Hello " + user.displayName + ",",
      "",
      "A password reset was requested for your account. Continue using this link:",
      link.toString(),
      "",
      "This link expires in 30 minutes. If you did not request a reset, you can ignore this email.",
    ].join("\n"),
  });
}

async function registerPage(req, res) {
  if (req.user) {
    return res.redirect("/dashboard");
  }

  renderRegister(res);
}

async function register(req, res, next) {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return renderRegister(res, {
      status: 422,
      errors: parsed.error.issues.map((issue) => issue.message),
      values: {
        displayName: req.body.displayName || "",
        email: req.body.email || "",
      },
    });
  }

  try {
    const user = await authService.createUser(parsed.data);

    if (user) {
      try {
        const token = await authService.createEmailVerificationToken(user.id);
        await sendVerificationEmail(user, token);
      } catch (emailError) {
        console.error("Could not send verification email:", emailError);
      }
    }

    req.flash(
      "success",
      "If your account was created, a verification email will be sent. Check your inbox and spam folder."
    );
    return res.redirect("/auth/login");
  } catch (error) {
    return next(error);
  }
}

async function loginPage(req, res) {
  if (req.user) {
    return res.redirect("/dashboard");
  }

  renderLogin(res);
}

async function login(req, res, next) {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return renderLogin(res, {
      status: 422,
      errors: parsed.error.issues.map((issue) => issue.message),
      email: req.body.email || "",
    });
  }

  try {
    const result = await authService.authenticate(parsed.data.email, parsed.data.password);

    if (result.status === "unverified") {
      return renderLogin(res, {
        status: 403,
        errors: ["Please verify your email address before signing in."],
        email: parsed.data.email,
        showResend: true,
      });
    }

    if (result.status !== "authenticated") {
      return renderLogin(res, {
        status: 401,
        errors: ["The email address or password is incorrect."],
        email: parsed.data.email,
      });
    }

    await regenerateSession(req);
    req.session.userId = result.user.id;
    req.session.authenticatedAt = Date.now();
    req.flash("success", "Welcome back, " + result.user.displayName + ".");
    return res.redirect("/dashboard");
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    await destroySession(req);
    res.clearCookie(env.sessionCookieName, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: "lax",
      path: "/",
    });
    return res.redirect("/");
  } catch (error) {
    return next(error);
  }
}

async function verifyEmailPage(req, res) {
  const parsed = tokenSchema.safeParse(req.query.token);

  if (!parsed.success) {
    return res.status(400).render("errors/error", {
      title: "Verification link is invalid",
      statusCode: 400,
      message: "This verification link is invalid. You can request another verification email from the sign-in page.",
    });
  }

  const valid = await authService.isEmailVerificationTokenValid(parsed.data);

  if (!valid) {
    return res.status(400).render("errors/error", {
      title: "Verification link expired",
      statusCode: 400,
      message: "This verification link is invalid or has expired. You can request another verification email from the sign-in page.",
    });
  }

  return res.render("auth/verify-email", {
    title: "Verify your email",
    token: parsed.data,
  });
}

async function verifyEmail(req, res, next) {
  const parsed = tokenSchema.safeParse(req.body.token);

  if (!parsed.success) {
    req.flash("error", "That verification link is invalid or has expired.");
    return res.redirect("/auth/login");
  }

  try {
    const verified = await authService.verifyEmailToken(parsed.data);

    if (!verified) {
      req.flash("error", "That verification link is invalid or has expired.");
      return res.redirect("/auth/login");
    }

    req.flash("success", "Your email address is verified. You can now sign in.");
    return res.redirect("/auth/login");
  } catch (error) {
    return next(error);
  }
}

async function resendVerification(req, res, next) {
  const parsed = emailOnlySchema.safeParse(req.body);

  if (!parsed.success) {
    req.flash("success", "If the account needs verification, a new email will be sent.");
    return res.redirect("/auth/login");
  }

  try {
    const user = await authService.findUserByEmail(parsed.data.email);

    if (user && !user.emailVerifiedAt && !user.disabledAt) {
      try {
        const token = await authService.createEmailVerificationToken(user.id);
        await sendVerificationEmail(user, token);
      } catch (emailError) {
        console.error("Could not send verification email:", emailError);
      }
    }

    req.flash("success", "If the account needs verification, a new email will be sent.");
    return res.redirect("/auth/login");
  } catch (error) {
    return next(error);
  }
}

async function forgotPasswordPage(req, res) {
  res.render("auth/forgot-password", {
    title: "Forgot password",
    errors: [],
    email: "",
  });
}

async function forgotPassword(req, res, next) {
  const parsed = emailOnlySchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(422).render("auth/forgot-password", {
      title: "Forgot password",
      errors: parsed.error.issues.map((issue) => issue.message),
      email: req.body.email || "",
    });
  }

  try {
    const user = await authService.findUserByEmail(parsed.data.email);

    if (user && user.emailVerifiedAt && !user.disabledAt) {
      try {
        const token = await authService.createPasswordResetToken(user.id);
        await sendPasswordResetEmail(user, token);
      } catch (emailError) {
        console.error("Could not send password reset email:", emailError);
      }
    }

    req.flash(
      "success",
      "If an eligible account exists for that email address, password reset instructions will be sent."
    );
    return res.redirect("/auth/login");
  } catch (error) {
    return next(error);
  }
}

async function resetPasswordPage(req, res) {
  const parsed = tokenSchema.safeParse(req.query.token);

  if (!parsed.success || !(await authService.isPasswordResetTokenValid(parsed.data))) {
    return res.status(400).render("errors/error", {
      title: "Reset link expired",
      statusCode: 400,
      message: "This password reset link is invalid or has expired. Request a new password reset email to continue.",
    });
  }

  return res.render("auth/reset-password", {
    title: "Choose a new password",
    token: parsed.data,
    errors: [],
  });
}

async function resetPassword(req, res, next) {
  const parsed = resetPasswordSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(422).render("auth/reset-password", {
      title: "Choose a new password",
      token: req.body.token || "",
      errors: parsed.error.issues.map((issue) => issue.message),
    });
  }

  try {
    const updated = await authService.resetPassword(parsed.data.token, parsed.data.password);

    if (!updated) {
      return res.status(400).render("errors/error", {
        title: "Reset link expired",
        statusCode: 400,
        message: "This password reset link is invalid or has expired. Request a new one to continue.",
      });
    }

    req.flash("success", "Your password has been changed. Sign in with your new password.");
    return res.redirect("/auth/login");
  } catch (error) {
    return next(error);
  }
}

function changePasswordPage(req, res) {
  return res.render("account/change-password", {
    title: "Change password",
    errors: [],
  });
}

async function changePassword(req, res, next) {
  const parsed = changePasswordSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(422).render("account/change-password", {
      title: "Change password",
      errors: parsed.error.issues.map((issue) => issue.message),
    });
  }

  try {
    const updated = await authService.changePassword(
      req.user.id,
      parsed.data.currentPassword,
      parsed.data.password,
      req.sessionID
    );

    if (!updated) {
      return res.status(422).render("account/change-password", {
        title: "Change password",
        errors: ["Your current password is incorrect."],
      });
    }

    await regenerateSession(req);
    req.session.userId = req.user.id;
    req.session.authenticatedAt = Date.now();
    req.flash("success", "Your password has been changed. Other active sessions were signed out.");
    return res.redirect("/dashboard");
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  registerPage,
  register,
  loginPage,
  login,
  logout,
  verifyEmailPage,
  verifyEmail,
  resendVerification,
  forgotPasswordPage,
  forgotPassword,
  resetPasswordPage,
  resetPassword,
  changePasswordPage,
  changePassword,
};
