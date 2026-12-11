const { z } = require('zod')
const { positiveInt } = require('./common')

const dishParamsSchema = z.object({
  shopId: positiveInt('店铺 id 必须是正整数'),
  dishId: positiveInt('菜品 id 必须是正整数'),
})

// price 用整数分，和 dish.price 一致。JSON 里传数字，不接受字符串
const dishNameSchema = z.string({ error: '菜名不能为空' }).trim().min(1, '菜名不能为空').max(40, '菜名不能超过 40 个字')
const dishPriceSchema = z.number({ error: '价格必须是整数分' }).int('价格必须是整数分').nonnegative('价格不能为负')
const dishDescriptionSchema = z.string({ error: '简介必须是字符串' }).trim().max(200, '简介不能超过 200 个字')
const dishStockSchema = z.number({ error: '库存必须是非负整数' }).int('库存必须是非负整数').nonnegative('库存不能为负')

const createDishBodySchema = z.object({
  name: dishNameSchema,
  price: dishPriceSchema,
  stock: dishStockSchema.optional(),
  description: dishDescriptionSchema.optional().default(''),
})

// 修改是局部更新。字段都缺省时无法知道要改什么
const updateDishBodySchema = z.object({
  name: dishNameSchema.optional(),
  price: dishPriceSchema.optional(),
  stock: dishStockSchema.optional(),
  description: dishDescriptionSchema.optional(),
}).refine(
  (value) => value.name !== undefined || value.price !== undefined || value.stock !== undefined || value.description !== undefined,
  { message: '至少修改一项' },
)

const dishStatusBodySchema = z.object({
  status: z.enum(['on', 'off'], { error: '状态只能是 on 或 off' }),
})

module.exports = {
  dishParamsSchema,
  createDishBodySchema,
  updateDishBodySchema,
  dishStatusBodySchema,
}
