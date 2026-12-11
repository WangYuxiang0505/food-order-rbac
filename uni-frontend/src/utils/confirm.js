/**
 * 确认弹窗。取消或关闭都当成放弃，调用方不要继续发请求。
 * @param {string} title
 * @param {string} content
 * @returns {Promise<boolean>}
 */
export function confirmAction(title, content) {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      confirmText: '确定',
      cancelText: '取消',
      success(res) {
        resolve(Boolean(res.confirm))
      },
      fail() {
        resolve(false)
      },
    })
  })
}
