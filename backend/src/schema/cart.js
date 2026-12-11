const { z } = require('zod')
const { positiveInt } = require('./common')

const cartIdParamSchema = z.object({
  cartId: positiveInt('购物车 id 必须是正整数'),
})

// 份数来自 JSON 数字。拒绝负数、0、小数，并加上限，避免一次把库存打穿
const quantitySchema = z.number({ error: '数量必须是正整数' })
  .int('数量必须是正整数')
  .positive('数量必须是正整数')
  .max(99, '数量不能超过 99')

const addCartBodySchema = z.object({
  dishId: z.number({ error: '菜品 id 必须是正整数' }).int('菜品 id 必须是正整数').positive('菜品 id 必须是正整数'),
  quantity: quantitySchema,
})

const updateCartBodySchema = z.object({
  quantity: quantitySchema,
})

module.exports = {
  cartIdParamSchema,
  addCartBodySchema,
  updateCartBodySchema,
}
