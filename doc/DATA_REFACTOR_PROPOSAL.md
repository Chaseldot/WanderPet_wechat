# 数据重构提案 (Data Refactor Proposal)

为了支撑未来 "AI 生成" 的愿景，我们需要将现有的 `mockData.js` 从“死数据堆砌”重构为“流水线模式”。

## 1. 核心理念
将 **数据 (Data)** 拆分为两部分：
1.  **蓝图 (Blueprint)**: `BaseScenery` - 静态的、设计好的景点信息。
2.  **实例 (Instance)**: `Postcard` - 动态生成的、带有时间戳和用户互动的成品。

---

## 2. 表结构定义 (Table Definitions)

### 2.1 基础场景表 (`BaseScenery`) - Static
*这是我们预埋的种子数据，对应未来的 "Prompt Context" .*

```javascript
// 示例结构
{
  id: 'jp-kyoto-temple',       // 唯一 Key
  country: '日本',             // 国家
  city: '京都',               // 城市
  spotName: '古老寺庙',        // 景点名
  baseImage: 'japan-kyoto.jpg',// 基础底图
  
  // AI 提示词元数据 (Metatags for Prompt)
  tags: ['temple', 'autumn', 'red leaves', 'peaceful'],
  
  // 默认文案模板 (Fallback / Mock content)
  defaultTitle: '偶遇古老寺庙',
  defaultContent: '今天天气真好... (这是 Mock 用的兜底文案)'
}
```

### 2.2 用户状态表 (`UserProfile`) - Dynamic
*模拟用户的个人设置，未来会影响 AI 的生成语气。*

```javascript
{
  petName: '咪咪',
  personality: '傲娇', // 影响生成的文案风格
  startDate: '2025-01-01' // 旅程开始时间
}
```

### 2.3 明信片实例表 (`PostcardInstance`) - Stored
*最终存入本地缓存、展示在 UI 上的完整对象 (Layer C)。*

```javascript
{
  // --- 唯一标识 ---
  uuid: 'uuid-v4-xxx',   // 使用 UUID 而不是简单的自增 ID，便于未来扩展
  
  // --- 来源追溯 ---
  sceneryId: 'jp-kyoto-temple', // 关联回蓝图
  
  // --- 生成结果 (Snapshot) ---
  // 这些数据在生成的那一刻被“冻结”，后续修改蓝图不应影响已发出的卡片
  finalImageUrl: '...', 
  finalTitle: '...',
  finalContent: '...',
  
  // --- 时空信息 ---
  generatedDate: '2025-01-01', // 逻辑时间
  realTimestamp: 1714521234,   // 实际生成时间戳
  
  // --- 用户交互状态 ---
  isRead: true,
  isFavorite: false,
  replyContent: null     // 用户的回信
}
```

---

## 3. 构造流程 (Construction Flow)

我们将把 `addNextPostcard` 改造为一个 **工厂函数 (Factory)**：

```mermaid
graph LR
A[BaseScenery] --> B(Generator Engine)
C[UserProfile] --> B
D[Timeline Logic] --> B
B --> E[PostcardInstance]
```

1.  **Select**: 引擎从 `BaseScenery` 列表中按顺序/随机挑选一个场景。
2.  **Context**: 读取 `UserProfile` (我是咪咪，我是傲娇怪)。
3.  **Compute**: 计算时间轴 (上次是1月，这次就是2月)。
4.  **Generate**: 
    *   *(阶段1 Mock)*: 直接读取 `defaultContent`。
    *   *(阶段2 AI)*: 拿着 Scenery Tags + User Personality 去调 LLM 生成 Content。
5.  **Freeze**: 组装成 `PostcardInstance` 并存入 LocalStorage。

## 4. 行动计划
如果您同意这个方向，我将执行以下操作：
1.  重写 `mockData.js`：
    *   建立 `SCENERY_LIBRARY` 常量（Layer A）。
    *   建立 `generatePostcard()` 方法（Layer C）。
2.  清理旧的 `STORY_POOL` 数据结构。
3.  保持 UI 层的兼容性（确保 XML 绑定依然工作）。
