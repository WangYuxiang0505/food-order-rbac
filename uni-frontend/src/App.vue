<script>
import { redirectInitial } from './permission'
import { reportPageError } from './utils/report'

export default {
  onLaunch() {
    // 首屏不经过 navigateTo 拦截器，启动时按 token 和角色决定停在登录页还是角色首页
    redirectInitial()
  },
  onShow() {
    redirectInitial()
  },
  onError(err) {
    reportPageError(err)
  },
}
</script>

<style>
@import './styles/customer.css';
page { background: #f6f7f9; color: #222; font-size: 28rpx; }
</style>
