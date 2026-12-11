<script setup>
import { computed, ref } from 'vue'
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { changeOrderStatus, getShopOrder } from '@/api/merchant'
import { getRole } from '@/utils/auth'
import { confirmAction } from '@/utils/confirm'
import { fenToYuan, formatTime, merchantActions, orderStatusClass, orderStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const allowed = ref(getRole() === 'merchant')
const orderId = ref(0)
const order = ref(null)
const loading = ref(true)
const errorText = ref('')
const acting = ref('')
let skipNextShow = false

const actions = computed(() => merchantActions(order.value && order.value.status))

onLoad((query) => {
  orderId.value = Number(query.orderId) || 0
  skipNextShow = true
  load()
})

onShow(() => {
  if (skipNextShow) {
    skipNextShow = false
    return
  }
  load()
})
onPullDownRefresh(load)

function load() {
  if (!allowed.value) return Promise.resolve()
  if (!orderId.value) {
    loading.value = false
    errorText.value = '订单不存在'
    return Promise.resolve()
  }
  return loadPage(
    { loading, error: errorText },
    () => Boolean(order.value),
    async () => {
      order.value = await getShopOrder(orderId.value)
    },
  )
}

/**
 * 只提交当前状态允许的下一步。取消会让后端把库存加回去，所以要先确认。
 * @param {{ status: string, label: string }} action
 */
async function applyStatus(action) {
  if (acting.value || !order.value) return
  const ok = await confirmAction(
    action.label,
    `确定把订单改为「${orderStatusText(action.status)}」？`,
  )
  if (!ok) return
  acting.value = action.status
  try {
    order.value = await changeOrderStatus(order.value.id, action.status)
    uni.showToast({ title: '已更新', icon: 'none' })
  } catch {
    // 非法跳转的文案由 request 提示，例如不能从待接单直接完成
  } finally {
    acting.value = ''
  }
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <page-status :loading="loading" :error="errorText" :empty="!order" empty-text="订单不存在" @retry="load">
      <view v-if="order" class="c-card">
        <view class="c-row">
          <text class="c-name">{{ order.customerName || '顾客' }}</text>
          <text :class="orderStatusClass(order.status)">{{ orderStatusText(order.status) }}</text>
        </view>
        <text class="c-muted c-block">{{ order.shopName }}</text>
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
    <view v-if="order && actions.length" class="c-bar">
      <text class="c-muted">修改状态</text>
      <view>
        <button
          v-for="action in actions"
          :key="action.status"
          class="c-btn"
          :class="{ 'c-btn-ghost': action.danger }"
          size="mini"
          :loading="acting === action.status"
          :disabled="Boolean(acting)"
          @click="applyStatus(action)"
        >
          {{ action.label }}
        </button>
      </view>
    </view>
  </view>
</template>
