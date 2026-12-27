// tony juice 420 — Tony's Life v5.0 Official Render Server (PostgreSQL + Auth + Cloud Saves + MMO Sync)
// Deploy to Render (Node Web Service): Build: "npm install", Start: "node server.js"
// Environment variables on Render:
//   DATABASE_URL   = Render PostgreSQL Internal/External Database URL (auto-creates all SQL tables)
//   APP_URL        = https://tonys-life-realm.onrender.com (for password reset links)
//   RESEND_API_KEY = (optional) Resend API key for password reset emails
//   SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / MAIL_FROM = (optional) SMTP email config
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const ADMIN_EMAILS = new Set(["ninjaman787@hotmail.com"]);
function isAdminEmail(email) {
  return ADMIN_EMAILS.has(String(email || "").trim().toLowerCase());
}
const OWNER_COOWNER_NAMES = new Set(["tonyjuice", "tonyjuice420", "juice", "aubboom"]);
function isOwnerOrCoOwnerAccount(acc) {
  if (!acc) return false;
  if (isAdminEmail(acc.email)) return true;
  const norm = String(acc.username || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return OWNER_COOWNER_NAMES.has(norm);
}
function accountIsSupporter(acc) {
  return Boolean(acc && (acc.is_supporter || isOwnerOrCoOwnerAccount(acc)));
}
async function isAuthorizedAdminReq(req, parsedUrl) {
  const adminKey = process.env.ADMIN_KEY || "";
  const supplied = parsedUrl.searchParams.get("key") || getBearerToken(req);
  if (adminKey && supplied === adminKey) return true;
  if (supplied) {
    const acc = await DB.getSessionAccount(supplied);
    if (acc && isAdminEmail(acc.email)) return true;
  }
  return !adminKey;
}

const PORT = Number(process.env.PORT || 10000);
// Internal key of the single shared realm. Bare wss:// connections (no ?room=) join it automatically.
const DEFAULT_ROOM = "STAR1";
const CLIENT_HTML_PATH = path.join(__dirname, "tonys-life.html");
const LOCAL_DB_PATH = path.join(__dirname, "local-db.json");
const BAG_TTL_MS = 20 * 60 * 1000;
const MAX_BAGS_PER_ROOM = 60;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const BOOT_TIME = Date.now();

const text = (v, n) => String(v == null ? "" : v).replace(/[<>&"]/g, "").slice(0, n);
const fnv = (t) => [...String(t)].reduce((x, c) => Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

// --- PASSWORD HASHING (Node built-in crypto.scryptSync, zero native build deps) ---
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return salt + ":" + derived;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const storedBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch (_) { return false; }
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

// --- DATABASE LAYER (PostgreSQL via pg when DATABASE_URL is set, local JSON fallback otherwise) ---
let pgPool = null;
let dbMode = "local";
let localDb = { nextAccountId: 1, nextCharId: 1, accounts: [], sessions: {}, resets: {}, characters: [], world_state: {}, anticheat_logs: [], nextAcId: 1, market_listings: [], nextMarketId: 1 };

function loadLocalDb() {
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, "utf8"));
      if (parsed && typeof parsed === "object") { localDb = Object.assign(localDb, parsed); if (!Array.isArray(localDb.market_listings)) localDb.market_listings = []; if (!Number.isFinite(localDb.nextMarketId)) localDb.nextMarketId = (localDb.market_listings.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1); }
    }
  } catch (e) { console.warn("[DB] Local DB load warning:", e.message); }
}

function saveLocalDb() {
  if (dbMode !== "local") return;
  try { fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(localDb, null, 2), "utf8"); } catch (_) {}
}

async function initDb() {
  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl) {
    try {
      const { Pool } = require("pg");
      const isLocal = /localhost|127\.0\.0\.1/i.test(dbUrl);
      pgPool = new Pool({
        connectionString: dbUrl,
        ssl: isLocal ? false : { rejectUnauthorized: false }
      });
      await pgPool.query(`
        CREATE TABLE IF NOT EXISTS accounts (
          id SERIAL PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          last_login TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS password_resets (
          token TEXT PRIMARY KEY,
          account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          used BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS characters (
          id SERIAL PRIMARY KEY,
          account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          char_name TEXT NOT NULL,
          data JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ DEFAULT NOW(),
          created_at TIMESTAMPTZ DEFAULT NOW(),
          UNIQUE(account_id, char_name)
        );
        CREATE TABLE IF NOT EXISTS world_state (
          key TEXT PRIMARY KEY,
          data JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS anticheat_logs (
          id SERIAL PRIMARY KEY,
          account_id INTEGER,
          player_name TEXT,
          reason TEXT NOT NULL,
          severity TEXT NOT NULL DEFAULT 'low',
          details JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_supporter BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE characters ADD COLUMN IF NOT EXISTS slot INTEGER;
        ALTER TABLE characters ADD COLUMN IF NOT EXISTS last_played_at TIMESTAMPTZ DEFAULT NOW();
        CREATE TABLE IF NOT EXISTS market_listings (
          id SERIAL PRIMARY KEY,
          seller_account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          seller_name TEXT NOT NULL,
          item_id TEXT NOT NULL,
          item_name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'misc',
          item_data JSONB NOT NULL DEFAULT '{}'::jsonb,
          qty INTEGER NOT NULL CHECK (qty > 0),
          price_gold INTEGER NOT NULL CHECK (price_gold > 0),
          status TEXT NOT NULL DEFAULT 'active',
          buyer_account_id INTEGER,
          buyer_name TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          sold_at TIMESTAMPTZ,
          claimed_at TIMESTAMPTZ
        );
        CREATE INDEX IF NOT EXISTS idx_market_status_created ON market_listings(status, created_at DESC);
      `);
      dbMode = "postgres";
      console.log("[DB] PostgreSQL connected and SQL schema verified.");
      return;
    } catch (e) {
      console.error("[DB] PostgreSQL init failed, falling back to local store:", e.message);
      pgPool = null;
    }
  }
  dbMode = "local";
  loadLocalDb();
  console.log("[DB] Running in local file-backed mode (set DATABASE_URL on Render for PostgreSQL).");
}

const MAX_CHARS_PER_ACCOUNT = 3;
const RESERVED_OWNER_KEYS = new Set(["tonyjuice", "tonyjuice420", "juice", "aubboom"]);
const RESERVED_STAFF_RE = /^(admin|administrator|moderator|mod|gm|staff|support)$/i;
const OWNER_ADMIN_EMAILS = new Set(["ninjaman787@hotmail.com"]);

