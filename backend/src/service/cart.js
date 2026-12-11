const { get, all, run } = require('../db')
const { AppError } = require('../middleware/error')

const MAX_QUANTITY = 99

/**
 * 服务层再挡一遍数量。校验中间件被绕过、或库里已有脏数据时，负数不能进扣库存。
 * @param {number} quantity
 */
function assertQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new AppError('数量必须是正整数', 400, 400)
  }
  if (quantity > MAX_QUANTITY) {
    throw new AppError('数量不能超过 99', 400, 400)
  }
}

/**
 * @returns {string}
 */
function now() {
  return new Date().toISOString()
}

/**
 * 当前顾客的购物车。只查 user_id = 自己，不接受传入别人的 id。
 * @param {number} userId
 */
function listCart(userId) {
  return all(
    `SELECT c.id, c.shop_id AS shopId, s.name AS shopName,
            c.dish_id AS dishId, d.name AS dishName, d.price, d.stock,
            c.quantity, d.price * c.quantity AS subtotal
     FROM cart c
     JOIN dish d ON d.id = c.dish_id
     JOIN shop s ON s.id = c.shop_id
     WHERE c.user_id = ?
     ORDER BY c.id ASC`,
    [userId],
  )
}

/**
 * 取出可购买的菜。下架或店铺打烊都不能加购。
 * @param {number} dishId
 */
function findSellableDish(dishId) {
  const dish = get(
    `SELECT d.id, d.shop_id, d.name, d.price, d.stock, d.status, s.status AS shop_status
     FROM dish d
     JOIN shop s ON s.id = d.shop_id
     WHERE d.id = ?`,
    [dishId],
  )
  if (!dish) throw new AppError('菜品不存在', 404, 404)
  if (dish.shop_status !== 'open') throw new AppError('店铺已打烊', 400, 400)
  if (dish.status !== 'on') throw new AppError('菜品已下架', 400, 400)
  return dish
}

/**
 * 加入购物车。同一道菜已在车里就累加数量。
 * 一个购物车只能有一家店，避免下单时拆成两笔订单。
 * @param {number} userId
 * @param {{ dishId: number, quantity: number }} input
 */
function addCartItem(userId, input) {
  assertQuantity(input.quantity)
  const dish = findSellableDish(input.dishId)
  if (dish.stock < 1) throw new AppError('库存不足', 400, 400)
  const otherShop = get(
    'SELECT shop_id FROM cart WHERE user_id = ? AND shop_id != ? LIMIT 1',
    [userId, dish.shop_id],
  )
  if (otherShop) {
    throw new AppError('购物车里已有其他店铺的菜，请先清空', 400, 400)
  }

  const current = get(
    'SELECT id, quantity FROM cart WHERE user_id = ? AND dish_id = ?',
    [userId, dish.id],
  )
  const nextQuantity = (current ? current.quantity : 0) + input.quantity
  // 加购时就挡住超过库存的数量。真正防超卖仍在下单事务里再扣一次
  if (nextQuantity > dish.stock) throw new AppError('库存不足', 400, 400)

  const timestamp = now()
  if (current) {
    run('UPDATE cart SET quantity = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
      nextQuantity, timestamp, current.id, userId,
    ])
  } else {
    try {
      run(
        `INSERT INTO cart (user_id, shop_id, dish_id, quantity, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, dish.shop_id, dish.id, nextQuantity, timestamp, timestamp],
      )
    } catch (err) {
      // 同一道菜的唯一索引。两个加购请求叠在一起时，后一个不要打成 500
      if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new AppError('请勿重复提交', 409, 409)
      }
      throw err
    }
  }
  return get(
    `SELECT c.id, c.shop_id AS shopId, c.dish_id AS dishId, d.name AS dishName,
            d.price, c.quantity, d.price * c.quantity AS subtotal
     FROM cart c
     JOIN dish d ON d.id = c.dish_id
     WHERE c.user_id = ? AND c.dish_id = ?`,
    [userId, dish.id],
  )
}

/**
 * 把某一行改成指定数量。行必须属于当前顾客，别人的购物车 id 当成不存在。
 * @param {number} userId
 * @param {number} cartId
 * @param {number} quantity
 */
function updateCartQuantity(userId, cartId, quantity) {
  assertQuantity(quantity)
  const line = get(
    `SELECT c.id, c.dish_id, d.stock, d.status, s.status AS shop_status
     FROM cart c
     JOIN dish d ON d.id = c.dish_id
     JOIN shop s ON s.id = c.shop_id
     WHERE c.id = ? AND c.user_id = ?`,
    [cartId, userId],
  )
  if (!line) throw new AppError('购物车项不存在', 404, 404)
  if (line.shop_status !== 'open') throw new AppError('店铺已打烊', 400, 400)
  if (line.status !== 'on') throw new AppError('菜品已下架', 400, 400)
  if (quantity > line.stock) throw new AppError('库存不足', 400, 400)

  run('UPDATE cart SET quantity = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
    quantity, now(), cartId, userId,
  ])
  return get(
    `SELECT c.id, c.shop_id AS shopId, c.dish_id AS dishId, d.name AS dishName,
            d.price, c.quantity, d.price * c.quantity AS subtotal
     FROM cart c
     JOIN dish d ON d.id = c.dish_id
     WHERE c.id = ? AND c.user_id = ?`,
    [cartId, userId],
  )
}

/**
 * 删除一行。带上 user_id，防止删到别人的购物车。
 * @param {number} userId
 * @param {number} cartId
 */
function removeCartItem(userId, cartId) {
  const result = run('DELETE FROM cart WHERE id = ? AND user_id = ?', [cartId, userId])
  if (result.changes === 0) throw new AppError('购物车项不存在', 404, 404)
}

/**
 * 清空当前顾客的购物车。
 * @param {number} userId
 */
function clearCart(userId) {
  run('DELETE FROM cart WHERE user_id = ?', [userId])
}

module.exports = {
  listCart,
  addCartItem,
  updateCartQuantity,
  removeCartItem,
  clearCart,
}
