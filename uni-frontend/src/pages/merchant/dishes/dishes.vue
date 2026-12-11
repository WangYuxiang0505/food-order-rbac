<script setup>
import { ref } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import SafeImage from '@/components/safe-image.vue'
import { listMyShops, listShopDishes, removeDish, setDishStatus } from '@/api/merchant'
import { getRole, getUser } from '@/utils/auth'
import { confirmAction } from '@/utils/confirm'
import { dishStatusText, fenToYuan } from '@/utils/format'
import { loadPage } from '@/utils/load'

const allowed = ref(getRole() === 'merchant')
const shopId = ref(0)
const shops = ref([])
const loading = ref(true)
const errorText = ref('')
const dishes = ref([])
let skipNextShow = false

onLoad((query) => {
  shopId.value = Number(query.shopId) || 0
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

/**
 * 没带 shopId 时用登录用户的店。多家店取列表里能对上的那家。
 */
async function resolveShopId() {
  shops.value = (await listMyShops()) || []
  if (shopId.value && shops.value.some((shop) => shop.id === shopId.value)) return
  const user = getUser()
  const fallback = (user && user.shopId) || (shops.value[0] && shops.value[0].id) || 0
  shopId.value = fallback
}

function load() {
  if (!allowed.value) return Promise.resolve()
  return loadPage(
    { loading, error: errorText },
    () => dishes.value.length > 0,
    async () => {
      await resolveShopId()
      if (!shopId.value) {
        dishes.value = []
        return
      }
      const menu = (await listShopDishes(shopId.value)) || []
      dishes.value = menu.map((dish) => ({ ...dish, busy: false }))
    },
  )
}

function switchShop(id) {
  if (id === shopId.value) return
  shopId.value = id
  dishes.value = []
  load()
}

function openForm(dishId) {
  const query = dishId ? `&dishId=${dishId}` : ''
  uni.navigateTo({ url: `/pages/merchant/dish/dish?shopId=${shopId.value}${query}` })
}

/**
 * 上下架要确认。下架后顾客菜单不再返回这道菜，但记录还在，可以再上架。
 * @param {object} dish
 */
async function toggleStatus(dish) {
  if (dish.busy) return
  const next = dish.status === 'on' ? 'off' : 'on'
  const ok = await confirmAction(
    next === 'off' ? '下架菜品' : '上架菜品',
    next === 'off' ? `确定下架「${dish.name}」？顾客将暂时看不到它。` : `确定上架「${dish.name}」？`,
  )
  if (!ok) return
  dish.busy = true
  try {
    const updated = await setDishStatus(shopId.value, dish.id, next)
    Object.assign(dish, updated, { busy: false })
  } catch {
    // 失败文案由 request 提示
  } finally {
    dish.busy = false
  }
}

/**
 * 已在顾客购物车里的菜，后端会拒绝删除。
 * @param {object} dish
 */
async function remove(dish) {
  if (dish.busy) return
  const ok = await confirmAction('删除菜品', `确定删除「${dish.name}」？此操作不能恢复。`)
  if (!ok) return
  dish.busy = true
  try {
    await removeDish(shopId.value, dish.id)
    dishes.value = dishes.value.filter((item) => item.id !== dish.id)
    uni.showToast({ title: '已删除', icon: 'none' })
  } catch {
    dish.busy = false
  }
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <scroll-view v-if="shops.length > 1" scroll-x class="c-tabs">
      <text
        v-for="shop in shops"
        :key="shop.id"
        :class="['c-tab', shop.id === shopId ? 'c-tab-on' : '']"
        @click="switchShop(shop.id)"
      >
        {{ shop.name }}
      </text>
    </scroll-view>
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="!shopId"
      empty-text="还没有绑定店铺"
      @retry="load"
    >
      <view v-if="shopId && dishes.length === 0" class="c-state c-muted">还没有菜品</view>
      <view
        v-for="dish in dishes"
        :key="dish.id"
        class="c-card"
        :class="{ 'c-off': dish.status === 'off' }"
      >
        <view class="c-row">
          <safe-image :src="dish.image || ''" />
          <text class="c-name" style="flex: 1;">{{ dish.name }}</text>
          <text :class="dish.status === 'on' ? 'c-pill c-pill-done' : 'c-pill c-pill-cancel'">
            {{ dishStatusText(dish.status) }}
          </text>
        </view>
        <text v-if="dish.description" class="c-muted c-block">{{ dish.description }}</text>
        <text class="c-muted c-block">¥{{ fenToYuan(dish.price) }} · 库存 {{ dish.stock }}</text>
        <view class="c-row" style="margin-top: 16rpx;">
          <text class="c-link" @click="openForm(dish.id)">编辑</text>
          <view>
            <button class="c-btn c-btn-ghost" size="mini" :disabled="dish.busy" @click="toggleStatus(dish)">
              {{ dish.status === 'on' ? '下架' : '上架' }}
            </button>
            <button class="c-btn c-btn-ghost" size="mini" :disabled="dish.busy" @click="remove(dish)">删除</button>
          </view>
        </view>
      </view>
    </page-status>
    <view v-if="shopId && !loading && !errorText" class="c-bar">
      <text class="c-muted">共 {{ dishes.length }} 道</text>
      <button class="c-btn" size="mini" @click="openForm(0)">新增菜品</button>
    </view>
  </view>
</template>
