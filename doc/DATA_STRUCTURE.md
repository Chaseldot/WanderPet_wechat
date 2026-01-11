# 数据结构定义 (Data Structure Definitions)

本文档描述了 WanderPet 小程序的核心数据结构、存储键值及逻辑规则。

## 1. 本地存储 (LocalStorage)

| Key | 说明 | 类型 | 示例 |
| :--- | :--- | :--- | :--- |
| `wanderpet_data_v4` | 核心明信片数据列表 | `Array<Postcard>` | `[{ id: 1, ... }, { id: 2, ... }]` |

---

## 2. 核心对象定义

### 2.1 明信片对象 (Postcard Object)
存储在 `wanderpet_data_v4` 中的核心单元。

```javascript
{
  id: Number,           // [自动生成] 唯一标识符，自增 (1, 2, 3...)
  imageUrl: String,     // [模板] 图片路径 (e.g., "../../images/footprints/japan-tokyo.jpg")
  location: String,     // [模板] 地点名称 (e.g., "日本 · 东京")
  title: String,        // [模板] 明信片标题
  summary: String,      // [模板] 列表页摘要
  content: String,      // [模板] 详情页正文
  petName: String,      // [模板] 宠物名字 (默认为 "咪咪")
  
  // 动态生成字段
  date: String,         // [逻辑] 发信日期 (格式: "YYYY年M月D日")
  receivedTime: String, // [逻辑] 接收时间文案 (固定为 "刚刚")
  favorite: Boolean,    // [交互] 是否收藏 (默认 false)
  isLatest: Boolean     // [交互] 是否为最新收到的一张 (默认 true，旧卡变为 false)
}
```

### 2.2 足迹统计对象 (Footprint/CityStats)
由 `mockService.getFootprints()` 动态聚合生成，不直接存储。

```javascript
{
  name: String,       // 国家名称 (e.g., "日本")
  flag: String,       // 国家 Emoji 国旗 (e.g., "🇯🇵")
  cities: [
    {
      name: String,   // 城市名称 (e.g., "京都")
      count: Number,  // 该城市明信片数量
      cover: String,  // 城市相册封面图 (来自 CITY_COVERS 映射)
      summary: String // 最新一张的摘要
    }
  ]
}
```

---

## 3. 映射逻辑 (Mappings)

### 3.1 城市封面映射 (`CITY_COVERS`)
用于确保即使明信片图片随机，足迹页的城市相册封面始终固定且美观。

```javascript
const CITY_COVERS = {
    '京都': '../../images/footprints/japan-kyoto.jpg',
    '东京': '../../images/footprints/japan-tokyo.jpg',
    '巴黎': '../../images/footprints/france-paris.jpg',
    '纽约': '../../images/footprints/usa-newyork.jpg',
    '马尔代夫': '../../images/footprints/maldives-island.jpg',
    '瑞士': '../../images/footprints/switzerland-alps.jpg'
};
```

### 3.2 国旗映射 (`COUNTRY_FLAGS`)
```javascript
const COUNTRY_FLAGS = {
    '日本': '🇯🇵',
    '法国': '🇫🇷',
    '马尔代夫': '🇲🇻',
    '瑞士': '🇨🇭',
    '美国': '🇺🇸',
    '其他': '🌍'
};
```

---

## 4. 测试环境逻辑 (Test/Mock Logic)

### 4.1 测试时光轴生成规则
**注意**：此规则仅用于**开发/演示**环境，目的是为了在短时间内展示跨越数月的旅行记录。
*实际业务逻辑中，卡片日期应为服务器下发的真实接收时间。*

当用户点击测试面板的“📩 收信”按钮时：

*   **卡片内容**: 从 `STORY_POOL` (见 `MOCK_DATA_LIST.md`) 中**随机抽取**。
*   **模拟日期**:
    *   第1张: 2025年8月15日 (模拟出发)
    *   递增: 每多一张，日期向后推 1 个月 (9月, 10月...)
    *   *目的: 方便测试“时光馆”的时间轴筛选功能。*

### 4.2 交互权限
*   **最新 2 张**: 允许“写回信” (Reply)。
*   **历史卡片**: 仅允许“添加标注” (Annotate)。
