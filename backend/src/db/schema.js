const { db, transaction, closeDb } = require('./index')

/**
 * 建表语句。按依赖顺序执行：role → user → shop → dish → cart / order → order_item。
 * order 是 SQLite 保留字，表名必须写成 "order"。
 *
 * 权限模型（后续接口按这三列过滤，不在这里做业务查询）：
 * - 顾客：cart.user_id、"order".user_id 等于自己
 * - 商家：shop.owner_user_id 等于自己，菜品和订单再跟着 shop_id 走
 * - 运维：不按店铺收窄
 */
const DDL = [
  `
  CREATE TABLE IF NOT EXISTS role (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 角色主键
    code TEXT NOT NULL UNIQUE, -- 程序用的角色码：customer 顾客 / merchant 商家 / admin 运维
    name TEXT NOT NULL, -- 页面展示名，不参与权限判断
    created_at TEXT NOT NULL -- 创建时间，UTC ISO8601
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS user (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 用户主键
    username TEXT NOT NULL UNIQUE, -- 登录名
    password_hash TEXT NOT NULL, -- bcrypt 哈希。库里不留明文密码
    role_id INTEGER NOT NULL, -- 所属角色。一个账号只绑一个角色，三类身份互斥
    nickname TEXT NOT NULL, -- 展示名
    phone TEXT, -- 联系电话，可空
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')), -- active 可登录，disabled 停用
    created_at TEXT NOT NULL, -- 创建时间，UTC ISO8601
    updated_at TEXT NOT NULL, -- 最近一次资料变更时间
    FOREIGN KEY (role_id) REFERENCES role(id) ON UPDATE CASCADE ON DELETE RESTRICT
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS shop (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 店铺主键
    name TEXT NOT NULL, -- 店名
    owner_user_id INTEGER NOT NULL, -- 店主用户 id。商家数据权限只认这一列：只能操作自己名下的店
    address TEXT NOT NULL DEFAULT '', -- 地址，列表展示用
    phone TEXT NOT NULL DEFAULT '', -- 店铺电话
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')), -- open 营业，closed 打烊
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    -- 同一商家下店名不重复。最左列是 owner_user_id，商家按“自己的店”过滤时直接走这个索引
    UNIQUE (owner_user_id, name),
    FOREIGN KEY (owner_user_id) REFERENCES user(id) ON UPDATE CASCADE ON DELETE RESTRICT
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS dish (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 菜品主键
    shop_id INTEGER NOT NULL, -- 所属店铺。商家改菜前要先确认这家店的 owner_user_id 是自己
    name TEXT NOT NULL, -- 菜名
    price INTEGER NOT NULL CHECK (price >= 0), -- 单价，单位是分。不用 REAL，避免 0.1 元累加误差
    stock INTEGER NOT NULL DEFAULT 100 CHECK (stock >= 0), -- 剩余库存。下单时在事务里用 stock >= 数量 扣减，防止超卖
    description TEXT NOT NULL DEFAULT '', -- 简介，可空字符串
    status TEXT NOT NULL DEFAULT 'on' CHECK (status IN ('on', 'off')), -- on 在售，off 下架。下架后不出现在点单列表
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (shop_id, name), -- 同一家店菜名不重复，同时覆盖按 shop_id 查菜单
    FOREIGN KEY (shop_id) REFERENCES shop(id) ON UPDATE CASCADE ON DELETE RESTRICT
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 购物车行主键
    user_id INTEGER NOT NULL, -- 顾客用户 id。购物车不共享
    shop_id INTEGER NOT NULL, -- 冗余所属店铺，用来拦住“一个购物车混点多家店”
    dish_id INTEGER NOT NULL, -- 菜品
    quantity INTEGER NOT NULL CHECK (quantity > 0), -- 份数，至少 1
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, dish_id), -- 同一顾客同一道菜只有一行，加购时改 quantity。最左列也能按用户把购物车捞出来
    FOREIGN KEY (user_id) REFERENCES user(id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (shop_id) REFERENCES shop(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (dish_id) REFERENCES dish(id) ON UPDATE CASCADE ON DELETE RESTRICT
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS "order" (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 订单主键
    order_no TEXT NOT NULL UNIQUE, -- 给用户看的业务单号，不直接暴露自增 id
    user_id INTEGER NOT NULL, -- 下单的顾客
    shop_id INTEGER NOT NULL, -- 接单店铺。商家订单列表用 shop_id + 店主身份过滤
    status TEXT NOT NULL DEFAULT 'pending' CHECK (
      status IN ('pending', 'paid', 'accepted', 'completed', 'cancelled')
    ), -- pending 待支付，paid 已支付待接单，accepted 已接单，completed 已完成，cancelled 已取消
    total_amount INTEGER NOT NULL CHECK (total_amount >= 0), -- 订单总额，单位分，下单时按明细汇总后写入
    remark TEXT NOT NULL DEFAULT '', -- 买家备注
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES user(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (shop_id) REFERENCES shop(id) ON UPDATE CASCADE ON DELETE RESTRICT
  )
  `,
  `
  CREATE TABLE IF NOT EXISTS order_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 订单明细主键
    order_id INTEGER NOT NULL, -- 所属订单
    dish_id INTEGER, -- 下单时的菜品 id。菜后来删了就置空，历史订单仍靠下面的快照字段可读
    dish_name TEXT NOT NULL, -- 下单当时的菜名。之后改菜单不能改写旧订单
    unit_price INTEGER NOT NULL CHECK (unit_price >= 0), -- 下单当时的单价，单位分
    quantity INTEGER NOT NULL CHECK (quantity > 0), -- 这份明细的份数
    subtotal INTEGER NOT NULL CHECK (subtotal >= 0), -- 本行小计，单位分，等于 unit_price * quantity
    FOREIGN KEY (order_id) REFERENCES "order"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (dish_id) REFERENCES dish(id) ON UPDATE CASCADE ON DELETE SET NULL
  )
  `,
  // 登录走 username 唯一索引，按角色筛用户要单独的 role_id 索引
  'CREATE INDEX IF NOT EXISTS idx_user_role_id ON user(role_id)',
  // (shop_id, name) 已经能按店铺查全部菜。在售列表还要带 status，单独做组合索引
  'CREATE INDEX IF NOT EXISTS idx_dish_shop_status ON dish(shop_id, status)',
  // 顾客查“我的订单”、商家查“本店某种状态的订单”，两条路径不一样
  'CREATE INDEX IF NOT EXISTS idx_order_user_id ON "order"(user_id)',
  'CREATE INDEX IF NOT EXISTS idx_order_shop_status ON "order"(shop_id, status)',
  'CREATE INDEX IF NOT EXISTS idx_order_item_order_id ON order_item(order_id)',
  `
  -- 店主必须是商家。CHECK 不能跨表查 role，所以用触发器在写入时拦住顾客和运维当店主
  CREATE TRIGGER IF NOT EXISTS trg_shop_owner_must_be_merchant_insert
  BEFORE INSERT ON shop
  FOR EACH ROW
  WHEN NOT EXISTS (
    SELECT 1
    FROM user u
    JOIN role r ON r.id = u.role_id
    WHERE u.id = NEW.owner_user_id AND r.code = 'merchant' AND u.status = 'active'
  )
  BEGIN
    SELECT RAISE(ABORT, 'shop.owner_user_id 必须是启用中的商家账号');
  END
  `,
  `
  CREATE TRIGGER IF NOT EXISTS trg_shop_owner_must_be_merchant_update
  BEFORE UPDATE OF owner_user_id ON shop
  FOR EACH ROW
  WHEN NOT EXISTS (
    SELECT 1
    FROM user u
    JOIN role r ON r.id = u.role_id
    WHERE u.id = NEW.owner_user_id AND r.code = 'merchant' AND u.status = 'active'
  )
  BEGIN
    SELECT RAISE(ABORT, 'shop.owner_user_id 必须是启用中的商家账号');
  END
  `,
]

/**
 * 建表、索引、店主约束。整段包在一个事务里，中途失败不会留下半套表。
 * 语句都是 IF NOT EXISTS，重复执行不会清掉已有数据。
 */
/**
 * 已有库的 dish 是早先建的，CREATE IF NOT EXISTS 不会补新列。
 * 没有 stock 时再 ALTER。默认 100，避免老菜品一上线就因为库存 0 无法下单。
 */
function ensureDishStock() {
  const columns = db.prepare('PRAGMA table_info(dish)').all()
  const hasStock = columns.some((column) => column.name === 'stock')
  if (hasStock) return
  db.exec('ALTER TABLE dish ADD COLUMN stock INTEGER NOT NULL DEFAULT 100 CHECK (stock >= 0)')
}

function migrate() {
  transaction(() => {
    for (const sql of DDL) {
      db.exec(sql)
    }
    ensureDishStock()
  })
}

if (require.main === module) {
  try {
    migrate()
    console.log('建表完成')
  } finally {
    closeDb()
  }
}

module.exports = {
  migrate,
}
