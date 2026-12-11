const { get, all, run, transactionImmediate } = require('../db')
const { AppError } = require('../middleware/error')
const { singleFlight } = require('./lock')

const MAX_QUANTITY = 99
const REPEAT_WINDOW_MS = 3000
const recentPlace = new Map()

const STATUS_LABEL = {
  pending: '待接单',
  paid: '已支付',
  accepted: '已接单',
  completed: '已完成',
  cancelled: '已取消',
}

// 商家只能沿这些边走。完成和取消是终点，不能再改，也不能从待接单直接完成
const MERCHANT_TRANSITIONS = {
  pending: ['accepted', 'cancelled'],
  paid: ['accepted', 'cancelled'],
  accepted: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

/**
 * @returns {string}
 */
function now() {
  return new Date().toISOString()
}

/**
 * 业务单号。时间戳加用户 id，避免并发下单撞车。
 * @param {number} userId
 */
function makeOrderNo(userId) {
  const suffix = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
  return `D${Date.now()}${userId}${suffix}`
}

/**
 * @param {object} row
 */
function mapOrder(row) {
  return {
    id: row.id,
    orderNo: row.order_no,
    userId: row.user_id,
    customerName: row.customer_name,
    shopId: row.shop_id,
    shopName: row.shop_name,
    status: row.status,
    totalAmount: row.total_amount,
    remark: row.remark,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const ORDER_FROM = `
  FROM "order" o
  JOIN user u ON u.id = o.user_id
  JOIN shop s ON s.id = o.shop_id
`

const ORDER_SELECT = `
  SELECT o.id, o.order_no, o.user_id, u.nickname AS customer_name,
         o.shop_id, s.name AS shop_name, o.status, o.total_amount, o.remark,
         o.created_at, o.updated_at
  ${ORDER_FROM}
`

/**
 * 订单是否属于当前登录者。不属于时也返回「不存在」，避免拿订单 id 试探别人的单。
 * @param {object} order mapOrder 的结果
 * @param {{ id: number, role: string, shopIds: number[] }} user
 */
function assertCanView(order, user) {
  if (user.role === 'admin') return
  if (user.role === 'customer' && order.userId === user.id) return
  if (user.role === 'merchant' && user.shopIds.includes(order.shopId)) return
  throw new AppError('订单不存在', 404, 404)
}

/**
 * @param {number} orderId
 */
function findOrderItems(orderId) {
  return all(
    `SELECT id, dish_id AS dishId, dish_name AS dishName,
            unit_price AS unitPrice, quantity, subtotal
     FROM order_item
     WHERE order_id = ?
     ORDER BY id ASC`,
    [orderId],
  )
}

/**
 * @param {number} orderId
 * @param {{ id: number, role: string, shopIds: number[] }} user
 */
function getOrder(orderId, user) {
  const row = get(`${ORDER_SELECT} WHERE o.id = ?`, [orderId])
  if (!row) throw new AppError('订单不存在', 404, 404)
  const order = mapOrder(row)
  assertCanView(order, user)
  return { ...order, items: findOrderItems(orderId) }
}

/**
 * 顾客看自己的，商家看本店的，运维看全部。status 来自查询串，已经过 zod。
 * @param {{ id: number, role: string, shopIds: number[] }} user
 * @param {string | undefined} status
 */
function listOrders(user, status) {
  const where = []
  const params = []
  if (user.role === 'customer') {
    where.push('o.user_id = ?')
    params.push(user.id)
  } else if (user.role === 'merchant') {
    if (user.shopIds.length === 0) return []
    where.push(`o.shop_id IN (${user.shopIds.map(() => '?').join(', ')})`)
    params.push(...user.shopIds)
  }
  if (status) {
    where.push('o.status = ?')
    params.push(status)
  }
  const sql = `${ORDER_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC`
  return all(sql, params).map(mapOrder)
}

/**
 * 用购物车生成订单，并在同一事务里扣库存、清空购物车。
 * 扣减语句带 stock >= 数量。条件不满足就回滚，不会出现库存被扣成负数。
 * @param {number} userId
 * @param {string} remark
 */
function placeOrder(userId, remark) {
  return transactionImmediate(() => {
    const lines = all(
      `SELECT c.dish_id, c.quantity, c.shop_id, d.name, d.price, d.status, s.status AS shop_status
       FROM cart c
       JOIN dish d ON d.id = c.dish_id
       JOIN shop s ON s.id = c.shop_id
       WHERE c.user_id = ?
       ORDER BY c.id ASC`,
      [userId],
    )
    if (lines.length === 0) throw new AppError('购物车是空的', 400, 400)

    for (const line of lines) {
      // 负数会被写成 stock = stock - (负数)，库存不减反增，必须在扣减前丢掉
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
        throw new AppError('购物车数量不合法', 400, 400)
      }
    }

    const shopId = lines[0].shop_id
    if (lines.some((line) => line.shop_id !== shopId)) {
      throw new AppError('购物车不能同时包含多家店铺', 400, 400)
    }
    if (lines.some((line) => line.shop_status !== 'open')) {
      throw new AppError('店铺已打烊', 400, 400)
    }
    if (lines.some((line) => line.status !== 'on')) {
      throw new AppError('购物车中有已下架菜品', 400, 400)
    }

    const timestamp = now()
    for (const line of lines) {
      // 条件和扣减在同一条 UPDATE 里。changes 不是 1 就说明库存不够或菜已下架
      const result = run(
        `UPDATE dish
         SET stock = stock - ?, updated_at = ?
         WHERE id = ? AND status = 'on' AND stock >= ?`,
        [line.quantity, timestamp, line.dish_id, line.quantity],
      )
      if (result.changes !== 1) {
        throw new AppError(`库存不足：${line.name}`, 400, 400)
      }
    }

    const totalAmount = lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
    const inserted = run(
      `INSERT INTO "order" (order_no, user_id, shop_id, status, total_amount, remark, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)`,
      [makeOrderNo(userId), userId, shopId, totalAmount, remark, timestamp, timestamp],
    )
    const orderId = Number(inserted.lastInsertRowid)
    for (const line of lines) {
      run(
        `INSERT INTO order_item (order_id, dish_id, dish_name, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, line.dish_id, line.name, line.price, line.quantity, line.price * line.quantity],
      )
    }
    run('DELETE FROM cart WHERE user_id = ?', [userId])
    return orderId
  })
}

/**
 * 下单入口。事务里只返回 id，详情在事务外查，避免事务里再做组装。
 * @param {{ id: number }} user
 * @param {string} remark
 */
function createOrder(user, remark) {
  return singleFlight(`order:${user.id}`, () => {
    const recent = recentPlace.get(user.id)
    let orderId
    try {
      orderId = placeOrder(user.id, remark)
    } catch (err) {
      // 连点下单时，第一笔已经清空购物车。这时不要再报「购物车是空的」
      if (err instanceof AppError && err.message === '购物车是空的' && recent && Date.now() - recent.at < REPEAT_WINDOW_MS) {
        throw new AppError('请勿重复提交', 409, 409)
      }
      throw err
    }
    recentPlace.set(user.id, { at: Date.now(), orderId })
    return getOrder(orderId, user)
  })
}

/**
 * 取消时把下单扣掉的库存加回去。菜已经被删掉（明细 dish_id 为空）就跳过。
 * @param {number} orderId
 * @param {string} timestamp
 */
function restoreStock(orderId, timestamp) {
  const items = all(
    'SELECT dish_id, quantity FROM order_item WHERE order_id = ? AND dish_id IS NOT NULL',
    [orderId],
  )
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) continue
    run(
      'UPDATE dish SET stock = stock + ?, updated_at = ? WHERE id = ?',
      [item.quantity, timestamp, item.dish_id],
    )
  }
}

/**
 * 商家改状态。只允许状态机里的边，取消会在同一事务里退回库存。
 * @param {number} orderId
 * @param {{ id: number, role: string, shopIds: number[] }} user
 * @param {string} nextStatus
 */
function changeOrderStatus(orderId, user, nextStatus) {
  if (!Object.prototype.hasOwnProperty.call(STATUS_LABEL, nextStatus)) {
    throw new AppError('订单状态不合法', 400, 400)
  }
  return singleFlight(`status:${orderId}`, () => {
    transactionImmediate(() => {
      const row = get('SELECT id, shop_id, status FROM "order" WHERE id = ?', [orderId])
      if (!row || !user.shopIds.includes(row.shop_id)) {
        throw new AppError('订单不存在', 404, 404)
      }
      if (row.status === nextStatus) {
        throw new AppError('请勿重复提交', 409, 409)
      }
      const allowed = MERCHANT_TRANSITIONS[row.status] || []
      if (!allowed.includes(nextStatus)) {
        const from = STATUS_LABEL[row.status] || row.status
        const to = STATUS_LABEL[nextStatus] || nextStatus
        throw new AppError(`不能从「${from}」改为「${to}」`, 400, 400)
      }
      const timestamp = now()
      if (nextStatus === 'cancelled') restoreStock(orderId, timestamp)
      run('UPDATE "order" SET status = ?, updated_at = ? WHERE id = ?', [nextStatus, timestamp, orderId])
    })
    return getOrder(orderId, user)
  })
}

module.exports = {
  listOrders,
  getOrder,
  createOrder,
  changeOrderStatus,
}
