const adminService = require('../service/admin')

/**
 * GET /api/admin/overview
 * 只读汇总，没有查询参数。
 * @param {import('koa').Context} ctx
 */
async function overview(ctx) {
  ctx.ok(adminService.getOverview())
}

/**
 * GET /api/admin/shops
 * status 来自校验后的查询串，不传就是全部店铺。
 * @param {import('koa').Context} ctx
 */
async function shops(ctx) {
  ctx.ok(adminService.listAllShops(ctx.query.status))
}

/**
 * GET /api/admin/orders
 * 当前用户已由路由限制为运维，这里把 ctx.state.user 交给订单查询。
 * @param {import('koa').Context} ctx
 */
async function orders(ctx) {
  ctx.ok(adminService.listAllOrders(ctx.state.user, ctx.query.status))
}

/**
 * POST /api/admin/merchants
 * body 已拆成账号字段和 shop。密码只用于哈希，不出现在响应里。
 * @param {import('koa').Context} ctx
 */
async function createMerchant(ctx) {
  ctx.ok(await adminService.createMerchant(ctx.request.body))
}

module.exports = {
  overview,
  shops,
  orders,
  createMerchant,
}
