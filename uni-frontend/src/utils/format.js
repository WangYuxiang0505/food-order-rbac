// 和后端 order.js 的 STATUS_LABEL 保持一致，页面上不要另起一套中文
const ORDER_STATUS = {
  pending: '待接单',
  paid: '已支付',
  accepted: '已接单',
  completed: '已完成',
  cancelled: '已取消',
}

/**
 * 接口里的价格、小计、订单总额都是整数分，展示时再换成元。
 * @param {number} fen
 * @returns {string}
 */
export function fenToYuan(fen) {
  const amount = Number(fen)
  if (!Number.isFinite(amount)) return '0.00'
  return (amount / 100).toFixed(2)
}

/**
 * 后端时间是 UTC ISO8601，按用户本机时区显示。
 * @param {string} iso
 * @returns {string}
 */
export function formatTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return String(iso)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * @param {string} status
 * @returns {string}
 */
export function orderStatusText(status) {
  return ORDER_STATUS[status] || status || ''
}

/**
 * 完成和取消用不同颜色，其余状态都还在进行中。
 * @param {string} status
 * @returns {string}
 */
export function orderStatusClass(status) {
  if (status === 'completed') return 'c-pill c-pill-done'
  if (status === 'cancelled') return 'c-pill c-pill-cancel'
  return 'c-pill'
}

/**
 * 加购、改数量、下单失败时，后端文案是「库存不足」或「库存不足：菜名」。
 * @param {unknown} err
 * @returns {boolean}
 */
export function isStockError(err) {
  return Boolean(err && typeof err.message === 'string' && err.message.includes('库存不足'))
}
