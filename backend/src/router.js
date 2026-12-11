const Router = require('koa-router')
const { validate } = require('./middleware/validate')
const { authenticate, requireRole, requireShopOwner, requireShopOwnerForMerchant } = require('./middleware/auth')
const { loginBodySchema } = require('./schema/auth')
const { emptyQuerySchema } = require('./schema/common')
const { shopIdParamSchema } = require('./schema/shop')
const { dishParamsSchema, createDishBodySchema, updateDishBodySchema, dishStatusBodySchema } = require('./schema/dish')
const authController = require('./controller/auth')
const shopController = require('./controller/shop')
const dishController = require('./controller/dish')

/**
 * 业务路由。店铺和菜品都要先登录，再按角色决定能不能看、能不能改。
 * @returns {import('koa-router')}
 */
function createRouter() {
  const router = new Router({ prefix: '/api' })

  router.post('/auth/login', validate({ body: loginBodySchema }), authController.login)
  router.get('/auth/me', authenticate, authController.me)

  // 顾客看营业店，商家看自己的店，运维看全部。没有查询条件
  router.get(
    '/shops',
    authenticate,
    requireRole('customer', 'merchant', 'admin'),
    validate({ query: emptyQuerySchema }),
    shopController.list,
  )

  // 店铺详情仍只给商家和运维。顾客点餐走列表和菜单，不看店主信息
  router.get(
    '/shops/:shopId',
    authenticate,
    requireRole('merchant', 'admin'),
    validate({ params: shopIdParamSchema, query: emptyQuerySchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    shopController.detail,
  )

  router.get(
    '/shops/:shopId/dishes',
    authenticate,
    requireRole('customer', 'merchant', 'admin'),
    validate({ params: shopIdParamSchema, query: emptyQuerySchema }),
    requireShopOwnerForMerchant((ctx) => ctx.params.shopId),
    dishController.list,
  )

  router.get(
    '/shops/:shopId/dishes/:dishId',
    authenticate,
    requireRole('customer', 'merchant', 'admin'),
    validate({ params: dishParamsSchema, query: emptyQuerySchema }),
    requireShopOwnerForMerchant((ctx) => ctx.params.shopId),
    dishController.detail,
  )

  // 改菜单只允许商家，并且 shopId 必须是自己的店
  router.post(
    '/shops/:shopId/dishes',
    authenticate,
    requireRole('merchant'),
    validate({ params: shopIdParamSchema, body: createDishBodySchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    dishController.create,
  )

  router.patch(
    '/shops/:shopId/dishes/:dishId',
    authenticate,
    requireRole('merchant'),
    validate({ params: dishParamsSchema, body: updateDishBodySchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    dishController.update,
  )

  router.patch(
    '/shops/:shopId/dishes/:dishId/status',
    authenticate,
    requireRole('merchant'),
    validate({ params: dishParamsSchema, body: dishStatusBodySchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    dishController.changeStatus,
  )

  router.delete(
    '/shops/:shopId/dishes/:dishId',
    authenticate,
    requireRole('merchant'),
    validate({ params: dishParamsSchema }),
    requireShopOwner((ctx) => ctx.params.shopId),
    dishController.remove,
  )

  return router
}

module.exports = createRouter()
