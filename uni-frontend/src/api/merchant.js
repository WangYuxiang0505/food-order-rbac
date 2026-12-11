import { request } from '@/utils/request'

/**
 * 当前商家名下的店。商家列表不含别人的店。
 */
export function listMyShops() {
  return request({ url: '/shops', silent: true })
}

/**
 * 店铺详情。shopId 来自本店列表，店主校验在后端。
 * @param {number} shopId
 */
export function getShop(shopId) {
  return request({ url: `/shops/${shopId}`, silent: true })
}

/**
 * 本店菜单，含已下架。顾客接口只会看到在售，这里要能上下架。
 * @param {number} shopId
 */
export function listShopDishes(shopId) {
  return request({ url: `/shops/${shopId}/dishes`, silent: true })
}

/**
 * @param {number} shopId
 * @param {number} dishId
 */
export function getShopDish(shopId, dishId) {
  return request({ url: `/shops/${shopId}/dishes/${dishId}`, silent: true })
}

/**
 * 新增菜品。payload 已换成整数分。
 * @param {number} shopId
 * @param {object} payload
 */
export function createDish(shopId, payload) {
  return request({ url: `/shops/${shopId}/dishes`, method: 'POST', data: payload })
}

/**
 * @param {number} shopId
 * @param {number} dishId
 * @param {object} payload
 */
export function updateDish(shopId, dishId, payload) {
  return request({
    url: `/shops/${shopId}/dishes/${dishId}`,
    method: 'PATCH',
    data: payload,
  })
}

/**
 * 上架 on、下架 off。只改状态。
 * @param {number} shopId
 * @param {number} dishId
 * @param {'on' | 'off'} status
 */
export function setDishStatus(shopId, dishId, status) {
  return request({
    url: `/shops/${shopId}/dishes/${dishId}/status`,
    method: 'PATCH',
    data: { status },
  })
}

/**
 * @param {number} shopId
 * @param {number} dishId
 */
export function removeDish(shopId, dishId) {
  return request({ url: `/shops/${shopId}/dishes/${dishId}`, method: 'DELETE' })
}

/**
 * 本店订单。status 为空则不筛选。
 * @param {string} [status]
 */
export function listShopOrders(status) {
  return request({
    url: status ? `/orders?status=${status}` : '/orders',
    silent: true,
  })
}

/**
 * @param {number} orderId
 */
export function getShopOrder(orderId) {
  return request({ url: `/orders/${orderId}`, silent: true })
}

/**
 * 按状态机改订单。nextStatus 只能是当前状态允许的下一步。
 * @param {number} orderId
 * @param {string} nextStatus
 */
export function changeOrderStatus(orderId, nextStatus) {
  return request({
    url: `/orders/${orderId}/status`,
    method: 'PATCH',
    data: { status: nextStatus },
  })
}
