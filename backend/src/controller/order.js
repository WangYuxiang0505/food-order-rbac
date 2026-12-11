const orderService = require('../service/order')

/**
 * POST /api/orders
 * 用当前顾客的购物车下单。remark 来自 body，可空。
 * @param {import('koa').Context} ctx
 */
async function create(ctx) {
  ctx.ok(orderService.createOrder(ctx.state.user, ctx.request.body.remark))
}

/**
 * GET /api/orders
 * 可见范围在 service 里按角色收窄。status 是可选查询参数。
 * @param {import('koa').Context} ctx
 */
async function list(ctx) {
  ctx.ok(orderService.listOrders(ctx.state.user, ctx.query.status))
}

/**
 * GET /api/orders/:orderId
 * @param {import('koa').Context} ctx
 */
async function detail(ctx) {
  ctx.ok(orderService.getOrder(ctx.params.orderId, ctx.state.user))
}

/**
 * PATCH /api/orders/:orderId/status
 * 目标状态来自 body。能不能跳转由状态机判断，不在这里写死下一状态。
 * @param {import('koa').Context} ctx
 */
async function changeStatus(ctx) {
  ctx.ok(orderService.changeOrderStatus(ctx.params.orderId, ctx.state.user, ctx.request.body.status))
}

module.exports = {
  create,
  list,
  detail,
  changeStatus,
}
