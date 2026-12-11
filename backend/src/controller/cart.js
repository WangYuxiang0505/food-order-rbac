const cartService = require('../service/cart')

/**
 * GET /api/cart
 * 只查 ctx.state.user.id，也就是当前登录顾客。
 * @param {import('koa').Context} ctx
 */
async function list(ctx) {
  ctx.ok(cartService.listCart(ctx.state.user.id))
}

/**
 * POST /api/cart
 * dishId、quantity 来自校验后的 body。
 * @param {import('koa').Context} ctx
 */
async function add(ctx) {
  ctx.ok(cartService.addCartItem(ctx.state.user.id, ctx.request.body))
}

/**
 * PATCH /api/cart/:cartId
 * @param {import('koa').Context} ctx
 */
async function update(ctx) {
  ctx.ok(cartService.updateCartQuantity(
    ctx.state.user.id,
    ctx.params.cartId,
    ctx.request.body.quantity,
  ))
}

/**
 * DELETE /api/cart/:cartId
 * @param {import('koa').Context} ctx
 */
async function remove(ctx) {
  cartService.removeCartItem(ctx.state.user.id, ctx.params.cartId)
  ctx.ok(null, '已删除')
}

/**
 * DELETE /api/cart
 * @param {import('koa').Context} ctx
 */
async function clear(ctx) {
  cartService.clearCart(ctx.state.user.id)
  ctx.ok(null, '已清空')
}

module.exports = {
  list,
  add,
  update,
  remove,
  clear,
}
