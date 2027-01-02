-- Avisos de Resúmenes TV: quién quiere aviso y de qué equipos
CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, creado TEXT, avisos INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS eq (endpoint TEXT NOT NULL, equipo TEXT NOT NULL, PRIMARY KEY (endpoint, equipo));
CREATE INDEX IF NOT EXISTS eq_equipo ON eq (equipo);
CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT);
-- Sorteo de enero de 2027: un código por dispositivo que guarda equipos (sin datos personales)
CREATE TABLE IF NOT EXISTS sorteo (id TEXT PRIMARY KEY, codigo TEXT UNIQUE NOT NULL, equipos TEXT, avisos INTEGER DEFAULT 0, creado TEXT, actualizado TEXT);
