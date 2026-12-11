<script setup>
import { ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { listAllShops } from '@/api/admin'
import { getRole } from '@/utils/auth'
import { shopStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'

const tabs = [
  { label: '全部', value: '' },
  { label: '营业中', value: 'open' },
  { label: '打烊', value: 'closed' },
]

const allowed = ref(getRole() === 'admin')
const loading = ref(true)
const errorText = ref('')
const shops = ref([])
const status = ref('')

function load() {
  if (!allowed.value) return Promise.resolve()
  return loadPage(
    { loading, error: errorText },
    () => shops.value.length > 0,
    async () => {
      shops.value = (await listAllShops(status.value)) || []
    },
  )
}

onShow(load)
onPullDownRefresh(load)

function changeStatus(value) {
  if (status.value === value) return
  status.value = value
  shops.value = []
  load()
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
      :empty="shops.length === 0"
      empty-text="没有店铺"
      @retry="load"
    >
      <view v-for="shop in shops" :key="shop.id" class="c-card">
        <view class="c-row">
          <text class="c-name">{{ shop.name }}</text>
          <text class="c-pill">{{ shopStatusText(shop.status) }}</text>
        </view>
        <text class="c-muted c-block">店主 {{ shop.ownerNickname || shop.ownerUsername }}（{{ shop.ownerUsername }}）</text>
        <text v-if="shop.address" class="c-muted c-block">{{ shop.address }}</text>
        <text v-if="shop.phone" class="c-muted c-block">{{ shop.phone }}</text>
      </view>
    </page-status>
  </view>
</template>
