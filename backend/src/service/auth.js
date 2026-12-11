const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const config = require('../config')
const { get, all } = require('../db')
const { AppError } = require('../middleware/error')

// 账号不存在时也要比一次哈希，否则可以通过耗时判断用户名是否存在
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', 10)

const USER_SQL = `
  SELECT u.id, u.username, u.password_hash, u.nickname, u.status,
         r.code AS role, r.name AS role_name
  FROM user u
  JOIN role r ON r.id = u.role_id
`

/**
 * 按登录名取用户，含密码哈希和角色码。找不到返回 undefined。
 * @param {string} username
 */
function findUserByUsername(username) {
  return get(`${USER_SQL} WHERE u.username = ?`, [username])
}

/**
 * 按主键取用户。鉴权时用 token 里的 userId 来查，不把角色写进 token。
 * @param {number} id
 */
function findUserById(id) {
  return get(`${USER_SQL} WHERE u.id = ?`, [id])
}

/**
 * 商家名下的店铺。数据权限用这份 id 列表，不信任请求里自己报的店主身份。
 * @param {number} userId
 * @returns {number[]}
 */
function findShopIdsByOwner(userId) {
  return all(
    'SELECT id FROM shop WHERE owner_user_id = ? ORDER BY id ASC',
    [userId],
  ).map((row) => row.id)
}

/**
 * 放进 token 响应和 ctx.state 的用户。不含密码哈希。
 * shopId 只在商家恰好有一家店时给出；多家店必须由具体接口传入店铺 id。
 * @param {object} row findUser 查出来的行
 */
function toSessionUser(row) {
  const shopIds = row.role === 'merchant' ? findShopIdsByOwner(row.id) : []
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    role: row.role,
    roleName: row.role_name,
    shopId: shopIds.length === 1 ? shopIds[0] : null,
    shopIds,
  }
}

/**
 * 校验账号密码并签发 JWT。payload 只有 userId，角色和店铺以当时的数据库记录为准。
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{ token: string, user: object }>}
 */
async function login(username, password) {
  const row = findUserByUsername(username)
  const hash = row ? row.password_hash : DUMMY_PASSWORD_HASH
  const matched = await bcrypt.compare(password, hash)
  if (!row || !matched) {
    throw new AppError('账号或密码错误', 401, 401)
  }
  if (row.status !== 'active') {
    throw new AppError('账号已停用', 403, 403)
  }

  const user = toSessionUser(row)
  const token = jwt.sign({ userId: user.id }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  })
  return { token, user }
}

/**
 * 用 token 中的用户 id 装载当前登录态。停用账号视为登录失效。
 * @param {number} userId
 * @returns {object | null}
 */
function loadSessionUser(userId) {
  const row = findUserById(userId)
  if (!row || row.status !== 'active') return null
  return toSessionUser(row)
}

module.exports = {
  login,
  loadSessionUser,
}
