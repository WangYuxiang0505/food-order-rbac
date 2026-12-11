const { z } = require('zod')

// 登录体。用户名去掉首尾空格；密码保持原样，避免把故意包含空格的密码改掉
const loginBodySchema = z.object({
  username: z.string({ error: '用户名不能为空' }).trim().min(1, '用户名不能为空'),
  password: z.string({ error: '密码不能为空' }).min(1, '密码不能为空'),
})

module.exports = {
  loginBodySchema,
}
