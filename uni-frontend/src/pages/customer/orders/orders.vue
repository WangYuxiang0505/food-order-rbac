<script setup>
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listOrders } from '@/api/customer'
import { fenToYuan, formatTime, orderStatusClass, orderStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const tabs = [
  { label: '全部', value: '' },
  { label: '待接单', value: 'pending' },
  { label: '已接单', value: 'accepted' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
]

const loading = ref(true)
const errorText = ref('')
const orders = ref([])
const status = ref('')

/**
 * status 来自顶部筛选，空字符串表示不传给接口。
 */
function load() {
  return loadPage(
    { loading, error: errorText },
    () => orders.value.length > 0,
    async () => {
      orders.value = (await listOrders(status.value)) || []
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * 切换状态后清空再拉，这样失败时走整页错误，而不是留着上一个状态的订单。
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
  uni.navigateTo({ url: `/pages/customer/order/order?orderId=${order.id}` })
}
</script>

<template>
  <view class="c-page">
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
      empty-text="还没有订单"
      @retry="load"
    >
      <view v-for="order in orders" :key="order.id" class="c-card" @click="openDetail(order)">
        <view class="c-row">
          <text class="c-name">{{ order.shopName }}</text>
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
