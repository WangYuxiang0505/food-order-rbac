const path = require('path')
const dotenv = require('dotenv')

// 固定读 backend/.env，避免从仓库根目录启动时读不到配置
// quiet：dotenv 18 默认会打印“注入了哪些变量”，启动日志里不需要这条
dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true })

/**
 * 读取环境变量。调用方没配 .env 时用默认值，保证基建可以直接启动。
 * @param {string} name 变量名
 * @param {string} defaultValue 未配置时的默认值
 * @returns {string}
 */
function readEnv(name, defaultValue) {
  const value = process.env[name]
  if (value === undefined || value === '') return defaultValue
  return value
}

const port = Number(readEnv('PORT', '3000'))
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`环境变量 PORT 必须是 1-65535 的整数，当前为 ${process.env.PORT}`)
}

module.exports = {
  port,
  // 登录签发 token 时使用。基建阶段只加载，不在启动时因为没改密钥而退出
  jwtSecret: readEnv('JWT_SECRET', 'dev-only-change-me'),
  jwtExpiresIn: readEnv('JWT_EXPIRES_IN', '7d'),
  // 绝对路径会原样保留；相对路径相对 backend 目录，而不是 process.cwd()
  sqlitePath: path.resolve(__dirname, '..', readEnv('SQLITE_PATH', 'data/app.db')),
}
