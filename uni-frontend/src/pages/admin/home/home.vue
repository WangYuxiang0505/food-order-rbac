<script setup>
import { ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { getOverview } from '@/api/admin'
import { clearAuth, getRole, getUser } from '@/utils/auth'
import { fenToYuan } from '@/utils/format'
import { LOGIN_PATH } from '@/permission'
import { loadPage } from '@/utils/load'

const allowed = ref(getRole() === 'admin')
const loading = ref(true)
const errorText = ref('')
const overview = ref(null)
const nickname = ref('')

function load() {
  if (!allowed.value) return Promise.resolve()
  const user = getUser()
  nickname.value = (user && (user.nickname || user.username)) || ''
  return loadPage(
    { loading, error: errorText },
    () => Boolean(overview.value),
    async () => {
      overview.value = await getOverview()
    },
  )
}

onShow(load)
onPullDownRefresh(load)

function open(url) {
  uni.navigateTo({ url })
}

function logout() {
  clearAuth()
  uni.reLaunch({ url: LOGIN_PATH })
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <text class="c-title">{{ nickname ? `${nickname} · 运维` : '运维后台' }}</text>
    <view class="c-links">
      <text class="c-link" @click="open('/pages/admin/merchants/merchants')">商家账号</text>
      <text class="c-link" @click="open('/pages/admin/orders/orders')">全部订单</text>
      <text class="c-link" @click="open('/pages/admin/shops/shops')">全部店铺</text>
      <text class="c-link" @click="logout">退出登录</text>
    </view>
    <page-status :loading="loading" :error="errorText" :empty="!overview" empty-text="暂无数据" @retry="load">
      <view v-if="overview" class="c-card">
        <text class="c-name">用户</text>
        <text class="c-muted c-block">顾客 {{ overview.users.customer }} · 商家 {{ overview.users.merchant }} · 运维 {{ overview.users.admin }}</text>
      </view>
      <view v-if="overview" class="c-card">
        <text class="c-name">店铺与菜品</text>
        <text class="c-muted c-block">营业 {{ overview.shops.open }} · 打烊 {{ overview.shops.closed }}</text>
        <text class="c-muted c-block">在售 {{ overview.dishes.on }} · 下架 {{ overview.dishes.off }}</text>
      </view>
      <view v-if="overview" class="c-card">
        <text class="c-name">订单</text>
        <text class="c-muted c-block">共 {{ overview.orders.total }} 笔 · 待接单 {{ overview.orders.pending }}</text>
        <text class="c-price c-block">累计 ¥{{ fenToYuan(overview.orders.totalAmount) }}</text>
      </view>
    </page-status>
  </view>
</template>
