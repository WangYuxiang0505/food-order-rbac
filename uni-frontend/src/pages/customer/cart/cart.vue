<script setup>
import { computed, ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { clearCart, listCart, removeCart, updateCart } from '@/api/customer'
import { fenToYuan, isStockError } from '@/utils/format'
import { loadPage } from '@/utils/load'

const loading = ref(true)
const errorText = ref('')
const lines = ref([])

const shopName = computed(() => (lines.value[0] && lines.value[0].shopName) || '')
const total = computed(() => lines.value.reduce((sum, line) => sum + Number(line.subtotal || 0), 0))
const stockTip = computed(() => {
  const names = lines.value.filter((line) => line.stockTip || Number(line.quantity) > Number(line.stock)).map((line) => line.dishName)
  if (!names.length) return ''
  return `库存不足：${names.join('、')}`
})

/**
 * 拉购物车。份数已经超过当前库存的行先标出来，库存可能在加入之后被别人买掉。
 */
function load() {
  return loadPage(
    { loading, error: errorText },
    () => lines.value.length > 0,
    async () => {
      const data = (await listCart()) || []
      lines.value = data.map((line) => ({
        ...line,
        busy: false,
        stockTip: Number(line.quantity) > Number(line.stock) ? '库存不足' : '',
      }))
    },
  )
}

onShow(load)
onPullDownRefresh(load)

/**
 * 改份数。超过库存时不发请求，行上留下「库存不足」。
 * @param {object} line
 * @param {number} next
 */
async function changeQty(line, next) {
  if (line.busy) return
  if (next < 1) return
  if (next > Number(line.stock)) {
    line.stockTip = '库存不足'
    uni.showToast({ title: '库存不足', icon: 'none' })
    return
  }
  line.busy = true
  line.stockTip = ''
  try {
    const updated = await updateCart(line.id, next)
    Object.assign(line, updated, { stock: line.stock, busy: false, stockTip: '' })
  } catch (err) {
    line.stockTip = isStockError(err) ? (err.message || '库存不足') : ''
  } finally {
    line.busy = false
  }
}

/**
 * @param {object} line
 */
async function remove(line) {
  if (line.busy) return
  line.busy = true
  try {
    await removeCart(line.id)
    lines.value = lines.value.filter((item) => item.id !== line.id)
  } catch {
    // 删除失败的文案由 request 提示，这里只结束这一行的忙碌状态
  } finally {
    line.busy = false
  }
}

function confirmClear() {
  if (!lines.value.length) return
  uni.showModal({
    title: '清空购物车',
    content: '确定清空当前购物车吗？',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await clearCart()
        lines.value = []
      } catch {
        // request 已经提示失败原因
      }
    },
  })
}

/**
 * 有库存不足的行时不去确认页，避免到了提交才失败。
 */
function checkout() {
  if (!lines.value.length) return
  if (stockTip.value) {
    uni.showToast({ title: stockTip.value, icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/customer/checkout/checkout' })
}
</script>

<template>
  <view class="c-page">
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="lines.length === 0"
      empty-text="购物车是空的"
      @retry="load"
    >
      <view class="c-card">
        <text class="c-name">{{ shopName }}</text>
      </view>
      <view v-for="line in lines" :key="line.id" class="c-card" :class="{ 'c-card-warn': line.stockTip }">
        <view class="c-row">
          <text class="c-name">{{ line.dishName }}</text>
          <text class="c-price">¥{{ fenToYuan(line.price) }}</text>
        </view>
        <view class="c-row" style="margin-top: 16rpx;">
          <text class="c-muted">库存 {{ line.stock }} · 小计 ¥{{ fenToYuan(line.subtotal) }}</text>
          <view class="c-stepper">
            <text class="c-step" @click="changeQty(line, line.quantity - 1)">-</text>
            <text class="c-qty">{{ line.quantity }}</text>
            <text class="c-step" @click="changeQty(line, line.quantity + 1)">+</text>
          </view>
        </view>
        <text v-if="line.stockTip" class="c-warn">{{ line.stockTip }}</text>
        <text class="c-link" style="display: inline-block; margin-top: 12rpx;" @click="remove(line)">删除</text>
      </view>
    </page-status>
    <view v-if="lines.length" class="c-bar">
      <view>
        <text class="c-price">合计 ¥{{ fenToYuan(total) }}</text>
        <text v-if="stockTip" class="c-warn">{{ stockTip }}</text>
      </view>
      <view>
        <button class="c-btn c-btn-ghost" size="mini" @click="confirmClear">清空</button>
        <button class="c-btn" size="mini" style="margin-left: 16rpx;" @click="checkout">去结算</button>
      </view>
    </view>
  </view>
</template>