function isOwnerAccount(acc) {
  if (!acc) return false;
  const em = String(acc.email || "").trim().toLowerCase();
  if (OWNER_ADMIN_EMAILS.has(em)) return true;
  const uk = String(acc.username || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return uk === "tonyjuice420" || uk === "tonyjuice" || uk === "aubboom";
}

function validateCharacterName(raw, acc) {
  const clean = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, 16);
  if (!clean || clean.length < 2) return { ok: false, error: "Character name must be at least 2 characters." };
  if (!/^[A-Za-z][A-Za-z0-9 '\-]*$/.test(clean)) {
    return { ok: false, error: "Use letters, numbers, spaces, apostrophes, or hyphens, starting with a letter." };
  }
  if (RESERVED_STAFF_RE.test(clean) && !isOwnerAccount(acc)) {
    return { ok: false, error: "That name is reserved for staff. Please choose another." };
  }
  const compact = clean.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (RESERVED_OWNER_KEYS.has(compact) && !isOwnerAccount(acc)) {
    return { ok: false, error: "That name is reserved for the Owner/Co-Owner. Please choose another." };
  }
  return { ok: true, name: clean };
}

function formatCharRow(row) {
  const d = (row && row.data && typeof row.data === "object") ? row.data : {};
  return {
    id: row.id,
    account_id: row.account_id,
    char_name: row.char_name,
    slot: Number(row.slot) || 1,
    level: Number(d.level) || 1,
    gold: Number(d.gold) || 0,
    zone: String(d.zone || d.town || "Eden"),
    appearance: d.appearance || null,
    crest: d.crest || null,
    data: d,
    created_at: row.created_at || row.updated_at || null,
    updated_at: row.updated_at || null,
    last_played_at: row.last_played_at || row.updated_at || row.created_at || null
  };
}

// DB helper methods (unified for postgres & local)
const DB = {
  async findAccountByEmail(email) {
    const e = String(email || "").trim().toLowerCase();
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT * FROM accounts WHERE LOWER(email) = $1 LIMIT 1", [e]);
      return r.rows[0] || null;
    }
    return localDb.accounts.find(a => a.email === e) || null;
  },
  async findAccountByUsername(username) {
    const u = String(username || "").trim().toLowerCase();
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT * FROM accounts WHERE LOWER(username) = $1 LIMIT 1", [u]);
      return r.rows[0] || null;
    }
    return localDb.accounts.find(a => a.username.toLowerCase() === u) || null;
  },
  async findAccountById(id) {
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT * FROM accounts WHERE id = $1 LIMIT 1", [id]);
      return r.rows[0] || null;
    }
    return localDb.accounts.find(a => a.id === id) || null;
  },
  async createAccount(email, username, passwordHash) {
    const e = String(email).trim().toLowerCase();
    const u = String(username).trim();
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "INSERT INTO accounts (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id, email, username, created_at",
        [e, u, passwordHash]
      );
      return r.rows[0];
    }
    const acc = { id: localDb.nextAccountId++, email: e, username: u, password_hash: passwordHash, created_at: new Date().toISOString(), last_login: new Date().toISOString() };
    localDb.accounts.push(acc);
    saveLocalDb();
    return { id: acc.id, email: acc.email, username: acc.username, created_at: acc.created_at };
  },
  async touchLogin(accountId) {
    if (dbMode === "postgres") {
      await pgPool.query("UPDATE accounts SET last_login = NOW() WHERE id = $1", [accountId]);
      return;
    }
    const a = localDb.accounts.find(x => x.id === accountId);
    if (a) { a.last_login = new Date().toISOString(); saveLocalDb(); }
  },
  async updatePassword(accountId, passwordHash) {
    if (dbMode === "postgres") {
      await pgPool.query("UPDATE accounts SET password_hash = $1 WHERE id = $2", [passwordHash, accountId]);
      return;
    }
    const a = localDb.accounts.find(x => x.id === accountId);
    if (a) { a.password_hash = passwordHash; saveLocalDb(); }
  },
  async createSession(accountId) {
    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    if (dbMode === "postgres") {
      await pgPool.query("INSERT INTO sessions (token, account_id, expires_at) VALUES ($1, $2, $3)", [token, accountId, expiresAt]);
      return token;
    }
    localDb.sessions[token] = { token, account_id: accountId, expires_at: expiresAt, created_at: new Date().toISOString() };
    saveLocalDb();
    return token;
  },
  async getSessionAccount(token) {
    if (!token) return null;
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "SELECT a.id, a.email, a.username, COALESCE(a.is_supporter, FALSE) AS is_supporter FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = $1 AND s.expires_at > NOW() LIMIT 1",
        [token]
      );
      return r.rows[0] || null;
    }
    const s = localDb.sessions[token];
    if (!s || Date.parse(s.expires_at) <= Date.now()) return null;
    const a = localDb.accounts.find(x => x.id === s.account_id);
    return a ? { id: a.id, email: a.email, username: a.username, is_supporter: accountIsSupporter(a) } : null;
  },
  async deleteSession(token) {
    if (!token) return;
    if (dbMode === "postgres") {
      await pgPool.query("DELETE FROM sessions WHERE token = $1", [token]);
      return;
    }
    delete localDb.sessions[token];
    saveLocalDb();
  },
  async createResetToken(accountId) {
    const token = randomToken(24);
    const expiresAt = new Date(Date.now() + RESET_TTL_MS).toISOString();
    if (dbMode === "postgres") {
      await pgPool.query("INSERT INTO password_resets (token, account_id, expires_at, used) VALUES ($1, $2, $3, FALSE)", [token, accountId, expiresAt]);
      return token;
    }
    localDb.resets[token] = { token, account_id: accountId, expires_at: expiresAt, used: false, created_at: new Date().toISOString() };
    saveLocalDb();
    return token;
  },
  async consumeResetToken(token) {
    if (!token) return null;
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "UPDATE password_resets SET used = TRUE WHERE token = $1 AND used = FALSE AND expires_at > NOW() RETURNING account_id",
        [token]
      );
      return r.rows[0] ? r.rows[0].account_id : null;
    }
    const rec = localDb.resets[token];
    if (!rec || rec.used || Date.parse(rec.expires_at) <= Date.now()) return null;
    rec.used = true;
    saveLocalDb();
    return rec.account_id;
  },
  async listCharacters(accountId) {
    let rows;
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "SELECT id, account_id, char_name, slot, data, created_at, updated_at, COALESCE(last_played_at, updated_at, created_at) AS last_played_at FROM characters WHERE account_id = $1 ORDER BY COALESCE(last_played_at, updated_at, created_at) DESC, id ASC",
        [accountId]
      );
      rows = r.rows;
    } else {
      rows = localDb.characters
        .filter(c => c.account_id === accountId)
        .sort((a, b) => Date.parse(b.last_played_at || b.updated_at || b.created_at || 0) - Date.parse(a.last_played_at || a.updated_at || a.created_at || 0));
    }
    // Auto-assign stable slots 1..3 for any legacy rows missing a slot number
    const usedSlots = new Set(rows.map(r => Number(r.slot)).filter(s => s >= 1 && s <= MAX_CHARS_PER_ACCOUNT));
    for (const r of rows) {
      if (!r.slot || r.slot < 1 || r.slot > MAX_CHARS_PER_ACCOUNT) {
        let next = 1;
        while (usedSlots.has(next) && next <= MAX_CHARS_PER_ACCOUNT) next++;
        r.slot = next;
        usedSlots.add(next);
        if (dbMode === "postgres") {
          pgPool.query("UPDATE characters SET slot = $1 WHERE id = $2", [r.slot, r.id]).catch(() => {});
        } else {
          saveLocalDb();
        }
      }
    }
    return rows.map(formatCharRow);
  },
  async getCharacterById(accountId, charId) {
    const idNum = Number(charId);
    if (!Number.isInteger(idNum) || idNum <= 0) return null;
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "SELECT id, account_id, char_name, slot, data, created_at, updated_at, COALESCE(last_played_at, updated_at, created_at) AS last_played_at FROM characters WHERE id = $1 AND account_id = $2 LIMIT 1",
        [idNum, accountId]
      );
      return r.rows[0] ? formatCharRow(r.rows[0]) : null;
    }
    const c = localDb.characters.find(x => x.id === idNum && x.account_id === accountId);
    return c ? formatCharRow(c) : null;
  },
  async createCharacter(accountId, charName, data) {
    const cleanName = text(charName, 16) || "Wanderer";
    const existing = await this.listCharacters(accountId);
    if (existing.length >= MAX_CHARS_PER_ACCOUNT) {
      const err = new Error("Maximum of " + MAX_CHARS_PER_ACCOUNT + " characters per account reached. Delete a character to free a slot.");
      err.statusCode = 409;
      throw err;
    }
    if (existing.some(c => String(c.char_name || "").toLowerCase() === cleanName.toLowerCase())) {
      const err = new Error("You already have a character named " + cleanName + ".");
      err.statusCode = 409;
      throw err;
    }
    const usedSlots = new Set(existing.map(c => Number(c.slot)));
    let slot = 1;
    while (usedSlots.has(slot) && slot <= MAX_CHARS_PER_ACCOUNT) slot++;
    const now = new Date().toISOString();
    const payload = Object.assign({ name: cleanName, level: 1, gold: 0, zone: "Eden", createdAt: now, savedAt: now }, data || {});
    payload.name = cleanName;
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `INSERT INTO characters (account_id, char_name, slot, data, created_at, updated_at, last_played_at)
         VALUES ($1, $2, $3, $4::jsonb, NOW(), NOW(), NOW())
         RETURNING id, account_id, char_name, slot, data, created_at, updated_at, last_played_at`,
        [accountId, cleanName, slot, JSON.stringify(payload)]
      );
      return formatCharRow(r.rows[0]);
    }
    const rec = { id: localDb.nextCharId++, account_id: accountId, char_name: cleanName, slot, data: payload, created_at: now, updated_at: now, last_played_at: now };
    localDb.characters.push(rec);
    saveLocalDb();
    return formatCharRow(rec);
  },
  async saveCharacterById(accountId, charId, data) {
    const idNum = Number(charId);
    if (!Number.isInteger(idNum) || idNum <= 0) return null;
    const now = new Date().toISOString();
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `UPDATE characters SET data = $1::jsonb, updated_at = NOW(), last_played_at = NOW()
         WHERE id = $2 AND account_id = $3
         RETURNING id, account_id, char_name, slot, data, created_at, updated_at, last_played_at`,
        [JSON.stringify(data || {}), idNum, accountId]
      );
      return r.rows[0] ? formatCharRow(r.rows[0]) : null;
    }
    const c = localDb.characters.find(x => x.id === idNum && x.account_id === accountId);
    if (!c) return null;
    c.data = data || {};
    c.updated_at = now;
    c.last_played_at = now;
    saveLocalDb();
    return formatCharRow(c);
  },
  async deleteCharacterById(accountId, charId) {
    const idNum = Number(charId);
    if (!Number.isInteger(idNum) || idNum <= 0) return false;
    if (dbMode === "postgres") {
      const r = await pgPool.query("DELETE FROM characters WHERE id = $1 AND account_id = $2 RETURNING id", [idNum, accountId]);
      return r.rowCount > 0;
    }
    const idx = localDb.characters.findIndex(x => x.id === idNum && x.account_id === accountId);
    if (idx < 0) return false;
    localDb.characters.splice(idx, 1);
    saveLocalDb();
    return true;
  },
  async saveCharacter(accountId, charName, data) {
    const cleanName = text(charName, 32) || "Wanderer";
    const now = new Date().toISOString();
    if (dbMode === "postgres") {
      const existing = await pgPool.query("SELECT id FROM characters WHERE account_id = $1 AND LOWER(char_name) = LOWER($2) LIMIT 1", [accountId, cleanName]);
      if (existing.rows[0]) {
        await pgPool.query("UPDATE characters SET data = $1::jsonb, updated_at = NOW(), last_played_at = NOW() WHERE id = $2", [JSON.stringify(data || {}), existing.rows[0].id]);
        return now;
      }
      const list = await this.listCharacters(accountId);
      if (list.length >= MAX_CHARS_PER_ACCOUNT) {
        const err = new Error("Maximum of " + MAX_CHARS_PER_ACCOUNT + " characters per account reached.");
        err.statusCode = 409;
        throw err;
      }
      const usedSlots = new Set(list.map(c => Number(c.slot)));
      let slot = 1;
      while (usedSlots.has(slot) && slot <= MAX_CHARS_PER_ACCOUNT) slot++;
      await pgPool.query(
        `INSERT INTO characters (account_id, char_name, slot, data, updated_at, last_played_at)
         VALUES ($1, $2, $3, $4::jsonb, NOW(), NOW())
         ON CONFLICT (account_id, char_name) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW(), last_played_at = NOW()`,
        [accountId, cleanName, slot, JSON.stringify(data || {})]
      );
      return now;
    }
    let c = localDb.characters.find(x => x.account_id === accountId && String(x.char_name || "").toLowerCase() === cleanName.toLowerCase());
    if (c) { c.data = data || {}; c.updated_at = now; c.last_played_at = now; }
    else {
      const list = await this.listCharacters(accountId);
      if (list.length >= MAX_CHARS_PER_ACCOUNT) {
        const err = new Error("Maximum of " + MAX_CHARS_PER_ACCOUNT + " characters per account reached.");
        err.statusCode = 409;
        throw err;
      }
      const usedSlots = new Set(list.map(x => Number(x.slot)));
      let slot = 1;
      while (usedSlots.has(slot) && slot <= MAX_CHARS_PER_ACCOUNT) slot++;
      localDb.characters.push({ id: localDb.nextCharId++, account_id: accountId, char_name: cleanName, slot, data: data || {}, created_at: now, updated_at: now, last_played_at: now });
    }
    saveLocalDb();
    return now;
  },
  async getCharacter(accountId, charName) {
    const cleanName = text(charName, 32) || "Wanderer";
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT id, char_name, slot, data, updated_at, last_played_at FROM characters WHERE account_id = $1 AND LOWER(char_name) = LOWER($2) LIMIT 1", [accountId, cleanName]);
      return r.rows[0] || null;
    }
    return localDb.characters.find(x => x.account_id === accountId && String(x.char_name || "").toLowerCase() === cleanName.toLowerCase()) || null;
  },
  async logAnticheat(entry) {
    const e = {
      account_id: entry.accountId == null ? null : entry.accountId,
      player_name: entry.playerName || null,
      reason: String(entry.reason || "unknown").slice(0, 120),
      severity: entry.severity || "low",
      details: entry.details || {},
      created_at: new Date().toISOString()
    };
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        "INSERT INTO anticheat_logs (account_id, player_name, reason, severity, details) VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id, created_at",
        [e.account_id, e.player_name, e.reason, e.severity, JSON.stringify(e.details)]
      );
      return Object.assign({ id: r.rows[0].id }, e, { created_at: r.rows[0].created_at });
    }
    const row = Object.assign({ id: localDb.nextAcId++ }, e);
    localDb.anticheat_logs = localDb.anticheat_logs || [];
    localDb.anticheat_logs.push(row);
    if (localDb.anticheat_logs.length > 2000) localDb.anticheat_logs.splice(0, localDb.anticheat_logs.length - 2000);
    saveLocalDb();
    return row;
  },
  async listAnticheat(limit) {
    const lim = Math.max(1, Math.min(500, Number(limit) || 100));
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT id, account_id, player_name, reason, severity, details, created_at FROM anticheat_logs ORDER BY id DESC LIMIT $1", [lim]);
      return r.rows;
    }
    return (localDb.anticheat_logs || []).slice(-lim).reverse();
  },
  async getWorldState(key) {
    if (dbMode === "postgres") {
      const r = await pgPool.query("SELECT data FROM world_state WHERE key = $1 LIMIT 1", [key]);
      return r.rows[0] ? r.rows[0].data : null;
    }
    return localDb.world_state[key] || null;
  },
  async setWorldState(key, data) {
    if (dbMode === "postgres") {
      await pgPool.query(
        `INSERT INTO world_state (key, data, updated_at) VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [key, JSON.stringify(data || {})]
      );
      return;
    }
    localDb.world_state[key] = data || {};
    saveLocalDb();
  },
  async setSupporter(identifier, flag) {
    const val = !!flag;
    if (dbMode === "postgres") {
      let r;
      if (typeof identifier === "number" && Number.isFinite(identifier)) {
        r = await pgPool.query("UPDATE accounts SET is_supporter = $1 WHERE id = $2 RETURNING id, email, username, is_supporter", [val, identifier]);
      } else {
        const s = String(identifier || "").trim().toLowerCase();
        r = await pgPool.query("UPDATE accounts SET is_supporter = $1 WHERE LOWER(email) = $2 OR LOWER(username) = $2 RETURNING id, email, username, is_supporter", [val, s]);
      }
      return r.rows[0] || null;
    }
    const a = (typeof identifier === "number" && Number.isFinite(identifier))
      ? localDb.accounts.find(x => x.id === identifier)
      : localDb.accounts.find(x => x.email === String(identifier || "").trim().toLowerCase() || x.username.toLowerCase() === String(identifier || "").trim().toLowerCase());
    if (!a) return null;
    a.is_supporter = val;
    saveLocalDb();
    return { id: a.id, email: a.email, username: a.username, is_supporter: accountIsSupporter(a) };
  },
  async listMarketListings({ q = "", category = "", limit = 100 } = {}) {
    const lim = Math.min(200, Math.max(1, Number(limit) || 100));
    const qClean = String(q || "").trim().toLowerCase();
    const catClean = String(category || "").trim().toLowerCase();
    if (dbMode === "postgres") {
      const conds = ["status = 'active'"];
      const vals = [];
      if (qClean) {
        vals.push("%" + qClean + "%");
        conds.push("(LOWER(item_name) LIKE $" + vals.length + " OR LOWER(item_id) LIKE $" + vals.length + " OR LOWER(seller_name) LIKE $" + vals.length + ")");
      }
      if (catClean && catClean !== "all") {
        vals.push(catClean);
        conds.push("LOWER(category) = $" + vals.length);
      }
      vals.push(lim);
      const sql = "SELECT id, seller_account_id, seller_name, item_id, item_name, category, item_data, qty, price_gold, status, created_at FROM market_listings WHERE " + conds.join(" AND ") + " ORDER BY created_at DESC, id DESC LIMIT $" + vals.length;
      const r = await pgPool.query(sql, vals);
      return r.rows;
    }
    return (localDb.market_listings || [])
      .filter(r => r.status === "active")
      .filter(r => !catClean || catClean === "all" || String(r.category || "misc").toLowerCase() === catClean)
      .filter(r => !qClean || String(r.item_name || "").toLowerCase().includes(qClean) || String(r.item_id || "").toLowerCase().includes(qClean) || String(r.seller_name || "").toLowerCase().includes(qClean))
      .sort((a, b) => (Date.parse(b.created_at) - Date.parse(a.created_at)) || (b.id - a.id))
      .slice(0, lim);
  },
  async createMarketListing({ sellerAccountId, sellerName, itemId, itemName, category, itemData, qty, priceGold }) {
    const now = new Date().toISOString();
    const cleanData = (itemData && typeof itemData === "object") ? itemData : {};
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `INSERT INTO market_listings (seller_account_id, seller_name, item_id, item_name, category, item_data, qty, price_gold, status)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, 'active')
         RETURNING id, seller_account_id, seller_name, item_id, item_name, category, item_data, qty, price_gold, status, created_at`,
        [sellerAccountId, sellerName, itemId, itemName, category || "misc", JSON.stringify(cleanData), qty, priceGold]
      );
      return r.rows[0];
    }
    const rec = {
      id: localDb.nextMarketId++,
      seller_account_id: sellerAccountId,
      seller_name: sellerName,
      item_id: itemId,
      item_name: itemName,
      category: category || "misc",
      item_data: cleanData,
      qty,
      price_gold: priceGold,
      status: "active",
      buyer_account_id: null,
      buyer_name: null,
      created_at: now,
      sold_at: null,
      claimed_at: null
    };
    localDb.market_listings.push(rec);
    saveLocalDb();
    return rec;
  },
  async buyMarketListing({ listingId, buyerAccountId, buyerName }) {
    const id = Number(listingId);
    if (!Number.isInteger(id) || id <= 0) return { ok: false, status: 400, error: "Invalid listing ID." };
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `UPDATE market_listings
         SET status = 'sold', buyer_account_id = $2, buyer_name = $3, sold_at = NOW()
         WHERE id = $1 AND status = 'active' AND seller_account_id <> $2
         RETURNING id, seller_account_id, seller_name, item_id, item_name, category, item_data, qty, price_gold, status, buyer_account_id, buyer_name, sold_at`,
        [id, buyerAccountId, buyerName]
      );
      if (r.rows[0]) return { ok: true, listing: r.rows[0] };
      const chk = await pgPool.query("SELECT id, seller_account_id, status FROM market_listings WHERE id = $1 LIMIT 1", [id]);
      if (!chk.rows[0]) return { ok: false, status: 404, error: "Listing not found." };
      if (chk.rows[0].seller_account_id === buyerAccountId) return { ok: false, status: 400, error: "You cannot buy your own listing." };
      return { ok: false, status: 409, error: "That listing was already sold or cancelled." };
    }
    const rec = (localDb.market_listings || []).find(x => x.id === id);
    if (!rec) return { ok: false, status: 404, error: "Listing not found." };
    if (rec.seller_account_id === buyerAccountId) return { ok: false, status: 400, error: "You cannot buy your own listing." };
    if (rec.status !== "active") return { ok: false, status: 409, error: "That listing was already sold or cancelled." };
    rec.status = "sold";
    rec.buyer_account_id = buyerAccountId;
    rec.buyer_name = buyerName;
    rec.sold_at = new Date().toISOString();
    saveLocalDb();
    return { ok: true, listing: rec };
  },
  async cancelMarketListing({ listingId, sellerAccountId }) {
    const id = Number(listingId);
    if (!Number.isInteger(id) || id <= 0) return { ok: false, status: 400, error: "Invalid listing ID." };
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `UPDATE market_listings
         SET status = 'cancelled'
         WHERE id = $1 AND seller_account_id = $2 AND status = 'active'
         RETURNING id, item_id, item_name, item_data, qty, price_gold, status`,
        [id, sellerAccountId]
      );
      if (r.rows[0]) return { ok: true, listing: r.rows[0] };
      const chk = await pgPool.query("SELECT id, seller_account_id, status FROM market_listings WHERE id = $1 LIMIT 1", [id]);
      if (!chk.rows[0]) return { ok: false, status: 404, error: "Listing not found." };
      if (chk.rows[0].seller_account_id !== sellerAccountId) return { ok: false, status: 403, error: "You can only cancel your own listings." };
      return { ok: false, status: 409, error: "Listing is no longer active." };
    }
    const rec = (localDb.market_listings || []).find(x => x.id === id);
    if (!rec) return { ok: false, status: 404, error: "Listing not found." };
    if (rec.seller_account_id !== sellerAccountId) return { ok: false, status: 403, error: "You can only cancel your own listings." };
    if (rec.status !== "active") return { ok: false, status: 409, error: "Listing is no longer active." };
    rec.status = "cancelled";
    saveLocalDb();
    return { ok: true, listing: rec };
  },
  async listMyMarketListings(sellerAccountId) {
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `SELECT id, seller_account_id, seller_name, item_id, item_name, category, item_data, qty, price_gold, status, buyer_name, created_at, sold_at, claimed_at
         FROM market_listings
         WHERE seller_account_id = $1 AND status IN ('active', 'sold', 'claimed')
         ORDER BY CASE status WHEN 'sold' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, created_at DESC
         LIMIT 100`,
        [sellerAccountId]
      );
      const rows = r.rows;
      const claimableGold = rows.filter(x => x.status === "sold").reduce((s, x) => s + Number(x.price_gold || 0), 0);
      return { listings: rows, claimableGold };
    }
    const order = { sold: 0, active: 1, claimed: 2 };
    const rows = (localDb.market_listings || [])
      .filter(x => x.seller_account_id === sellerAccountId && (x.status === "active" || x.status === "sold" || x.status === "claimed"))
      .sort((a, b) => (order[a.status] - order[b.status]) || (Date.parse(b.created_at) - Date.parse(a.created_at)))
      .slice(0, 100);
    const claimableGold = rows.filter(x => x.status === "sold").reduce((s, x) => s + Number(x.price_gold || 0), 0);
    return { listings: rows, claimableGold };
  },
  async claimMarketProceeds(sellerAccountId) {
    if (dbMode === "postgres") {
      const r = await pgPool.query(
        `UPDATE market_listings
         SET status = 'claimed', claimed_at = NOW()
         WHERE seller_account_id = $1 AND status = 'sold'
         RETURNING id, item_name, qty, price_gold`,
        [sellerAccountId]
      );
      const claimedGold = r.rows.reduce((s, x) => s + Number(x.price_gold || 0), 0);
      return { claimedGold, count: r.rows.length, items: r.rows };
    }
    const now = new Date().toISOString();
    const sold = (localDb.market_listings || []).filter(x => x.seller_account_id === sellerAccountId && x.status === "sold");
    let claimedGold = 0;
    for (const x of sold) { x.status = "claimed"; x.claimed_at = now; claimedGold += Number(x.price_gold || 0); }
    if (sold.length) saveLocalDb();
    return { claimedGold, count: sold.length, items: sold.map(x => ({ id: x.id, item_name: x.item_name, qty: x.qty, price_gold: x.price_gold })) };
  }
};

// --- EMAIL SENDER (Resend API or SMTP via nodemailer) ---
async function sendResetEmail(toEmail, resetLink) {
  const from = process.env.MAIL_FROM || "Tony's Life <noreply@tonys-life-realm.onrender.com>";
  const subject = "Reset your Tony's Life password";
  const html = `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:20px;background:#111622;color:#f3ebd8;border-radius:12px;border:1px solid #c9a24a"><h2 style="color:#ffd868">Tony's Life — Password Reset</h2><p>Click the button below to reset your password. This link expires in 1 hour.</p><p style="margin:20px 0"><a href="${resetLink}" style="background:#c9a24a;color:#111622;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">Reset Password</a></p><p style="font-size:12px;color:#9aa3b8">Or copy this link: ${resetLink}</p></div>`;
  if (process.env.RESEND_API_KEY) {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [toEmail], subject, html })
    });
    if (!resp.ok) console.warn("[MAIL] Resend returned status", resp.status);
    return resp.ok;
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = require("nodemailer");
      const tr = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });
      await tr.sendMail({ from, to: toEmail, subject, html });
      return true;
    } catch (e) {
      console.warn("[MAIL] SMTP send failed:", e.message);
      return false;
    }
  }
  console.log("[MAIL] No RESEND_API_KEY or SMTP configured. Password reset link generated for", toEmail, ":", resetLink);
  return false;
}

