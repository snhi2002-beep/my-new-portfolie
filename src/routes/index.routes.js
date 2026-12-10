const express = require("express");
const { homePage, dashboardPage } = require("../controllers/page.controller");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/", homePage);
router.get("/dashboard", requireAuth, dashboardPage);

module.exports = router;
