const express = require("express");
const controller = require("../controllers/auth.controller");
const {
  loginLimiter,
  registerLimiter,
  recoveryLimiter,
} = require("../middleware/rate-limit");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/register", controller.registerPage);
router.post("/register", registerLimiter, controller.register);

router.get("/login", controller.loginPage);
router.post("/login", loginLimiter, controller.login);
router.post("/logout", requireAuth, controller.logout);

router.get("/verify-email", controller.verifyEmailPage);
router.post("/verify-email", recoveryLimiter, controller.verifyEmail);
router.post("/resend-verification", recoveryLimiter, controller.resendVerification);

router.get("/forgot-password", controller.forgotPasswordPage);
router.post("/forgot-password", recoveryLimiter, controller.forgotPassword);

router.get("/reset-password", controller.resetPasswordPage);
router.post("/reset-password", recoveryLimiter, controller.resetPassword);

module.exports = router;
