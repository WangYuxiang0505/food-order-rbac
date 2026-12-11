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
  // 下单会抢写锁。等到 5 秒，避免另一单还没提交时直接失败
  db.pragma('busy_timeout = 5000')
  return db
}

const db = openDatabase()

/**
 * 进程退出前关闭连接，把 WAL 检查点写回主库文件。
 */
function closeDb() {
  if (db.open) db.close()
}

/**
 * better-sqlite3 在不需要参数时不接受空数组，这里统一消化掉。
 * @param {unknown[] | undefined} params
 * @returns {unknown[]}
 */
function bind(params) {
  return params && params.length ? params : []
}

/**
 * 执行 INSERT / UPDATE / DELETE。
 * 返回值里的 changes 是影响行数，lastInsertRowid 是本次自增主键。
 * @param {string} sql
 * @param {unknown[]} [params]
 * @returns {import('better-sqlite3').RunResult}
 */
function run(sql, params) {
  const values = bind(params)
  const stmt = db.prepare(sql)
  return values.length ? stmt.run(values) : stmt.run()
}

/**
 * 查一行。没有记录时返回 undefined，由调用方决定是抛错还是当成未登录、未找到。
 * @param {string} sql
 * @param {unknown[]} [params]
 * @returns {unknown}
 */
function get(sql, params) {
  const values = bind(params)
  const stmt = db.prepare(sql)
  return values.length ? stmt.get(values) : stmt.get()
}

/**
 * 查多行。没有记录时返回空数组，而不是 null。
 * @param {string} sql
 * @param {unknown[]} [params]
 * @returns {unknown[]}
 */
function all(sql, params) {
  const values = bind(params)
  const stmt = db.prepare(sql)
  return values.length ? stmt.all(values) : stmt.all()
}

/**
 * 同步事务。fn 里只能写同步的 SQL，抛错会整批回滚。
 * better-sqlite3 遇到嵌套调用会自动降成 savepoint，建表脚本里不要再手动 BEGIN。
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
function transaction(fn) {
  return db.transaction(fn)()
}

/**
 * 一开始就申请写锁的事务。下单扣库存用它。
 * 默认的 deferred 会先读库存再升级写锁，两个请求可能读到同一份库存。
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
function transactionImmediate(fn) {
  return db.transaction(fn).immediate()
}

module.exports = {
  db,
  closeDb,
  run,
  get,
  all,
  transaction,
  transactionImmediate,
}
