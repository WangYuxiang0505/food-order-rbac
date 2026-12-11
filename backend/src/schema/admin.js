const { z } = require('zod')

const usernameSchema = z.string({ error: '用户名不能为空' })
  .trim()
  .min(2, '用户名至少 2 个字符')
  .max(32, '用户名不能超过 32 个字符')
  .regex(/^[A-Za-z0-9_]+$/, '用户名只能包含字母、数字和下划线')

const passwordSchema = z.string({ error: '密码不能为空' })
  .min(6, '密码至少 6 位')
  .max(64, '密码不能超过 64 位')

const shopStatusSchema = z.enum(['open', 'closed'], { error: '店铺状态只能是 open 或 closed' })

// 一次创建商家账号并绑定店铺。店铺信息放在 shop 里，避免和账号字段混在一起
const createMerchantBodySchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  nickname: z.string({ error: '昵称不能为空' }).trim().min(1, '昵称不能为空').max(20, '昵称不能超过 20 个字'),
  phone: z.string({ error: '电话必须是字符串' }).trim().max(20, '电话不能超过 20 个字符').optional(),
  shop: z.object({
    name: z.string({ error: '店名不能为空' }).trim().min(1, '店名不能为空').max(40, '店名不能超过 40 个字'),
    address: z.string({ error: '地址必须是字符串' }).trim().max(80, '地址不能超过 80 个字').optional().default(''),
    phone: z.string({ error: '店铺电话必须是字符串' }).trim().max(20, '店铺电话不能超过 20 个字符').optional().default(''),
    status: shopStatusSchema.optional().default('open'),
  }, { error: '必须填写店铺信息' }),
})

const adminShopQuerySchema = z.object({
  status: shopStatusSchema.optional(),
}).strict()

module.exports = {
  createMerchantBodySchema,
  adminShopQuerySchema,
}
