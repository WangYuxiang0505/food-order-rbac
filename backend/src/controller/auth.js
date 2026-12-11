const authService = require('../service/auth')

/**
 * POST /api/auth/login
 * body 来自校验中间件，已经去掉用户名首尾空格。
 * @param {import('koa').Context} ctx
 */
async function login(ctx) {
  const { username, password } = ctx.request.body
  const data = await authService.login(username, password)
  ctx.ok(data)
}

/**
 * GET /api/auth/me
 * 用户信息来自 authenticate 写入的 ctx.state.user，不再查第二次。
 * @param {import('koa').Context} ctx
 */
async function me(ctx) {
  ctx.ok(ctx.state.user)
}

module.exports = {
  login,
  me,
}
