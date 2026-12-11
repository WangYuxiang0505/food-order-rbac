const { AppError } = require('../middleware/error')

const held = new Set()

/**
 * 同一把钥匙同时只跑一次。用于下单、改状态，避免两个请求交错读到旧数据。
 * 当前数据库操作是同步的，钥匙主要防以后在中间加了 await 之后的重入。
 * @template T
 * @param {string} key
 * @param {() => T} fn
 * @returns {T}
 */
function singleFlight(key, fn) {
  if (held.has(key)) {
    throw new AppError('请勿重复提交', 409, 409)
  }
  held.add(key)
  try {
    return fn()
  } finally {
    held.delete(key)
  }
}

module.exports = {
  singleFlight,
}
