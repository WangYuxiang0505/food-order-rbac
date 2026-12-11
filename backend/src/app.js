const Koa = require('koa')
const cors = require('koa-cors')
const convert = require('koa-convert')
const bodyParser = require('koa-bodyparser')
const config = require('./config')
const { closeDb } = require('./db')
const { migrate } = require('./db/schema')

// 启动时补表结构。已有库不会重建，只会补上后来新增的列（例如菜品库存）
migrate()
const { AppError, errorHandler } = require('./middleware/error')
const { responseHandler } = require('./middleware/response')
const router = require('./router')

const app = new Koa()

// 错误中间件必须在最外层，bodyparser、路由抛出的异常才能被收成 {code,msg,data}
app.use(errorHandler)
// koa-cors 是 Koa 1 的 generator。Koa 2 已去掉 generator 中间件，先转成 async 再挂
app.use(convert(cors({
  // true：把请求里的 Origin 原样写回，方便 uni-app 开发时前后端不同端口
  origin: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
})))
app.use(bodyParser())
app.use(responseHandler)
app.use(router.routes())
// 方法不匹配时抛 AppError，避免 allowedMethods 默认写一段纯文本，破坏统一响应格式
app.use(router.allowedMethods({
  throw: true,
  notImplemented: () => new AppError('不支持的请求方法', 501, 501),
  methodNotAllowed: () => new AppError('请求方法不允许', 405, 405),
}))

/**
 * 监听端口并在退出时关闭数据库。
 * 被其他模块 require 时不调用，避免脚本一加载就占住端口。
 * @returns {import('node:http').Server}
 */
function start() {
  if (config.jwtSecret === 'please-change-me' || config.jwtSecret === 'dev-only-change-me') {
    console.warn('JWT_SECRET 仍是示例值，正式环境请更换')
  }

  const server = app.listen(config.port, () => {
    console.log(`backend listening on http://127.0.0.1:${config.port}`)
  })

  server.on('error', (err) => {
    console.error('服务启动失败:', err.message)
    closeDb()
    process.exit(1)
  })

  // 先停 HTTP，再关 SQLite，避免退出时还有请求拿着连接
  const shutdown = (signal) => {
    console.log(`收到 ${signal}，正在关闭`)
    server.close(() => {
      closeDb()
      process.exit(0)
    })
    setTimeout(() => process.exit(0), 3000).unref()
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  return server
}

if (require.main === module) {
  start()
}

module.exports = app
