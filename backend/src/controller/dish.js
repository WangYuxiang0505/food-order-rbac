const dishService = require('../service/dish')

/**
 * GET /api/shops/:shopId/dishes
 * shopId 来自路径校验结果。顾客只会拿到在售菜。
 * @param {import('koa').Context} ctx
 */
async function list(ctx) {
  ctx.ok(dishService.listDishes(ctx.params.shopId, ctx.state.user))
}

/**
 * GET /api/shops/:shopId/dishes/:dishId
 * @param {import('koa').Context} ctx
 */
async function detail(ctx) {
  ctx.ok(dishService.getDish(ctx.params.shopId, ctx.params.dishId, ctx.state.user))
}

/**
 * POST /api/shops/:shopId/dishes
 * body 已由 createDishBodySchema 校验，价格单位是分。
 * @param {import('koa').Context} ctx
 */
async function create(ctx) {
  ctx.ok(dishService.createDish(ctx.params.shopId, ctx.request.body))
}

/**
 * PATCH /api/shops/:shopId/dishes/:dishId
 * 只更新 body 里出现的字段。
 * @param {import('koa').Context} ctx
 */
async function update(ctx) {
  ctx.ok(dishService.updateDish(ctx.params.shopId, ctx.params.dishId, ctx.request.body))
}

/**
 * PATCH /api/shops/:shopId/dishes/:dishId/status
 * body.status 来自枚举校验：on 上架，off 下架。
 * @param {import('koa').Context} ctx
 */
async function changeStatus(ctx) {
  const dish = dishService.setDishStatus(ctx.params.shopId, ctx.params.dishId, ctx.request.body.status)
  ctx.ok(dish)
}

/**
 * DELETE /api/shops/:shopId/dishes/:dishId
 * @param {import('koa').Context} ctx
 */
async function remove(ctx) {
  dishService.removeDish(ctx.params.shopId, ctx.params.dishId)
  ctx.ok(null, '已删除')
}

module.exports = {
  list,
  detail,
  create,
  update,
  changeStatus,
  remove,
}
