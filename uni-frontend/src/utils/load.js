/**
 * 列表加载。第一次没有数据时用整页 loading / 错误；
 * 下拉刷新失败时只 toast，避免把已经看到的列表盖掉。
 * 调用方的请求应带 silent，否则整页错误会和 toast 各说一遍。
 * @param {{ loading: { value: boolean }, error: { value: string } }} state
 * @param {() => boolean} hasData
 * @param {() => Promise<void>} task
 */
export async function loadPage(state, hasData, task) {
  const first = !hasData()
  if (first) {
    state.loading.value = true
    state.error.value = ''
  }
  try {
    await task()
    state.error.value = ''
  } catch (err) {
    const msg = (err && err.message) || '加载失败'
    if (first || !hasData()) state.error.value = msg
    else uni.showToast({ title: msg, icon: 'none' })
  } finally {
    state.loading.value = false
    uni.stopPullDownRefresh()
  }
}
