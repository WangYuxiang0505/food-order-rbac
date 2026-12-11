<script setup>
import { computed, ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listCart, placeOrder } from '@/api/customer'
import { fenToYuan, isStockError } from '@/utils/format'
import { loadPage } from '@/utils/load'

const loading = ref(true)
const errorText = ref('')
const lines = ref([])
const remark = ref('')
const submitting = ref(false)
const serverStockTip = ref('')

const total = computed(() => lines.value.reduce((sum, line) => sum + Number(line.subtotal || 0), 0))
const localStockTip = computed(() => {
  const names = lines.value.filter((line) => Number(line.quantity) > Number(line.stock)).map((line) => line.dishName)
  return names.length ? `库存不足：${names.join('、')}` : ''
})
const stockTip = computed(() => serverStockTip.value || localStockTip.value)

function load() {
  return loadPage(
    { loading, error: errorText },
    () => lines.value.length > 0,
    async () => {
      lines.value = (await listCart()) || []
      serverStockTip.value = ''
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * 提交当前购物车。库存不够时后端整单回滚，这里把「库存不足：菜名」留在页面上。
 */
async function submit() {
  if (submitting.value) return
  if (!lines.value.length) {
    uni.showToast({ title: '购物车是空的', icon: 'none' })
    return
  }
  if (stockTip.value) {
    uni.showToast({ title: stockTip.value, icon: 'none' })
    return
  }
  submitting.value = true
  serverStockTip.value = ''
  try {
    const order = await placeOrder(remark.value.trim())
    const orderId = order && order.id
    // 用 redirect 换掉确认页，返回时回到购物车，而不是再看到这张已提交的单
    if (orderId) {
      uni.redirectTo({ url: `/pages/customer/order/order?orderId=${orderId}` })
    } else {
      uni.redirectTo({ url: '/pages/customer/orders/orders' })
    }
  } catch (err) {
    const tip = isStockError(err) ? (err.message || '库存不足') : ''
    // 刷新会清掉旧提示，所以库存文案放在刷新之后再写回
    await load()
    serverStockTip.value = tip
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <view class="c-page">
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="lines.length === 0"
      empty-text="购物车是空的，无法下单"
      @retry="load"
    >
      <view class="c-card">
        <text class="c-name">{{ lines[0].shopName }}</text>
        <view v-for="line in lines" :key="line.id" class="c-row" style="margin-top: 16rpx;">
          <text>{{ line.dishName }} × {{ line.quantity }}</text>
          <text class="c-price">¥{{ fenToYuan(line.subtotal) }}</text>
        </view>
        <text v-if="stockTip" class="c-warn">{{ stockTip }}</text>
      </view>
      <view class="c-card">
        <text class="c-muted c-block">备注（选填，最多 200 字）</text>
        <textarea v-model="remark" class="c-textarea" maxlength="200" placeholder="例如少辣" />
      </view>
    </page-status>
    <view v-if="lines.length" class="c-bar">
      <text class="c-price">合计 ¥{{ fenToYuan(total) }}</text>
      <button class="c-btn" :loading="submitting" :disabled="submitting || Boolean(stockTip)" @click="submit">
        {{ submitting ? '提交中' : '提交订单' }}
      </button>
    </view>
  </view>
</template>
