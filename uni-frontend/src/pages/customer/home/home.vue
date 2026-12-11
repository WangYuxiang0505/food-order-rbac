<script setup>
import RoleHome from '@/components/role-home.vue'

const links = [
  { text: '购物车', url: '/pages/customer/cart/cart' },
  { text: '我的订单', url: '/pages/customer/orders/orders' },
]
</script>

<template>
  <RoleHome title="顾客点单" :links="links" />
</template>
