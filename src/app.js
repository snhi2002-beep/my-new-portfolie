const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("node:path");

const indexRoutes = require("./routes/index.routes");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(helmet());
app.use(morgan("dev"));
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.use("/", indexRoutes);

app.use((req, res) => {
  res.status(404).send("404 - Page not found");
});

app.use((err, req, res, next) => {
  console.error(err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).send(
    process.env.NODE_ENV === "production"
      ? "Something went wrong."
      : err.message
  );
});

module.exports = app;
