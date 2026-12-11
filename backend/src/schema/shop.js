const { z } = require('zod')

// 路径和查询串里的 id 都是字符串，coerce 后再限制为正整数
const shopIdParamSchema = z.object({
  shopId: z.coerce
    .number({ error: '店铺 id 必须是正整数' })
    .int('店铺 id 必须是正整数')
    .positive('店铺 id 必须是正整数'),
})

module.exports = {
  shopIdParamSchema,
}