// --- REALM MULTIPLAYER & MMO WORLD STATE ---
const rooms = new Map();       // roomCode -> Set<ws>
const roomBags = new Map();    // roomCode -> Map<bagId, bagObj>
const roomWorld = new Map();   // roomCode -> { bounties, auctions, houses, laws, evictions, worldBoss }


// ============================================================================
// SERVER-AUTHORITATIVE WORLD SIMULATION ENGINE (Tony's Life v5.0 — AUBBOOM)
// Region-aware 5 Hz simulation loop (idles at 0 CPU when 0 players online),
// shared world clock & 8–16h weather persisted in world_state, authoritative
// overworld & dungeon monsters, PvE combat, atomic ground loot, resource nodes,
// and spatial AOI / interior filtering.
// ============================================================================
const SIM_MAP_W = 360;
const SIM_MAP_H = 360;
const SIM_TICK_MS = 200;          // 5 Hz authoritative simulation tick
const SIM_AOI_RADIUS = 34;        // Spatial interest radius (tiles) in overworld
const SIM_ACTIVE_RADIUS = 38;     // Monsters simulate only within 38 tiles of a player
const SIM_LOOT_TTL_MS = 120000;   // 2 min ground loot TTL
const SIM_WEATHER_MIN_MS = 8 * 3600 * 1000;   // 8 hours
const SIM_WEATHER_MAX_MS = 16 * 3600 * 1000;  // 16 hours
const SIM_WEATHERS = ["clear", "clear", "rain", "fog", "clear", "blood_moon"];

const SIM_SETTLEMENTS = [
  { id: "ironhaven",   name: "Eden",      type: "town",    x: 72,  y: 78,  r: 12 },
  { id: "sylvanmoor",  name: "Hades",     type: "town",    x: 285, y: 86,  r: 12 },
  { id: "sunspire",    name: "Patmos",    type: "town",    x: 184, y: 286, r: 12 },
  { id: "emberhollow", name: "Michael",   type: "village", x: 142, y: 134, r: 7  },
  { id: "frostmere",   name: "Gabriel",   type: "village", x: 48,  y: 178, r: 7  },
  { id: "thornwick",   name: "Raphael",   type: "village", x: 94,  y: 266, r: 7  },
  { id: "rivergate",   name: "Uriel",     type: "village", x: 232, y: 166, r: 7  },
  { id: "dunemere",    name: "Selaphiel", type: "village", x: 312, y: 214, r: 7  },
  { id: "gloamreach",  name: "Jegudiel",  type: "village", x: 286, y: 304, r: 7  },
  { id: "starfall",    name: "Barachiel", type: "village", x: 182, y: 46,  r: 7  }
];

const SIM_MOBS = {
  rat:      { n: "Ridge Rat",        hp: 26,  atk: 4,  xp: 12, lv: 1,  sz: 0.8,  c: "#8a7a6a", drops: ["raw_meat", "leather", "stone"] },
  wolf:     { n: "Grey Wolf",        hp: 52,  atk: 8,  xp: 26, lv: 3,  sz: 1.0,  c: "#7a7a86", drops: ["raw_meat", "leather", "wild_herb"] },
  boar:     { n: "Tusk Boar",        hp: 70,  atk: 10, xp: 34, lv: 4,  sz: 1.1,  c: "#8a6a4a", drops: ["raw_meat", "leather", "copper_ore"] },
  golem:    { n: "Stone Golem",      hp: 140, atk: 16, xp: 70, lv: 7,  sz: 1.4,  c: "#8a8a8a", drops: ["stone", "copper_ore", "iron_ore"] },
  wisp:     { n: "Frost Wisp",       hp: 46,  atk: 12, xp: 40, lv: 5,  sz: 0.9,  c: "#9fd8ee", drops: ["frost_crystal", "wild_herb", "mana_potion"] },
  scorpion: { n: "Dune Scorpion",    hp: 62,  atk: 13, xp: 38, lv: 5,  sz: 0.95, c: "#c0a060", drops: ["leather", "sunstone", "copper_ore"] },
  stalker:  { n: "Jungle Stalker",   hp: 88,  atk: 15, xp: 52, lv: 6,  sz: 1.1,  c: "#4f8a5a", drops: ["raw_meat", "wild_herb", "leather"] },
  warped:   { n: "Warped Shardling", hp: 120, atk: 20, xp: 88, lv: 9,  sz: 1.05, c: "#68e0ff", drops: ["aether_shard", "star_fragment", "iron_ore"] },
  bat:      { n: "Deep Bat",         hp: 34,  atk: 9,  xp: 22, lv: 2,  sz: 0.7,  c: "#5a4a6a", drops: ["leather", "stone", "wild_herb"] }
};

function simDist(ax, ay, bx, by) {
  return Math.hypot((ax || 0) - (bx || 0), (ay || 0) - (by || 0));
}

function simIsInTownSafeZone(x, y, extraPad = 0) {
  for (const s of SIM_SETTLEMENTS) {
    const safeR = (s.type === "town" ? s.r + 7 : s.r + 6) + extraPad;
    if (simDist(x, y, s.x, s.y) < safeR) return true;
  }
  return false;
}

function simMulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simRollWeatherDelay() {
  return SIM_WEATHER_MIN_MS + Math.floor(Math.random() * (SIM_WEATHER_MAX_MS - SIM_WEATHER_MIN_MS));
}

function ensureSimClock(world) {
  const now = Date.now();
  if (!world.simClock || typeof world.simClock !== "object") {
    world.simClock = {
      phase: 0.18,
      hour: 9.0,
      day: 1,
      weather: "clear",
      nextWeatherAt: now + simRollWeatherDelay(),
      lastTickMs: now
    };
  }
  const c = world.simClock;
  if (!SIM_WEATHERS.includes(c.weather)) c.weather = "clear";
  if (!Number.isFinite(c.phase)) c.phase = 0.18;
  if (!Number.isFinite(c.hour)) c.hour = 9.0;
  if (!Number.isFinite(c.day) || c.day < 1) c.day = 1;
  if (!Number.isFinite(c.nextWeatherAt) || c.nextWeatherAt < now - 86400000) c.nextWeatherAt = now + simRollWeatherDelay();
  if (!Number.isFinite(c.lastTickMs)) c.lastTickMs = now;
  return c;
}

function sanitizeColor(v) {
  const s = text(v, 24).trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : null;
}

function sanitizeGear(g) {
  if (!g || typeof g !== "object") return null;
  const out = {};
  const armor = sanitizeColor(g.armor); if (armor) out.armor = armor;
  const cloak = sanitizeColor(g.cloak); if (cloak) out.cloak = cloak;
  const weapon = sanitizeColor(g.weapon); if (weapon) out.weapon = weapon;
  const shield = sanitizeColor(g.shield); if (shield) out.shield = shield;
  if (g.weaponId) out.weaponId = text(g.weaponId, 40);
  if (g.armorId) out.armorId = text(g.armorId, 40);
  if (g.mount) out.mount = text(g.mount, 32);
  const mc = sanitizeColor(g.mountColor); if (mc) out.mountColor = mc;
  return Object.keys(out).length ? out : null;
}

function sanitizePlayerPos(m, prev) {
  const p = prev || {};
  const x = Math.max(1, Math.min(SIM_MAP_W - 2, Number.isFinite(Number(m.x)) ? Number(m.x) : (p.x || 72)));
  const y = Math.max(1, Math.min(SIM_MAP_H - 2, Number.isFinite(Number(m.y)) ? Number(m.y) : (p.y || 78)));
  const facing = Number.isFinite(Number(m.facing)) ? Number(m.facing) : (p.facing || 0);
  const moving = m.moving !== undefined ? !!m.moving : !!p.moving;
  const interior = m.interior !== undefined ? (text(m.interior, 80) || null) : (p.interior || null);
  const interiorX = Number.isFinite(Number(m.interiorX)) ? Math.max(0, Math.min(40, Number(m.interiorX))) : (p.interiorX || 0);
  const interiorY = Number.isFinite(Number(m.interiorY)) ? Math.max(0, Math.min(40, Number(m.interiorY))) : (p.interiorY || 0);
  const hp = Number.isFinite(Number(m.hp)) ? Math.max(0, Math.min(99999, Math.round(Number(m.hp)))) : (p.hp || 100);
  const maxHp = Number.isFinite(Number(m.maxHp)) ? Math.max(1, Math.min(99999, Math.round(Number(m.maxHp)))) : (p.maxHp || 100);
  const gear = m.gear !== undefined ? sanitizeGear(m.gear) : (p.gear || null);
  const isSupporter = m.isSupporter !== undefined ? !!m.isSupporter : !!p.isSupporter;
  return {
    x: +x.toFixed(2),
    y: +y.toFixed(2),
    facing: +facing.toFixed(2),
    moving,
    interior,
    interiorX: +interiorX.toFixed(2),
    interiorY: +interiorY.toFixed(2),
    hp,
    maxHp,
    level: Math.max(1, Math.min(999, Number(m.level) || p.level || 1)),
    kind: text(m.kind, 40) || p.kind || "adventurer",
    skull: text(m.skull, 12) || p.skull || "none",
    frags: Math.max(0, Math.min(999, Number(m.frags) || p.frags || 0)),
    gear,
    isSupporter
  };
}

function simMobKindForRegion(x, y, rand) {
  if (x > 170 && y < 95) return rand() < 0.5 ? "warped" : "golem";
  if (y < 75) return rand() < 0.55 ? "wisp" : "wolf";
  if (y > 235 && x > 140 && x < 245) return rand() < 0.6 ? "scorpion" : "boar";
  if (x > 240 && y > 230) return rand() < 0.6 ? "stalker" : "boar";
  if (x < 95 && y < 120) return rand() < 0.5 ? "rat" : (rand() < 0.6 ? "wolf" : "boar");
  const pool = ["rat", "wolf", "boar", "stalker", "scorpion", "bat", "golem"];
  return pool[Math.floor(rand() * pool.length)];
}

function buildInitialOverworldMobs() {
  const rand = simMulberry32(420777);
  const mobs = new Map();
  let seq = 1;

  function addMob(kind, x, y) {
    const def = SIM_MOBS[kind] || SIM_MOBS.rat;
    const id = "m_" + (seq++);
    mobs.set(id, {
      id, kind, name: def.n, x: +x.toFixed(2), y: +y.toFixed(2),
      hx: +x.toFixed(2), hy: +y.toFixed(2),
      hp: def.hp, maxhp: def.hp, atk: def.atk, xp: def.xp, lv: def.lv, sz: def.sz, c: def.c,
      aggro: false, targetPid: null, moving: false, facing: 0,
      cd: 0, wanderAt: 0, wx: x, wy: y, rezAt: 0, interior: null
    });
  }

  // Guarantee a ring of wild creatures right outside Eden's safe zone (~22-28 tiles out)
  // so players walking just outside town always find synced monsters immediately.
  const edenRing = [
    ["rat", 96, 78], ["wolf", 98, 86], ["boar", 94, 68],
    ["rat", 72, 102], ["wolf", 62, 103], ["boar", 82, 103],
    ["rat", 48, 78], ["wolf", 46, 88], ["boar", 72, 54], ["rat", 84, 55]
  ];
  for (const [k, x, y] of edenRing) {
    if (!simIsInTownSafeZone(x, y, 2)) addMob(k, x, y);
  }

  // Scatter ~240 wild creatures across the 360x360 world outside all town safe zones
  let tries = 0;
  while (mobs.size < 250 && tries < 6000) {
    tries++;
    const x = 8 + Math.floor(rand() * (SIM_MAP_W - 16));
    const y = 8 + Math.floor(rand() * (SIM_MAP_H - 16));
    if (simIsInTownSafeZone(x, y, 3)) continue;
    const kind = simMobKindForRegion(x, y, rand);
    addMob(kind, x + 0.5, y + 0.5);
  }
  return mobs;
}

const roomSims = new Map(); // roomCode -> { mobs, dungeonMobs, loot, depletedNodes, timer, lastClockBroadcast, lootSeq }

