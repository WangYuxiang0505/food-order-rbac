import { LOGIN_PATH } from './config'
import { clearAuth, getRole, getToken } from './utils/auth'

export { LOGIN_PATH }

// 每个角色的落地页。登录成功、打开应用、越权时都跳这里
export const ROLE_HOME = {
  customer: '/pages/customer/home/home',
  merchant: '/pages/merchant/home/home',
  admin: '/pages/admin/home/home',
}

// 页面目录即权限边界，和 pages.json 里的分包根目录一致
const ROLE_ROOT = {
  customer: '/pages/customer/',
  merchant: '/pages/merchant/',
  admin: '/pages/admin/',
}

let redirecting = false
let installed = false

/**
 * 去掉查询串，并补上前导斜杠。页面栈里的 route 不带斜杠，navigateTo 的 url 带斜杠。
 * @param {string} url
 * @returns {string}
 */
function normalize(url) {
  const path = String(url || '').split('?')[0]
  if (!path) return ''
  return path.startsWith('/') ? path : `/${path}`
}

/**
 * 这个页面要求哪个角色。登录页返回空串，表示不用登录。
 * @param {string} path
 * @returns {string}
 */
function requiredRole(path) {
  if (path === LOGIN_PATH) return ''
  const matched = Object.keys(ROLE_ROOT).find((role) => path.startsWith(ROLE_ROOT[role]))
  return matched || ''
}

/**
 * 守卫发起的跳转自己还会再进拦截器。用标记避开「跳转里再跳转」。
 * toast 放在跳转完成之后：H5 上先提示再 reLaunch，提示层会留在页面上不消失。
 * @param {string} url
 * @param {string} [toastTitle]
 */
function replaceTo(url, toastTitle) {
  if (redirecting) return
  redirecting = true
  uni.reLaunch({
    url,
    complete() {
      redirecting = false
      if (toastTitle) uni.showToast({ title: toastTitle, icon: 'none' })
    },
  })
}

/**
 * 判断这次导航能不能发生。不能发生时会自己跳到登录页或角色首页，并返回 false。
 * @param {string} url
 * @returns {boolean}
 */
export function ensureAccess(url) {
  const path = normalize(url)
  const token = getToken()
  const role = getRole()
  const home = ROLE_HOME[role]

  if (path === LOGIN_PATH) {
    // 已经登录还打开登录页时，直接进自己的首页
    if (token && home) {
      replaceTo(home)
      return false
    }
    return true
  }

  if (!token || !home) {
    clearAuth()
    replaceTo(LOGIN_PATH)
    return false
  }

  const required = requiredRole(path)
  // 未登记的页面，或角色目录对不上，都送回自己的首页
  if (!required || required !== role) {
    replaceTo(home, '没有权限')
    return false
  }
  return true
}

/**
 * 页面 onShow 时校验当前页。H5 改地址栏、刷新深链不会走 navigateTo 拦截器。
 */
export function guardCurrentPage() {
  const pages = getCurrentPages()
  const page = pages[pages.length - 1]
  // App 的 onShow 可能早于页面入栈，没有 route 时留给真正的页面再判一次
  if (!page || !page.route) return
  ensureAccess(`/${page.route}`)
}

/**
 * 冷启动时拦截器还没包住首屏，所以 App 启动后再查一次当前页。
 */
export function redirectInitial() {
  const pages = getCurrentPages()
  // 启动瞬间页面栈可能还是空的。有 token 就去角色首页，没有就留在 pages.json 的登录页
  if (!pages.length) {
    const home = ROLE_HOME[getRole()]
    if (getToken() && home) replaceTo(home)
    return
  }
  ensureAccess(`/${pages[pages.length - 1].route}`)
}

/**
 * 拦住 uni 的四种跳转。只注册一次，避免热更新重复包一层。
 */
export function setupPermission() {
  if (installed) return
  installed = true
  ;['navigateTo', 'redirectTo', 'reLaunch', 'switchTab'].forEach((method) => {
    uni.addInterceptor(method, {
      invoke(args) {
        if (!ensureAccess(args.url)) return false
        return args
      },
    })
  })
}
