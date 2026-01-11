# 数据结构重构提案 (Data Structure Refactoring)

为满足“地理信息分层”和“内容生成分离”的需求，我们将重构 `mockData.js`。

## 1. 静态地理数据库 (`LOCATION_DB`) (Static Layer)
*这是完全预定义、不会改变的数据。对应 UI 中的地理位置显示。*

```javascript
const LOCATION_DB = [
    {
        id: 'country_jp',
        name: '日本',
        flag: '🇯🇵',
        cities: [
            {
                id: 'city_kyoto',
                name: '京都',
                coverImage: '../../images/footprints/japan-kyoto.jpg',
                spots: [
                    { id: 'spot_temple', name: '古老寺庙' },
                    { id: 'spot_river', name: '鸭川' },
                    { id: 'spot_gate', name: '千本鸟居' }
                ]
            },
            // ... Tokyo ...
        ]
    },
    // ... Other Countries ...
];
```

## 2. 事件/剧情库 (`EVENT_DB`) (Static Content Layer)
*这是"收集要素"的核心。每个地点下有若干个固定的"事件"。*
*对于所有用户，"京都"下都有"求签"这个事件，收集进度 1/3。*

```javascript
/* 
 * Title 是预设的，作为收集图鉴的"条目名"。
 * 只有 content (正文) 是 AI 根据当时情况生成的。
 */
const EVENT_DB = [
    {
        id: 'evt_kyoto_omikuji', 
        spotId: 'spot_temple',  // 关联地点
        title: '求得大吉',       // [Static] 收集条目名 (标题)
        baseImage: '...',       // [Static] 核心底图
        
        // AI 指令：用于生成千变万化的正文
        promptConfig: {
            action: 'drawing a fortune slip',
            tone: 'excited',
            keywords: ['lucky', 'future', 'blessing']
        }
    },
    // ...
];
```

## 3. 明信片实例 (`Postcard`) (Instance Layer)
*最终用户收到的数据对象。*

```javascript
{
    id: 1,
    eventId: 'evt_kyoto_omikuji', // 关联回静态事件
    
    // --- 扁平化的展示信息 ---
    locationLabel: '日本 · 京都 · 清水寺', 
    title: '求得大吉',  // 直接读取 Event.title (Static)
    
    // --- 生成内容 ---
    summary: '...',    // [Generated] 
    content: '...',    // [Generated] 
    imageUrl: '...',   // [Static/Generated] 可以是 Event 底图，也可以是 AI 重绘图
    
    // --- 时空数据 ---
    date: '2025年1月1日',
    timestamp: 1735689600000
}
```

## 4. 字段归属结论 (修正版)
| 字段 | 类型 | 来源 | 作用 |
| :--- | :--- | :--- | :--- |
| **Country/City/Spot** | **Static** | 地理树 | 地图点亮、足迹统计 |
| **Title (Event Name)** | **Static** | 事件库 | **图鉴收集 (Collection)**、列表标题 |
| **Content** | **Generated** | LLM | 这里是"独一无二"的故事体验 |
| **Summary** | **Generated** | LLM | 列表页摘要 |
