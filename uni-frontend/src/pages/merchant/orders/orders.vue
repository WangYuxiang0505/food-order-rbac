<script setup>
import { ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listShopOrders } from '@/api/merchant'
import { getRole } from '@/utils/auth'
import { fenToYuan, formatTime, orderStatusClass, orderStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const tabs = [
  { label: '全部', value: '' },
  { label: '待接单', value: 'pending' },
  { label: '已支付', value: 'paid' },
  { label: '已接单', value: 'accepted' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
]

const allowed = ref(getRole() === 'merchant')
const loading = ref(true)
const errorText = ref('')
const orders = ref([])
const status = ref('')

function load() {
  if (!allowed.value) return Promise.resolve()
  return loadPage(
    { loading, error: errorText },
    () => orders.value.length > 0,
    async () => {
      orders.value = (await listShopOrders(status.value)) || []
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * 换状态后清掉上一屏，避免失败时还看着别的状态的订单。
 * @param {string} value
 */
function changeStatus(value) {
  if (status.value === value) return
  status.value = value
  orders.value = []
  load()
}

/**
 * @param {{ id: number }} order
 */
function openDetail(order) {
  uni.navigateTo({ url: `/pages/merchant/order/order?orderId=${order.id}` })
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <scroll-view scroll-x class="c-tabs">
      <text
        v-for="tab in tabs"
        :key="tab.label"
        :class="['c-tab', status === tab.value ? 'c-tab-on' : '']"
        @click="changeStatus(tab.value)"
      >
        {{ tab.label }}
      </text>
    </scroll-view>
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="orders.length === 0"
      empty-text="还没有本店订单"
      @retry="load"
    >
      <view v-for="order in orders" :key="order.id" class="c-card" @click="openDetail(order)">
        <view class="c-row">
          <text class="c-name">{{ order.customerName || '顾客' }}</text>
          <text :class="orderStatusClass(order.status)">{{ orderStatusText(order.status) }}</text>
        </view>
        <text class="c-muted c-block">{{ order.orderNo }}</text>
        <view class="c-row" style="margin-top: 12rpx;">
          <text class="c-muted">{{ formatTime(order.createdAt) }}</text>
          <text class="c-price">¥{{ fenToYuan(order.totalAmount) }}</text>
        </view>
      </view>
    </page-status>
  </view>
</template>
