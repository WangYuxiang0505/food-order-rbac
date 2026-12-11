const { AppError } = require('../middleware/error')
const { findShopById } = require('../service/shop')

/**
 * GET /api/shops/:shopId
 * shopId 已由 params schema 转成正整数。商家能进到这里，说明店主校验已经通过。
 * @param {import('koa').Context} ctx
 */
async function detail(ctx) {
  const shop = findShopById(ctx.params.shopId)
  if (!shop) {
    throw new AppError('店铺不存在', 404, 404)
  }
  ctx.ok(shop)
}

module.exports = {
  detail,
}
