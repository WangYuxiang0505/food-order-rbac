const TOKEN_KEY = 'token'
const USER_KEY = 'user'

/**
 * 读取登录 token。请求拦截器每次发请求都会用它。
 * @returns {string}
 */
export function getToken() {
  return uni.getStorageSync(TOKEN_KEY) || ''
}

/**
 * 读取登录用户。storage 里可能是对象，也可能是字符串，两种都认。
 * @returns {{ id: number, username: string, nickname: string, role: string, shopId: number | null } | null}
 */
export function getUser() {
  const raw = uni.getStorageSync(USER_KEY)
  if (!raw) return null
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

/**
 * 当前角色码：customer / merchant / admin。没有登录信息时返回空串。
 * @returns {string}
 */
export function getRole() {
  const user = getUser()
  return user && user.role ? user.role : ''
}

/**
 * 登录成功后写入。user 来自 /auth/login 的 data.user，里面带 role 和 shopId。
 * @param {string} token
 * @param {object} user
 */
export function setAuth(token, user) {
  uni.setStorageSync(TOKEN_KEY, token)
  uni.setStorageSync(USER_KEY, user)
}

/**
 * 退出或登录失效时清掉。路由守卫看到没有 token 会去登录页。
 */
export function clearAuth() {
  uni.removeStorageSync(TOKEN_KEY)
  uni.removeStorageSync(USER_KEY)
}