function getRoomSim(roomCode, world) {
  let sim = roomSims.get(roomCode);
  if (!sim) {
    sim = {
      mobs: buildInitialOverworldMobs(),
      dungeonMobs: new Map(), // interiorKey -> Map<mobId, mob>
      loot: new Map(),        // lootId -> { id, x, y, interior, items, gold, rar, label, createdAt }
      depletedNodes: new Map(), // nodeKey -> { key, kind, x, y, respawnAt, by }
      timer: null,
      lastClockBroadcast: 0,
      lootSeq: 1
    };
    roomSims.set(roomCode, sim);
  }
  ensureSimClock(world);
  return sim;
}

function ensureDungeonMobs(sim, interiorKey) {
  if (!interiorKey || !interiorKey.startsWith("dungeon:")) return null;
  let dmap = sim.dungeonMobs.get(interiorKey);
  if (dmap) return dmap;
  dmap = new Map();
  const parts = interiorKey.split(":");
  const floor = Math.max(1, Number(parts[2]) || 1);
  const kinds = ["bat", "rat", "wolf", "golem", "warped"];
  const count = 5 + Math.min(3, floor);
  for (let i = 0; i < count; i++) {
    const isBoss = (i === count - 1 && floor >= 2);
    const kind = kinds[(i + floor) % kinds.length];
    const def = SIM_MOBS[kind] || SIM_MOBS.bat;
    const scale = 1 + (floor - 1) * 0.35 + (isBoss ? 0.9 : 0);
    const x = 4 + ((i * 3.7) % 14);
    const y = 3 + ((i * 2.9) % 10);
    const id = "dm_" + interiorKey.replace(/[^a-zA-Z0-9]/g, "_") + "_" + (i + 1);
    const maxhp = Math.round(def.hp * scale);
    dmap.set(id, {
      id, kind, name: isBoss ? ("Floor " + floor + " " + def.n + " Boss") : def.n,
      x: +x.toFixed(2), y: +y.toFixed(2), hx: +x.toFixed(2), hy: +y.toFixed(2),
      hp: maxhp, maxhp, atk: Math.round(def.atk * scale), xp: Math.round(def.xp * scale),
      lv: def.lv + floor - 1, sz: isBoss ? def.sz * 1.35 : def.sz, c: def.c,
      isDungeonBoss: isBoss,
      aggro: false, targetPid: null, moving: false, facing: 0,
      cd: 0, wanderAt: 0, wx: x, wy: y, rezAt: 0, interior: interiorKey
    });
  }
  sim.dungeonMobs.set(interiorKey, dmap);
  return dmap;
}

function sameAoiForPlayers(a, b) {
  if (!a || !b || !a.pos || !b.pos) return false;
  const ia = a.pos.interior || null;
  const ib = b.pos.interior || null;
  if (ia !== ib) return false;
  if (ia) return true; // same interior/dungeon room
  return simDist(a.pos.x, a.pos.y, b.pos.x, b.pos.y) <= SIM_AOI_RADIUS;
}

function broadcastAoi(room, interior, x, y, obj, excludeWs = null) {
  const payload = JSON.stringify(obj);
  for (const c of room) {
    if (c === excludeWs || c.readyState !== 1 || !c.playerName || !c.pos) continue;
    const ci = c.pos.interior || null;
    if (ci !== (interior || null)) continue;
    if (!ci && simDist(c.pos.x, c.pos.y, x, y) > SIM_AOI_RADIUS) continue;
    try { c.send(payload); } catch (_) {}
  }
}

function compactMob(m) {
  return {
    id: m.id, k: m.kind, n: m.name,
    x: +m.x.toFixed(2), y: +m.y.toFixed(2),
    hp: Math.round(m.hp), mh: Math.round(m.maxhp),
    a: m.aggro ? 1 : 0, mv: m.moving ? 1 : 0, f: +m.facing.toFixed(2),
    lv: m.lv, sz: m.sz, c: m.c,
    boss: m.isDungeonBoss ? 1 : 0
  };
}

function buildClientSnapshot(sim, world, ws) {
  const pos = ws.pos || { x: 72, y: 78, interior: null };
  const interior = pos.interior || null;
  const mobs = [];
  if (!interior) {
    for (const m of sim.mobs.values()) {
      if (m.hp <= 0) continue;
      if (simDist(m.x, m.y, pos.x, pos.y) <= SIM_AOI_RADIUS) mobs.push(compactMob(m));
    }
  } else if (interior.startsWith("dungeon:")) {
    const dmap = ensureDungeonMobs(sim, interior);
    if (dmap) {
      for (const m of dmap.values()) {
        if (m.hp > 0) mobs.push(compactMob(m));
      }
    }
  }
  const loot = [];
  for (const l of sim.loot.values()) {
    if ((l.interior || null) !== interior) continue;
    if (!interior && simDist(l.x, l.y, pos.x, pos.y) > SIM_AOI_RADIUS) continue;
    loot.push(l);
  }
  const c = ensureSimClock(world);
  return {
    k: "sim_snap",
    t: Date.now(),
    interior,
    clock: { phase: +c.phase.toFixed(4), hour: +c.hour.toFixed(2), day: c.day, weather: c.weather, nextWeatherAt: c.nextWeatherAt },
    mobs,
    loot
  };
}

function sendDepletedNodesToClient(sim, ws) {
  const now = Date.now();
  const list = [];
  for (const [k, n] of sim.depletedNodes) {
    if (n.respawnAt <= now) { sim.depletedNodes.delete(k); continue; }
    list.push({ nodeKey: n.key, kind: n.kind, x: n.x, y: n.y, respawnAt: n.respawnAt });
  }
  sendJson(ws, { k: "node_sync", nodes: list });
}

