<script setup>
import { computed, ref } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import SafeImage from '@/components/safe-image.vue'
import { addCart, listCart, listDishes } from '@/api/customer'
import { fenToYuan, isStockError } from '@/utils/format'
import { loadPage } from '@/utils/load'

const shopId = ref(0)
const shopName = ref('')
const loading = ref(true)
let skipNextShow = false
const errorText = ref('')
const dishes = ref([])
const cartLines = ref([])
const addingId = ref(0)

const cartCount = computed(() => cartLines.value.reduce((sum, line) => sum + Number(line.quantity || 0), 0))

/**
 * 路由上的店名可能已经解码过，再 decode 会抛错，失败就用原值。
 * @param {string} value
 */
function decodeQuery(value) {
  if (!value) return ''
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

onLoad((query) => {
  // shopId、shopName 来自店铺首页的跳转参数
  shopId.value = Number(query.shopId) || 0
  shopName.value = decodeQuery(query.shopName || '')
  if (shopName.value) uni.setNavigationBarTitle({ title: shopName.value })
  // 紧接着的 onShow 会再进一次，跳过它，避免进页面连打两次菜单接口
  skipNextShow = true
  load()
})

/**
 * 菜单和购物车一起刷新。购物车用来判断这道菜是否已经把库存加满。
 */
function load() {
  if (!shopId.value) {
    loading.value = false
    errorText.value = '店铺不存在'
    return Promise.resolve()
  }
  return loadPage(
    { loading, error: errorText },
    () => dishes.value.length > 0,
    async () => {
      const [menu, cart] = await Promise.all([listDishes(shopId.value), listCart()])
      dishes.value = (menu || []).map((dish) => ({ ...dish, stockTip: '' }))
      cartLines.value = cart || []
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

/**
 * 这道菜在购物车里的份数。还没加过就是 0。
 * @param {number} dishId
 */
function inCartQty(dishId) {
  const line = cartLines.value.find((item) => item.dishId === dishId)
  return line ? Number(line.quantity) : 0
}

/**
 * 库存是菜单接口带回的。购物车份数已经顶到库存就不再请求，直接提示。
 * @param {{ id: number, stock: number }} dish
 */
function canAdd(dish) {
  return Number(dish.stock) > 0 && inCartQty(dish.id) < Number(dish.stock)
}

/**
 * 加一份。后端会累加同一道菜；别的店的菜还在车里时会拒绝。
 * @param {{ id: number, stock: number, stockTip: string }} dish
 */
async function add(dish) {
  if (addingId.value) return
  if (!canAdd(dish)) {
    dish.stockTip = '库存不足'
    uni.showToast({ title: '库存不足', icon: 'none' })
    return
  }
  addingId.value = dish.id
  dish.stockTip = ''
  try {
    await addCart(dish.id, 1)
    uni.showToast({ title: '已加入购物车', icon: 'success' })
    cartLines.value = (await listCart()) || []
  } catch (err) {
    // 请求层已经 toast。库存不足再留在这道菜下面，避免提示消失后不知道是哪一道
    dish.stockTip = isStockError(err) ? err.message : ''
  } finally {
    addingId.value = 0
  }
}

function openCart() {
  uni.navigateTo({ url: '/pages/customer/cart/cart' })
}
</script>

<template>
  <view class="c-page">
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="dishes.length === 0"
      empty-text="这家店暂时没有在售菜品"
      @retry="load"
    >
      <view v-for="dish in dishes" :key="dish.id" class="c-card" :class="{ 'c-card-warn': dish.stockTip }">
        <view class="c-row">
          <safe-image :src="dish.image || ''" />
          <view style="flex: 1;">
            <view class="c-row">
              <text class="c-name">{{ dish.name }}</text>
              <text class="c-price">¥{{ fenToYuan(dish.price) }}</text>
            </view>
          </view>
        </view>
        <text v-if="dish.description" class="c-muted c-block">{{ dish.description }}</text>
        <view class="c-row" style="margin-top: 16rpx;">
          <text class="c-muted">库存 {{ dish.stock }}{{ inCartQty(dish.id) ? ` · 已加 ${inCartQty(dish.id)}` : '' }}</text>
          <button
            class="c-btn"
            size="mini"
            :loading="addingId === dish.id"
            :disabled="addingId === dish.id || !canAdd(dish)"
            @click="add(dish)"
          >
            {{ canAdd(dish) ? '加入' : '库存不足' }}
          </button>
        </view>
        <!-- 按钮禁用后点不进去，提示要直接写在行上，不能只靠点击后的 toast -->
        <text v-if="dish.stockTip || !canAdd(dish)" class="c-warn">{{ dish.stockTip || '库存不足' }}</text>
      </view>
    </page-status>
    <view v-if="!loading && !errorText" class="c-bar">
      <text>购物车 {{ cartCount }} 件</text>
      <button class="c-btn" size="mini" @click="openCart">去购物车</button>
    </view>
  </view>
</template>
