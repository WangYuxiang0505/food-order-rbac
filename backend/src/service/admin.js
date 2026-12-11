const bcrypt = require('bcrypt')
const { get, all, run, transaction } = require('../db')
const { AppError } = require('../middleware/error')
const { listOrders } = require('./order')

/**
 * @returns {string}
 */
function now() {
  return new Date().toISOString()
}

/**
 * 把分组计数补成固定字段，没有数据的状态也返回 0。
 * @param {Array<{ key: string, count: number }>} rows
 * @param {string[]} keys
 */
function fillCounts(rows, keys) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]))
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(counts, row.key)) counts[row.key] = row.count
  }
  counts.total = keys.reduce((sum, key) => sum + counts[key], 0)
  return counts
}

/**
 * 运维首页用的汇总。不接收筛选条件，避免和列表接口的查询参数搅在一起。
 */
function getOverview() {
  const users = fillCounts(
    all(
      `SELECT r.code AS key, count(*) AS count
       FROM user u
       JOIN role r ON r.id = u.role_id
       GROUP BY r.code`,
    ),
    ['customer', 'merchant', 'admin'],
  )
  const shops = fillCounts(
    all('SELECT status AS key, count(*) AS count FROM shop GROUP BY status'),
    ['open', 'closed'],
  )
  const dishes = fillCounts(
    all('SELECT status AS key, count(*) AS count FROM dish GROUP BY status'),
    ['on', 'off'],
  )
  const orderRows = all(
    'SELECT status AS key, count(*) AS count, coalesce(sum(total_amount), 0) AS amount FROM "order" GROUP BY status',
  )
  const orders = fillCounts(orderRows, ['pending', 'paid', 'accepted', 'completed', 'cancelled'])
  orders.totalAmount = orderRows.reduce((sum, row) => sum + row.amount, 0)
  return { users, shops, dishes, orders }
}

/**
 * 全部店铺，带店主账号。status 来自查询串，不传则含打烊店。
 * @param {string | undefined} status
 */
function listAllShops(status) {
  const where = status ? 'WHERE s.status = ?' : ''
  const params = status ? [status] : []
  return all(
    `SELECT s.id, s.name, s.address, s.phone, s.status,
            u.id AS ownerUserId, u.username AS ownerUsername, u.nickname AS ownerNickname
     FROM shop s
     JOIN user u ON u.id = s.owner_user_id
     ${where}
     ORDER BY s.id ASC`,
    params,
  )
}

/**
 * 全部订单。复用订单查询，但调用方必须已经是运维，这里不再按店铺收窄。
 * @param {{ id: number, role: string, shopIds: number[] }} user
 * @param {string | undefined} status
 */
function listAllOrders(user, status) {
  return listOrders(user, status)
}

/**
 * 创建商家并绑定一家店。两步放在同一个事务里，店主触发器要求账号已经是启用中的商家。
 * 密码在事务外先哈希，避免在同步事务里写异步 bcrypt。
 * @param {{ username: string, password: string, nickname: string, phone?: string, shop: { name: string, address: string, phone: string, status: string } }} input
 */
async function createMerchant(input) {
  const passwordHash = await bcrypt.hash(input.password, 10)
  return transaction(() => {
    const role = get("SELECT id FROM role WHERE code = 'merchant'")
    if (!role) throw new AppError('商家角色未初始化', 500, 500)

    const duplicated = get('SELECT id FROM user WHERE username = ?', [input.username])
    if (duplicated) throw new AppError('用户名已存在', 400, 400)

    const timestamp = now()
    const userResult = run(
      `INSERT INTO user (username, password_hash, role_id, nickname, phone, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
      [input.username, passwordHash, role.id, input.nickname, input.phone || null, timestamp, timestamp],
    )
    const userId = Number(userResult.lastInsertRowid)
    const shop = input.shop
    const shopResult = run(
      `INSERT INTO shop (name, owner_user_id, address, phone, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [shop.name, userId, shop.address, shop.phone, shop.status, timestamp, timestamp],
    )

    return {
      user: {
        id: userId,
        username: input.username,
        nickname: input.nickname,
        phone: input.phone || null,
        role: 'merchant',
        status: 'active',
      },
      shop: {
        id: Number(shopResult.lastInsertRowid),
        name: shop.name,
        ownerUserId: userId,
        address: shop.address,
        phone: shop.phone,
        status: shop.status,
      },
    }
  })
}

module.exports = {
  getOverview,
  listAllShops,
  listAllOrders,
  createMerchant,
}
