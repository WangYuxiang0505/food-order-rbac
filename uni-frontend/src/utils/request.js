import { BASE_URL, LOGIN_PATH } from '../config'
import { clearAuth, getToken } from './auth'

/**
 * 统一请求。成功时只把 data 交回去，调用方不用再拆 {code,msg,data}。
 * code 不是 0 会提示 msg；401 清登录态并回登录页。
 * @param {{ url: string, method?: string, data?: object, header?: object }} options
 * url 是 /api 后面的路径，例如 /auth/login
 * @returns {Promise<any>}
 */
export function request(options) {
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
          uni.showToast({ title: '响应格式错误', icon: 'none' })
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
        uni.showToast({ title: body.msg || '请求失败', icon: 'none' })
        reject(Object.assign(new Error(body.msg || '请求失败'), { code: body.code }))
      },
      fail() {
        uni.showToast({ title: '网络异常', icon: 'none' })
        reject(new Error('网络异常'))
      },
    })
  })
}
