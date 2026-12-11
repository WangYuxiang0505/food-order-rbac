const { get, all, run } = require('../db')
const { AppError } = require('../middleware/error')
const { findShopById } = require('./shop')

const DISH_COLUMNS = 'id, shop_id AS shopId, name, price, stock, description, status'

/**
 * @returns {string} UTC ISO8601
 */
function now() {
  return new Date().toISOString()
}

/**
 * 唯一约束按 err.code 区分。
 * 外键在 SQLite 里常常以内部触发器的形式报 SQLITE_CONSTRAINT_TRIGGER，所以还要看 message。
 * @param {unknown} err
 * @param {'unique' | 'foreignkey'} kind
 */
function isConstraint(err, kind) {
  if (!err || !err.code) return false
  if (kind === 'unique') return err.code === 'SQLITE_CONSTRAINT_UNIQUE'
  return err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY'
    || (err.code === 'SQLITE_CONSTRAINT_TRIGGER' && /FOREIGN KEY/i.test(err.message))
}

/**
 * 菜品必须属于路径里的那家店。别的店的菜统一当成不存在，避免用菜品 id 试探别家菜单。
 * @param {number} shopId
 * @param {number} dishId
 */
function findDishInShop(shopId, dishId) {
  const dish = get(
    `SELECT ${DISH_COLUMNS} FROM dish WHERE id = ? AND shop_id = ?`,
    [dishId, shopId],
  )
  if (!dish) {
    throw new AppError('菜品不存在', 404, 404)
  }
  return dish
}

/**
 * 顾客只能看营业中店铺的在售菜。打烊和下架分开提示。
 * @param {{ status: string }} shop
 * @param {{ status: string }} dish
 * @param {string} role
 */
function assertCustomerCanView(shop, dish, role) {
  if (role !== 'customer') return
  if (shop.status !== 'open') {
    throw new AppError('店铺已打烊', 403, 403)
  }
  if (dish.status !== 'on') {
    throw new AppError('菜品已下架', 403, 403)
  }
}

/**
 * 某家店的菜单。顾客只返回在售；商家和运维能看到下架菜，便于上下架。
 * 商家能不能看这家店，由路由上的店主校验决定，这里不再看 owner。
 * @param {number} shopId
 * @param {{ role: string }} user
 */
function listDishes(shopId, user) {
  const shop = findShopById(shopId)
  if (!shop) {
    throw new AppError('店铺不存在', 404, 404)
  }
  if (user.role === 'customer' && shop.status !== 'open') {
    throw new AppError('店铺已打烊', 403, 403)
  }

  if (user.role === 'customer') {
    return all(
      `SELECT ${DISH_COLUMNS} FROM dish WHERE shop_id = ? AND status = 'on' ORDER BY id ASC`,
      [shopId],
    )
  }
  return all(
    `SELECT ${DISH_COLUMNS} FROM dish WHERE shop_id = ? ORDER BY id ASC`,
    [shopId],
  )
}

/**
 * 菜品详情。店铺 id 来自路径，用来确认这道菜确实属于这家店。
 * @param {number} shopId
 * @param {number} dishId
 * @param {{ role: string }} user
 */
function getDish(shopId, dishId, user) {
  const shop = findShopById(shopId)
  if (!shop) {
    throw new AppError('店铺不存在', 404, 404)
  }
  const dish = findDishInShop(shopId, dishId)
  assertCustomerCanView(shop, dish, user.role)
  return dish
}

/**
 * 新菜默认在售。同店菜名重复时唯一索引会失败，转成业务错误。
 * @param {number} shopId
 * @param {{ name: string, price: number, stock?: number, description: string }} input
 */
function createDish(shopId, input) {
  const shop = findShopById(shopId)
  if (!shop) {
    throw new AppError('店铺不存在', 404, 404)
  }

  const timestamp = now()
  // 没传库存时给 100，和建表默认值一致，避免新菜库存为 0 无法下单
  const stock = input.stock === undefined ? 100 : input.stock
  try {
    const result = run(
      `INSERT INTO dish (shop_id, name, price, stock, description, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'on', ?, ?)`,
      [shopId, input.name, input.price, stock, input.description, timestamp, timestamp],
    )
    return findDishInShop(shopId, Number(result.lastInsertRowid))
  } catch (err) {
    if (isConstraint(err, 'unique')) {
      throw new AppError('该店铺已有同名菜品', 400, 400)
    }
    throw err
  }
}

/**
 * 只改传入的字段。调用前 schema 已保证至少有一项。
 * @param {number} shopId
 * @param {number} dishId
 * @param {{ name?: string, price?: number, stock?: number, description?: string }} input
 */
function updateDish(shopId, dishId, input) {
  const current = findDishInShop(shopId, dishId)
  const next = {
    name: input.name === undefined ? current.name : input.name,
    price: input.price === undefined ? current.price : input.price,
    stock: input.stock === undefined ? current.stock : input.stock,
    description: input.description === undefined ? current.description : input.description,
  }

  try {
    run(
      `UPDATE dish SET name = ?, price = ?, stock = ?, description = ?, updated_at = ? WHERE id = ?`,
      [next.name, next.price, next.stock, next.description, now(), dishId],
    )
  } catch (err) {
    if (isConstraint(err, 'unique')) {
      throw new AppError('该店铺已有同名菜品', 400, 400)
    }
    throw err
  }
  return findDishInShop(shopId, dishId)
}

/**
 * 上架 on、下架 off。只改状态，不动价格和文案。
 * @param {number} shopId
 * @param {number} dishId
 * @param {'on' | 'off'} status
 */
function setDishStatus(shopId, dishId, status) {
  findDishInShop(shopId, dishId)
  run(
    'UPDATE dish SET status = ?, updated_at = ? WHERE id = ?',
    [status, now(), dishId],
  )
  return findDishInShop(shopId, dishId)
}

/**
 * 删除菜品。购物车外键是 RESTRICT，被加购时删除会失败，这时保留菜品并提示。
 * @param {number} shopId
 * @param {number} dishId
 */
function removeDish(shopId, dishId) {
  findDishInShop(shopId, dishId)
  try {
    run('DELETE FROM dish WHERE id = ? AND shop_id = ?', [dishId, shopId])
  } catch (err) {
    if (isConstraint(err, 'foreignkey')) {
      throw new AppError('菜品已在购物车中，无法删除', 400, 400)
    }
    throw err
  }
}

module.exports = {
  listDishes,
  getDish,
  createDish,
  updateDish,
  setDishStatus,
  removeDish,
}
