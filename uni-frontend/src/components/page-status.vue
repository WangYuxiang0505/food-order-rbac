<script setup>
defineProps({
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无数据' },
})

defineEmits(['retry'])
</script>

<template>
  <view v-if="loading" class="c-state c-muted">加载中...</view>
  <view v-else-if="error" class="c-state">
    <text class="c-warn">{{ error }}</text>
    <button class="c-btn c-retry" @click="$emit('retry')">重试</button>
  </view>
  <view v-else-if="empty" class="c-state c-muted">{{ emptyText }}</view>
  <slot v-else />
</template>
