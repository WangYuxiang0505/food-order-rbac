import { request } from '@/utils/request'

/**
 * 运维首页汇总。只有 admin 角色能访问。
 */
export function getOverview() {
  return request({ url: '/admin/overview', silent: true })
}

/**
 * 全部店铺，带店主账号。status 为 open 或 closed 时再筛选。
 * @param {string} [status]
 */
export function listAllShops(status) {
  return request({
    url: status ? `/admin/shops?status=${status}` : '/admin/shops',
    silent: true,
  })
}

/**
 * 全量订单。走 /admin/orders，商家和顾客即使登录也会被后端拒绝。
 * @param {string} [status]
 */
export function listAllOrders(status) {
  return request({
    url: status ? `/admin/orders?status=${status}` : '/admin/orders',
    silent: true,
  })
}

/**
 * 订单详情。orderId 来自全量订单列表。
 * @param {number} orderId
 */
export function getAnyOrder(orderId) {
  return request({ url: `/orders/${orderId}`, silent: true })
}

/**
 * 创建商家并绑定一家店。payload 已通过和后端一致的表单校验。
 * @param {object} payload
 */
export function createMerchant(payload) {
  return request({ url: '/admin/merchants', method: 'POST', data: payload })
}
