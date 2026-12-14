const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
app.use(express.json());
app.use(express.static("public"));

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false });
const secret = process.env.JWT_SECRET;
const adminName = process.env.ADMIN_USERNAME || "superredmi";

if (!secret) console.warn("Set JWT_SECRET in your hosting environment before production use.");

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  if (process.env.ADMIN_PASSWORD) {
    const exists = await pool.query("SELECT id FROM users WHERE username=$1", [adminName]);
    if (!exists.rowCount) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
      await pool.query("INSERT INTO users(username,password_hash,is_admin) VALUES($1,$2,TRUE)", [adminName, hash]);
    }
  }
}

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  try { req.user = jwt.verify(token, secret); next(); }
  catch { res.status(401).json({ error: "লগইন প্রয়োজন" }); }
}
function admin(req, res, next) {
  if (!req.user?.is_admin) return res.status(403).json({ error: "শুধু অ্যাডমিনের জন্য" });
  next();
}

app.get("/api/health", (_req, res) => res.json({ ok: true, mode: "free-to-play", cashFeatures: false }));

app.post("/api/register", async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username) || password.length < 8)
      return res.status(400).json({ error: "ইউজারনেম ৩-২৪ অক্ষর এবং পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে" });
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query("INSERT INTO users(username,password_hash) VALUES($1,$2) RETURNING id,username,points", [username, hash]);
    res.status(201).json(result.rows[0]);
  } catch { res.status(409).json({ error: "এই ইউজারনেম আগে থেকেই আছে" }); }
});

app.post("/api/login", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const result = await pool.query("SELECT * FROM users WHERE username=$1", [username]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password_hash)))
    return res.status(401).json({ error: "ইউজারনেম বা পাসওয়ার্ড সঠিক নয়" });
  const token = jwt.sign({ id: user.id, username: user.username, is_admin: user.is_admin }, secret, { expiresIn: "7d" });
  res.json({ token, user: { id: user.id, username: user.username, points: user.points, is_admin: user.is_admin } });
});

app.get("/api/me", auth, async (req, res) => {
  const r = await pool.query("SELECT id,username,points,is_admin FROM users WHERE id=$1", [req.user.id]);
  if (!r.rowCount) return res.status(404).json({ error: "অ্যাকাউন্ট পাওয়া যায়নি" });
  res.json(r.rows[0]);
});

app.post("/api/admin/points", auth, admin, async (req, res) => {
  const username = String(req.body.username || "").trim();
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 100000)
    return res.status(400).json({ error: "পয়েন্টের পরিমাণ সঠিক নয়" });
  const r = await pool.query("UPDATE users SET points=GREATEST(0,points+$1) WHERE username=$2 RETURNING id,username,points", [amount, username]);
  if (!r.rowCount) return res.status(404).json({ error: "ইউজার পাওয়া যায়নি" });
  res.json(r.rows[0]);
});

app.get("*", (_req, res) => res.sendFile(require("path").join(__dirname, "public", "index.html")));
const port = process.env.PORT || 3000;
init().then(() => app.listen(port, () => console.log(`Server running on ${port}`)))
  .catch(err => { console.error(err); process.exit(1); });
