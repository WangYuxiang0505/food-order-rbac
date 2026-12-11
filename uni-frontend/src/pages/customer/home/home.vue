<script setup>
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listCart, listShops } from '@/api/customer'
import { getUser, clearAuth } from '@/utils/auth'
import { LOGIN_PATH } from '@/permission'
import { loadPage } from '@/utils/load'

const loading = ref(true)
const errorText = ref('')
const shops = ref([])
const cartCount = ref(0)
const nickname = ref('')

/**
 * 店铺列表和购物车数量一起拉。数量用来在首页标出购物车里有几份。
 */
function load() {
  const user = getUser()
  nickname.value = (user && (user.nickname || user.username)) || ''
  return loadPage(
    { loading, error: errorText },
    () => shops.value.length > 0,
    async () => {
      const [shopData, cart] = await Promise.all([listShops(), listCart()])
      shops.value = shopData || []
      cartCount.value = (cart || []).reduce((sum, line) => sum + Number(line.quantity || 0), 0)
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * 进入这家店的菜单。shopId、店名来自 GET /shops，菜品页要用 shopId 拼路径。
 * @param {{ id: number, name: string }} shop
 */
function openShop(shop) {
  const name = encodeURIComponent(shop.name || '')
  uni.navigateTo({ url: `/pages/customer/shop/shop?shopId=${shop.id}&shopName=${name}` })
}

function openCart() {
  uni.navigateTo({ url: '/pages/customer/cart/cart' })
}

function openOrders() {
  uni.navigateTo({ url: '/pages/customer/orders/orders' })
}

function logout() {
  clearAuth()
  uni.reLaunch({ url: LOGIN_PATH })
}
</script>

<template>
  <view class="c-page">
    <text class="c-title">{{ nickname ? `你好，${nickname}` : '选择店铺' }}</text>
    <view class="c-links">
      <text class="c-link" @click="openCart">购物车{{ cartCount ? ` (${cartCount})` : '' }}</text>
      <text class="c-link" @click="openOrders">我的订单</text>
      <text class="c-link" @click="logout">退出登录</text>
    </view>
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="shops.length === 0"
      empty-text="暂无营业中的店铺"
      @retry="load"
    >
      <view v-for="shop in shops" :key="shop.id" class="c-card" @click="openShop(shop)">
        <view class="c-row">
          <text class="c-name">{{ shop.name }}</text>
          <text class="c-link">去点餐</text>
        </view>
        <text v-if="shop.address" class="c-muted c-block">{{ shop.address }}</text>
        <text v-if="shop.phone" class="c-muted c-block">{{ shop.phone }}</text>
      </view>
    </page-status>
  </view>
</template>
