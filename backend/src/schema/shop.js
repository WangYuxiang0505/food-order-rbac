const { z } = require('zod')
const { positiveInt } = require('./common')

// 路径里的店铺 id 是字符串，先转成正整数再交给店主校验
const shopIdParamSchema = z.object({
  shopId: positiveInt('店铺 id 必须是正整数'),
})

module.exports = {
  shopIdParamSchema,
}
