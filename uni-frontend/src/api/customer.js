import { request } from '@/utils/request'

/**
 * 顾客可见的营业中店铺。GET /shops 不接受查询参数。
 */
export function listShops() {
  return request({ url: '/shops', silent: true })
}

/**
 * 某家店的在售菜。shopId 来自店铺列表。
 * @param {number} shopId
 */
export function listDishes(shopId) {
  return request({ url: `/shops/${shopId}/dishes`, silent: true })
}

/**
 * 当前顾客的购物车。
 */
export function listCart() {
  return request({ url: '/cart', silent: true })
}

/**
 * 加入购物车。同一道菜会在后端累加，超过库存返回「库存不足」。
 * @param {number} dishId
 * @param {number} quantity
 */
export function addCart(dishId, quantity) {
  return request({ url: '/cart', method: 'POST', data: { dishId, quantity } })
}

/**
 * 把某一行改成指定数量。cartId 来自购物车列表。
 * @param {number} cartId
 * @param {number} quantity
 */
export function updateCart(cartId, quantity) {
  return request({
    url: `/cart/${cartId}`,
    method: 'PATCH',
    data: { quantity },
  })
}

/**
 * @param {number} cartId
 */
export function removeCart(cartId) {
  return request({ url: `/cart/${cartId}`, method: 'DELETE' })
}

export function clearCart() {
  return request({ url: '/cart', method: 'DELETE' })
}

/**
 * 用当前购物车下一单。remark 可空，最长 200，和后端 zod 一致。
 * @param {string} remark
 */
export function placeOrder(remark) {
  return request({ url: '/orders', method: 'POST', data: { remark } })
}

/**
 * 当前顾客的订单。status 为空表示不按状态过滤。
 * @param {string} [status]
 */
export function listOrders(status) {
  return request({
    url: status ? `/orders?status=${status}` : '/orders',
    silent: true,
  })
}

/**
 * 订单详情含明细。orderId 来自订单列表。
 * @param {number} orderId
 */
export function getOrder(orderId) {
  return request({ url: `/orders/${orderId}`, silent: true })
}
