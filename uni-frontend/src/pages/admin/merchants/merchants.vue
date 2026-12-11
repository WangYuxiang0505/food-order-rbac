<script setup>
import { ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import PageStatus from '@/components/page-status.vue'
import { createMerchant, listAllShops } from '@/api/admin'
import { getRole } from '@/utils/auth'
import { confirmAction } from '@/utils/confirm'
import { shopStatusText } from '@/utils/format'
import { loadPage } from '@/utils/load'
import { validateMerchantForm } from '@/utils/validate'

const allowed = ref(getRole() === 'admin')
const loading = ref(true)
const errorText = ref('')
const shops = ref([])
const saving = ref(false)
const errors = ref({})
const formError = ref('')

const username = ref('')
const password = ref('')
const nickname = ref('')
const phone = ref('')
const shopName = ref('')
const address = ref('')
const shopPhone = ref('')
const shopStatus = ref('open')

function load() {
  if (!allowed.value) return Promise.resolve()
  return loadPage(
    { loading, error: errorText },
    () => shops.value.length > 0,
    async () => {
      shops.value = (await listAllShops()) || []
    },
  )
}

onShow(load)
onPullDownRefresh(load)

function resetForm() {
  username.value = ''
  password.value = ''
  nickname.value = ''
  phone.value = ''
  shopName.value = ''
  address.value = ''
  shopPhone.value = ''
  shopStatus.value = 'open'
  errors.value = {}
  formError.value = ''
}

/**
 * 校验通过才弹确认。创建会同时写入商家账号和店铺，取消就什么都不提交。
 */
async function submit() {
  if (saving.value) return
  const checked = validateMerchantForm({
    username: username.value,
    password: password.value,
    nickname: nickname.value,
    phone: phone.value,
    shopName: shopName.value,
    address: address.value,
    shopPhone: shopPhone.value,
    shopStatus: shopStatus.value,
  })
  errors.value = checked.errors
  formError.value = ''
  if (!checked.payload) return
  const ok = await confirmAction(
    '创建商家',
    `确定创建账号 ${checked.payload.username}，并绑定店铺「${checked.payload.shop.name}」？`,
  )
  if (!ok) return
  saving.value = true
  try {
    await createMerchant(checked.payload)
    uni.showToast({ title: '已创建', icon: 'none' })
    resetForm()
    await load()
  } catch (err) {
    formError.value = (err && err.message) || '创建失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <view class="c-card">
      <text class="c-name">新建商家</text>
      <text class="c-label">用户名</text>
      <input v-model="username" class="c-field" :class="{ 'c-field-error': errors.username }" maxlength="32" placeholder="字母、数字或下划线" />
      <text v-if="errors.username" class="c-warn">{{ errors.username }}</text>

      <text class="c-label">密码</text>
      <input v-model="password" class="c-field" :class="{ 'c-field-error': errors.password }" password maxlength="64" placeholder="至少 6 位" />
      <text v-if="errors.password" class="c-warn">{{ errors.password }}</text>

      <text class="c-label">昵称</text>
      <input v-model="nickname" class="c-field" :class="{ 'c-field-error': errors.nickname }" maxlength="20" placeholder="不超过 20 个字" />
      <text v-if="errors.nickname" class="c-warn">{{ errors.nickname }}</text>

      <text class="c-label">账号电话（选填）</text>
      <input v-model="phone" class="c-field" :class="{ 'c-field-error': errors.phone }" maxlength="20" placeholder="选填" />
      <text v-if="errors.phone" class="c-warn">{{ errors.phone }}</text>

      <text class="c-label">店名</text>
      <input v-model="shopName" class="c-field" :class="{ 'c-field-error': errors.shopName }" maxlength="40" placeholder="不超过 40 个字" />
      <text v-if="errors.shopName" class="c-warn">{{ errors.shopName }}</text>

      <text class="c-label">地址（选填）</text>
      <input v-model="address" class="c-field" :class="{ 'c-field-error': errors.address }" maxlength="80" placeholder="选填" />
      <text v-if="errors.address" class="c-warn">{{ errors.address }}</text>

      <text class="c-label">店铺电话（选填）</text>
      <input v-model="shopPhone" class="c-field" :class="{ 'c-field-error': errors.shopPhone }" maxlength="20" placeholder="选填" />
      <text v-if="errors.shopPhone" class="c-warn">{{ errors.shopPhone }}</text>

      <text class="c-label">店铺状态</text>
      <view class="c-tabs">
        <text :class="['c-tab', shopStatus === 'open' ? 'c-tab-on' : '']" @click="shopStatus = 'open'">营业</text>
        <text :class="['c-tab', shopStatus === 'closed' ? 'c-tab-on' : '']" @click="shopStatus = 'closed'">打烊</text>
      </view>
      <text v-if="formError" class="c-warn">{{ formError }}</text>
      <button class="c-btn" :loading="saving" :disabled="saving" @click="submit">{{ saving ? '提交中' : '创建' }}</button>
    </view>

    <text class="c-name" style="display: block; margin: 8rpx 0 16rpx;">已有商家</text>
    <page-status :loading="loading" :error="errorText" :empty="shops.length === 0" empty-text="还没有商家" @retry="load">
      <view v-for="shop in shops" :key="shop.id" class="c-card">
        <view class="c-row">
          <text class="c-name">{{ shop.name }}</text>
          <text class="c-pill">{{ shopStatusText(shop.status) }}</text>
        </view>
        <text class="c-muted c-block">{{ shop.ownerNickname }} · {{ shop.ownerUsername }}</text>
      </view>
    </page-status>
  </view>
</template>
