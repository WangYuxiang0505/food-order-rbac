<script setup>
import { ref } from 'vue'
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { getShop, listMyShops } from '@/api/merchant'
import { getRole, getUser } from '@/utils/auth'
import { shopStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const allowed = ref(getRole() === 'merchant')
const shopId = ref(0)
const shops = ref([])
const shop = ref(null)
const loading = ref(true)
const errorText = ref('')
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

function load() {
  if (!allowed.value) return Promise.resolve()
  return loadPage(
    { loading, error: errorText },
    () => Boolean(shop.value),
    async () => {
      shops.value = (await listMyShops()) || []
      if (!shopId.value || !shops.value.some((item) => item.id === shopId.value)) {
        const user = getUser()
        shopId.value = (user && user.shopId) || (shops.value[0] && shops.value[0].id) || 0
      }
      shop.value = shopId.value ? await getShop(shopId.value) : null
    },
  )
}

function switchShop(id) {
  if (id === shopId.value) return
  shopId.value = id
  shop.value = null
  load()
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <scroll-view v-if="shops.length > 1" scroll-x class="c-tabs">
      <text
        v-for="item in shops"
        :key="item.id"
        :class="['c-tab', item.id === shopId ? 'c-tab-on' : '']"
        @click="switchShop(item.id)"
      >
        {{ item.name }}
      </text>
    </scroll-view>
    <page-status
      :loading="loading"
      :error="errorText"
      :empty="!shop"
      empty-text="还没有绑定店铺"
      @retry="load"
    >
      <view v-if="shop" class="c-card">
        <view class="c-row">
          <text class="c-name">{{ shop.name }}</text>
          <text class="c-pill">{{ shopStatusText(shop.status) }}</text>
        </view>
        <text class="c-muted c-block">地址 {{ shop.address || '未填写' }}</text>
        <text class="c-muted c-block">电话 {{ shop.phone || '未填写' }}</text>
      </view>
    </page-status>
  </view>
</template>
