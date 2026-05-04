const path = require("path");
const express = require("express");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const rateLimit = require("express-rate-limit");
const methodOverride = require("method-override");
const { Pool } = require("pg");
const env = require("./config/env");
const { installFlash } = require("./utils/flash");

const authRoutes = require("./routes/auth-routes");
const dashboardRoutes = require("./routes/dashboard-routes");
const campaignRoutes = require("./routes/campaign-routes");
const settingsRoutes = require("./routes/settings-routes");
const publicRoutes = require("./routes/public-routes");

function createApp() {
  const app = express();
  const pool = new Pool({ connectionString: env.databaseUrl });

  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));

  app.use("/public", express.static(path.join(__dirname, "..", "public")));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(methodOverride("_method"));

  app.use(session({
    store: new pgSession({
      pool,
      tableName: "session",
      createTableIfMissing: true,
    }),
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 8,
      sameSite: "lax",
      httpOnly: true,
    },
  }));

  app.use(installFlash);
  app.use((req, res, next) => {
    res.locals.requestPath = req.path;
    next();
  });

  app.use(rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
  }));

  app.get("/", (req, res) => {
    if (req.session.user) {
      return res.redirect("/dashboard");
    }

    return res.redirect("/login");
  });

  app.use(authRoutes);
  app.use(publicRoutes);
  app.use(dashboardRoutes);
  app.use(campaignRoutes);
  app.use(settingsRoutes);

  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) {
      return next(error);
    }

    return res.status(500).render("error", {
      title: "Something went wrong",
      error,
    });
  });

  return app;
}

module.exports = { createApp };
