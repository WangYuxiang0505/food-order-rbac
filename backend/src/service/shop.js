const { get, all } = require('../db')

const SHOP_COLUMNS = 'id, name, address, phone, status'

/**
 * 店铺列表按角色收窄，不接受调用方自己传过滤条件。
 * 顾客只看营业中的店；商家只看自己名下的店；运维看全部，含打烊。
 * @param {{ role: string, id: number }} user ctx.state.user
 */
function listShops(user) {
  if (user.role === 'admin') {
    return all(`SELECT ${SHOP_COLUMNS} FROM shop ORDER BY id ASC`)
  }
  if (user.role === 'merchant') {
    return all(
      `SELECT ${SHOP_COLUMNS} FROM shop WHERE owner_user_id = ? ORDER BY id ASC`,
      [user.id],
    )
  }
  return all(
    `SELECT ${SHOP_COLUMNS} FROM shop WHERE status = 'open' ORDER BY id ASC`,
  )
}

/**
 * 按主键取店铺。详情接口还要店主 id，列表接口不返回这个字段。
 * @param {number} id
 */
function findShopById(id) {
  return get(
    `SELECT id, name, owner_user_id AS ownerUserId, address, phone, status
     FROM shop
     WHERE id = ?`,
    [id],
  )
}

module.exports = {
  listShops,
  findShopById,
}
