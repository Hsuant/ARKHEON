import { preparePostIndex } from "./postIndex.ts";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

let connection:DatabaseSync | undefined;

export function databasePath() {
  return path.resolve(process.env.ARKHEON_DATA_DIR || ".arkheon","site.sqlite");
}

export function hasDatabase() {
  return !!connection || existsSync(databasePath());
}

export function database() {
  if (connection) return connection;
  const file = databasePath();
  const dir = path.dirname(file);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS administrator (
      id INTEGER PRIMARY KEY CHECK (id=1), salt TEXT NOT NULL, hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, retry INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS comment_filter (
      id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL CHECK(revision>0),
      words TEXT NOT NULL CHECK(length(words)<=2499)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT, article TEXT NOT NULL, title TEXT NOT NULL,
      parent INTEGER REFERENCES comments(id) ON DELETE CASCADE,
      name TEXT NOT NULL, text TEXT NOT NULL, createdAt INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','hidden')),
      pinned INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS comments_article ON comments(article,status,parent,pinned,id);
    CREATE INDEX IF NOT EXISTS comments_thread ON comments(parent,status,id);
    CREATE INDEX IF NOT EXISTS comments_queue ON comments(status,id);
    CREATE INDEX IF NOT EXISTS comments_recent ON comments(createdAt);
    CREATE TRIGGER IF NOT EXISTS comments_check_insert BEFORE INSERT ON comments BEGIN
      SELECT RAISE(ABORT,'invalid comment parent') WHERE NEW.parent IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM comments WHERE id=NEW.parent AND article=NEW.article AND parent IS NULL AND status='approved'
      );
      SELECT RAISE(ABORT,'invalid comment pin') WHERE NEW.pinned<>0 AND
        (NEW.pinned<>1 OR NEW.parent IS NOT NULL OR NEW.status<>'approved');
    END;
    CREATE TRIGGER IF NOT EXISTS comments_check_update BEFORE UPDATE ON comments BEGIN
      SELECT RAISE(ABORT,'immutable comment target')
        WHERE NEW.article IS NOT OLD.article OR NEW.parent IS NOT OLD.parent;
      SELECT RAISE(ABORT,'invalid comment pin') WHERE NEW.pinned<>0 AND
        (NEW.pinned<>1 OR NEW.parent IS NOT NULL OR NEW.status<>'approved');
    END;
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
      alt TEXT NOT NULL, createdAt INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
      originalSize INTEGER NOT NULL, size INTEGER NOT NULL, image BLOB NOT NULL, thumb BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS media_created ON media(createdAt DESC);
    CREATE TABLE IF NOT EXISTS media_categories (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS media_cleanup (id TEXT PRIMARY KEY, storage TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS media_refs (
      owner TEXT NOT NULL, ownerId TEXT NOT NULL, version TEXT NOT NULL, slot TEXT NOT NULL,
      mediaId TEXT NOT NULL REFERENCES media(id) ON DELETE RESTRICT, title TEXT NOT NULL,
      PRIMARY KEY(owner,ownerId,version,slot,mediaId)
    );
    CREATE INDEX IF NOT EXISTS media_usage ON media_refs(mediaId,version);
    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY, draft TEXT NOT NULL, published TEXT, revision INTEGER NOT NULL,
      savedAt INTEGER NOT NULL, publishedAt INTEGER
    );
    CREATE TABLE IF NOT EXISTS traffic (
      day TEXT NOT NULL, target TEXT NOT NULL, source TEXT NOT NULL, views INTEGER NOT NULL,
      sessions INTEGER NOT NULL, PRIMARY KEY(day,target,source)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS visit_keys (
      digest TEXT PRIMARY KEY, target TEXT NOT NULL, last INTEGER NOT NULL, hits INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS visit_expiry ON visit_keys(last);
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY, at INTEGER NOT NULL, area TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, revision INTEGER NOT NULL, savedAt INTEGER NOT NULL,
      draft TEXT NOT NULL, live TEXT, publishedAt INTEGER, changed INTEGER NOT NULL, cover BLOB
    );
    CREATE TABLE IF NOT EXISTS post_history (
      id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, revision INTEGER NOT NULL,
      savedAt INTEGER NOT NULL, title TEXT NOT NULL, published INTEGER NOT NULL, draft TEXT NOT NULL,
      PRIMARY KEY(id,revision)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS plugin_rollback (
      singleton INTEGER PRIMARY KEY CHECK(singleton=1), snapshot TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS documents (
      name TEXT PRIMARY KEY, revision INTEGER NOT NULL, draft TEXT NOT NULL,
      published TEXT, savedAt INTEGER NOT NULL, publishedAt INTEGER
    );
  `);
  try {
    db.exec("BEGIN IMMEDIATE");
    if (!db.prepare("SELECT 1 FROM pragma_table_info('administrator') WHERE name='username'").get())
      db.exec(`ALTER TABLE administrator ADD COLUMN username TEXT NOT NULL DEFAULT 'admin';
        ALTER TABLE administrator ADD COLUMN mustReset INTEGER NOT NULL DEFAULT 0;`);
    if (!db.prepare("SELECT 1 FROM pragma_table_info('media') WHERE name='storage'").get()) {
      db.exec(`
        ALTER TABLE media ADD COLUMN storage TEXT NOT NULL DEFAULT 'sqlite';
        INSERT OR IGNORE INTO media_categories SELECT DISTINCT category FROM media;
        INSERT OR IGNORE INTO media_categories VALUES ('未分类');
      `);
    }
    if (!db.prepare("SELECT 1 FROM pragma_table_info('comments') WHERE name='ownerReplyTo'").get())
      db.exec("ALTER TABLE comments ADD COLUMN ownerReplyTo INTEGER REFERENCES comments(id) ON DELETE CASCADE");
    db.exec(`
      CREATE INDEX IF NOT EXISTS comments_owner_target ON comments(ownerReplyTo) WHERE ownerReplyTo IS NOT NULL;
      CREATE TRIGGER IF NOT EXISTS comments_owner_insert BEFORE INSERT ON comments
      WHEN NEW.ownerReplyTo IS NOT NULL BEGIN
        SELECT RAISE(ABORT,'invalid owner reply') WHERE NEW.status<>'approved' OR NEW.name<>'ARKHEON'
          OR NOT EXISTS (SELECT 1 FROM comments t WHERE t.id=NEW.ownerReplyTo AND t.article=NEW.article
            AND t.ownerReplyTo IS NULL AND t.status='approved' AND coalesce(t.parent,t.id)=NEW.parent);
      END;
      CREATE TRIGGER IF NOT EXISTS comments_owner_identity BEFORE UPDATE OF ownerReplyTo,name ON comments
      WHEN NEW.ownerReplyTo IS NOT OLD.ownerReplyTo OR NEW.name IS NOT OLD.name BEGIN
        SELECT RAISE(ABORT,'immutable comment identity');
      END;
      COMMIT;
    `);
    preparePostIndex(db);
  } catch (error) {
    db.close();
    throw error;
  }
  connection = db;
  return db;
}

// Only public projections enter this bounded cache. Other processes can commit
// between requests, so validate the connection's data_version before every hit.
const cache = new Map<string,unknown>();
let version = 0;
export function invalidatePublic(key:string) {
  cache.delete(key);
}

export function publicRead<T>(key:string,read:()=>T):T {
  if (!hasDatabase()) return read();
  const current = Number(database().prepare("PRAGMA data_version").get()!.data_version);
  if (current!==version) {
    cache.clear();
    version = current;
  }
  if (cache.has(key)) return cache.get(key) as T;
  const value = read();
  if (value!=null) {
    if (cache.size>=48) cache.delete(cache.keys().next().value!);
    cache.set(key,value);
  }
  return value;
}

export function transaction<T>(write:()=>T):T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = write();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
