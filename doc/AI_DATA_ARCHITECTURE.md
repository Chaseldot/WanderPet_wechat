# AI 数据架构规划 (AI Data Architecture)

基于您的 Insight，我们将数据严格划分为 **【静态预埋 (Planner)】** 和 **【动态生成 (Generator)】** 两层。

## 1. 核心概念 (Core Concepts)

*   **原子单位 (Atom)**: 一张明信片 (Postcard Instance)。
*   **触发器 (Trigger)**: `[国家, 城市, 景点]` 三元组。
*   **引擎 (Engine)**: Prompt 构造机，负责将“死”的预埋数据和“活”的用户行为融合。

---

## 2. 数据分层 (Data Layering)

### Layer A: 静态预埋数据 (The "Skeleton")
*这部分是提前写死在代码或数据库配置中的，用于引导 AI 的方向。*

| 字段 | 说明 | 示例值 |
| :--- | :--- | :--- |
| **Location Key** | 唯一地理标识 | `japan-kyoto-temple` |
| **Base Scene** | 基础场景描述 | "古老的清水寺，红叶季，秋风瑟瑟" |
| **Pet Pose** | 宠物建议姿态 | "趴在木栏杆上睡觉" 或 "在追逐落叶" |
| **Emotion Tag** | 情感基调 | `nostalgic` (怀旧), `excited` (兴奋), `calm` (平静) |

### Layer B: 用户/环境上下文 (The "Soul")
*这部分是运行时注入的，让每张卡片独一无二。*

| 字段 | 说明 | 来源 |
| :--- | :--- | :--- |
| **Pet Personality** | 宠物性格 | 用户初始设置 (e.g., "傲娇", "吃货") |
| **User Reply** | 上一封信的回信 | 用户输入 (e.g., "下次带我去吃好吃的") |
| **Memory Graph** | 共同回忆/关系链 | 历史数据 (e.g., 曾承诺过去海边) |
| **Time/Weather** | 现实映射 | 实时 API (e.g., 现在的京都正在下雨) |

### Layer C: AI 生成产物 (The "Flesh")
*这部分是最终展示给用户的，不可预测。*

| 字段 | 生成方式 | 最终用途 |
| :--- | :--- | :--- |
| **Image** | `Text-to-Image` (SD/Midjourney) | 明信片正面图片 (Postcard Cover) |
| **Content** | `LLM` (GPT/Claude) | 明信片正文 (Story Text) |
| **Stamp** | `Rule-based` + `Dynamic` | 邮戳样式与日期 |

---

## 3. Prompt 构造示例 (Prompt Construction)

**Target**: `japan-kyoto-temple` (Layer A)

**Prompt Flow**:
```text
[Role]
你是一只名为"咪咪"的猫，性格是"傲娇"且"贪吃"。(Layer B - Personality)

[Context]
你现在正在"京都清水寺"，周围是"满山的红叶"。(Layer A - Scene)
主要动作是"在寺庙台阶上打盹"。(Layer A - Pose)

[Memory Intersection]
你的主人上次回信说："要注意保暖哦"。(Layer B - Reply)
你想对主人说：虽然有点冷，但为了看红叶（还有寺庙门口卖的烤团子），本喵还是坚持住了。

[Output Requirement]
请生成一段 100 字以内的明信片寄语，语气要傲娇但透着思念。
```

---

## 4. 结论与验证
*   **可行性**: 极高。目前的 `mockData.js` 其实就是 Layer C 的“硬编码”版本。
*   **下一步行动**: 为了验证这个架构，我们将不必修改 UI，而是需要改造 `MockService` 的数据结构，将现在的“成品卡片”拆解为“种子数据”。
