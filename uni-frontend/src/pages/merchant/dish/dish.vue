<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createDish, getShopDish, listMyShops, updateDish } from '@/api/merchant'
import { getRole, getUser } from '@/utils/auth'
import { confirmAction } from '@/utils/confirm'
import { fenToYuanInput } from '@/utils/format'
import { validateDishForm } from '@/utils/validate'

const allowed = ref(getRole() === 'merchant')
const shopId = ref(0)
const dishId = ref(0)
const loading = ref(false)
const saving = ref(false)
const errorText = ref('')
const errors = ref({})
const name = ref('')
const priceYuan = ref('')
const stock = ref('100')
const description = ref('')

const isEdit = computed(() => dishId.value > 0)

onLoad((query) => {
  shopId.value = Number(query.shopId) || 0
  dishId.value = Number(query.dishId) || 0
  uni.setNavigationBarTitle({ title: dishId.value ? '编辑菜品' : '新增菜品' })
  load()
})

/**
 * 编辑时回填。shopId 没从列表带过来时，用登录用户名下的店。
 */
async function load() {
  if (!allowed.value) return
  loading.value = Boolean(dishId.value)
  errorText.value = ''
  try {
    if (!shopId.value) {
      const user = getUser()
      shopId.value = (user && user.shopId) || 0
      if (!shopId.value) {
        const shops = (await listMyShops()) || []
        shopId.value = (shops[0] && shops[0].id) || 0
      }
    }
    if (!shopId.value) {
      errorText.value = '还没有绑定店铺'
      return
    }
    if (!dishId.value) return
    const dish = await getShopDish(shopId.value, dishId.value)
    name.value = dish.name || ''
    priceYuan.value = fenToYuanInput(dish.price)
    stock.value = String(dish.stock ?? '')
    description.value = dish.description || ''
  } catch (err) {
    errorText.value = (err && err.message) || '加载失败'
  } finally {
    loading.value = false
  }
}

/**
 * 先做和后端一致的校验，通过后再弹确认。价格按元填写，提交时换成整数分。
 */
async function submit() {
  if (saving.value) return
  const checked = validateDishForm(
    {
      name: name.value,
      priceYuan: priceYuan.value,
      stock: stock.value,
      description: description.value,
    },
    { requireStock: isEdit.value },
  )
  errors.value = checked.errors
  if (!checked.payload) return
  const ok = await confirmAction(
    isEdit.value ? '保存修改' : '新增菜品',
    isEdit.value ? `确定保存「${checked.payload.name}」的修改？` : `确定新增「${checked.payload.name}」？`,
  )
  if (!ok) return
  saving.value = true
  errorText.value = ''
  try {
    if (isEdit.value) await updateDish(shopId.value, dishId.value, checked.payload)
    else await createDish(shopId.value, checked.payload)
    uni.showToast({ title: isEdit.value ? '已保存' : '已新增', icon: 'none' })
    uni.navigateBack()
  } catch (err) {
    errorText.value = (err && err.message) || '保存失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <view v-if="allowed" class="c-page">
    <view v-if="loading" class="c-state c-muted">加载中...</view>
    <view v-else class="c-card">
      <text class="c-label">菜名</text>
      <input v-model="name" class="c-field" :class="{ 'c-field-error': errors.name }" maxlength="40" placeholder="不超过 40 个字" />
      <text v-if="errors.name" class="c-warn">{{ errors.name }}</text>

      <text class="c-label">价格（元）</text>
      <input v-model="priceYuan" class="c-field" :class="{ 'c-field-error': errors.price }" placeholder="例如 18 或 18.50" />
      <text v-if="errors.price" class="c-warn">{{ errors.price }}</text>

      <text class="c-label">库存{{ isEdit ? '' : '（不填则默认 100）' }}</text>
      <input v-model="stock" class="c-field" :class="{ 'c-field-error': errors.stock }" type="number" placeholder="非负整数" />
      <text v-if="errors.stock" class="c-warn">{{ errors.stock }}</text>

      <text class="c-label">简介</text>
      <textarea v-model="description" class="c-field c-textarea" :class="{ 'c-field-error': errors.description }" maxlength="200" placeholder="选填，不超过 200 个字" />
      <text v-if="errors.description" class="c-warn">{{ errors.description }}</text>
      <text v-if="errorText" class="c-warn">{{ errorText }}</text>

      <button class="c-btn" :loading="saving" :disabled="saving || !shopId" @click="submit">
        {{ saving ? '提交中' : (isEdit ? '保存' : '新增') }}
      </button>
    </view>
  </view>
</template>
