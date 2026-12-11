const Router = require('koa-router')
const { validate } = require('./middleware/validate')
const { authenticate, requireRole, requireShopOwner, requireShopOwnerForMerchant } = require('./middleware/auth')
const { loginBodySchema } = require('./schema/auth')
const { emptyQuerySchema } = require('./schema/common')
const { shopIdParamSchema } = require('./schema/shop')
const { dishParamsSchema, createDishBodySchema, updateDishBodySchema, dishStatusBodySchema } = require('./schema/dish')
const { cartIdParamSchema, addCartBodySchema, updateCartBodySchema } = require('./schema/cart')
const { orderIdParamSchema, orderListQuerySchema, placeOrderBodySchema, orderStatusBodySchema } = require('./schema/order')
const { createMerchantBodySchema, adminShopQuerySchema } = require('./schema/admin')
const authController = require('./controller/auth')
const shopController = require('./controller/shop')
const dishController = require('./controller/dish')
const cartController = require('./controller/cart')
const orderController = require('./controller/order')
const adminController = require('./controller/admin')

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

  // 购物车只属于顾客。清空要写在带 id 的删除前面，避免 /cart 被当成空的 cartId
  router.get(
    '/cart',
    authenticate,
    requireRole('customer'),
    validate({ query: emptyQuerySchema }),
    cartController.list,
  )
  router.post(
    '/cart',
    authenticate,
    requireRole('customer'),
    validate({ body: addCartBodySchema }),
    cartController.add,
  )
  router.delete(
    '/cart',
    authenticate,
    requireRole('customer'),
    cartController.clear,
  )
  router.patch(
    '/cart/:cartId',
    authenticate,
    requireRole('customer'),
    validate({ params: cartIdParamSchema, body: updateCartBodySchema }),
    cartController.update,
  )
  router.delete(
    '/cart/:cartId',
    authenticate,
    requireRole('customer'),
    validate({ params: cartIdParamSchema }),
    cartController.remove,
  )

  router.post(
    '/orders',
    authenticate,
    requireRole('customer'),
    validate({ body: placeOrderBodySchema }),
    orderController.create,
  )
  router.get(
    '/orders',
    authenticate,
    requireRole('customer', 'merchant', 'admin'),
    validate({ query: orderListQuerySchema }),
    orderController.list,
  )
  router.get(
    '/orders/:orderId',
    authenticate,
    requireRole('customer', 'merchant', 'admin'),
    validate({ params: orderIdParamSchema, query: emptyQuerySchema }),
    orderController.detail,
  )
  // 运维专属。顾客和商家即使登录了也进不来
  router.get(
    '/admin/overview',
    authenticate,
    requireRole('admin'),
    validate({ query: emptyQuerySchema }),
    adminController.overview,
  )
  router.get(
    '/admin/shops',
    authenticate,
    requireRole('admin'),
    validate({ query: adminShopQuerySchema }),
    adminController.shops,
  )
  router.get(
    '/admin/orders',
    authenticate,
    requireRole('admin'),
    validate({ query: orderListQuerySchema }),
    adminController.orders,
  )
  router.post(
    '/admin/merchants',
    authenticate,
    requireRole('admin'),
    validate({ body: createMerchantBodySchema }),
    adminController.createMerchant,
  )

  // 改状态只允许商家。是不是本店订单、能不能这样跳，在服务里用状态机判断
  router.patch(
    '/orders/:orderId/status',
    authenticate,
    requireRole('merchant'),
    validate({ params: orderIdParamSchema, body: orderStatusBodySchema }),
    orderController.changeStatus,
  )

  return router
}

module.exports = createRouter()
