const fs = require('fs')
const path = require('path')
const Database = require('better-sqlite3')
const config = require('../config')

/**
 * 打开进程内唯一的 SQLite 连接。
 * better-sqlite3 是同步驱动，按请求反复 open/close 没有收益，还会把文件锁住。
 * @returns {import('better-sqlite3').Database}
 */
function openDatabase() {
  fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true })
  const db = new Database(config.sqlitePath)

  // SQLite 默认不检查外键。后续用户、角色、订单会互相引用，必须在这条连接上打开
  db.pragma('foreign_keys = ON')
  // WAL 让读不被单条写事务堵住，适合点单这种读多写少的访问
  db.pragma('journal_mode = WAL')
  return db
}

const db = openDatabase()

/**
 * 进程退出前关闭连接，把 WAL 检查点写回主库文件。
 */
function closeDb() {
  if (db.open) db.close()
}

module.exports = {
  db,
  closeDb,
}
