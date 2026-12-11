/**
 * 按位置校验请求，并写回解析后的值。
 * 校验失败抛出 ZodError，由全局错误中间件收成 {code:400,msg,data}。
 *
 * body 在 ctx.request.body，不要写成 ctx.body（那是响应体）。
 * query、params 原始值全是字符串；写回之后控制器拿到的是 schema 转好的类型。
 *
 * @param {{
 *   body?: import('zod').ZodType,
 *   query?: import('zod').ZodType,
 *   params?: import('zod').ZodType,
 * }} schemas 只传需要校验的位置。schema 未声明的字段会被去掉
 */
function validate(schemas) {
  return async function validateRequest(ctx, next) {
    if (schemas.params) {
      const params = schemas.params.parse(ctx.params ?? {})
      // 路由同时写了 ctx.params 和 ctx.request.params，两边一起换，避免读到未转换的旧对象
      ctx.params = params
      ctx.request.params = params
    }

    if (schemas.query) {
      const query = schemas.query.parse(ctx.query ?? {})
      // query 的 setter 会把对象重新编成查询串，数字会变回字符串，所以盖掉 request 上的原属性
      Object.defineProperty(ctx.request, 'query', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: query,
      })
    }

    if (schemas.body) {
      ctx.request.body = schemas.body.parse(ctx.request.body ?? {})
    }

    await next()
  }
}

module.exports = {
  validate,
}
