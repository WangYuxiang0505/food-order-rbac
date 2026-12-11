const Router = require('koa-router')
const { validate } = require('./middleware/validate')
const { authenticate, requireRole, requireShopOwner } = require('./middleware/auth')
const { loginBodySchema } = require('./schema/auth')
const { shopIdParamSchema } = require('./schema/shop')
const authController = require('./controller/auth')
const shopController = require('./controller/shop')

/**
 * 业务路由。登录公开；/auth/me 只要求登录；店铺详情用来落地角色和店铺数据权限。
 * @returns {import('koa-router')}
 */
function createRouter() {
  const router = new Router({ prefix: '/api' })

  router.post('/auth/login', validate({ body: loginBodySchema }), authController.login)
  router.get('/auth/me', authenticate, authController.me)

  // 先角色、再参数、再店主。顾客会在角色门禁被拒绝；非法 id 不会去查库
  router.get(
    '/shops/:shopId',
    authenticate,
    requireRole('merchant', 'admin'),
    validate({ params: shopIdParamSchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    shopController.detail,
  )

  return router
}

module.exports = createRouter()
