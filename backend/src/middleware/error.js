const { ZodError } = require('zod')

/**
 * 可预期的业务错误。控制器和服务里抛出它，由全局错误中间件转成统一响应。
 * code 写入 JSON，给前端做业务判断；status 是 HTTP 状态码，两者可以不一致。
 */
class AppError extends Error {
  /**
   * @param {string} msg 返回给前端的说明
   * @param {number} [code=1] 业务码，0 保留给成功
   * @param {number} [status=400] HTTP 状态码
   */
  constructor(msg, code = 1, status = 400) {
    super(msg)
    this.name = 'AppError'
    this.code = code
    this.status = status
  }
}

/**
 * 把 zod 的 issues 收成一条 msg。字段路径来自 schema，方便前端对上表单字段。
 * @param {import('zod').ZodError} err
 * @returns {string}
 */
function formatZodError(err) {
  const text = err.issues
    .map((issue) => {
      const field = issue.path.join('.')
      return field ? `${field}: ${issue.message}` : issue.message
    })
    .join('；')
  return text || '参数校验失败'
}

/**
 * 访问日志。不记请求体，避免把密码和 token 打进日志。
 * @param {import('koa').Context} ctx
 * @param {number} ms
 */
function logAccess(ctx, ms) {
  const user = ctx.state && ctx.state.user
  const userId = user && user.id ? user.id : '-'
  const body = ctx.body
  const code = body && typeof body.code === 'number' ? body.code : ctx.status
  const line = `${ctx.method} ${ctx.path} ${ctx.status} code=${code} ${ms}ms user=${userId}`
  if (ctx.status >= 500) {
    console.error(line)
    return
  }
  if (ctx.status >= 400) {
    const msg = body && body.msg ? body.msg : ''
    console.warn(line, msg)
    return
  }
  console.log(line)
}

/**
 * 全局错误中间件。必须注册在所有业务中间件之前，否则下游 throw 接不住。
 * 成功体由 ctx.ok 写入；这里负责失败体，以及没有命中路由时的 404。结束时写一行访问日志。
 * @param {import('koa').Context} ctx
 * @param {import('koa').Next} next
 */
async function errorHandler(ctx, next) {
  const started = Date.now()
  try {
    await next()
    // Koa 默认状态就是 404。只有真正没人写 body 时才补统一格式，避免覆盖已返回的响应
    if (ctx.status === 404 && ctx.body == null) {
      // 先写 status。Koa 在 status 还没被显式设置时，一旦赋值 body 会把 HTTP 状态改成 200
      ctx.status = 404
      ctx.body = { code: 404, msg: '接口不存在', data: null }
    }
  } catch (err) {
    if (err instanceof ZodError) {
      ctx.status = 400
      ctx.body = { code: 400, msg: formatZodError(err), data: null }
      return
    }

    if (err instanceof AppError) {
      ctx.status = err.status
      ctx.body = { code: err.code, msg: err.message, data: null }
      return
    }

    // jsonwebtoken 校验失败抛的是普通 Error，靠 name 区分，避免这里反向依赖鉴权实现
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      ctx.status = 401
      ctx.body = { code: 401, msg: '登录已失效', data: null }
      return
    }

    // bodyparser 等中间件会带上 4xx status。沿用它的状态码，但不把解析细节透给前端
    if (err.status >= 400 && err.status < 500) {
      ctx.status = err.status
      ctx.body = {
        code: err.status,
        msg: err.status === 400 ? '请求无法解析' : (err.message || '请求错误'),
        data: null,
      }
      return
    }

    console.error(err)
    ctx.status = 500
    ctx.body = { code: 500, msg: '服务器内部错误', data: null }
  } finally {
    logAccess(ctx, Date.now() - started)
  }
}

module.exports = {
  AppError,
  errorHandler,
}
