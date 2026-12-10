const express = require("express");
const controller = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/password", requireAuth, controller.changePasswordPage);
router.post("/password", requireAuth, controller.changePassword);

module.exports = router;
