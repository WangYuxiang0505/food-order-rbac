const { z } = require('zod')
const { positiveInt } = require('./common')

const cartIdParamSchema = z.object({
  cartId: positiveInt('购物车 id 必须是正整数'),
})

// dishId、quantity 来自 JSON，本身就是数字。份数至少 1，和 cart.quantity 的 CHECK 一致
const addCartBodySchema = z.object({
  dishId: z.number({ error: '菜品 id 必须是正整数' }).int('菜品 id 必须是正整数').positive('菜品 id 必须是正整数'),
  quantity: z.number({ error: '数量必须是正整数' }).int('数量必须是正整数').positive('数量必须是正整数'),
})

const updateCartBodySchema = z.object({
  quantity: z.number({ error: '数量必须是正整数' }).int('数量必须是正整数').positive('数量必须是正整数'),
})

module.exports = {
  cartIdParamSchema,
  addCartBodySchema,
  updateCartBodySchema,
}
