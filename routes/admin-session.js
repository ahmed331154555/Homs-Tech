"use strict";

const {
  sanitizeStoredAdminPermissions,
} = require("../utils/admin-permissions");
const { checkAuthLoginRateLimit } = require("../utils/auth-login-rate-limit");
const { verifyPassword } = require("../utils/password");
const { verifyTotp } = require("../utils/totp");
const jwt = require("jsonwebtoken");

function registerAdminSessionRoutes(app, deps) {
  const { getSuperAdminUser, pool } = deps;

  // Admin login + permissions

  app.post("/api/login", async (req, res) => {
    try {
      const loginIp = String(req.ip || req.socket.remoteAddress || "").trim();
      if (!checkAuthLoginRateLimit("admin", loginIp)) {
        return res.status(429).json({
          error:
            "Te veel inlogpogingen. Wacht 15 minuten en probeer het opnieuw.",
        });
      }
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");

      // Per-account limit too, so a botnet spread over many IPs cannot guess one password.
      if (
        username &&
        !checkAuthLoginRateLimit("admin-user", username.toLowerCase())
      ) {
        return res.status(429).json({
          error:
            "Te veel inlogpogingen voor dit account. Wacht 15 minuten en probeer het opnieuw.",
        });
      }

      if (
        username === String(process.env.ADMIN_USERNAME || "") &&
        password === String(process.env.ADMIN_PASSWORD || "")
      ) {
        // Optional 2FA for the owner account: set ADMIN_TOTP_SECRET (base32) on Render.
        const totpSecret = String(process.env.ADMIN_TOTP_SECRET || "").trim();
        if (totpSecret) {
          const code = String(req.body?.code || "");
          if (!code) {
            return res.status(401).json({
              error: "Voer de 6-cijferige code uit je authenticator-app in.",
              needs_code: true,
            });
          }
          if (!verifyTotp(totpSecret, code)) {
            return res.status(401).json({
              error: "Onjuiste code. Probeer het opnieuw.",
              needs_code: true,
            });
          }
        }
        const user = getSuperAdminUser(username);
        const token = jwt.sign(user, process.env.JWT_SECRET, {
          expiresIn: "7d",
        });
        res.cookie("token", token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.json({ success: true, user });
      }

      const q = await pool.query(
        `SELECT id,username,password_hash,role,permissions,active
        FROM admin_users WHERE LOWER(username)=LOWER($1) LIMIT 1`,
        [username],
      );
      if (!q.rows.length || !q.rows[0].active)
        return res.status(401).json({ error: "Invalid username or password" });

      const a = q.rows[0];
      if (!(await verifyPassword(password, a.password_hash)))
        return res.status(401).json({ error: "Invalid username or password" });

      const user = {
        id: a.id,
        username: a.username,
        role: a.role || "admin",
        permissions: sanitizeStoredAdminPermissions(a.permissions),
      };
      const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({ success: true, user });
    } catch (e) {
      console.error("Admin login error:", e);
      res.status(500).json({ error: "Login mislukt" });
    }
  });

  app.get("/api/me", async (req, res) => {
    try {
      const token = req.cookies?.token;
      if (!token) {
        console.warn("Admin session check: token cookie missing");
        return res
          .status(401)
          .json({ authenticated: false, reason: "cookie_missing" });
      }
      let user;
      try {
        user = jwt.verify(token, process.env.JWT_SECRET);
      } catch (e) {
        console.warn(
          "Admin session check: token verification failed (" +
            String(e?.name || "Error") +
            ")",
        );
        return res
          .status(401)
          .json({ authenticated: false, reason: "token_invalid" });
      }
      if (user.username === String(process.env.ADMIN_USERNAME || "")) {
        return res.json({
          authenticated: true,
          ...getSuperAdminUser(user.username),
        });
      }
      const q = await pool.query(
        `SELECT id,username,role,permissions,active FROM admin_users WHERE id=$1 OR LOWER(username)=LOWER($2) LIMIT 1`,
        [user.id || 0, user.username || ""],
      );
      if (!q.rows.length || !q.rows[0].active) {
        console.warn("Admin session check: admin account missing or inactive");
        return res
          .status(401)
          .json({ authenticated: false, reason: "admin_inactive" });
      }
      const a = q.rows[0];
      const normalized = {
        id: a.id,
        username: a.username,
        role: a.role || "admin",
        permissions: sanitizeStoredAdminPermissions(a.permissions),
      };
      res.json({ authenticated: true, ...normalized });
    } catch (e) {
      console.error(
        "Admin session check failed:",
        String(e?.name || "Error"),
        String(e?.code || ""),
      );
      res
        .status(500)
        .json({ authenticated: false, reason: "session_check_error" });
    }
  });

  app.post("/api/logout", (req, res) => {
    res.clearCookie("token");
    res.json({ success: true });
  });
}

module.exports = { registerAdminSessionRoutes };
