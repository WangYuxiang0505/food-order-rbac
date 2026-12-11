/**
 * 页面上的价格是元，接口要整数分。最多两位小数，拒绝 1.2.3 这类输入。
 * @param {string} input
 * @returns {number | null}
 */
export function yuanToFen(input) {
  const text = String(input ?? '').trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const [whole, frac = ''] = text.split('.')
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2))
}

/**
 * 菜品表单。规则和后端 dish schema 对齐，价格在这里换成整数分。
 * 新增时库存可空，后端会按 100 处理；编辑必须带库存，避免把库存清成未传。
 * @param {{ name: string, priceYuan: string, stock: string, description: string }} form
 * @param {{ requireStock?: boolean }} [options]
 * @returns {{ errors: Record<string, string>, payload: { name: string, price: number, description: string, stock?: number } | null }}
 */
export function validateDishForm(form, options = {}) {
  const errors = {}
  const name = String(form.name || '').trim()
  if (!name) errors.name = '菜名不能为空'
  else if (name.length > 40) errors.name = '菜名不能超过 40 个字'

  const price = yuanToFen(form.priceYuan)
  if (price === null) errors.price = '价格须为非负数字，最多两位小数'

  const stockText = String(form.stock ?? '').trim()
  let stock
  if (!stockText) {
    if (options.requireStock) errors.stock = '请填写库存'
  } else if (!/^\d+$/.test(stockText)) {
    errors.stock = '库存必须是非负整数'
  } else {
    stock = Number(stockText)
  }

  const description = String(form.description || '').trim()
  if (description.length > 200) errors.description = '简介不能超过 200 个字'

  if (Object.keys(errors).length) return { errors, payload: null }
  const payload = { name, price, description }
  if (stock !== undefined) payload.stock = stock
  return { errors, payload }
}

/**
 * 创建商家。规则和后端 createMerchantBodySchema 对齐，空电话不传。
 * @param {{ username: string, password: string, nickname: string, phone: string, shopName: string, address: string, shopPhone: string, shopStatus: string }} form
 * @returns {{ errors: Record<string, string>, payload: object | null }}
 */
export function validateMerchantForm(form) {
  const errors = {}
  const username = String(form.username || '').trim()
  if (username.length < 2) errors.username = '用户名至少 2 个字符'
  else if (username.length > 32) errors.username = '用户名不能超过 32 个字符'
  else if (!/^[A-Za-z0-9_]+$/.test(username)) errors.username = '用户名只能包含字母、数字和下划线'

  const password = String(form.password || '')
  if (password.length < 6) errors.password = '密码至少 6 位'
  else if (password.length > 64) errors.password = '密码不能超过 64 位'

  const nickname = String(form.nickname || '').trim()
  if (!nickname) errors.nickname = '昵称不能为空'
  else if (nickname.length > 20) errors.nickname = '昵称不能超过 20 个字'

  const phone = String(form.phone || '').trim()
  if (phone.length > 20) errors.phone = '电话不能超过 20 个字符'

  const shopName = String(form.shopName || '').trim()
  if (!shopName) errors.shopName = '店名不能为空'
  else if (shopName.length > 40) errors.shopName = '店名不能超过 40 个字'

  const address = String(form.address || '').trim()
  if (address.length > 80) errors.address = '地址不能超过 80 个字'

  const shopPhone = String(form.shopPhone || '').trim()
  if (shopPhone.length > 20) errors.shopPhone = '店铺电话不能超过 20 个字符'

  if (form.shopStatus !== 'open' && form.shopStatus !== 'closed') {
    errors.shopStatus = '店铺状态只能是营业或打烊'
  }

  if (Object.keys(errors).length) return { errors, payload: null }
  const payload = {
    username,
    password,
    nickname,
    shop: {
      name: shopName,
      address,
      phone: shopPhone,
      status: form.shopStatus,
    },
  }
  if (phone) payload.phone = phone
  return { errors, payload }
}
