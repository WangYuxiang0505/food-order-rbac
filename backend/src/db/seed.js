const bcrypt = require('bcrypt')
const { get, run, transaction, closeDb } = require('./index')
const { migrate } = require('./schema')

// 仅本地测试。正式环境不要用这组账号，也不要把明文写进业务日志
const TEST_PASSWORD = '123456'

const ROLES = [
  { code: 'customer', name: '顾客' },
  { code: 'merchant', name: '商家' },
  { code: 'admin', name: '运维' },
]

const ACCOUNTS = [
  { username: 'customer', role: 'customer', nickname: '测试顾客', phone: '13800000001' },
  { username: 'merchant', role: 'merchant', nickname: '测试商家', phone: '13800000002' },
  { username: 'admin', role: 'admin', nickname: '测试运维', phone: '13800000003' },
]

const SHOP = {
  name: '测试小食堂',
  address: '测试路 1 号',
  phone: '010-00000000',
}

// price 单位是分，stock 是可售份数，和 dish 表一致
const DISHES = [
  { name: '番茄鸡蛋面', price: 1800, stock: 100, description: '番茄鸡蛋打卤，配一碗面' },
  { name: '红烧牛肉饭', price: 2600, stock: 100, description: '牛肉烧软，配米饭' },
  { name: '紫菜蛋花汤', price: 600, stock: 100, description: '清汤，紫菜和蛋花' },
  { name: '可乐', price: 400, stock: 100, description: '冰镇可乐' },
]

/**
 * 当前时间。全库统一存 UTC ISO8601，避免 SQLite 的 localtime 和 JS 时区不一致。
 * @returns {string}
 */
function now() {
  return new Date().toISOString()
}

/**
 * 角色按 code 去重。已存在则复用 id，方便种子脚本重复执行。
 * @param {{ code: string, name: string }} role
 * @returns {number}
 */
function ensureRole(role) {
  const timestamp = now()
  run(
    `INSERT INTO role (code, name, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(code) DO NOTHING`,
    [role.code, role.name, timestamp],
  )
  const row = get('SELECT id FROM role WHERE code = ?', [role.code])
  return row.id
}

/**
 * 测试账号按 username 去重。密码只在第一次插入时做 bcrypt，避免重复跑种子把哈希换掉。
 * @param {{ username: string, role: string, nickname: string, phone: string }} account
 * @param {Map<string, number>} roleIds
 * @returns {number}
 */
function ensureUser(account, roleIds) {
  const existing = get('SELECT id FROM user WHERE username = ?', [account.username])
  if (existing) return existing.id

  const timestamp = now()
  const passwordHash = bcrypt.hashSync(TEST_PASSWORD, 10)
  const result = run(
    `INSERT INTO user (
       username, password_hash, role_id, nickname, phone, status, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
    [account.username, passwordHash, roleIds.get(account.role), account.nickname, account.phone, timestamp, timestamp],
  )
  return Number(result.lastInsertRowid)
}

/**
 * 商家名下的测试店。用 (owner_user_id, name) 唯一约束判断是否已经种过。
 * @param {number} ownerUserId
 * @returns {number}
 */
function ensureShop(ownerUserId) {
  const existing = get(
    'SELECT id FROM shop WHERE owner_user_id = ? AND name = ?',
    [ownerUserId, SHOP.name],
  )
  if (existing) return existing.id

  const timestamp = now()
  const result = run(
    `INSERT INTO shop (name, owner_user_id, address, phone, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'open', ?, ?)`,
    [SHOP.name, ownerUserId, SHOP.address, SHOP.phone, timestamp, timestamp],
  )
  return Number(result.lastInsertRowid)
}

/**
 * 菜品按店铺 + 菜名去重。
 * @param {number} shopId
 * @param {{ name: string, price: number, description: string }} dish
 */
function ensureDish(shopId, dish) {
  const timestamp = now()
  run(
    `INSERT INTO dish (shop_id, name, price, stock, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'on', ?, ?)
     ON CONFLICT(shop_id, name) DO NOTHING`,
    [shopId, dish.name, dish.price, dish.stock, dish.description, timestamp, timestamp],
  )
}

/**
 * 写入角色、三个测试账号、一家店和菜品。
 * 先 migrate：种子依赖表已经存在。数据本身再包一个事务，账号插到一半失败时整批撤回。
 */
function seed() {
  migrate()
  transaction(() => {
    const roleIds = new Map(ROLES.map((role) => [role.code, ensureRole(role)]))
    const userIds = new Map(ACCOUNTS.map((account) => [account.username, ensureUser(account, roleIds)]))
    const shopId = ensureShop(userIds.get('merchant'))
    for (const dish of DISHES) {
      ensureDish(shopId, dish)
    }
  })
}

if (require.main === module) {
  try {
    seed()
    console.log('种子数据已就绪')
    console.log(`测试密码（仅本地）：${TEST_PASSWORD}`)
    console.log('顾客 customer / 商家 merchant / 运维 admin')
    console.log(`店铺：${SHOP.name}（店主 merchant）`)
    console.log(`菜品：${DISHES.map((dish) => dish.name).join('、')}`)
  } finally {
    closeDb()
  }
}

module.exports = {
  seed,
  TEST_PASSWORD,
}
