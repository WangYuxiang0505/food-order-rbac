<script setup>
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listMyShops } from '@/api/merchant'
import { clearAuth, getRole, getUser } from '@/utils/auth'
import { shopStatusText } from '@/utils/format'
import { LOGIN_PATH } from '@/permission'
import { loadPage } from '@/utils/load'

const allowed = ref(getRole() === 'merchant')
const loading = ref(true)
const errorText = ref('')
const shops = ref([])
const nickname = ref('')

function load() {
  if (!allowed.value) return Promise.resolve()
  const user = getUser()
  nickname.value = (user && (user.nickname || user.username)) || ''
  return loadPage(
    { loading, error: errorText },
    () => shops.value.length > 0,
    async () => {
      shops.value = (await listMyShops()) || []
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * @param {string} path
 * @param {number} [shopId] 来自本店列表，带给菜品和店铺页
 */
function open(path, shopId) {
  const query = shopId ? `?shopId=${shopId}` : ''
  uni.navigateTo({ url: `${path}${query}` })
}

function logout() {
  clearAuth()
  uni.reLaunch({ url: LOGIN_PATH })
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <text class="c-title">{{ nickname ? `${nickname} 的店铺` : '商家后台' }}</text>
    <view class="c-links">
      <text class="c-link" @click="open('/pages/merchant/dishes/dishes', shops[0] && shops[0].id)">菜品管理</text>
      <text class="c-link" @click="open('/pages/merchant/orders/orders')">本店订单</text>
      <text class="c-link" @click="open('/pages/merchant/shop/shop', shops[0] && shops[0].id)">店铺信息</text>
      <text class="c-link" @click="logout">退出登录</text>
    </view>
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="shops.length === 0"
      empty-text="还没有绑定店铺"
      @retry="load"
    >
      <view v-for="shop in shops" :key="shop.id" class="c-card" @click="open('/pages/merchant/shop/shop', shop.id)">
        <view class="c-row">
          <text class="c-name">{{ shop.name }}</text>
          <text class="c-pill">{{ shopStatusText(shop.status) }}</text>
        </view>
        <text v-if="shop.address" class="c-muted c-block">{{ shop.address }}</text>
        <text v-if="shop.phone" class="c-muted c-block">{{ shop.phone }}</text>
      </view>
    </page-status>
  </view>
</template>
