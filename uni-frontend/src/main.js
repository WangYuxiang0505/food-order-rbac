import { createSSRApp } from 'vue'
import App from './App.vue'
import { guardCurrentPage, setupPermission } from './permission'
import { reportPageError } from './utils/report'

export function createApp() {
  const app = createSSRApp(App)
  app.config.errorHandler = reportPageError
  // uni.navigateTo 等跳转走拦截器；地址栏和 H5 hash 切换不经过它们，靠页面 onShow
  setupPermission()
  app.mixin({
    onShow: guardCurrentPage,
  })
  return { app }
}
