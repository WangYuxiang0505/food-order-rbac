<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  // 菜品目前没有图片字段。空地址直接走占位，不发一次必然失败的请求
  src: { type: String, default: '' },
})

const failed = ref(false)

watch(() => props.src, () => {
  failed.value = false
})

/**
 * 图片 404、跨域或地址非法时改用占位，避免裂图把卡片撑乱。
 */
function onError() {
  failed.value = true
}
</script>

<template>
  <view class="safe-image">
    <image
      v-if="src && !failed"
      class="safe-image-pic"
      :src="src"
      mode="aspectFill"
      @error="onError"
    />
    <text v-else class="safe-image-fallback">餐</text>
  </view>
</template>

<style scoped>
.safe-image {
  width: 96rpx;
  height: 96rpx;
  margin-right: 16rpx;
  border-radius: 12rpx;
  overflow: hidden;
  background: #f3f1ee;
  flex-shrink: 0;
}
.safe-image-pic { width: 96rpx; height: 96rpx; }
.safe-image-fallback {
  width: 96rpx;
  height: 96rpx;
  line-height: 96rpx;
  text-align: center;
  color: #b9b3ab;
  font-size: 28rpx;
}
</style>
