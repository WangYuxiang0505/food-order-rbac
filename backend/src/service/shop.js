const { get } = require('../db')

/**
 * 按主键取店铺公开字段。鉴权通过后才调用，调用方要先做过店主校验。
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
  findShopById,
}
