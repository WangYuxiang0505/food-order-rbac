const jwt = require('jsonwebtoken')
const config = require('../config')
const { AppError } = require('./error')
const { loadSessionUser } = require('../service/auth')

/**
 * 读取 Authorization: Bearer。没有头或格式不对时返回空串，由调用方当成未登录。
 * @param {import('koa').Context} ctx
 * @returns {string}
 */
function readBearerToken(ctx) {
  const header = ctx.get('Authorization')
  if (!header) return ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) return ''
  return token
}

/**
 * 解析 JWT，并把用户、角色、shopId 挂到 ctx.state。
 * token 只证明 userId。角色和店铺每次从库里读，改角色或停用后旧 token 不会继续沿用旧身份。
 * @param {import('koa').Context} ctx
 * @param {import('koa').Next} next
 */
async function authenticate(ctx, next) {
  const token = readBearerToken(ctx)
  if (!token) {
    throw new AppError('未登录', 401, 401)
  }

  // 签名错误和过期抛出的是 jsonwebtoken 的错误，全局错误中间件会收成「登录已失效」
  const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
  // 只接受登录接口签发的整数 userId，避免畸形 payload 把异常带到 SQL
  if (!Number.isInteger(payload.userId) || payload.userId <= 0) {
    throw new AppError('登录已失效', 401, 401)
  }
  const user = loadSessionUser(payload.userId)
  if (!user) {
    throw new AppError('登录已失效', 401, 401)
  }

  ctx.state.user = user
  ctx.state.shopId = user.shopId
  await next()
}

/**
 * 角色门禁。必须放在 authenticate 之后。
 * @param {...string} roles 允许的角色码：customer / merchant / admin
 */
function requireRole(...roles) {
  return async function roleOnly(ctx, next) {
    const user = ctx.state.user
    if (!user) {
      throw new AppError('未登录', 401, 401)
    }
    if (!roles.includes(user.role)) {
      throw new AppError('没有权限', 403, 403)
    }
    await next()
  }
}

/**
 * 店铺数据权限。运维可访问任意店；商家只能访问 owner_user_id 是自己的店。
 * resolveShopId 由路由传入，取的是这次要读的资源 id，不用 token 上的 shopId 代替。
 * @param {(ctx: import('koa').Context) => number | string} resolveShopId
 */
function requireShopOwner(resolveShopId) {
  return async function shopOwnerOnly(ctx, next) {
    const user = ctx.state.user
    if (!user) {
      throw new AppError('未登录', 401, 401)
    }
    if (user.role === 'admin') {
      await next()
      return
    }
    if (user.role !== 'merchant') {
      throw new AppError('没有权限', 403, 403)
    }

    const shopId = Number(resolveShopId(ctx))
    if (!user.shopIds.includes(shopId)) {
      throw new AppError('无权访问该店铺', 403, 403)
    }
    await next()
  }
}

/**
 * 顾客、运维走读接口时不按店主拦截；商家仍然只能碰自己的店。
 * 写接口不要用这个，写操作应先 requireRole('merchant') 再 requireShopOwner。
 * @param {(ctx: import('koa').Context) => number | string} resolveShopId
 */
function requireShopOwnerForMerchant(resolveShopId) {
  const ownerOnly = requireShopOwner(resolveShopId)
  return async function merchantShopOnly(ctx, next) {
    if (ctx.state.user && ctx.state.user.role === 'merchant') {
      return ownerOnly(ctx, next)
    }
    await next()
  }
}

module.exports = {
  authenticate,
  requireRole,
  requireShopOwner,
  requireShopOwnerForMerchant,
}
