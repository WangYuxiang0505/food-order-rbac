<script setup>
import { ref } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { getOrder } from '@/api/customer'
import { fenToYuan, formatTime, orderStatusClass, orderStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const orderId = ref(0)
const loading = ref(true)
const errorText = ref('')
const order = ref(null)
let skipNextShow = false

onLoad((query) => {
  // orderId 来自订单列表或下单成功后的跳转
  orderId.value = Number(query.orderId) || 0
  skipNextShow = true
  load()
})

function load() {
  if (!orderId.value) {
    loading.value = false
    errorText.value = '订单不存在'
    return Promise.resolve()
  }
  return loadPage(
    { loading, error: errorText },
    () => Boolean(order.value),
    async () => {
      order.value = await getOrder(orderId.value)
    },
  )
}

onShow(() => {
  if (skipNextShow) {
    skipNextShow = false
    return
  }
  load()
})
onPullDownRefresh(load)
</script>

<template>
  <view class="c-page">
    <page-status :loading="loading" :error="errorText" :empty="!order" empty-text="订单不存在" @retry="load">
      <view v-if="order" class="c-card">
        <view class="c-row">
          <text class="c-name">{{ order.shopName }}</text>
          <text :class="orderStatusClass(order.status)">{{ orderStatusText(order.status) }}</text>
        </view>
        <text class="c-muted c-block">单号 {{ order.orderNo }}</text>
        <text class="c-muted c-block">下单 {{ formatTime(order.createdAt) }}</text>
        <text v-if="order.remark" class="c-muted c-block">备注 {{ order.remark }}</text>
      </view>
      <view v-if="order" class="c-card">
        <view v-for="item in order.items" :key="item.id" class="c-row" style="margin-bottom: 16rpx;">
          <view>
            <text class="c-block">{{ item.dishName }}</text>
            <text class="c-muted">¥{{ fenToYuan(item.unitPrice) }} × {{ item.quantity }}</text>
          </view>
          <text class="c-price">¥{{ fenToYuan(item.subtotal) }}</text>
        </view>
        <view class="c-row">
          <text>合计</text>
          <text class="c-price">¥{{ fenToYuan(order.totalAmount) }}</text>
        </view>
      </view>
    </page-status>
  </view>
</template>
