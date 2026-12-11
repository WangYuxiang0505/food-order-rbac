// H5 走 vite 代理到本机后端；小程序和 App 不能用相对路径，直接请求 Koa
let baseURL = 'http://127.0.0.1:3000/api'
// #ifdef H5
baseURL = '/api'
// #endif

export const BASE_URL = baseURL

// 登录页路径。请求 401 和路由守卫共用，避免两处各写一遍
export const LOGIN_PATH = '/pages/login/login'
