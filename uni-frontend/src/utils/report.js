let lastToastAt = 0

/**
 * 页面脚本或渲染抛错时的兜底。两秒内只提示一次，避免同一错误刷屏。
 * @param {unknown} err
 */
export function reportPageError(err) {
  console.error(err)
  const now = Date.now()
  if (now - lastToastAt < 2000) return
  lastToastAt = now
  uni.showToast({ title: '页面出错了', icon: 'none' })
}