function stepMobCollection(mobMap, playersInZone, dt, now, isDungeon, room) {
  for (const m of mobMap.values()) {
    if (m.hp <= 0) {
      if (m.rezAt > 0 && now >= m.rezAt) {
        m.hp = m.maxhp;
        m.x = m.hx; m.y = m.hy;
        m.aggro = false; m.targetPid = null; m.moving = false; m.rezAt = 0;
      }
      continue;
    }
    // Check if any player is near enough to simulate this mob
    let nearest = null;
    let nearestD = 1e9;
    let anyActive = false;
    for (const p of playersInZone) {
      const px = isDungeon ? p.pos.interiorX : p.pos.x;
      const py = isDungeon ? p.pos.interiorY : p.pos.y;
      const d = simDist(m.x, m.y, px, py);
      if (isDungeon || d <= SIM_ACTIVE_RADIUS) anyActive = true;
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    if (!anyActive) { m.aggro = false; m.moving = false; continue; }

    m.cd = Math.max(0, m.cd - dt);

    // Target selection & leash
    let target = null;
    if (m.targetPid) {
      target = playersInZone.find(p => p.pid === m.targetPid) || null;
    }
    if (!target && nearest && nearestD < 6.5) {
      const px = isDungeon ? nearest.pos.interiorX : nearest.pos.x;
      const py = isDungeon ? nearest.pos.interiorY : nearest.pos.y;
      if (isDungeon || !simIsInTownSafeZone(px, py, 0)) {
        if ((nearest.pos.level || 1) < m.lv + 3) {
          m.aggro = true;
          m.targetPid = nearest.pid;
          target = nearest;
        }
      }
    }

    if (m.aggro && target) {
      const tx = isDungeon ? target.pos.interiorX : target.pos.x;
      const ty = isDungeon ? target.pos.interiorY : target.pos.y;
      const d = simDist(m.x, m.y, tx, ty);
      const homeD = simDist(m.x, m.y, m.hx, m.hy);
      if ((!isDungeon && simIsInTownSafeZone(tx, ty, 0)) || d > 13 || homeD > 18) {
        m.aggro = false; m.targetPid = null; m.moving = false;
      } else if (d > 1.35) {
        const spd = 0.9 + (m.sz || 1) * 0.3;
        const nx = m.x + ((tx - m.x) / d) * spd * dt;
        const ny = m.y + ((ty - m.y) / d) * spd * dt;
        if (isDungeon || !simIsInTownSafeZone(nx, ny, 0)) {
          m.facing = Math.atan2(tx - m.x, ty - m.y);
          m.x = Math.max(1, Math.min(isDungeon ? 19 : SIM_MAP_W - 2, nx));
          m.y = Math.max(1, Math.min(isDungeon ? 15 : SIM_MAP_H - 2, ny));
          m.moving = true;
        } else {
          m.aggro = false; m.targetPid = null; m.moving = false;
        }
      } else {
        m.moving = false;
        m.facing = Math.atan2(tx - m.x, ty - m.y);
        if (m.cd <= 0) {
          m.cd = 1.5;
          sendJson(target, { k: "mob_hit_player", mobId: m.id, mobName: m.name, dmg: m.atk, x: m.x, y: m.y });
        }
      }
    } else {
      // Gentle patrol around home
      if (now >= m.wanderAt) {
        m.wanderAt = now + 2200 + Math.floor(Math.random() * 3800);
        const wx = m.hx + (Math.random() - 0.5) * 4;
        const wy = m.hy + (Math.random() - 0.5) * 4;
        if (isDungeon || !simIsInTownSafeZone(wx, wy, 1)) { m.wx = wx; m.wy = wy; }
      }
      const wd = simDist(m.x, m.y, m.wx, m.wy);
      if (wd > 0.25) {
        const nx = m.x + ((m.wx - m.x) / wd) * 0.5 * dt;
        const ny = m.y + ((m.wy - m.y) / wd) * 0.5 * dt;
        if (isDungeon || !simIsInTownSafeZone(nx, ny, 0)) {
          m.facing = Math.atan2(m.wx - m.x, m.wy - m.y);
          m.x = nx; m.y = ny; m.moving = true;
        } else {
          m.moving = false;
        }
      } else {
        m.moving = false;
      }
    }
  }
}

function tickRoomSim(roomCode) {
  const room = rooms.get(roomCode);
  const world = roomWorld.get(roomCode);
  const sim = roomSims.get(roomCode);
  if (!room || room.size === 0 || !world || !sim) {
    stopRoomSim(roomCode);
    return;
  }
  const now = Date.now();
  const clock = ensureSimClock(world);
  const dt = Math.min(0.5, Math.max(0.05, (now - (clock.lastTickMs || now)) / 1000));
  clock.lastTickMs = now;

  // Advance shared world clock & 8-16h weather
  clock.phase = (clock.phase + (dt / 0.35) * 0.0009) % 1;
  clock.hour += dt / 10;
  if (clock.hour >= 24) { clock.hour -= 24; clock.day++; }
  let weatherChanged = false;
  if (now >= clock.nextWeatherAt) {
    clock.weather = SIM_WEATHERS[Math.floor(Math.random() * SIM_WEATHERS.length)];
    clock.nextWeatherAt = now + simRollWeatherDelay();
    weatherChanged = true;
  }

  // Partition active players by overworld vs interior/dungeon
  const overworldPlayers = [];
  const dungeonGroups = new Map();
  for (const c of room) {
    if (c.readyState !== 1 || !c.playerName || !c.pos) continue;
    const inter = c.pos.interior || null;
    if (!inter) overworldPlayers.push(c);
    else if (inter.startsWith("dungeon:")) {
      if (!dungeonGroups.has(inter)) dungeonGroups.set(inter, []);
      dungeonGroups.get(inter).push(c);
    }
  }

  // Step overworld mobs (only near active overworld players)
  if (overworldPlayers.length > 0) {
    stepMobCollection(sim.mobs, overworldPlayers, dt, now, false, room);
  }
  // Step active dungeon floors
  for (const [dKey, plist] of dungeonGroups) {
    const dmap = ensureDungeonMobs(sim, dKey);
    if (dmap) stepMobCollection(dmap, plist, dt, now, true, room);
  }

  // Prune expired ground loot
  for (const [lid, l] of sim.loot) {
    if (now - (l.createdAt || 0) > SIM_LOOT_TTL_MS) {
      sim.loot.delete(lid);
      broadcastAoi(room, l.interior, l.x, l.y, { k: "world_loot_remove", lootId: lid, expired: true });
    }
  }

  // Respawn expired resource nodes
  for (const [nk, n] of sim.depletedNodes) {
    if (now >= n.respawnAt) {
      sim.depletedNodes.delete(nk);
      broadcastAoi(room, null, n.x, n.y, { k: "node_state", nodeKey: n.key, kind: n.kind, x: n.x, y: n.y, depleted: false });
    }
  }

  // Broadcast AOI snapshots to each connected player
  for (const c of room) {
    if (c.readyState !== 1 || !c.playerName || !c.pos) continue;
    sendJson(c, buildClientSnapshot(sim, world, c));
  }

  if (weatherChanged) {
    broadcastAll(room, { k: "sim_clock", clock: { phase: +clock.phase.toFixed(4), hour: +clock.hour.toFixed(2), day: clock.day, weather: clock.weather, nextWeatherAt: clock.nextWeatherAt } });
  }
}

function startRoomSim(roomCode, world) {
  const sim = getRoomSim(roomCode, world);
  if (!sim.timer) {
    const clock = ensureSimClock(world);
    clock.lastTickMs = Date.now();
    sim.timer = setInterval(() => tickRoomSim(roomCode), SIM_TICK_MS);
  }
  return sim;
}

function stopRoomSim(roomCode) {
  const sim = roomSims.get(roomCode);
  if (sim && sim.timer) {
    clearInterval(sim.timer);
    sim.timer = null;
  }
}

function spawnAuthoritativeLoot(sim, room, mob) {
  const def = SIM_MOBS[mob.kind] || SIM_MOBS.rat;
  const pool = def.drops || ["raw_meat", "leather", "stone"];
  const item1 = pool[Math.floor(Math.random() * pool.length)];
  const items = [{ id: item1, qty: 1 }];
  if (Math.random() < 0.32) {
    const item2 = pool[Math.floor(Math.random() * pool.length)];
    items.push({ id: item2, qty: 1 });
  }
  const gold = Math.max(3, Math.round((mob.xp || 12) * (0.45 + Math.random() * 0.4)));
  const id = "wl_" + Date.now().toString(36) + "_" + (sim.lootSeq++);
  const rar = mob.isDungeonBoss ? "epic" : (mob.lv >= 7 ? "rare" : "uncommon");
  const loot = {
    id,
    x: +mob.x.toFixed(2),
    y: +mob.y.toFixed(2),
    interior: mob.interior || null,
    items,
    gold,
    rar,
    label: mob.name + " Loot",
    createdAt: Date.now()
  };
  sim.loot.set(id, loot);
  // Cap loot bags per room
  while (sim.loot.size > 120) {
    const oldest = sim.loot.keys().next().value;
    sim.loot.delete(oldest);
  }
  broadcastAoi(room, loot.interior, loot.x, loot.y, { k: "world_loot_spawn", loot });
  return loot;
}

function findSimMob(sim, interior, mobId) {
  if (!mobId) return null;
  if (interior && interior.startsWith("dungeon:")) {
    const dmap = sim.dungeonMobs.get(interior);
    return dmap ? dmap.get(mobId) || null : null;
  }
  return sim.mobs.get(mobId) || null;
}

function defaultWorldData() {
  return { bounties: [], auctions: [], houses: {}, laws: [], evictions: [], worldBoss: null, chessTables: {}, simClock: null };
}

function getRoom(code) {
  const clean = String(code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
  const key = clean.length === 5 ? clean : DEFAULT_ROOM;
  if (!rooms.has(key)) rooms.set(key, new Set());
  if (!roomBags.has(key)) roomBags.set(key, new Map());
  if (!roomWorld.has(key)) roomWorld.set(key, defaultWorldData());
  return { key, set: rooms.get(key), bags: roomBags.get(key), world: roomWorld.get(key) };
}

function pruneBags(bags) {
  const now = Date.now();
  for (const [id, b] of bags) {
    if (!b || now - (b.createdAt || 0) > BAG_TTL_MS || ((!b.items || !b.items.length) && !(b.gold > 0))) bags.delete(id);
  }
  while (bags.size > MAX_BAGS_PER_ROOM) bags.delete(bags.keys().next().value);
}

function sendJson(ws, obj) {
  if (ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch (_) {} }
}
function broadcast(set, sender, obj) {
  const payload = JSON.stringify(obj);
  for (const c of set) { if (c !== sender && c.readyState === 1) { try { c.send(payload); } catch (_) {} } }
}
function broadcastAll(set, obj) {
  const payload = JSON.stringify(obj);
  for (const c of set) { if (c.readyState === 1) { try { c.send(payload); } catch (_) {} } }
}

// --- SERVER-SIDE ANTI-CHEAT: save-delta integrity validator --- /* tony juice 420 */
const AC_SALT = "tony-juice-420-anticheat";
function acNum(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function acSig(data) {
  const d = data && typeof data === "object" ? data : {};
  const p = (d.player && typeof d.player === "object") ? d.player : d;
  const str = [AC_SALT, String(p.name || d.name || ""), Math.round(acNum(p.gold)), Math.round(acNum(p.level)), Math.round(acNum(p.hp)), Math.round(acNum(p.atk))].join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
function acStats(data) {
  const d = data && typeof data === "object" ? data : {};
  const p = (d.player && typeof d.player === "object") ? d.player : d;
  return { gold: p.gold, level: p.level, hp: p.hp, atk: p.atk, maxhp: p.maxhp };
}
function anticheatValidateSave(prev, incoming) {
  const cur = acStats(incoming);
  const bad = (reason, details) => ({ ok: false, reason, details: Object.assign({ incoming: cur }, details || {}) });
  for (const k of ["gold", "level", "hp", "atk", "maxhp"]) {
    if (cur[k] !== undefined && cur[k] !== null && !Number.isFinite(Number(cur[k]))) return bad("invalid_stat_" + k);
  }
  if (cur.gold !== undefined && Number(cur.gold) < 0) return bad("negative_gold");
  if (cur.hp !== undefined && Number(cur.hp) > 100000) return bad("impossible_hp");
  if (cur.maxhp !== undefined && Number(cur.maxhp) > 100000) return bad("impossible_maxhp");
  if (cur.atk !== undefined && Number(cur.atk) > 10000) return bad("impossible_atk");
  if (cur.gold !== undefined && Number(cur.gold) > 1e12) return bad("impossible_gold");
  if (incoming && incoming._acSig && String(incoming._acSig) !== acSig(incoming)) return bad("checksum_mismatch", { got: incoming._acSig, expected: acSig(incoming) });
  if (prev && prev.data) {
    const oldS = acStats(prev.data);
    const dtSec = Math.max(0, (Date.now() - Date.parse(prev.updated_at)) / 1000);
    if (dtSec < 60) {
      if (cur.gold !== undefined && oldS.gold !== undefined) {
        const jump = Number(cur.gold) - Number(oldS.gold);
        if (jump > 250000) return bad("impossible_gold_jump", { previousGold: oldS.gold, jump, dtSec: Math.round(dtSec) });
      }
      if (cur.level !== undefined && oldS.level !== undefined) {
        const lj = Number(cur.level) - Number(oldS.level);
        if (lj >= 15) return bad("impossible_level_jump", { previousLevel: oldS.level, jump: lj, dtSec: Math.round(dtSec) });
      }
    }
  }
  return { ok: true };
}

// --- HTTP HELPERS (CORS + JSON body parsing) ---
function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function jsonResp(res, status, obj) {
  setCors(res);
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

function readJsonBody(req, maxBytes = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > maxBytes) { reject(new Error("Payload too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); }
      catch (_) { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

function getBearerToken(req, body) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  if (body && typeof body.token === "string") return body.token.trim();
  return "";
}


function toCsvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// --- AUTH INPUT NORMALIZATION (cross-device sign in / sign up) --- /* tony juice 420 */ /* TL_AUTH47 */
// Phones (iOS/Android keyboards, autofill, copy/paste) can add leading/trailing spaces,
// non-breaking spaces, zero-width or direction marks, and capitalize the first letter.
function cleanAuthText(v) {
  return String(v == null ? "" : v)
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .trim();
}
function cleanAuthEmail(v) {
  return cleanAuthText(v).replace(/\s+/g, "").toLowerCase();
}

// --- CHANGELOG & FEATURES PAGES (read-only) --- /* tony juice 420 */ /* TL_DOCS_ROUTES */
const TL_DOCS = {
  changelog: { file: path.join(__dirname, "CHANGELOG.md"), title: "Changelog", other: "features", otherTitle: "Features" },
  features:  { file: path.join(__dirname, "FEATURES.md"),  title: "Features",  other: "changelog", otherTitle: "Changelog" }
};
function tlReadDoc(file, fallbackName) {
  try {
    if (fs.existsSync(file)) return { ok: true, text: fs.readFileSync(file, "utf8") };
  } catch (_) {}
  return { ok: false, text: "# " + fallbackName + "\n\n" + fallbackName + " is not available on the server yet. Please check back later.\n" };
}
function tlEscapeHtml(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function tlInlineMd(t) {
  let h = tlEscapeHtml(t);
  const codes = [];
  h = h.replace(/\x60([^\x60]+)\x60/g, (_, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  h = h.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
    const safe = /^(https?:\/\/|\/|#|[A-Za-z0-9_.-]+$)/.test(href) ? href : "#";
    return '<a href="' + safe + '">' + label + '</a>';
  });
  h = h.replace(/\u0000(\d+)\u0000/g, (_, i) => "<code>" + codes[Number(i)] + "</code>");
  return h;
}
function tlMarkdownToHtml(md) {
  const lines = String(md).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let list = null; // 'ul' | 'ol'
  let para = [];
  let inCode = false, codeBuf = [];
  const closeList = () => { if (list) { out.push("</" + list + ">"); list = null; } };
  const flushPara = () => { if (para.length) { out.push("<p>" + tlInlineMd(para.join(" ")) + "</p>"); para = []; } };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (/^\s*\x60\x60\x60/.test(line)) {
      if (inCode) { out.push("<pre><code>" + tlEscapeHtml(codeBuf.join("\n")) + "</code></pre>"); codeBuf = []; inCode = false; }
      else { flushPara(); closeList(); inCode = true; }
      continue;
    }
    if (inCode) { codeBuf.push(raw); continue; }
    if (!line.trim()) { flushPara(); closeList(); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flushPara(); closeList(); const n = h[1].length; const id = h[2].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); out.push("<h" + n + ' id="' + id + '">' + tlInlineMd(h[2]) + "</h" + n + ">"); continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { flushPara(); closeList(); out.push("<hr>"); continue; }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      const kind = ul ? "ul" : "ol";
      if (list !== kind) { closeList(); out.push("<" + kind + ">"); list = kind; }
      out.push("<li>" + tlInlineMd((ul || ol)[1]) + "</li>");
      continue;
    }
    if (/^\s*>\s?/.test(line)) { flushPara(); closeList(); out.push("<blockquote>" + tlInlineMd(line.replace(/^\s*>\s?/, "")) + "</blockquote>"); continue; }
    if (list && /^\s{2,}/.test(raw)) { // continuation of a list item
      const last = out.length - 1;
      if (last >= 0 && out[last].endsWith("</li>")) { out[last] = out[last].slice(0, -5) + " " + tlInlineMd(line.trim()) + "</li>"; continue; }
    }
    closeList();
    para.push(line.trim());
  }
  if (inCode) out.push("<pre><code>" + tlEscapeHtml(codeBuf.join("\n")) + "</code></pre>");
  flushPara(); closeList();
  return out.join("\n");
}
function tlDocPage(doc, md) {
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>Tony\'s Life v5.0 — AUBBOOM · ' + doc.title + '</title>\n<style>\n' +
    'body{margin:0;background:#0b0e17;color:#ece4cf;font:16px/1.6 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}\n' +
    'header{position:sticky;top:0;background:rgba(12,16,28,.96);border-bottom:1px solid rgba(215,180,91,.35);padding:10px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}\n' +
    'header .brand{font-weight:800;color:#f5d57a;letter-spacing:.02em}header nav{display:flex;gap:8px;flex-wrap:wrap}\n' +
    'header a{color:#ffe9b0;text-decoration:none;border:1px solid rgba(215,180,91,.45);border-radius:8px;padding:4px 10px;font-size:14px;background:rgba(215,180,91,.08)}\n' +
    'main{max-width:900px;margin:0 auto;padding:18px 16px 60px}\n' +
    'h1{color:#f5d57a;font-size:28px;line-height:1.25;margin:.4em 0}h2{color:#ffd98a;border-bottom:1px solid rgba(215,180,91,.25);padding-bottom:4px;margin-top:1.6em}h3{color:#e9c878;margin-top:1.2em}\n' +
    'a{color:#8fd0ff}strong{color:#fff3cf}code{background:#171d2e;border:1px solid #2a3350;border-radius:5px;padding:1px 5px;font-size:.9em;color:#ffd9a0}\n' +
    'pre{background:#111626;border:1px solid #2a3350;border-radius:8px;padding:12px;overflow:auto}hr{border:0;border-top:1px solid rgba(215,180,91,.25);margin:22px 0}\n' +
    'li{margin:3px 0}blockquote{border-left:3px solid #d7b45b;margin:10px 0;padding:4px 12px;color:#d8cfb6;background:rgba(215,180,91,.06)}\n' +
    'footer{max-width:900px;margin:0 auto;padding:0 16px 30px;color:#9a9178;font-size:13px}\n' +
    '@media (max-width:600px){body{font-size:15px}h1{font-size:23px}}\n</style></head><body>\n' +
    '<header><span class="brand">Tony\'s Life v5.0 — AUBBOOM · ' + doc.title + '</span><nav>' +
    '<a href="/">🎮 Play</a><a href="/' + doc.other + '">📜 ' + doc.otherTitle + '</a><a href="/' + doc.title.toUpperCase() + '.md">Raw .md</a></nav></header>\n' +
    '<main>\n' + tlMarkdownToHtml(md) + '\n</main>\n' +
    '<footer>Owner: TonyJuice420 "A.V" · Co-Owner: Aubboom "A.V"</footer></body></html>\n';
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const parsedUrl = new URL(req.url || "/", "http://localhost");
  const urlPath = parsedUrl.pathname;

  try {
    // --- HEALTH ---
    if (urlPath === "/health" || urlPath === "/api/health") {
      let totalPlayers = 0, totalBags = 0;
      for (const set of rooms.values()) totalPlayers += set.size;
      for (const b of roomBags.values()) totalBags += b.size;
      return jsonResp(res, 200, {
        ok: true, version: "5.0.0", db: dbMode,
        uptime: Math.floor((Date.now() - BOOT_TIME) / 1000),
        players: totalPlayers, rooms: rooms.size, bags: totalBags, sharedRealm: true
      });
    }

    // --- AUTH: REGISTER ---
    if (urlPath === "/api/auth/register" && req.method === "POST") {
      const body = await readJsonBody(req);
      const email = cleanAuthEmail(body.email);
      const username = text(cleanAuthText(body.username), 24).trim();
      const password = String(body.password || "");
      if (!EMAIL_RE.test(email)) return jsonResp(res, 400, { ok: false, error: "Please enter a valid email address." });
      if (username.length < 2) return jsonResp(res, 400, { ok: false, error: "Username must be at least 2 characters." });
      if (password.length < 6) return jsonResp(res, 400, { ok: false, error: "Password must be at least 6 characters." });
      if (await DB.findAccountByEmail(email)) return jsonResp(res, 409, { ok: false, error: "An account with this email already exists." });
      if (await DB.findAccountByUsername(username)) return jsonResp(res, 409, { ok: false, error: "That username is already taken." });
      const acc = await DB.createAccount(email, username, hashPassword(password));
      const token = await DB.createSession(acc.id);
      return jsonResp(res, 201, { ok: true, token, account: { id: acc.id, email: acc.email, username: acc.username, is_supporter: accountIsSupporter(acc) }, characters: [] });
    }

    // --- AUTH: LOGIN ---
    if (urlPath === "/api/auth/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      // Accept the email OR the account username (any capitalization, stray spaces removed).
      const ident = cleanAuthText(body.email || body.username || body.login || body.identifier || "");
      const password = String(body.password || "");
      let acc = null;
      if (ident.includes("@")) acc = await DB.findAccountByEmail(cleanAuthEmail(ident));
      if (!acc && ident) acc = await DB.findAccountByUsername(ident);
      if (!acc && !ident.includes("@")) acc = await DB.findAccountByEmail(cleanAuthEmail(ident));
      if (!acc || !verifyPassword(password, acc.password_hash)) {
        return jsonResp(res, 401, { ok: false, error: "Invalid email/username or password." });
      }
      await DB.touchLogin(acc.id);
      const token = await DB.createSession(acc.id);
      const characters = await DB.listCharacters(acc.id);
      return jsonResp(res, 200, { ok: true, token, account: { id: acc.id, email: acc.email, username: acc.username, is_supporter: accountIsSupporter(acc) }, characters });
    }

    // --- AUTH: LOGOUT ---
    if (urlPath === "/api/auth/logout" && req.method === "POST") {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = getBearerToken(req, body);
      if (token) await DB.deleteSession(token);
      return jsonResp(res, 200, { ok: true });
    }

    // --- AUTH: FORGOT PASSWORD ---
    if (urlPath === "/api/auth/forgot-password" && req.method === "POST") {
      const body = await readJsonBody(req);
      const email = cleanAuthEmail(body.email);
      const acc = EMAIL_RE.test(email) ? await DB.findAccountByEmail(email) : null;
      let devResetToken = undefined;
      if (acc) {
        const resetToken = await DB.createResetToken(acc.id);
        const baseUrl = (process.env.APP_URL || ("https://" + (req.headers.host || "tonys-life-realm.onrender.com"))).replace(/\/$/, "");
        const resetLink = baseUrl + "/?resetToken=" + encodeURIComponent(resetToken);
        await sendResetEmail(acc.email, resetLink);
        if (process.env.ALLOW_TEST_RESET_TOKEN === "1") devResetToken = resetToken;
      }
      return jsonResp(res, 200, {
        ok: true,
        message: "If an account with that email exists, a password reset link has been sent.",
        ...(devResetToken ? { testResetToken: devResetToken } : {})
      });
    }

    // --- AUTH: RESET PASSWORD ---
    if (urlPath === "/api/auth/reset-password" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = String(body.token || "").trim();
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) return jsonResp(res, 400, { ok: false, error: "New password must be at least 6 characters." });
      const accountId = await DB.consumeResetToken(token);
      if (!accountId) return jsonResp(res, 400, { ok: false, error: "Reset link is invalid or expired." });
      await DB.updatePassword(accountId, hashPassword(newPassword));
      return jsonResp(res, 200, { ok: true, message: "Password updated. You can now sign in." });
    }

    // --- AUTH: SESSION VERIFY (ME) ---
    if (urlPath === "/api/auth/me" && req.method === "GET") {
      const token = getBearerToken(req);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
      const characters = await DB.listCharacters(acc.id);
      return jsonResp(res, 200, { ok: true, account: acc, characters, maxChars: MAX_CHARS_PER_ACCOUNT });
    }

    // --- CHARACTERS: LIST ---
    if (urlPath === "/api/characters" && req.method === "GET") {
      const token = getBearerToken(req);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
      const characters = await DB.listCharacters(acc.id);
      return jsonResp(res, 200, { ok: true, account: acc, characters, maxChars: MAX_CHARS_PER_ACCOUNT });
    }

    // --- CHARACTERS: CREATE (MAX 3 PER ACCOUNT) ---
    if (urlPath === "/api/characters" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
      const v = validateCharacterName(body.charName || body.name, acc);
      if (!v.ok) return jsonResp(res, 400, { ok: false, error: v.error });
      try {
        const initialData = Object.assign({}, (body.data && typeof body.data === "object") ? body.data : {}, {
          name: v.name,
          level: 1,
          gold: 0,
          zone: "Eden",
          appearance: body.appearance || (body.data && body.data.appearance) || null,
          crest: body.crest || (body.data && body.data.crest) || null
        });
        const character = await DB.createCharacter(acc.id, v.name, initialData);
        const characters = await DB.listCharacters(acc.id);
        return jsonResp(res, 201, { ok: true, character, characters, maxChars: MAX_CHARS_PER_ACCOUNT });
      } catch (err) {
        return jsonResp(res, err.statusCode || 400, { ok: false, error: err.message || "Could not create character." });
      }
    }

    // --- CHARACTERS: GET / SAVE / DELETE BY ID ---
    const charIdMatch = urlPath.match(/^\/api\/characters\/(\d+)(?:\/(save))?$/);
    if (charIdMatch) {
      const charId = Number(charIdMatch[1]);
      const subAction = charIdMatch[2] || "";

      // GET /api/characters/:id
      if (!subAction && req.method === "GET") {
        const token = getBearerToken(req);
        const acc = await DB.getSessionAccount(token);
        if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
        const character = await DB.getCharacterById(acc.id, charId);
        if (!character) return jsonResp(res, 404, { ok: false, error: "Character not found." });
        return jsonResp(res, 200, { ok: true, character });
      }

      // PUT or POST /api/characters/:id/save
      if (subAction === "save" && (req.method === "PUT" || req.method === "POST")) {
        const body = await readJsonBody(req);
        const token = getBearerToken(req, body);
        const acc = await DB.getSessionAccount(token);
        if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
        const prev = await DB.getCharacterById(acc.id, charId);
        if (!prev) return jsonResp(res, 404, { ok: false, error: "Character not found." });
        const cleanIncoming = Object.assign({}, body.data || {});
        if (!cleanIncoming.appearance && prev.data && prev.data.appearance) cleanIncoming.appearance = prev.data.appearance;
        if (!cleanIncoming.crest && prev.data && prev.data.crest) cleanIncoming.crest = prev.data.crest;
        const incoming = Object.assign({}, prev.data || {}, cleanIncoming);
        incoming.name = prev.char_name;
        const verdict = anticheatValidateSave(prev, incoming);
        if (!verdict.ok) {
          await DB.logAnticheat({ accountId: acc.id, playerName: prev.char_name, reason: verdict.reason, severity: "high", details: verdict.details });
          return jsonResp(res, 422, { ok: false, anticheat: true, error: "Save rejected by anti-cheat: " + verdict.reason, reason: verdict.reason });
        }
        const saved = await DB.saveCharacterById(acc.id, charId, incoming);
        return jsonResp(res, 200, { ok: true, id: saved.id, charName: saved.char_name, savedAt: saved.updated_at, character: saved });
      }

      // DELETE /api/characters/:id
      if (!subAction && req.method === "DELETE") {
        const token = getBearerToken(req);
        const acc = await DB.getSessionAccount(token);
        if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
        const deleted = await DB.deleteCharacterById(acc.id, charId);
        if (!deleted) return jsonResp(res, 404, { ok: false, error: "Character not found." });
        const characters = await DB.listCharacters(acc.id);
        return jsonResp(res, 200, { ok: true, deletedId: charId, characters, maxChars: MAX_CHARS_PER_ACCOUNT });
      }
    }

    // --- CHARACTERS: SAVE (LEGACY UPSERT / SENDBEACON) ---
    if (urlPath === "/api/characters/save" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Not signed in." });
      const incoming = body.data || {};
      if (body.charId) {
        const prev = await DB.getCharacterById(acc.id, body.charId);
        if (!prev) return jsonResp(res, 404, { ok: false, error: "Character not found." });
        incoming.name = prev.char_name;
        const verdict = anticheatValidateSave(prev, incoming);
        if (!verdict.ok) {
          await DB.logAnticheat({ accountId: acc.id, playerName: prev.char_name, reason: verdict.reason, severity: "high", details: verdict.details });
          return jsonResp(res, 422, { ok: false, anticheat: true, error: "Save rejected by anti-cheat: " + verdict.reason, reason: verdict.reason });
        }
        const saved = await DB.saveCharacterById(acc.id, prev.id, incoming);
        return jsonResp(res, 200, { ok: true, id: saved.id, charName: saved.char_name, savedAt: saved.updated_at, character: saved });
      }
      const charName = text(body.charName || (body.data && body.data.name), 32) || acc.username;
      const prev = await DB.getCharacter(acc.id, charName);
      if (!prev) {
        const v = validateCharacterName(charName, acc);
        if (!v.ok) return jsonResp(res, 400, { ok: false, error: v.error });
      }
      const verdict = anticheatValidateSave(prev, incoming);
      if (!verdict.ok) {
        await DB.logAnticheat({ accountId: acc.id, playerName: charName, reason: verdict.reason, severity: "high", details: verdict.details });
        return jsonResp(res, 422, { ok: false, anticheat: true, error: "Save rejected by anti-cheat: " + verdict.reason, reason: verdict.reason });
      }
      try {
        const savedAt = await DB.saveCharacter(acc.id, charName, incoming);
        return jsonResp(res, 200, { ok: true, charName, savedAt });
      } catch (err) {
        return jsonResp(res, err.statusCode || 400, { ok: false, error: err.message || "Could not save character." });
      }
    }

    // --- ADMIN CSV EXPORT (accounts | characters) ---
    if (urlPath === "/api/admin/export-csv" && req.method === "GET") {
      if (!(await isAuthorizedAdminReq(req, parsedUrl))) {
        return jsonResp(res, 403, { ok: false, error: "Administrator access required." });
      }
      const table = parsedUrl.searchParams.get("table") === "characters" ? "characters" : "accounts";
      let csv = "";
      if (table === "accounts") {
        const rows = dbMode === "postgres"
          ? (await pgPool.query("SELECT id, email, username, created_at, last_login FROM accounts ORDER BY id ASC")).rows
          : localDb.accounts;
        csv = "id,email,username,created_at,last_login\n" + rows.map(r => [r.id, r.email, r.username, r.created_at, r.last_login].map(toCsvCell).join(",")).join("\n") + "\n";
      } else {
        const rows = dbMode === "postgres"
          ? (await pgPool.query("SELECT id, account_id, char_name, data, updated_at FROM characters ORDER BY id ASC")).rows
          : localDb.characters;
        csv = "id,account_id,char_name,level,gold,updated_at\n" + rows.map(r => [r.id, r.account_id, r.char_name, (r.data && r.data.level) || 1, (r.data && r.data.gold) || 0, r.updated_at].map(toCsvCell).join(",")).join("\n") + "\n";
      }
      setCors(res);
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="tonys-life-' + table + '.csv"',
        "Cache-Control": "no-store"
      });
      return res.end(csv);
    }

    // --- ADMIN ANTI-CHEAT LOGS ---
    if (urlPath === "/api/admin/anticheat" && req.method === "GET") {
      if (!(await isAuthorizedAdminReq(req, parsedUrl))) {
        return jsonResp(res, 403, { ok: false, error: "Administrator access required." });
      }
      const logs = await DB.listAnticheat(parsedUrl.searchParams.get("limit"));
      return jsonResp(res, 200, { ok: true, count: logs.length, logs });
    }

    // --- TOWN MARKET BOARD (Player Trading) --- /* tony juice 420 */
    if (urlPath === "/api/market/listings" && req.method === "GET") {
      const q = parsedUrl.searchParams.get("q") || "";
      const category = parsedUrl.searchParams.get("category") || "";
      const limit = parsedUrl.searchParams.get("limit") || 100;
      const listings = await DB.listMarketListings({ q, category, limit });
      return jsonResp(res, 200, { ok: true, count: listings.length, listings });
    }

    if (urlPath === "/api/market/list" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Sign in to list items on the Market Board." });
      const itemId = text(body.itemId, 64).trim();
      const itemName = text(body.itemName || itemId, 80).trim();
      const category = text(body.category || "misc", 32).trim().toLowerCase() || "misc";
      const sellerName = text(body.sellerName || acc.username, 32).trim() || acc.username;
      const qty = Math.floor(Number(body.qty));
      const priceGold = Math.floor(Number(body.priceGold));
      if (!itemId || !itemName) return jsonResp(res, 400, { ok: false, error: "Item ID and name are required." });
      if (!Number.isFinite(qty) || qty < 1 || qty > 999) return jsonResp(res, 400, { ok: false, error: "Quantity must be between 1 and 999." });
      if (!Number.isFinite(priceGold) || priceGold < 1 || priceGold > 100000000) return jsonResp(res, 400, { ok: false, error: "Price must be between 1 and 100,000,000 gold." });
      const listing = await DB.createMarketListing({
        sellerAccountId: acc.id,
        sellerName,
        itemId,
        itemName,
        category,
        itemData: (body.itemData && typeof body.itemData === "object") ? body.itemData : {},
        qty,
        priceGold
      });
      return jsonResp(res, 201, { ok: true, listing });
    }

    if (urlPath === "/api/market/buy" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Sign in to buy from the Market Board." });
      const buyerName = text(body.buyerName || acc.username, 32).trim() || acc.username;
      const result = await DB.buyMarketListing({ listingId: body.listingId, buyerAccountId: acc.id, buyerName });
      if (!result.ok) return jsonResp(res, result.status || 400, { ok: false, error: result.error });
      return jsonResp(res, 200, { ok: true, listing: result.listing });
    }

    if (urlPath === "/api/market/cancel" && req.method === "POST") {
      const body = await readJsonBody(req);
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Sign in to cancel your listings." });
      const result = await DB.cancelMarketListing({ listingId: body.listingId, sellerAccountId: acc.id });
      if (!result.ok) return jsonResp(res, result.status || 400, { ok: false, error: result.error });
      return jsonResp(res, 200, { ok: true, listing: result.listing });
    }

    if (urlPath === "/api/market/mine" && req.method === "GET") {
      const token = getBearerToken(req);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Sign in to view your listings." });
      const data = await DB.listMyMarketListings(acc.id);
      return jsonResp(res, 200, { ok: true, listings: data.listings, claimableGold: data.claimableGold });
    }

    if (urlPath === "/api/market/claim" && req.method === "POST") {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = getBearerToken(req, body);
      const acc = await DB.getSessionAccount(token);
      if (!acc) return jsonResp(res, 401, { ok: false, error: "Sign in to claim market earnings." });
      const claimed = await DB.claimMarketProceeds(acc.id);
      return jsonResp(res, 200, { ok: true, claimedGold: claimed.claimedGold, count: claimed.count, items: claimed.items });
    }

    // --- SUPPORTER CONFIG & ADMIN GRANT --- /* tony juice 420 */
    if (urlPath === "/api/supporter/config" && req.method === "GET") {
      const rawUrl = String(process.env.SUPPORTER_URL || "").trim();
      const supporterUrl = /^https?:///i.test(rawUrl) ? rawUrl : "";
      const token = getBearerToken(req);
      const acc = token ? await DB.getSessionAccount(token) : null;
      return jsonResp(res, 200, {
        ok: true,
        enabled: !!supporterUrl,
        supporterUrl,
        isSupporter: accountIsSupporter(acc)
      });
    }

    if (urlPath === "/api/admin/set-supporter" && req.method === "POST") {
      if (!(await isAuthorizedAdminReq(req, parsedUrl))) {
        return jsonResp(res, 403, { ok: false, error: "Administrator access required." });
      }
      const body = await readJsonBody(req);
      const ident = body.accountId !== undefined ? Number(body.accountId) : (body.email || body.username || body.identifier);
      if (!ident) return jsonResp(res, 400, { ok: false, error: "Provide email, username, or accountId." });
      const flag = body.isSupporter !== undefined ? !!body.isSupporter : true;
      const updated = await DB.setSupporter(ident, flag);
      if (!updated) return jsonResp(res, 404, { ok: false, error: "Account not found." });
      return jsonResp(res, 200, { ok: true, account: updated });
    }

    // --- WORLD STATE: GET ---
    if (urlPath === "/api/world/state" && req.method === "GET") {
      const roomKey = parsedUrl.searchParams.get("room") || DEFAULT_ROOM;
      const { world } = getRoom(roomKey);
      return jsonResp(res, 200, { ok: true, room: roomKey, world });
    }

    // --- CHANGELOG & FEATURES (read-only) --- /* tony juice 420 */
    if (req.method === "GET" || req.method === "HEAD") {
      const rawDoc = urlPath === "/CHANGELOG.md" || urlPath === "/changelog.md" ? TL_DOCS.changelog
        : (urlPath === "/FEATURES.md" || urlPath === "/features.md" ? TL_DOCS.features : null);
      if (rawDoc) {
        const d = tlReadDoc(rawDoc.file, rawDoc.title);
        res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-cache" });
        return res.end(req.method === "HEAD" ? undefined : d.text);
      }
      const pageDoc = (urlPath === "/changelog" || urlPath === "/changelog/") ? TL_DOCS.changelog
        : ((urlPath === "/features" || urlPath === "/features/") ? TL_DOCS.features : null);
      if (pageDoc) {
        const d = tlReadDoc(pageDoc.file, pageDoc.title);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        return res.end(req.method === "HEAD" ? undefined : tlDocPage(pageDoc, d.text));
      }
    }

    // --- SERVE CLIENT HTML ---
    if (urlPath === "/" || urlPath === "/index.html" || urlPath === "/tonys-life.html") {
      if (fs.existsSync(CLIENT_HTML_PATH)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        return fs.createReadStream(CLIENT_HTML_PATH).pipe(res);
      }
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Tony's Life v5 server running. Connect with wss://" + (req.headers.host || "tonys-life-realm.onrender.com"));
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  } catch (err) {
    jsonResp(res, 500, { ok: false, error: err && err.message ? err.message : "Server error" });
  }
});

// --- SERVER-SIDE ANTI-CHEAT: strikes + movement speed-hack detection --- /* tony juice 420 */
function anticheatStrike(ws, reason, severity, details) {
  if (!ws.ac) return;
  if (severity === "high") ws.ac.strikes++;
  DB.logAnticheat({ accountId: null, playerName: ws.playerName, reason, severity, details: Object.assign({ strikes: ws.ac.strikes }, details || {}) }).catch(() => {});
  if (ws.ac.strikes >= 3 && !ws.ac.kicked) {
    ws.ac.kicked = true;
    sendJson(ws, { type: "anticheat_kick", k: "anticheat_kick", reason });
    DB.logAnticheat({ accountId: null, playerName: ws.playerName, reason: "auto_kick_3_strikes", severity: "high", details: { lastReason: reason } }).catch(() => {});
    setTimeout(() => { try { ws.close(4003, "Anti-cheat kick"); } catch (_) {} }, 150);
  }
}
function anticheatCheckMovement(ws, m) {
  const nowMs = Date.now();
  const x = Number(m.x) || 0, y = Number(m.y) || 0;
  const zone = m.zone != null ? String(m.zone) : null;
  const lp = ws.ac.lastPos;
  ws.ac.lastPos = { x, y, ts: nowMs, zone };
  if (!lp) return true;
  const dt = Math.max(0.05, (nowMs - lp.ts) / 1000);
  const d = Math.hypot(x - lp.x, y - lp.y);
  const zoneChanged = (zone !== null && lp.zone !== null && zone !== lp.zone) || !!m.tp || !!m.teleport;
  if (zoneChanged) { ws.ac.speedStreak = 0; return true; }
  // Generous ceiling: base ~3.4 tiles/s * mount 2.1 * 2 headroom ~= 14.3; blatant = > 5x (~71 tiles/s)
  const blatant = 3.4 * 2.1 * 2 * 5;
  const speed = d / dt;
  if (speed > blatant && d > 12) {
    // Single large jumps are allowed (interior/dungeon/teleport transitions); sustained ones are speed-hacks.
    ws.ac.speedStreak++;
    if (ws.ac.speedStreak >= 3) {
      anticheatStrike(ws, "speed_hack", "high", { speed: Math.round(speed), dist: Math.round(d), dt: +dt.toFixed(2) });
      ws.ac.speedStreak = 0;
      ws.ac.lastPos = lp;
      return false;
    }
    return true;
  }
  ws.ac.speedStreak = 0;
  return true;
}

const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  const parsed = new URL(req.url || "/", "http://localhost");
  const requestedRoom = parsed.searchParams.get("room") || DEFAULT_ROOM;
  const { key: roomCode, set: room, bags, world } = getRoom(requestedRoom);

  ws.isAlive = true;
  ws.playerName = null;
  ws.pos = null;
  ws.admin = false;
  ws.muted = false;

  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("error", () => {});

  ws.ac = { strikes: 0, lastPos: null, speedStreak: 0, buckets: {}, kicked: false };

  ws.on("message", (raw) => {
    ws.isAlive = true;
    let m;
    try { m = JSON.parse(String(raw)); } catch (_) { return; }
    if (!m || typeof m !== "object") return;
    if (ws.ac && ws.ac.kicked) return;

    // Anti-cheat: client tamper reports
    if (m.k === "anticheat_flag" || m.type === "anticheat_flag") {
      DB.logAnticheat({ accountId: null, playerName: ws.playerName || text(m.name, 24) || null, reason: "client_" + (text(m.reason, 80) || "tamper"), severity: text(m.severity, 12) || "medium", details: { source: "client", details: m.details || null } }).catch(() => {});
      return;
    }

    // Anti-cheat: PvP/action packet flood (> 20 actions/sec)
    if (["hit", "pvp_kill", "bag_take", "pay"].includes(m.k)) {
      const nowMs = Date.now();
      const b = ws.ac.buckets;
      if (!b.actStart || nowMs - b.actStart >= 1000) { b.actStart = nowMs; b.actCount = 0; }
      b.actCount++;
      if (b.actCount > 20) {
        if (b.actCount === 21) anticheatStrike(ws, "action_packet_flood", "medium", { perSecond: b.actCount, kind: m.k });
        return;
      }
    }

    if (m.k === "ping") return sendJson(ws, { k: "pong" });

    if (m.k === "hello") {
      const wanted = text(m.name, 24) || ("Wanderer" + Math.floor(100 + Math.random() * 900));
      // tony juice 420 — multiplayer presence fix: identify each connection separately.
      // The same character name on two different devices (e.g. one account opened on two phones)
      // must stay online together and see each other. Only a reconnect from the SAME device
      // replaces the older connection. Older clients that send no device id keep the old
      // same-name replacement so a stale ghost of that client is still cleaned up.
      const did = text(m.did, 64).replace(/[^A-Za-z0-9_-]/g, "");
      ws.did = did || null;
      if (!ws.pid) ws.pid = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      for (const existing of Array.from(room)) {
        if (existing === ws || !existing.playerName) continue;
        const sameDevice = !!(did && existing.did && existing.did === did);
        const legacySameName = !did && !existing.did && existing.playerName.toLowerCase() === wanted.toLowerCase();
        if (sameDevice || legacySameName) {
          existing.replaced = true;
          room.delete(existing);
          broadcast(room, existing, { k: "bye", name: existing.playerName, pid: existing.pid || null, did: existing.did || null });
          try { existing.close(1000, "Reconnected from another session."); } catch (_) {}
        }
      }
      ws.playerName = wanted;
      ws.pos = sanitizePlayerPos(m, null);
      room.add(ws);

      const sim = startRoomSim(roomCode, world);
      const clock = ensureSimClock(world);
      sendJson(ws, { k: "realm", host: "server", room: roomCode, players: room.size, v: 5, pid: ws.pid, did: ws.did, authSim: true });
      broadcast(room, ws, { k: "hello", name: wanted, pid: ws.pid, did: ws.did, ...ws.pos });
      for (const other of room) {
        if (other !== ws && other.playerName && other.pos) sendJson(ws, { k: "pos", name: other.playerName, pid: other.pid || null, did: other.did || null, ...other.pos });
      }
      broadcastAll(room, { k: "online_count", players: room.size });
      pruneBags(bags);
      for (const b of bags.values()) sendJson(ws, { k: "bag", bag: b });
      sendJson(ws, { k: "world_sync", world });
      sendJson(ws, { k: "sim_clock", clock: { phase: +clock.phase.toFixed(4), hour: +clock.hour.toFixed(2), day: clock.day, weather: clock.weather, nextWeatherAt: clock.nextWeatherAt } });
      sendJson(ws, buildClientSnapshot(sim, world, ws));
      sendDepletedNodesToClient(sim, ws);
      return;
    }

    if (!ws.playerName) return;

    if (m.k === "pos") {
      if (!anticheatCheckMovement(ws, m)) return;
      const prevInterior = ws.pos ? (ws.pos.interior || null) : null;
      ws.pos = sanitizePlayerPos(m, ws.pos);
      const nextInterior = ws.pos.interior || null;
      const pkt = { k: "pos", name: ws.playerName, pid: ws.pid || null, did: ws.did || null, ...ws.pos };
      if (prevInterior !== nextInterior) {
        // Interior transition: notify whole room so players in previous zone hide them and players in new zone show them
        broadcast(room, ws, pkt);
        const sim = getRoomSim(roomCode, world);
        sendJson(ws, buildClientSnapshot(sim, world, ws));
      } else {
        // Spatial AOI broadcast to nearby players (same overworld AOI or same interior)
        const payload = JSON.stringify(pkt);
        for (const c of room) {
          if (c === ws || c.readyState !== 1 || !c.playerName) continue;
          if (sameAoiForPlayers(ws, c)) { try { c.send(payload); } catch (_) {} }
        }
      }
      return;
    }

    if (m.k === "sim_resync") {
      const sim = getRoomSim(roomCode, world);
      sendJson(ws, buildClientSnapshot(sim, world, ws));
      sendDepletedNodesToClient(sim, ws);
      return;
    }

    if (m.k === "mob_attack" || m.k === "mob_skill") {
      const nowMs = Date.now();
      const minCd = m.k === "mob_skill" ? 350 : 260;
      if (nowMs - (ws.mobAtkAt || 0) < minCd) return;
      ws.mobAtkAt = nowMs;
      const sim = getRoomSim(roomCode, world);
      const interior = (ws.pos && ws.pos.interior) || null;
      const mob = findSimMob(sim, interior, text(m.mobId, 64));
      if (!mob || mob.hp <= 0) return;
      const px = interior ? (ws.pos.interiorX || 0) : (ws.pos.x || 0);
      const py = interior ? (ws.pos.interiorY || 0) : (ws.pos.y || 0);
      if (simDist(px, py, mob.x, mob.y) > 7.5) return;
      const lv = (ws.pos && ws.pos.level) || 1;
      const maxAllowed = Math.max(35, lv * 22 + 80);
      const dmg = Math.max(1, Math.min(maxAllowed, Math.round(Number(m.dmg) || 10)));
      const crit = !!m.crit;
      const skill = m.skill ? text(m.skill, 32) : undefined;
      mob.hp = Math.max(0, mob.hp - dmg);
      mob.aggro = true;
      mob.targetPid = ws.pid;
      broadcastAoi(room, mob.interior, mob.x, mob.y, {
        k: "mob_dmg", mobId: mob.id, hp: Math.round(mob.hp), maxhp: Math.round(mob.maxhp),
        dmg, crit, skill, by: ws.playerName, byPid: ws.pid, x: mob.x, y: mob.y, interior: mob.interior || null
      });
      if (mob.hp <= 0) {
        mob.rezAt = nowMs + 45000;
        mob.aggro = false;
        mob.targetPid = null;
        mob.moving = false;
        broadcastAoi(room, mob.interior, mob.x, mob.y, {
          k: "mob_die", mobId: mob.id, kind: mob.kind, name: mob.name, xp: mob.xp,
          by: ws.playerName, byPid: ws.pid, x: mob.x, y: mob.y, interior: mob.interior || null
        });
        spawnAuthoritativeLoot(sim, room, mob);
      }
      return;
    }

    if (m.k === "pickup_loot") {
      const sim = getRoomSim(roomCode, world);
      const lootId = text(m.lootId, 64);
      const l = sim.loot.get(lootId);
      if (!l) return; // already picked up atomically by another player
      const interior = (ws.pos && ws.pos.interior) || null;
      if ((l.interior || null) !== interior) return;
      const px = interior ? (ws.pos.interiorX || 0) : (ws.pos.x || 0);
      const py = interior ? (ws.pos.interiorY || 0) : (ws.pos.y || 0);
      if (simDist(px, py, l.x, l.y) > 4.8) return;
      // Atomic delete BEFORE sending response to prevent any duplicate pickup
      sim.loot.delete(lootId);
      sendJson(ws, { k: "pickup_loot_ok", lootId, items: l.items, gold: l.gold, x: l.x, y: l.y, label: l.label });
      broadcastAoi(room, l.interior, l.x, l.y, { k: "world_loot_remove", lootId, by: ws.playerName, byPid: ws.pid });
      return;
    }

    if (m.k === "harvest_node") {
      const sim = getRoomSim(roomCode, world);
      const nodeKey = text(m.nodeKey, 64);
      const kind = text(m.kind, 16) || "node";
      const x = Math.round(Number(m.x) || 0);
      const y = Math.round(Number(m.y) || 0);
      if (!nodeKey || x < 0 || y < 0 || x >= SIM_MAP_W || y >= SIM_MAP_H) return;
      if (ws.pos && !ws.pos.interior && simDist(ws.pos.x, ws.pos.y, x, y) > 6.5) return;
      const nowMs = Date.now();
      const existing = sim.depletedNodes.get(nodeKey);
      if (existing && existing.respawnAt > nowMs) {
        return sendJson(ws, { k: "harvest_node_denied", nodeKey, respawnAt: existing.respawnAt });
      }
      const respawnSec = Math.max(20, Math.min(90, Number(m.respawnSec) || (kind === "tree" ? 75 : 45)));
      const respawnAt = nowMs + respawnSec * 1000;
      sim.depletedNodes.set(nodeKey, { key: nodeKey, kind, x, y, respawnAt, by: ws.playerName });
      sendJson(ws, { k: "harvest_node_ok", nodeKey, kind, x, y, respawnAt, item: text(m.item, 40) });
      broadcastAoi(room, null, x, y, { k: "node_state", nodeKey, kind, x, y, depleted: true, respawnAt, by: ws.playerName });
      return;
    }

    if (m.k === "chat") {
      if (ws.muted) return;
      const msg = { k: "chat", name: ws.playerName, text: text(m.text, 480) };
      if (m.ch === "clan" && m.clan) { msg.ch = "clan"; msg.clan = text(m.clan, 32); }
      return broadcast(room, ws, msg);
    }

    if (m.k === "hit" && Number(m.dmg) > 0 && Date.now() - (ws.hitAt || 0) > 450) {
      ws.hitAt = Date.now();
      const dmg = Math.min(Number(m.dmg), 220);
      for (const c of room) {
        if (c.playerName === m.to) sendJson(c, { k: "hit", from: ws.playerName, to: m.to, dmg, spell: m.spell ? text(m.spell, 24) : undefined });
      }
      return;
    }

    if (m.k === "pvp_kill") {
      const killer = text(m.killer, 24), victim = text(m.victim, 24), skull = text(m.skull, 12) || "none";
      if (killer && victim) broadcastAll(room, { k: "pvp_kill", killer, victim, skull });
      return;
    }

    if (m.k === "bag" && m.bag && typeof m.bag === "object") {
      pruneBags(bags);
      const rawBag = m.bag;
      const id = text(rawBag.id, 32) || ("bag_" + Date.now() + "_" + Math.floor(Math.random() * 9999));
      const items = Array.isArray(rawBag.items)
        ? rawBag.items.slice(0, 80).map((it) => ({ id: text(it.id, 32), qty: Math.max(1, Math.min(9999, Math.round(Number(it.qty) || 1))) })).filter((it) => it.id)
        : [];
      const gold = Math.max(0, Math.min(10000000, Math.round(Number(rawBag.gold) || 0)));
      if (!items.length && gold <= 0) return;
      const bag = { id, x: Number(rawBag.x) || 0, y: Number(rawBag.y) || 0, owner: text(rawBag.owner, 24) || ws.playerName, killer: rawBag.killer ? text(rawBag.killer, 24) : null, skull: text(rawBag.skull, 12) || "none", gold, items, createdAt: Date.now() };
      bags.set(id, bag);
      return broadcast(room, ws, { k: "bag", bag });
    }

    if (m.k === "bag_take" && m.id) {
      const id = text(m.id, 32);
      const b = bags.get(id);
      if (b) {
        if (m.all) bags.delete(id);
        else if (m.gold) b.gold = 0;
        else if (typeof m.idx === "number" && b.items[m.idx]) b.items.splice(m.idx, 1);
        if ((!b.items || !b.items.length) && !(b.gold > 0)) bags.delete(id);
      }
      return broadcast(room, ws, { k: "bag_take", id, by: ws.playerName, all: !!m.all, gold: !!m.gold, idx: typeof m.idx === "number" ? m.idx : undefined });
    }

    if (m.k === "social") {
      const payload = {
        k: "social", op: text(m.op, 32), from: ws.playerName, to: m.to ? text(m.to, 24) : "",
        groupId: m.groupId ? text(m.groupId, 40) : "", groupName: m.groupName ? text(m.groupName, 40) : "",
        clanName: m.clanName ? text(m.clanName, 40) : "",
        members: Array.isArray(m.members) ? m.members.slice(0, 12).map(x => text(x, 24)) : undefined,
        text: m.text ? text(m.text, 180) : ""
      };
      if (payload.to) {
        for (const c of room) if (c.playerName && c.playerName.toLowerCase() === payload.to.toLowerCase()) sendJson(c, payload);
      } else broadcast(room, ws, payload);
      return;
    }

    // --- v5.0 NATIVE MMO SYNC (bounty, auction, house, council_vote, world_boss) ---
    // tony juice 420 — v5.0 MMO realm sync
    if (m.k === "mmo" && m.op) {
      const op = text(m.op, 32);
      const ev = { k: "mmo", op, from: ws.playerName, data: m.data || {} };
      if (op === "bounty_post" && m.data && m.data.target && Number(m.data.amount) > 0) {
        world.bounties.push({ id: text(m.data.id, 32), target: text(m.data.target, 24), amount: Math.round(Number(m.data.amount)), postedBy: ws.playerName, at: Date.now() });
        if (world.bounties.length > 60) world.bounties.shift();
      } else if (op === "bounty_claim" && m.data && m.data.target) {
        world.bounties = world.bounties.filter(b => b.target.toLowerCase() !== String(m.data.target).toLowerCase());
      } else if (op === "auction_list" && m.data && m.data.id) {
        world.auctions.push({ ...m.data, seller: ws.playerName });
        if (world.auctions.length > 100) world.auctions.shift();
      } else if (op === "auction_buy" && m.data && m.data.id) {
        const a = world.auctions.find(x => x.id === m.data.id);
        if (a) {
          a.qty = Math.max(0, (a.qty || 1) - (Number(m.data.qty) || 1));
          if (a.qty <= 0) world.auctions = world.auctions.filter(x => x.id !== m.data.id);
        }
      } else if (op === "auction_cancel" && m.data && m.data.id) {
        world.auctions = world.auctions.filter(x => x.id !== m.data.id);
      } else if (op === "house_update" && m.data && m.data.id) {
        world.houses[text(m.data.id, 40)] = m.data;
      } else if (op === "law_add" && m.data && m.data.title) {
        world.laws.push(m.data);
      } else if (op === "eviction_propose" && m.data && m.data.id) {
        world.evictions.push(m.data);
      } else if (op === "eviction_vote" && m.data && m.data.id) {
        const v = world.evictions.find(x => x.id === m.data.id);
        if (v) Object.assign(v, m.data);
      } else if (op === "boss_sync" && m.data) {
        world.worldBoss = m.data;
      }
      broadcast(room, ws, ev);
      return;
    }

    // tony juice 420 — 2-player pub chess table relay (seat, join, move, resign, draw, leave)
    function cleanupPlayerChess(pname) {
      if (!pname || !world.chessTables) return;
      const low = pname.toLowerCase();
      for (const [tk, tbl] of Object.entries(world.chessTables)) {
        if (!tbl) continue;
        const isW = tbl.white && tbl.white.toLowerCase() === low;
        const isB = tbl.black && tbl.black.toLowerCase() === low;
        if (!isW && !isB) continue;
        const wasPlaying = tbl.status === "playing";
        const opp = isW ? tbl.black : tbl.white;
        delete world.chessTables[tk];
        const out = { k: "chess", op: "chess_leave", tableKey: tk, pubId: tbl.pubId, tableId: tbl.tableId, by: pname, wasPlaying, opponent: opp || null };
        for (const c of room) sendJson(c, out);
      }
    }

    if (m.k === "chess" && m.op) {
      if (!world.chessTables || typeof world.chessTables !== "object") world.chessTables = {};
      const op = text(m.op, 24);
      const tableKey = text(m.tableKey || ((m.pubId || "") + ":" + (m.tableId || "")), 64);
      const pubId = text(m.pubId || (tableKey.split(":")[0] || ""), 40);
      const tableId = text(m.tableId || (tableKey.split(":")[1] || ""), 20);
      const wager = Math.max(0, Math.min(1000000, Math.floor(Number(m.wager) || 0)));

      if (op === "chess_state_req") {
        sendJson(ws, { k: "chess", op: "chess_state", tables: world.chessTables });
        return;
      }
      if (!tableKey || !ws.playerName) return;

      if (op === "chess_seat") {
        const cur = world.chessTables[tableKey];
        if (cur && cur.status === "playing") {
          sendJson(ws, { k: "chess", op: "chess_error", tableKey, text: "A match is already in progress at this table." });
          return;
        }
        if (cur && cur.status === "waiting" && cur.white && cur.white.toLowerCase() !== ws.playerName.toLowerCase()) {
          sendJson(ws, { k: "chess", op: "chess_error", tableKey, text: cur.white + " is already seated here. Join as Black instead!" });
          return;
        }
        // Leave any other table this player was seated at
        cleanupPlayerChess(ws.playerName);
        const tbl = {
          tableKey, pubId, tableId,
          white: ws.playerName, black: null,
          wager, status: "waiting", turn: "w",
          moves: [], matchId: null, updatedAt: Date.now()
        };
        world.chessTables[tableKey] = tbl;
        for (const c of room) sendJson(c, { k: "chess", op: "chess_table_update", table: tbl });
        return;
      }

      if (op === "chess_join") {
        const tbl = world.chessTables[tableKey];
        if (!tbl || tbl.status !== "waiting" || !tbl.white) {
          sendJson(ws, { k: "chess", op: "chess_error", tableKey, text: "No player is waiting at this chess table." });
          return;
        }
        if (tbl.white.toLowerCase() === ws.playerName.toLowerCase()) {
          sendJson(ws, { k: "chess", op: "chess_error", tableKey, text: "You are already seated as White at this table." });
          return;
        }
        tbl.black = ws.playerName;
        tbl.status = "playing";
        tbl.turn = "w";
        tbl.moves = [];
        tbl.matchId = "cm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
        tbl.updatedAt = Date.now();
        for (const c of room) sendJson(c, { k: "chess", op: "chess_start", table: tbl });
        return;
      }

      if (op === "chess_move") {
        const tbl = world.chessTables[tableKey];
        if (!tbl || tbl.status !== "playing") return;
        const isW = tbl.white && tbl.white.toLowerCase() === ws.playerName.toLowerCase();
        const isB = tbl.black && tbl.black.toLowerCase() === ws.playerName.toLowerCase();
        if (!isW && !isB) return;
        const expected = tbl.turn === "w" ? isW : isB;
        if (!expected) return;
        const mv = {
          from: text(m.from, 4),
          to: text(m.to, 4),
          promo: m.promo ? text(m.promo, 2) : null,
          by: ws.playerName
        };
        if (!mv.from || !mv.to) return;
        tbl.moves.push(mv);
        tbl.turn = tbl.turn === "w" ? "b" : "w";
        tbl.updatedAt = Date.now();
        for (const c of room) sendJson(c, { k: "chess", op: "chess_move", tableKey, pubId: tbl.pubId, tableId: tbl.tableId, matchId: tbl.matchId, from: mv.from, to: mv.to, promo: mv.promo, by: ws.playerName, turn: tbl.turn });
        return;
      }

      if (op === "chess_resign" || op === "chess_draw" || op === "chess_draw_accept" || op === "chess_end") {
        const tbl = world.chessTables[tableKey];
        if (!tbl) return;
        const isW = tbl.white && tbl.white.toLowerCase() === ws.playerName.toLowerCase();
        const isB = tbl.black && tbl.black.toLowerCase() === ws.playerName.toLowerCase();
        if (!isW && !isB) return;
        if (op === "chess_draw") {
          for (const c of room) sendJson(c, { k: "chess", op: "chess_draw_offer", tableKey, by: ws.playerName });
          return;
        }
        const winner = op === "chess_resign"
          ? (isW ? tbl.black : tbl.white)
          : (op === "chess_draw_accept" ? null : (m.winner ? text(m.winner, 24) : null));
        const reason = op === "chess_resign" ? "resign" : (op === "chess_draw_accept" ? "draw" : text(m.reason || "end", 24));
        const snap = { ...tbl };
        delete world.chessTables[tableKey];
        for (const c of room) sendJson(c, { k: "chess", op: "chess_end", tableKey, pubId: snap.pubId, tableId: snap.tableId, matchId: snap.matchId, white: snap.white, black: snap.black, wager: snap.wager, winner, reason, by: ws.playerName });
        return;
      }

      if (op === "chess_leave") {
        cleanupPlayerChess(ws.playerName);
        return;
      }
      return;
    }

    // tony juice 420 — shared color-coded map markers relay (Clan / Friends)
    if (m.k === "map_marker_sync") {
      const op = m.op === "remove" ? "remove" : "add";
      const src = m.marker && typeof m.marker === "object" ? m.marker : {};
      const cleanMarker = op === "add" ? {
        id: text(src.id, 40), x: Math.round(Number(src.x) || 0), y: Math.round(Number(src.y) || 0),
        color: text(src.color, 12) || "Gold", type: text(src.type, 16) || "waypoint", label: text(src.label, 18),
        by: ws.playerName, clan: !!src.clan, friends: !!src.friends, clanName: text(src.clanName, 40), at: Date.now()
      } : null;
      if (op === "add" && (!cleanMarker.id || (!cleanMarker.clan && !cleanMarker.friends))) return;
      const out = { k: "map_marker_sync", op, from: ws.playerName, id: text(m.id || src.id, 40), marker: cleanMarker, recipients: Array.isArray(m.recipients) ? m.recipients.slice(0, 60).map((n) => text(n, 24)) : [] };
      for (const c of room) {
        if (c === ws || !c.playerName) continue;
        if (out.recipients.length && !out.recipients.some((n) => n && n.toLowerCase() === c.playerName.toLowerCase())) continue;
        sendJson(c, out);
      }
      return;
    }

    if (m.k === "pay" && Number.isFinite(Number(m.amt)) && Number(m.amt) > 0) {
      for (const c of room) if (c.playerName === m.to) sendJson(c, { k: "pay", to: m.to, from: ws.playerName, amt: Number(m.amt) });
      return;
    }

    if (m.k === "bye") {
      if (ws.playerName && world.chessTables) { const low = ws.playerName.toLowerCase(); for (const [tk, tbl] of Object.entries(world.chessTables)) { if (tbl && ((tbl.white && tbl.white.toLowerCase() === low) || (tbl.black && tbl.black.toLowerCase() === low))) { const opp = tbl.white && tbl.white.toLowerCase() === low ? tbl.black : tbl.white; delete world.chessTables[tk]; for (const c of room) sendJson(c, { k: "chess", op: "chess_leave", tableKey: tk, pubId: tbl.pubId, tableId: tbl.tableId, by: ws.playerName, wasPlaying: tbl.status === "playing", opponent: opp || null }); } } }
      room.delete(ws);
      broadcast(room, ws, { k: "bye", name: ws.playerName, pid: ws.pid || null, did: ws.did || null });
      broadcastAll(room, { k: "online_count", players: room.size });
      ws.playerName = null;
      return;
    }

    if (m.k === "admin") {
      const tell = (c, op, extra) => sendJson(c, { k: "adm", op, ...(extra || {}) });
      if (m.op === "login") {
        if (m.token) {
          DB.getSessionAccount(String(m.token)).then((acc) => {
            if (acc && isAdminEmail(acc.email)) {
              ws.admin = true;
              tell(ws, "ok");
            } else {
              tell(ws, "note", { text: "Account does not have administrator privileges." });
            }
          }).catch(() => {});
          return;
        }
        ws.tries = (ws.tries || 0) + 1;
        if (ws.tries > 5) return ws.close(4001, "Too many attempts.");
        const envKey = process.env.ADMIN_KEY || "";
        ws.admin = (envKey && m.value === envKey) || fnv(m.value) === 3057655744;
        return ws.admin ? tell(ws, "ok") : tell(ws, "note", { text: "Wrong administrator password." });
      }
      if (!ws.admin) return;
      const who = text(m.target, 24);
      const target = [...room].find((c) => c.playerName && c.playerName.toLowerCase() === who.toLowerCase());
      if (m.op === "list") return tell(ws, "list", { list: [...room].map((c) => c.playerName).filter(Boolean) });
      if (m.op === "announce") { for (const c of room) tell(c, "note", { text: "Announcement: " + text(m.value, 200) }); return; }
      if (!target) return tell(ws, "note", { text: "No player by that name is here." });
      if (m.op === "kick") return target.close(4001, "You were kicked.");
      if (m.op === "mute") { target.muted = !target.muted; return tell(ws, "note", { text: target.muted ? "Muted." : "Unmuted." }); }
      if (m.op === "freeze") return tell(target, "freeze");
      if (m.op === "heal") return tell(target, "heal");
      if (m.op === "gold") return tell(target, "gold", { n: Number(m.value) || 0 });
      if (m.op === "item") return tell(target, "item", { id: text(m.value, 32) });
      if (m.op === "goto" && target.pos) return tell(ws, "tp", target.pos);
      if (m.op === "summon" && ws.pos) return tell(ws, "tp", ws.pos);
    }
  });

  ws.on("close", () => {
    if (ws.playerName && world.chessTables) { const low = ws.playerName.toLowerCase(); for (const [tk, tbl] of Object.entries(world.chessTables)) { if (tbl && ((tbl.white && tbl.white.toLowerCase() === low) || (tbl.black && tbl.black.toLowerCase() === low))) { const opp = tbl.white && tbl.white.toLowerCase() === low ? tbl.black : tbl.white; delete world.chessTables[tk]; for (const c of room) sendJson(c, { k: "chess", op: "chess_leave", tableKey: tk, pubId: tbl.pubId, tableId: tbl.tableId, by: ws.playerName, wasPlaying: tbl.status === "playing", opponent: opp || null }); } } }
    room.delete(ws);
    if (ws.playerName && !ws.replaced) {
      broadcast(room, ws, { k: "bye", name: ws.playerName, pid: ws.pid || null, did: ws.did || null });
      broadcastAll(room, { k: "online_count", players: room.size });
    }
    if (room.size === 0) { stopRoomSim(roomCode); rooms.delete(roomCode); }
  });
});

// Persist default room world_state to PostgreSQL / local DB every 60s
const worldSaver = setInterval(async () => {
  try {
    const w = roomWorld.get(DEFAULT_ROOM);
    if (w) await DB.setWorldState("room_" + DEFAULT_ROOM, w);
  } catch (_) {}
}, 60000);

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch (_) {}
  }
}, 30000);

wss.on("close", () => { clearInterval(heartbeat); clearInterval(worldSaver); });

initDb().then(async () => {
  try {
    const saved = await DB.getWorldState("room_" + DEFAULT_ROOM);
    if (saved && typeof saved === "object") roomWorld.set(DEFAULT_ROOM, Object.assign(defaultWorldData(), saved));
  } catch (_) {}
  server.listen(PORT, "0.0.0.0", () => {
    console.log("Tony's Life v5.0 server listening on port " + PORT + " (db: " + dbMode + ", default room: " + DEFAULT_ROOM + ")");
  });
});
