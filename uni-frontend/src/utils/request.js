import { BASE_URL, LOGIN_PATH } from '../config'
import { clearAuth, getToken } from './auth'

const inflight = new Map()

/**
 * 写请求在返回前如果又来了一次完全相同的调用，复用同一次 Promise。
 * 连点下单、连点改状态不会发出两笔。
 * @param {string} method
 * @param {{ url: string, data?: object }} options
 * @returns {string}
 */
function requestKey(method, options) {
  return `${method} ${options.url} ${JSON.stringify(options.data ?? {})}`
}

/**
 * 真正发出 uni.request。成功只返回 data。
 * @param {{ url: string, method?: string, data?: object, header?: object, silent?: boolean }} options
 * @returns {Promise<any>}
 */
function send(options) {
  const token = getToken()
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${options.url}`,
      method: options.method || 'GET',
      data: options.data,
      header: {
        'Content-Type': 'application/json',
        // 登录后每个请求都带上。登录接口本身没有 token，不会加这个头
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.header || {}),
      },
      success(res) {
        const body = res.data
        if (!body || typeof body.code !== 'number') {
          if (!options.silent) uni.showToast({ title: '响应格式错误', icon: 'none' })
          reject(new Error('响应格式错误'))
          return
        }
        if (body.code === 0) {
          resolve(body.data)
          return
        }
        // 后端 401 的 body.code 也是 401。过期和未登录都回登录页，避免停在无权限页面
        if (body.code === 401 || res.statusCode === 401) {
          clearAuth()
          uni.showToast({ title: body.msg || '请重新登录', icon: 'none' })
          uni.reLaunch({ url: LOGIN_PATH })
          reject(Object.assign(new Error(body.msg || '请重新登录'), { code: 401 }))
          return
        }
        // 401 仍然要提示并跳登录，不看 silent。业务错误才允许页面自己接住
        if (!options.silent) uni.showToast({ title: body.msg || '请求失败', icon: 'none' })
        reject(Object.assign(new Error(body.msg || '请求失败'), { code: body.code }))
      },
      fail() {
        if (!options.silent) uni.showToast({ title: '网络异常', icon: 'none' })
        reject(new Error('网络异常'))
      },
    })
  })
}

/**
 * 统一请求。成功时只把 data 交回去，调用方不用再拆 {code,msg,data}。
 * code 不是 0 会提示 msg；401 清登录态并回登录页。
 * @param {{ url: string, method?: string, data?: object, header?: object, silent?: boolean }} options
 * url 是 /api 后面的路径，例如 /auth/login
 * silent 为 true 时不弹 toast，交给页面自己展示（列表加载失败用整页错误，避免和页面提示叠两层）
 * @returns {Promise<any>}
 */
export function request(options) {
  const method = (options.method || 'GET').toUpperCase()
  if (method === 'GET') return send(options)
  const key = requestKey(method, options)
  const pending = inflight.get(key)
  if (pending) return pending
  const task = send(options)
  inflight.set(key, task)
  task.finally(() => {
    if (inflight.get(key) === task) inflight.delete(key)
  })
  return task
}
