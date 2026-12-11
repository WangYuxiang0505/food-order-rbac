const { z } = require('zod')
const { positiveInt } = require('./common')

const ORDER_STATUSES = ['pending', 'paid', 'accepted', 'completed', 'cancelled']

const orderIdParamSchema = z.object({
  orderId: positiveInt('订单 id 必须是正整数'),
})

// status 可选。不传就是该角色能看的全部订单，传了就再按状态收窄
const orderListQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: '订单状态不合法' }).optional(),
}).strict()

const placeOrderBodySchema = z.object({
  remark: z.string({ error: '备注必须是字符串' }).trim().max(200, '备注不能超过 200 个字').optional().default(''),
})

// 这里只校验是合法状态。能不能从当前状态跳过去，由订单服务里的状态机决定
const orderStatusBodySchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: '订单状态不合法' }),
})

module.exports = {
  orderIdParamSchema,
  orderListQuerySchema,
  placeOrderBodySchema,
  orderStatusBodySchema,
}
