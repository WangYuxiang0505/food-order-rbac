const { z } = require('zod')

/**
 * 路径和查询串里的数字都是字符串，先转成数字再限制为正整数。
 * @param {string} message 校验失败时返回给前端的说明
 */
function positiveInt(message) {
  return z.coerce.number({ error: message }).int(message).positive(message)
}

// 当前这批读接口没有查询条件。多出来的查询参数直接拒绝，避免调用方以为筛选生效了
const emptyQuerySchema = z.custom((value) => {
  return value != null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0
}, { error: '不支持查询参数' })

module.exports = {
  positiveInt,
  emptyQuerySchema,
}
