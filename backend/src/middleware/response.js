const { AppError } = require('./error')

/**
 * 给 ctx 挂上统一响应方法。成功走 ctx.ok，失败走 ctx.fail（内部抛 AppError）。
 * 失败不在这里直接写 body，是为了让全局错误中间件成为唯一的错误出口。
 * @param {import('koa').Context} ctx
 * @param {import('koa').Next} next
 */
async function responseHandler(ctx, next) {
  /**
   * 成功响应。code 固定为 0。
   * @param {unknown} [data=null] 业务数据，没有实体时传 null
   * @param {string} [msg='ok']
   */
  ctx.ok = (data = null, msg = 'ok') => {
    ctx.status = 200
    ctx.body = { code: 0, msg, data }
  }

  /**
   * 失败响应。抛出后由 errorHandler 写成 {code,msg,data}。
   * @param {string} msg
   * @param {number} [code=1] 业务码
   * @param {number} [status=400] HTTP 状态码
   */
  ctx.fail = (msg, code = 1, status = 400) => {
    throw new AppError(msg, code, status)
  }

  await next()
}

module.exports = {
  responseHandler,
}
