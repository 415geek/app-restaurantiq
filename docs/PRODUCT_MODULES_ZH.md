# RestaurantIQ 产品功能模块介绍（中文）

> 更新时间：2026-03-28（America/Los_Angeles）
> 维护规则：每次功能变更后同步更新本文件，并与英文版保持一致。

## 1. 官网（Marketing）
- 路径：`/`
- 功能：品牌价值展示、功能亮点、定价、FAQ、预约 Demo、注册转化。
- 关键能力：中英文切换、CTA 跳转（注册/登录）、营销表单接口。

## 2. 总览（Dashboard）
- 路径：`/dashboard`
- 功能：核心经营 KPI、运营健康总览、推荐动作、执行日志摘要。
- 数据来源：优先真实解析/接入数据，失败时回退到可用兜底数据并标记状态。

## 3. 分析中心（Analysis）
- 路径：`/analysis`
- 功能：地址检索商家、发起多源分析、生成结构化报告与可执行建议。
- 关键能力：
  - 支持上传运营文件作为前期数据入口；
  - 已上传文档默认折叠，点击后展开查看详情，降低页面占用；
  - 调用多 Agent 融合分析（运营、社媒、宏观）；
  - 执行建议支持预览、状态流转与回滚窗口。
  - 新增“运营数据分析”面板：基于上传数据展示解析清洗摘要、关键洞察与可执行建议；
  - 新增地址自动补全（Google Places）+ 商家分析/对比双入口（同地址可做经营基线对比）；
  - 商家分析结果扩展：评论深度主题、消费画像、竞对切分、平台情报、差距优先级清单。

## 4. 订单中心（Order Center）
- 路径：`/delivery`
- 目标：专注订单接单与履约，不再承载平台授权入口。
- 首屏逻辑：
  - 不显示“选择接入平台”与“统一操作平台”模块；
  - 若暂无已连接平台，仅提示前往 `设置中心 → Integrations` 进行授权；
  - 授权成功后自动跳回订单中心并展示操作工作区。
- 当前能力：
  - 订单中台（Otter/StreamOrder风格）：状态筛选、订单列表、详情与履约动作同屏；
  - 订单履约看板（新单→接单→制作→待取→完成）；
  - 订单查询模块（按平台/日期/顾客姓名/关键词筛选）；
  - 点击订单可查看平台 API 返回的完整订单字段明细；
  - 自动化策略（自动接单阈值、队列阈值、备餐缓冲等）；
  - Uber Eats Webhook 事件审计。
- UX 策略：融合 Deliverect / Otter / StreamOrder 的高频操作习惯，降低迁移学习成本。

## 5. 菜单管理（Menu Management）
- 路径：`/menu-management`
- 功能：
  - 菜品搜索、分类筛选、平台筛选、快速清空筛选；
  - 多平台价格与上架状态统一编辑；
  - 批量发布菜单更新到已连接平台；
  - 移动端卡片化编辑，桌面端高密度表格编辑；
  - 新增 **门店运营配置（Store Ops）**：
    - 常规营业时间（`service_availability`）按周编辑并推送；
    - 假期覆盖时间（`holidayhours`）按日期覆盖；
    - 门店在线/暂停状态（`status`）切换；
    - 备餐时间偏移与默认备餐时间（`pos_data`）配置；
    - 促销草稿编辑（未配置 Promotions endpoint 时保持本地草稿并提示）；
    - 支持「从 Uber 拉取 / 保存本地配置 / 推送到 Uber」闭环。

## 6. 社媒雷达（Social Radar）
- 路径：`/social-radar`
- 功能：社媒指标汇总、最新评论处理、AI 回复与回撤窗口、外部提及监控。

## 7. 设置中心（Settings）
- 路径：`/settings`
- 功能：
  - 餐厅基础配置；
  - Agent 开关与刷新策略；
  - 执行策略与模型路由；
  - 三方集成状态检查与测试；
  - 外卖平台授权入口统一放在 Integrations（点击对应平台进行授权/断开，授权成功后回跳订单中心）。

## 8. 账户中心（Account）
- 路径：`/account`
- 功能：用户与组织信息、订阅状态、团队成员、API 配置提示。

## 9. Agent 管理（内部）
- 路径：`/agent-management`（`agenttune.restaurantiq.ai`）
- 功能：内部可视化编排与配置 Agent（模型、提示词、参数、连线关系）。
- 访问策略：内部域名 + 登录白名单控制。

## 10. 对话式经营执行（Conversational Ops）
- 路径：`/ops-copilot`
- 目标：把“聊天输入”升级为“可审计、可审批、可回滚”的经营动作执行系统。
- 当前能力：
  - 自然语言指令解析（中英）并生成结构化执行预览；
  - 状态机流转：`draft -> parsed -> awaiting_confirmation -> awaiting_approval -> scheduled -> executing -> synced/partially_failed -> completed/rolled_back`；
  - 高风险动作审批门槛、定时生效、自动恢复时间配置；
  - 多平台同步结果可视化（成功/失败分平台）；
  - UberEats 优先执行适配层（可配置真实写回 endpoint）；
  - 失败补偿重试队列（可见重试次数/下次重试时间）；
  - 全链路审计日志（谁触发、谁审批、状态如何变化）。
- 设计原则：先保证“可控执行”，再逐步提升“自动执行”覆盖。

## 11. 鉴权与权限
- 登录/注册：Clerk（`/sign-in`、`/sign-up`）
- 受保护页面：分析、设置、账户、订单中心、菜单管理、Agent 管理等。

## 12. API 与集成层
- 核心接口：
  - `/api/analysis`、`/api/execute`
  - `/api/ops/commands`、`/api/ops/commands/[commandId]`
  - `/api/delivery/management`
  - `/api/delivery/orders`、`/api/delivery/orders/[orderId]`
  - `/api/integrations/*`（UberEats / Meta / Google Business / Yelp / Maps / Weather）
  - `/api/webhooks/ubereats`
- 安全规则：所有敏感 key 仅放服务端环境变量，不落前端。

## 本次新增（2026-03-08）
- Uber 门店运营配置闭环（菜单管理页）：
  - 新增 Store Ops 可视化配置面板，覆盖营业时间、假期、在线状态、备餐参数、促销草稿；
  - 新增 `GET/PATCH /api/delivery/store-ops`；
  - 增加 `integration_enabled` 检测与告警，便于快速发现 nominated integrator 绑定问题；
  - 推送回执与同步告警在同页展示，便于运营复核。
- 外卖新单提醒与操作闭环增强：
  - 新增全局“新订单弹窗”（非 Agent Studio 页），后台任意页面都能收到新单提醒；
  - 弹窗支持一键执行履约动作：`接单 / 开始制作 / 标记待取 / 完成 / 取消`；
  - 新增订单动作接口：`POST /api/delivery/orders/[orderId]/actions`，支持真实 Uber 动作回写（配置 action endpoint 时）；
  - 未配置 Uber 动作 endpoint 时，系统会给出 warning 并执行本地状态回写，避免前台卡死。
- Uber 订单可见性增强（防漏单）：
  - 新增 Webhook 订单标准化解析层，将 Uber 推送事件解析为统一订单结构；
  - `Delivery Management` 数据接口改为合并三路订单源：
    - 本地状态
    - Webhook 解析订单

## 本次新增（2026-03-11）
- 分析中心业务定位与深度分析增强：
  - 新增地址自动补全接口：`POST /api/analysis/address-autocomplete`；
  - `POST /api/analysis` 新增 `compareMode` 支持，用于“分析/对比”双模式；
  - 商家分析结果新增：`reviewDeepDive / consumerProfile / competition / platformIntel / comparison`。
- 分析入口交互回调优化：
  - 地址输入区恢复为“输入地址 -> 搜索商家 -> 返回 business name 候选列表 -> 选择后分析/对比”；
  - 保留新的分析链路与对比输出逻辑，仅调整入口体验为候选商家选择模式。
- 运营数据上传区新增“运营数据分析”可视面板：
  - 展示 Agent A 解析清洗进度、数据健康度、优先问题与执行建议；
  - 保持“上传文档默认折叠”策略，减少页面干扰。
- Nova Act 适配预留：
  - 新增 `lib/server/adapters/nova-act-market-scan.ts`；
  - 支持通过 `NOVA_ACT_*` 环境变量切换真实抓取与安全回退输出。
    - 实时订单查询结果（若配置 live endpoint）
  - 即使 Webhook 存在延迟，订单看板也能通过实时查询兜底显示新单。
- 环境变量模板新增：
  - `UBEREATS_ORDER_ACTION_ENDPOINT_TEMPLATE`
  - `UBEREATS_ORDER_ACTION_METHOD`

## 历史更新（2026-03-06）
- Copilot 稳定性修复：
  - 修复“经营 Copilot 指令队列持续闪烁/反复刷新”问题；
  - 通过稳定 `useToast` 实例，避免 effect 重复触发 API 加载。
- 分析中心上传区交互优化：
  - 已上传文档默认折叠；
  - 用户按需点击“展开已上传”查看详情，减少页面干扰。
- 外卖管理接入流重构：
  - 首次进入仅展示平台接入卡片；
  - 平台卡片操作统一为“授权接入 / 取消链接”；
  - 未接入时隐藏运营工作区，接入后自动解锁菜单/订单/查询/自动化模块。
- 外卖管理工作台 UI 重构（Deliverect/Otter/StreamOrder 迁移友好）：
  - 新增左侧工作台导航（订单中台/菜单中台/订单查询/自动化/事件流）；
  - 订单中台改为“三栏操作”：状态筛选与列表、订单详情、履约动作；
  - 菜单中台改为“工具栏 + 大表格”模式，支持多维筛选与渠道价格编辑；
  - 新增移动端专用布局：
    - 横向可滚动工作台 tabs；
    - 订单/菜单/查询移动卡片流；
    - 仅看已接入平台菜品筛选开关；
  - 目标是让从上述三平台切换过来的用户可以低学习成本直接上手。
- 外卖管理可调用功能可见化：
  - 将高频可调用功能按钮常驻在统一操作台，不再分散隐藏在多个子区块；
  - 履约动作区支持按当前选中订单直接执行 `接单 / 开始制作 / 标记待取 / 完成 / 取消`；
  - 平台接单开关区支持按平台直接 `暂停接单 / 恢复接单`。
- 移动端布局修复（Dashboard/Analysis）：
  - 顶部导航在小屏下将“运行分析”收敛为图标按钮，避免语言切换后按钮挤压；
  - `Analysis` 上传区按钮改为移动端纵向排列，修复按钮文字竖排与超出卡片边界问题；
  - `PageHeader` 操作区改为移动端自适应换行，避免标题与操作控件互相挤占；
  - Dashboard 日报文本增加断词保护，防止英文长句把页面撑出横向滚动。
- 外卖管理模块升级为全流程工作台：
  - 新增开通工作流与订阅/授权/同步状态推进；
  - 新增运营 KPI 区与平台接入中心；
  - 新增订单查询与订单详情（平台原始字段）能力；
  - 保留并增强菜单、接单、自动化、Webhook 事件联动。
- 对话式经营执行模块（P0）上线：
  - 新增 `/ops-copilot` 页面；
  - 新增自然语言指令解析与结构化执行预览；
  - 新增审批/定时/执行/回滚状态机与审计日志；
  - 新增后端接口：`/api/ops/commands`、`/api/ops/commands/[commandId]`；
  - 新增“真实执行 + 重试补偿”能力：
    - `UberEats` 平台执行适配器（需配置 `UBEREATS_MENU_MUTATION_ENDPOINT`）；
    - 重试队列持久化（`.runtime/ops-retry-queue/*.json`）。

## 本次新增（2026-03-28）
- **LocationIQ / 选址漏斗（Business IQ）分析引擎 V2.0**
  - 免费速评与付费深度报告提示词升级为 V2.0 框架（5 维评分卡、事实→影响→建议、GO/CAUTION/NO-GO、付费钩子；付费版覆盖贸易区/客流/竞对/三场景营收/风险矩阵/90 天作战等思想）。
  - 提示词集中在 `lib/funnel/iq-prompts-locationiq-v2.ts`；OpenAI 直连与 n8n `RestaurantIQ - Analyze` / `RestaurantIQ - Full Report` 工作流 **Validate+Prompt** 节点保持语义对齐（`response_format: json_object`）。
  - 付费全量报告：n8n webhook 请求体与 `runFullReport` 一致，携带 `headline`、`reason`、`language`、`market_data`；返回 JSON 键与报告页 / `fullSchema` 一致（如 `executive_summary`、`risks[5]` 等）。
  - 相关接口：`/api/funnel/analyze`、`/api/funnel/full-report`、Stripe 支付完成后生成全量报告路径。

## 本次新增（2026-08-14）
- **LocationIQ 支付履约修复：延迟生成全量报告**
  - `/iq/success` 返回页与 Stripe webhook 此前在标记 `paid` 之前同步生成全量报告（耗时数分钟），受默认函数超时（约 10–15 秒）限制会被中断，导致用户已付款但报告持续显示锁定。
  - 两条路径现改为 `deferFullReportGeneration: true`（与访问码兑换路径一致）：先快速写入 `paid=true`，再由报告页通过 `/api/funnel/full-report`（`maxDuration: 300`）带进度条生成全量报告。
  - 涉及文件：`app/iq/success/page.tsx`、`app/api/funnel/stripe/webhook/route.ts`、`lib/funnel/iq-complete-purchase.ts`（已有参数，无改动）。
- **访问码解锁增强：内置 `TESTFREE` 测试码 + 更准确的解锁错误提示**
  - `/api/funnel/redeem-access-code` 除环境变量 `IQ_ACCESS_CODE` 配置的码外，恒定接受内置测试码 `TESTFREE`（不区分大小写），便于 QA 免 Stripe 解锁付费报告。
  - 结果页在 `reportId` 缺失（分析结果未成功入库）时，解锁/支付按钮改为提示"报告尚未保存成功，请重新运行分析后再解锁"，替换原先误导性的"暂时无法支付"。

## 本次新增（2026-08-15）
- **付费全量报告生成提速（修复 89% 超时）**
  - LLM 客户端显式超时：MiMo 120 秒（`MIMO_TIMEOUT_MS` 可调）且不自动重试；OpenAI 120 秒、最多重试 1 次。此前 SDK 默认 10 分钟超时 + 自动重试，单次挂起请求即可耗尽 300 秒 serverless 预算。
  - 浏览器触发的精简生成路径（首次进入报告页）改用快速模型：MiMo 主路由时用 `mimo-v2-flash`（`MIMO_IQ_FULL_LEAN_MODEL` 可调），输出上限 10K token，关闭 thinking；提示词改用紧凑版市场数据摘要（不再注入完整大 JSON）。
  - 「重试生成」（quality 模式）保持 `mimo-v2.5-pro` 完整管线（深度市场数据 + 双模型校验）不变。
- **报告质量升级：数据看板 + 全链路数据溯源 + 自动专业版**
  - 新增 `ReportDataViz` 数据看板：竞对热度（按评论数，Google/Yelp 原始值）、ACS 高收入家庭结构、营收情景 vs 确定性盈亏平衡/安全线（D-4）、关键指标卡（人口/收入中位数/学历/竞对数/评分）。所有图表数值直接读取 `market_data_json` 原始数据，绝不使用 LLM 生成的数字；数据缺失时明确标注、不做虚构填充。
  - 新增「数据溯源」附录：逐源列出 Google Places / Yelp / Foursquare / Census ACS / D-4 财务模型的状态、覆盖范围与获取时间。
  - 报告分层：首次生成为 `standard`（快速版，秒级出报告）后，页面自动在后台重新生成 `professional`（完整市场数据 + 双模型交叉验证）并自动刷新替换；页面顶部有生成中提示。
  - 深度研究轮询上限从 300 秒压缩至 75 秒（`DEEP_RESEARCH_TIMEOUT_MS` 可调），确保专业版整体管线可在 serverless 预算内完成，超时自动降级为普通检索。
- **LLM 主引擎切换为 Anthropic Claude**
  - 新增 Anthropic 提供商（官方 `@anthropic-ai/sdk`，默认模型 `claude-opus-5`）：只要配置 `ANTHROPIC_API_KEY`，免费速评、付费全量报告、双模型交叉验证均默认由 Claude 生成；MiMo / OpenAI 自动降为备选链路。
  - 路由规则：主提供商可用 `IQ_PRIMARY_PROVIDER=anthropic|mimo|openai` 覆盖；备选自动选择与主提供商不同且已配置密钥的引擎。修复了免费分析在 OpenAI 未配置时直接报错、不走路由器的问题（此前 OpenAI 额度耗尽即 429 全线失败）。
  - Claude 路由带 120 秒超时、`output_config.effort` 分层（速评/精简 low、完整报告 high、验证 medium），thinking 预算计入 max_tokens 已按 1.5 倍留余量。
  - 新增可选环境变量：`ANTHROPIC_IQ_PARTIAL_MODEL` / `ANTHROPIC_IQ_FULL_MODEL` / `ANTHROPIC_IQ_FULL_LEAN_MODEL` / `ANTHROPIC_IQ_VERIFY_MODEL` / `ANTHROPIC_TIMEOUT_MS`（均有默认值）。
- **新增 LLM 路由诊断探针**：`/api/health?probe=iq-llm` 返回当前解析出的主/备 LLM 提供商与模型（仅布尔与模型名，不含密钥），用于验证 Claude 切换是否生效。
- **修复 Claude 完整报告二次超时**：Anthropic 客户端改为流式输出（长 JSON 生成不再被固定请求超时掐断），总预算 240 秒（`ANTHROPIC_TIMEOUT_MS`）且不自动重试；完整报告推理深度调为 medium（Opus 5 的 medium ≈ 上代 high，速度更快），输出预算上限 16K token。
- **付费报告管线加入硬性时间预算（根治反复超时）**
  - 新增 `lib/funnel/iq-deadline.ts`：路由入口按 300 秒 maxDuration 建立 wall-clock 预算（预留 20 秒收尾），各阶段按剩余时间自我裁剪。深度研究（最长 75 秒）仅在剩余 ≥150 秒时执行；双模型验证仅在剩余 ≥90 秒时执行；剩余不足 25 秒直接快速返回可重试提示，而不是撞破 300 秒上限。
  - LLM 调用改为接收剩余预算作为硬超时（Anthropic 客户端支持按调用传入 timeout），并新增耗时/输出 token 日志（`[anthropic]`、`[funnel/full-report]`）便于定位瓶颈。
  - 快速路径改用 `claude-sonnet-5`（`ANTHROPIC_IQ_FULL_LEAN_MODEL` 可调）并**关闭 extended thinking**：Opus 5 的思考默认开启且计入 max_tokens，是首屏延迟的主因。
  - 「重试生成」按钮改为重跑快速路径（此前送 `quality: force`，一点重试就触发深度研究+完整生成+双验证三重串行，必然超时）；专业深度版仍由报告页后台自动升级触发（`quality: true` 显式指定）。
- **修复快速版报告"生成失败"（输出被截断）**
  - 快速路径输出上限从 10K 提到 16K token：完整报告 JSON 装不下 10K，会在中途被截断导致解析失败（表现为约 130 秒后「完整报告生成失败」）。
  - 新增 `lib/funnel/llm/json-repair.ts`：当响应因 `max_tokens` 截断时，自动闭合未完成的结构、抢救出模型已写完的章节，而不是整份报告作废（已用 6 个截断点单测验证）。
  - 备选提供商顺序调整：Claude 为主时优先回落 MiMo 而非 OpenAI（OpenAI 账户额度耗尽会立刻 429，等于没有兜底）。
- **完整报告失败原因可观测（不再被吞掉）**
  - 此前无论真实原因是什么，付费报告失败都统一抛出 `FULL_REPORT_GENERATION_FAILED`，前端只看到「完整报告生成失败」，线上无法定位。现在提供商的原始错误会随错误一并抛出，并通过 `/api/funnel/full-report` 响应的 `detail` 字段返回（仅含提供商/模型名与 API 错误文本，不含任何密钥）。
  - LLM 路由器新增 `attempts` 诊断：记录主/备每一条链路的 provider、model 与失败原因（超时、模型不可用、JSON 不可解析、配额 429 等），并汇总进错误信息。此前路由器对所有失败一律返回 null，主备两条链路的失败原因全部丢失。
  - 新增 `/api/health?probe=iq-claude` 实时探针：并行发起 4 组极小的 Claude 调用矩阵（免费速评等效配置、快速完整报告配置、关闭 thinking 的对照组、专业版模型），返回每组的模型、耗时、stop_reason、输出 token 数与原始报错，用于区分「模型不可用」「参数组合被拒」「输出被截断」三类原因；同时返回备选提供商密钥是否配置。
  - 新增 `/api/health?probe=iq-full-report&reportId=<id>` 复现探针（`maxDuration=300`）：用数据库中真实报告的 `market_data_json` 跑一遍快速路径生成管线，成功时返回耗时/提供商/模型/报告长度，失败时返回**未经掩盖的原始错误与调用栈**。iq-claude 矩阵已证明 API 与参数本身正常，因此只有用真实 prompt 才能复现故障。
  - 复现探针的结果同时写入新表 `iq_diagnostics`（service role 写入，deny-all RLS，不对客户端开放）：完整报告生成通常超过 HTTP 客户端的 60 秒上限，把结果落库后即使调用方已经放弃响应，也仍能读到真实错误。
  - 新增 `/api/health?probe=iq-full-prompt&reportId=<id>`：用真实报告的完整 prompt（与快速路径逐字一致）同时调用 Claude 与 MiMo 备选链路，但把输出上限压到 1.2K token，因此可在 HTTP 超时之内返回。返回 prompt 各部分字符数（market_data / system / user / 白名单条数）与两条链路各自的结果与原始报错——用于区分「输入本身有问题」与「生成太长/太慢」。
- **MiMo 备选链路失败原因可观测**：`runMimoJson` 此前对任何失败（HTTP 报错、空响应、JSON 解析失败）一律返回 null，备选链路为什么没兜住完全不可见。现在新增 `MimoDiagnostic`（model / maxTokens / 耗时 / finish_reason / 输出 token 数 / 文本长度 / 解析结果 / 原始报错），并接入路由器的 `attempts` 汇总。
- **`iq-full-prompt` 探针支持 `&maxTokens=`**（上限 8K，默认 1.2K）：用两个不同输出上限各测一次，即可把这条 ~3 万 token prompt 的固定预填充耗时与逐 token 解码速率分离出来——这个速率决定了 16K token 的完整报告在路由预算内到底能不能生成完。
- **根因修复：备选链路模型失效 + 输出预算与剩余时间脱节**
  - 生产实测（`probe=iq-full-prompt`，真实报告 prompt 约 3 万输入 token）：`claude-sonnet-5` 关闭 thinking 时，1200 token 上限耗时 21,994ms，2400 token 上限耗时 32,995ms。即**解码约 9.2ms/token（≈109 token/s）**，预填充+网络固定开销约 11 秒。
  - 由此得出：固定 16K 输出上限意味着约 160 秒纯解码；若开启 thinking（专业深度版走 Opus + thinking）则根本装不进 300 秒窗口，调用会在生成中途被硬超时掐断，整份报告失败。
  - 新增 `outputTokenBudget(remainingMs, {thinking})`：按剩余时间反推本次真正付得起的输出 token 数（预留 15 秒预填充，非 thinking 按 10ms/token、thinking 按 20ms/token 计，下限 2000、上限 16000）。生成因此总能跑完；模型若还想写更多，则在已知位置被截断并由 json-repair 修复。
  - 阶段预算门槛按实测重算：深度研究 150s → **200s**，双模型验证 90s → **120s**，生成下限 25s → **35s**。
  - **修复 MiMo 备选链路完全失效**：快速路径此前硬编码 `mimo-v2-flash`，接口返回 `400 Unsupported model`，即备选链路每次都瞬间失败，背后只剩已无额度的 OpenAI——这正是「主链路一旦没跑完就整单失败」的原因。默认改为与非精简路线一致的模型，并可用 `MIMO_IQ_FULL_LEAN_MODEL` 覆盖。
  - 新增 `/api/health?probe=iq-mimo-models`：列出该账号实际可调用的 MiMo 模型，避免再用猜测的模型名。
- **清除重复的模型默认值（此前正是这个重复让已修好的路由看起来仍未修好）**
  - `mimo-v2-flash` 同时是免费速评（`MIMO_IQ_PARTIAL_MODEL`）与快速完整报告的默认模型，两处都已失效；改为 `mimo-v2.5` / `mimo-v2.5-pro`（由 `probe=iq-mimo-models` 实测确认账号可调用：`mimo-v2.5`、`mimo-v2.5-pro`）。
  - 新增 `RETIRED_MIMO_MODELS` 白名单校验：环境变量若仍指向已下线的模型 id，按未设置处理并回落到有效默认值，避免一个陈旧的 Vercel 环境变量再次让整条备选链路瞬间失败。
  - 新增 `resolveIqRouteResolved(task, {useFallback, fastModel})`：探针与诊断一律走它解析主/备链路，不再各自复制模型字面量。
- **MiMo 也支持截断修复 + 解码速率常数按三点实测修正**
  - MiMo 此前没有截断修复：作为备选链路时，只要输出触到上限，一份几乎写完的报告会因最后几个字符而整份作废（实测 `finish_reason=length` → `parsed=failed`）。现在与 Anthropic 客户端一致，触顶时调用 `repairTruncatedJson` 抢救。
  - 解码速率按三个实测点（700 / 1200 / 2400 token 上限）重新拟合：同一配置两次 2400 的耗时相差约 2.4 秒，因此改用最宽跨度（700→2400）得出的 ~12.3ms/token，并留出余量取 **13ms/token**（thinking 路线 26ms）。低估这个速率正是报告失败的机制——预算会买下超过时间所能解码的 token 数，调用随即在生成中途被掐断。
  - `probe=iq-full-report` 新增 `&budgetMs=`（上限 240s）：预算调小则推导出的 token 上限同步变小，因而整条管线可以在 HTTP 客户端超时之内完整跑完并验证。
- **复现探针支持后台模式（`&defer=1`）与专业深度模式（`&quality=1`）**
  - 完整预算下的一次生成耗时以分钟计，超过任何 HTTP 客户端的等待时间；而请求一旦中断，serverless 函数会随之被终止——这正是此前两次复现尝试连一行诊断都没留下的原因。现改用 Next.js `after()`：响应先返回，生成在后台继续，结果无论成败都写入 `iq_diagnostics`（含 mode / quality / budgetMs / 耗时 / 提供商 / 模型 / 报告长度 / 原始错误）。
  - `&quality=1` 走非精简（专业深度）路径，用于验证 Opus + thinking 这条真正出问题的链路能否在预算内跑完。
- **真正的根因（已由生产诊断记录确认）：Claude 正常生成完毕，但 JSON 无法解析，而修复逻辑只在 `max_tokens` 时才触发**
  - `iq_diagnostics` 中 09:57 的记录还原了用户遇到的那次失败：`anthropic/claude-sonnet-5: stop=end_turn out=15530 parsed=failed | mimo/mimo-v2-flash: no parseable JSON returned`，最后 `openai/gpt-4o: 429 无额度` → 整单失败（耗时 201,590ms）。
  - 关键点：`stop_reason=end_turn` 表示模型是**正常写完**的，并非被截断；但输出的 JSON 无法解析。而截断修复此前被限定在 `stop_reason === 'max_tokens'` 分支内，因此救援逻辑根本没有执行——一份 15,530 token 的完整报告，因为格式问题被整份丢弃。
  - 修复：只要解析失败就尝试修复（Anthropic 与 MiMo 两个客户端一致），不再看 stop_reason。
  - 新增 `sanitizeJsonControlChars`：转义字符串字面量内部的裸控制字符（换行/制表符等）。中文长段落输出最容易出现这种情况，且文档结构是完整闭合的，单纯补括号救不回来——这才是真正能还原它的变换。修复逻辑同时尝试「裁剪到最后一个 `}`」，以覆盖「markdown 代码围栏 + 内嵌换行」这种两条路径都失效的组合。已用 9 个用例验证（含中文换行、制表符、截断、围栏、尾随散文、嵌套数组截断、无花括号）。
  - 顺带确认：201,590ms / 15,530 token ≈ 13ms/token，与本次设定的解码速率常数一致。
- **备选链路不再无视剩余预算**：实测一次 `budgetMs=68000` 的运行实际耗时 148,449ms——Claude 用完 68 秒后，MiMo 又以自己全新的 120 秒超时重新开始。现在 `runMimoJson` 接受 `timeoutMs`，路由器按「总预算 − 已耗时」把剩余时间交给备选链路。
- **专业深度版的 thinking 解码速率改为实测值（此前是推测，且推测错了）**
  - 后台实测：`claude-opus-5`（thinking 开、effort medium）在 240 秒预算下实际耗时 **296,334ms** —— 超预算 56 秒。虽然报告本身生成成功（8,966 字符），但在真实路由的 300 秒上限下这就是失败。
  - 其推导出的输出上限为 8,653 token，故单 token 成本**至多** ~34ms；且只有在「跑满了整个上限」时才恰好是 34ms，若提前结束则真实速率更高。因此常数取 **40ms/token**（而非按乐观读数拟合的 36），此前的 26ms/token 是按「Sonnet 的两倍」推测出来的，纯属错误。
  - 按实测速率复核各阶段：标准版满预算余量 104s、专业版不跑深度研究余量 42s、跑完 75s 深度研究后余量 32s、剩余 160s 时余量 25s——全部可在预算内跑完。
  - `IqRouteAttempt` 现在在**成功时**也记录耗时 / 输出 token 数 / stop_reason / maxTokens：只有拿到 token 数，观测到的墙钟时间才能换算成单 token 速率。结果通过 `_generation_attempts` 一并写入诊断记录。
- **两条链路端到端验证通过，并据此纠正解码速率模型**
  - 后台实测（预算均为 240 秒）：标准版 `claude-sonnet-5` 耗时 **180,450ms**、输出 13,885 token、`stop=end_turn`、报告 17,697 字符；专业版 `claude-opus-5` 耗时 **194,023ms**、报告生成成功。两者均在预算内完成。
  - 关键验证点：标准版这次正是此前失败的同一形态——`stop_reason=end_turn` 且输出上万 token——现在解析成功并产出完整报告。
  - 单次调用的实测速率：sonnet **13.0ms/token**、opus **17.2ms/token**。据此纠正了「thinking 使速率翻倍」的错误模型：thinking token 本身就是计入 max_tokens 的普通输出 token，并不会让每个 token 变慢，只是把预算花在推理而非报告上。此前 40ms/token 的常数，是用「一次运行的总耗时」除以「单次调用的上限」得出的——而专业路径实际会发起**第二次生成**（竞品白名单校正重试），所以那个总耗时涵盖了两次调用，速率被放大了约一倍。
  - 速率改为按模型区分：`MS_PER_TOKEN_FAST=13`、`MS_PER_TOKEN_DEEP=19`（在 16K 上限处 1ms 误差即 16 秒，故留足余量）。
  - **重试也纳入预算**：`shouldRetryForCompetitorGrounding` 与完整度重生成此前完全不看剩余时间——一次调用装得下、两次就装不下，这正是专业版跑到 296 秒的原因。现在每次尝试都按「剩余时间」重新推导输出上限，剩余不足 35 秒则直接跳过重试。
  - 复核结果：标准版满预算余量 61s、专业版满预算余量 29s、专业版跑完深度研究后余量 22s。专业版输出上限也从 5,625 提升到 13,947 token（此前因速率高估，专业版反而比标准版更短）。
- **专业深度版最终验证通过**：预算 240 秒、实际 **201,169ms**（余量 39 秒），`claude-opus-5` 输出 11,840 token，报告 **13,047 字符**（修正速率前仅 4,440）。单次调用实测 17.0ms/token，低于配置的 19ms/token，余量真实存在；重试因预算已用尽而被正确跳过。
- **计费型探针改为默认关闭**：`iq-claude` / `iq-full-prompt` / `iq-full-report` 每次调用都会真实消耗 LLM 额度，而 `/api/health` 是公开路由——此前任何人拿到一个 report id 就能持续烧额度。现在这三个探针需要 `IQ_DIAG_KEY` 且必须以 `?key=` 匹配；未设置该环境变量时直接返回 404。其余只读探针（`iq-supabase` / `iq-llm` / `iq-n8n` / `iq-mimo-models`）不受影响。
## 本次新增（2026-08-18）
- **LocationIQ 多 Agent 分析引擎 V3（对标专业选址机构方法论）**
  - 新增 `lib/funnel/agents/` 引擎：确定性指标层 → 五位专家 Agent 并行（市场人口 / 竞争情报 / 场址可达 / 财务建模 / 风控）→ 代码计算决策矩阵 → 合伙人综合撰写 → QA 质检（不通过强制修订一轮）。
  - 确定性指标层（`metrics.ts`，公式可复算、禁止 LLM 改数）：贸易区需求池（BLS CEX 2024 户均外出就餐 $3,945/年、收入弹性 0.8）、饱和度（对标美国 2.2 家/千人）、公平份额营收模型（需求池÷贸易区餐厅数×吸引力乘数 0.5–2.0x 封顶）、8% 租售比红线与日均单数盈亏点、Caltrans AADT 车流。
  - V2.0 五维权重（客流 25% / 人群 20% / 竞争 20% / 可达 20% / 租金 15%）由代码计算并锁定，`dashboard.overall_score` 恒等于加权综合分；免费版速评同样注入计算指标摘要。
  - 财务模型内置行业基准：三场景法（悲观=营收-20%/成本+5%）、爬坡曲线（首月 40-50%）、Prime Cost（快餐 55-60%）、营收三角验证。
  - 接入方式向后兼容：付费报告链路为 多Agent → n8n → 单次调用降级；`IQ_ENGINE=legacy` 一键回退。
- **分析引擎切换至 Claude（Anthropic SDK）**
  - 新增 `lib/funnel/agents/llm.ts` 提供方层：设 `ANTHROPIC_API_KEY` 后 Claude（默认 `claude-opus-5`）为主引擎，OpenAI 为备用；`IQ_LLM_PROVIDER` 可强制指定；`ANTHROPIC_IQ_MODEL / _AGENT_MODEL / _FULL_MODEL` 分层配置。
  - 处理 Claude `refusal` 停止原因、Markdown 围栏剥离、JSON 解析失败自动修复重试一次。
  - 修复：n8n 失败降级不再回环调用失败的 webhook；`gatherIqMarketDataFromGoogle` 现在填充 `geocode.city/state`（解锁 Caltrans 车流与商业挂牌城市检索）。
- **新增诊断接口 `/api/health/analyze`**：实测 Anthropic / OpenAI / N8N 三通道连通性（延迟、可达性、可操作提示），用于快速定位 "Failed to analyze location" 类故障。

## 本次新增（2026-09-12）
- **付费报告改为后台分阶段生成（修复「89% 超时」）**
  - 根因：整条流水线塞在一个 300 秒的 HTTP 请求里；一次 Claude 解码 188 秒后输出非法 JSON → 重试撞墙 → 504；LLM 阶段零落库，重试从头再来。
  - 新增 `lib/funnel/iq-report-job.ts`：`enrich → draft → verify → finalize` 每阶段独立调用（`POST /api/funnel/full-report/worker`，`after()` 链式触发），各自 250 秒预算，进度与草稿落库 `generation_state_json`（迁移 `0008`）；重试从失败阶段续跑；卡死的任务由状态接口自动重新拉起。
  - `POST /api/funnel/full-report` 改为返回 202 入队；前端轮询 `GET /api/funnel/full-report/status`（按阶段的真实进度，不再是纯计时曲线）。语言预览与未迁移数据库自动走原同步路径。
  - Claude 调用启用结构化输出（`output_config.format`，schema 由 zod 报告 schema 生成，`lib/funnel/iq-report-output-schema.ts`），从根源杜绝「输出不是合法 JSON」；`IQ_STRUCTURED_OUTPUT=false` 可关闭。
  - 支付完成即后台起任务，用户到达报告页时常已生成完毕。
- **邮件送达报告**：生成页可留邮箱（`POST /api/funnel/full-report/notify`），finalize 阶段通过 Resend 发送报告链接（`RESEND_API_KEY`、`IQ_EMAIL_FROM`）；用户可直接离开页面。
- **该地址过往/现有商家评论分析（新数据点）**：`lib/funnel/external-data/site-history.ts` 用 Google Find Place + Nearby（≤45m）与 Yelp（≤60m）识别在**该地址本身**营业/曾营业的商家，拉取 Place Details / Yelp 评论，LLM 提炼正负面主题、关店信号与对新经营者的启示，写入 `market_data.site_history`；注入付费提示词锚点、竞对白名单、多 Agent 场址/竞争分析师；报告 `site_history` 字段扩展（prior_business_name/status、review_themes、lessons），报告页新增「该地址过往/现有商家与评论」板块。
- **修复移动端「PDF 无法下载」**：此前报告页先用 `fetch` 把 PDF 读成 Blob，再用脚本点击一个 `<a download>`——iOS Safari / 微信内置浏览器 / 多数 Android WebView 会直接忽略这种程序化下载（无任何反应或打开空白页）。现改为：先向 `/api/iq/report/[id]/pdf` 发送探测请求（`x-iq-pdf-probe: 1`，服务端只做已付费 / 报告就绪校验并返回 204，不启动 Chromium），通过后由浏览器自身导航到 PDF 地址完成下载——桌面浏览器原地保存文件，iOS 打开系统 PDF 预览并可分享 / 存入「文件」。未付费 / 未生成 / 服务端失败仍会在页面内给出可读的错误提示。

## 付费报告 360° 升级（研发提示词 v1.0）· Phase 0 基线（2026-09-12）
- 新增 `qa/golden_set/millbrae_1711.json`：把 Millbrae 报告（编号 5c361b95）暴露的 R1–R8 缺陷固化为回归基线（输入 + 观测到的缺陷 + 对应拦截门槛）。
- 新增 `npm run replay:golden -- millbrae_1711`（`scripts/replay-golden.ts`）：用当前付费链路重放该用例（不落库），输出到 `qa/out/`，并逐项扫描 R1–R8 是否仍然出现；缺少 API key 时以退出码 2 明确报错。
- 新增 `npm run test:iq`（Node 内置 test runner + tsx）与 `npm run qa:gates` 占位，供后续 Phase 使用；依赖新增 `tsx`（dev）与 `yaml`（参数表）。

## 360° 升级 · Phase 1 数据层（2026-09-12）
- 新增 `lib/iq/data/`：D1–D12 十二个数据模块，统一接口 `fetch(site, ctx) → DataResult{status: ok|partial|failed, data, source, fetched_at, license, cost_usd, coverage_note}`；任何失败都如实写入 `sources[]`，**绝不用估算值填充**。
  - D1 Census Geocoder（备用 Google Geocoding + Census coordinates / FCC）→ 经纬度 + block / block group / tract / county / ZCTA；D2 ACS 5-year **按 block group + tract 查询**（B01003 / B11001 / B19013 / B19001 / B01001 / B25010 / B11003 / B08301 / B25064 / B25077 / B25003 / C16001 中文使用者 + B02018 华裔）并从 TIGERweb 取 block group 几何——从根源消除「ZIP 无 ACS」（R2）；D3 LODES v8 WAC（`iq_lodes_wac`，`scripts/load-lodes.ts`）；D4 Mapbox 等时圈（步行 10 / 车程 5·10·15），无 token 时退化为直线半径并标 `[直线半径]`；D5 Overture Places 落库 `iq_poi`（`scripts/load_overture.py`，DuckDB 直读 S3）；D6 Google Places API (New) Nearby，Pro 字段掩码、**每报告 ≤ 6 次**、30 天缓存、免费额度内计 $0（`GOOGLE_PLACES_BILLED=1` 后按 $0.032/次记账）；D7 评论增速快照（`iq_poi_snapshot`，`scripts/snapshot-reviews.ts`）→ 相对客流等级；D8 租金对标（用户输入 + 挂牌页解析 + 一次联网检索），**对标 < 3 个不输出溢价 %**；D9 BART / Caltrain 站点表 + Caltrans AADT；D10 BLS CEX 2023 五分位外出就餐支出；D11 开发管线（一次检索，须带 URL）；D12 用户输入归一化（缺 CapEx → 回收期隐藏）。
- 参数表 `lib/iq/params/{defaults,cuisine_taxonomy,hubs}.yaml`（附录 A/B/C，zod 校验），`lib/iq/geo.ts` 几何工具（等时圈 × block group 面积加权采样），`lib/iq/model/schema.ts`（`report_model.json` 唯一事实源 schema，附录 D）。
- 迁移 `0009_iq_360_data_layer.sql`：`iq_poi`、`iq_poi_snapshot`、`iq_lodes_wac`、`iq_cost_log` 与报告行 `report_model_json / narrative_json / report_tier / report_cost_usd`。
- 验收：`qa/e2e-data.test.ts` 离线重放 Millbrae 用例——D2 返回 tract 级华裔与收入、D5 1 英里内 ≥ 30 家餐饮 POI 且中餐 ≥ 10、D6 ≤ 6 次、`sources[]` 12 项全部有状态、数据成本 ≤ $0.10；降级路径（无 Mapbox / 竞品源失效）逐一断言。`npm run test:iq` 99 项通过。本沙箱无法访问外网，线上首跑请以 `sources[]` 表为准核对各源状态。

## 360° 升级 · Phase 2 商圈引擎（2026-09-12）
- `lib/iq/engines/trade-area.ts`：固定四圈层 walk10 / drive5 / drive10 / drive15，block group 指标按「等时圈 × block group 面积份额」裁切汇总（人口、户数、户数加权收入中位、中文家庭占比、华裔人口、25–44 岁、有孩家庭、户均人数、租房比例、日间岗位、餐饮 / 中餐 / 菜系需求）；主商圈按菜系 `range_class` 选定（everyday → drive5，regular → drive10，destination → drive15）。
- 需求估算 §2.3：`餐饮支出 = 户数 × CEX(收入分位) × 区域系数`；`中餐支出 = 餐饮支出 × [p_cn × 0.55 + (1 − p_cn) × 0.08]`；`cuisine_share` 不拍脑袋——`lib/iq/engines/cuisine-share.ts` 按贸易区中餐供给的评论数 log 权重自校准（Laplace 平滑，3%–50% 截断）。
- `lib/iq/engines/demand-huff.ts`：Huff 引力捕获 `P_ij = A_j^α d_ij^−β / Σ A_k^α d_ik^−β`，`A = log(1 + 评论数) × (评分 / 4.2)`，β 按菜系 2.0 / 1.5 / 1.1，L2 权重 0.5；午市单独按 walk10 岗位 × 外食率 × 中餐份额 × 午市客单 × 21 天与 walk10 竞品分摊；输出捕获月需求、午晚拆分、按来源圈层堆叠、各竞品分流比例与 P 值分布。
- 验收（`qa/e2e-report.test.ts`）：Millbrae 四圈层表齐全；`coverage_ratio = 捕获 ÷ 保本` 各中间量可打印；菜系改为「中式快餐」时主商圈自动变为 drive5、β = 2.0、捕获需求随之变化。

## 360° 升级 · Phase 3 竞对引擎（2026-09-12）
- `lib/iq/engines/competitor.ts`：候选池 = Overture ∪ Google；去重（名字归一化 + ≤100 m + 同类型，保留两边 id，Google 的评分 / 状态优先）；三级子菜系分类器（类别映射 → 中英文店名关键词 → LLM 批量兜底 `lib/iq/narrative/llm.ts`，confidence < 0.6 归「其他中餐」）；四层竞争关系 L1 同子菜系 / L2 其他中餐 / L3 walk10 同价位场景替代 / L4 亚超・奶茶・点心・中文学校・华人银行锚点。
- 指标：每万居民 / 每万华裔的 L1 密度、L1 评论数 HHI、价格阶梯、品质缺口（均分 < 4.0 机会 / > 4.4 高门槛）、关店率、标杆营收带（月新增评论 × k=80 × 客单，历史不足时标 `relative_tier_only`）；集聚 U 型分（0 家 30 / 1–3 60 / 4–8 85 / 9–15 60 / >15 35，按 coverage_ratio ±10）。
- 空白分析：必须**同时**满足 drive10 华裔 ≥ 3,000、密度 < 枢纽中位数 50%、L2 ≥ 4，否则只能写「该品类供给较少」；枢纽中位数由 `scripts/refresh-hubs.ts` 月度预计算写入缓存。
- **竞品守卫（拦截 R1）**：metro 内该子菜系 ≥ 10 家而 drive10 内 L1+L2 = 0 → 「竞品抓取异常」；drive10 餐饮 POI < 15 且人口 > 20,000 → 「POI 覆盖异常」；D5/D6 同时失效 → 守卫不通过；触发即标记预检版、禁止付费交付。
- 验收：Millbrae L1（湘菜）≥ 1、L2 ≥ 15、L4 含亚超；人为清空 POI 表重放时守卫触发且不出现「空白」措辞。

## 360° 升级 · Phase 4 评分 · 财务自洽 · 置信度（2026-09-12）
- **唯一评分函数** `lib/iq/engines/cuisine-fit.ts`（拦截 R5）：六维 需求覆盖 25 / 客群匹配 15 / 竞争态势 20 / 可达与流量 15 / 财务可行 15 / 场景与外卖 10，权重和 = 100，`total = Σ 权重 × 分 ÷ 100`；≥ 75 GO / 60–74 CONDITIONAL GO / < 60 NO GO；缺输入的维度记中性 50 并写明「未知」，绝不编数；条件由得分最低两维自动生成，数字反算自模型（如「租金需谈至 ≤ $X 使占用成本比 ≤ 10%」）。
- 替代菜系 §4.2：同一地址对附录 B 全部 14 个子菜系重跑（只换竞品集合、β、价位、需求份额），输出排名与用户菜系名次；蚕食分析 §4.3：已有门店用同一 Huff 模型算分流比例。
- **财务自洽** `lib/iq/engines/finance.ts`（拦截 R4）：`堂食覆盖 = seats × turns`、`外卖单 = 堂食 × r/(1−r)`、`月营收 = (堂食 × 客单 + 外卖 × 外卖客单) × 营业日`；去掉入座率；三情景只改 turns / 外卖占比 / 客单，表中单量由函数反算并断言 |Δ| < $1；敏感性（租金 +10%、翻台 −0.5、客单 −12.5%、外卖 +15pt）同一函数；**无 CapEx 则 `payback_months = null`**（拦截 R6）。
- **置信度** `lib/iq/engines/confidence.ts`：`Σ w_s × q_s`（ACS 20 / 竞品 25 / 客流代理 15 / 租金对标 15 / 日间人口 10 / 交通 5 / 开发管线 5 / 用户输入 5，q ∈ {0, 0.5, 1}），< 60 预检版。
- `lib/iq/pipeline.ts` `runReport360`：数据层 → 引擎 → `report_model.json`（zod 校验，附录 D）；`npm run replay:golden -- millbrae_1711 --engine v360` 可重放。风险登记 `engines/risk.ts` 与客群画像 `engines/audience.ts` 只用模型数字填模板。
- 验收（`qa/e2e-report.test.ts`）：所有分数 = `score()` 输出、权重和 100、三情景单量 ↔ 营收互相反算一致、无 CapEx 时回收期为 null、替代菜系表 14 行；`npm run test:iq` 102 项通过。

## 360° 升级 · Phase 5a 叙事层（2026-09-12）
- `lib/iq/narrative/templates.ts`：14 页信息架构（§5.2）与确定性模板句（只用模型数字 + `[src:字段路径]`）；`pageFragment` 给每页切出只读 JSON 片段。
- `lib/iq/narrative/generate.ts`：附录 E 提示词逐页生成（页面用快速模型，执行摘要用 Claude），输出 `{title ≤ 28 字且含判断, body ≤ 120 字, refs}`；`lib/iq/narrative/number-guard.ts` 校验叙事中每个数字（含 $ / % / 万 / 单 / 家）都能在该页 JSON 片段中找到（±1 舍入）、引用路径存在、禁用词（零竞争 / 空白 仅在 `void.is_void` 时允许；保守估计 / 大约 一律禁止）；失败重生成一次，再失败用模板句替代并标注 `guard`。执行摘要的「签约前条件」必须逐字复制 `score.conditions`。
- `lib/iq/generate.ts` `generateReport360`：管线 → 叙事 → QA 门槛 → 落库 `report_model_json / narrative_json / report_tier / report_cost_usd` → `iq_cost_log`；新增 `POST/GET /api/iq/report360/[id]`（202 后台生成；`?sync=1` + worker secret 同步返回）。

## 360° 升级 · Phase 6 质量门槛与回归测试（2026-09-12）
- `lib/iq/qa/gates.ts`（`npm run qa:gates [model.json]`）：① schema 校验（附录 D）② 数据完整性（置信度 ≥ 60、竞品守卫通过、D1/D2/D5 = ok）③ 合理性（中文家庭占比 ≤ 100% 且与县值同数量级、租金 $1–$15/sf/月、高人口区零竞品异常）④ 数值自洽（三情景反算、保本 = 固定成本 ÷ 边际贡献、权重和 = 100、总分 = Σ、无 CapEx 不得有回收期、coverage_ratio 一致）⑤ NumberGuard ⑥ 禁用措辞；任一失败 → 预检版。
- `lib/iq/qa/gates.test.ts`：Millbrae 原始缺陷 R1、R2、R4、R5、R6、R8 各有一个失败用例被拦截（R3 由 Phase 5b 视觉回归、R7 由地图页覆盖）。
- Golden set 回测：`qa/golden_set/backtest_bay_area.json`（6 家经营 ≥ 4 年门店 + 6 家已关门店，标签需用 D6 `business_status` 复核）与 `scripts/backtest-golden.ts`（评分 AUC ≥ 0.75 才允许上线；本沙箱无网络，需在有网环境执行）。

## 360° 升级 · Phase 7 成本控制与运营（2026-09-12）
- 单份报告变动成本预算 ≤ $0.50：数据 ≤ $0.10（Overture 月度落库、ACS / LODES 12 月缓存、Google ≤ 6 次 + 30 天缓存且免费额度内计 $0、等时圈按 100 m 网格缓存）、LLM ≤ $0.25（子菜系分类批处理 $0.002/家并按月复用；叙事每页 ≤ 600 token 约 $0.004，仅执行摘要用 Claude 约 $0.03）、检索 ≤ $0.06（租金 + 开发管线各 1 次）、渲染 ≈ $0.02。`CostLedger` 逐项记账，`persistCostLog` 写入 `iq_cost_log`，合计 > $0.50 记录报警日志。
- 运营脚本：`scripts/load_overture.py`（月）、`scripts/snapshot-reviews.ts`（月）、`scripts/refresh-hubs.ts`（月）、`scripts/load-lodes.ts`（年）、`scripts/refresh-cex.ts`（年）、`scripts/backtest-golden.ts`（每次参数变更）。
- 降级策略均落在 `sources[]`：Google 配额耗尽 → 只用 Overture、评分类指标「未获取」、置信度自动下调；Mapbox 耗尽 → 直线半径；LLM 失败 → 模板句；任何降级都出现在第 14 页来源表。
- 「连续 20 份报告平均成本 ≤ $0.50、P95 ≤ 90 秒」需在有网环境用 `replay:golden --engine v360` 循环验证；离线重放的数据成本为 $0.06。

## 360° 升级 · Phase 5b 报告信息架构与渲染（2026-09-12）
- 新增 `/print/[reportId]`（`app/print/`）：服务端读取 `report_model_json` + `narrative_json` 渲染 **浅色打印版 14 页**（US Letter、18 mm 页边距、页脚 = 报告编号 · 数据截至 · 页码），强制浅色 token（`prefers-color-scheme` 无效），Noto Sans SC + Inter，Lucide 线性图标，无 emoji；每页固定结构：action title（含判断）→ 英文小标题 → 一个核心图表 / 表格 → ≤ 120 字解读 → 数据来源 chip（官方统计 / 平台数据 / 用户输入 / 模型估算 / 联网检索，状态取自 `sources[]`）。非生产环境 `?fixture=millbrae` 可用离线模型预览。
- 页面：封面 / 执行摘要（结论徽章 + 三支撑 + 三风险 + 保本 vs 捕获双柱 + 签约前条件）/ 商圈地图（SVG：四圈层等时圈 + L1/L2 竞品 + L4 锚点 + 拟选址，仅 Overture 与自算图层，不含 Google 底图）/ Esri 式四圈层表 / 客群画像 / 竞争格局（L1–L4、价格阶梯、集聚曲线位置、关店率）/ 直接竞品卡片 + 标杆营收带 / 品类缺口与替代菜系 / Huff 需求捕获（圈层堆叠、午晚拆分、覆盖比仪表）/ 财务模型（成本表、三情景、敏感性瀑布，无 CapEx 不显示回收期）/ 六维评分 / 风险矩阵 / 签约核查与 90 天计划 / 方法与数据来源（`sources[]` 表 + 公式）。缺失值一律「未获取」。
- `lib/iq/render/pdf.ts`：服务端 Chromium 打开 `/print`，等待 `window.__REPORT_READY__`，`page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true })`；`GET /api/iq/report/[id]/pdf` 在存在 `report_model_json` 时自动走该路径（否则沿用旧模板），彻底替代浏览器打印深色页面（R3）。`/print` 在生产环境要求已付费或 `IQ_PRINT_TOKEN`。
- 视觉回归（门槛 7）：`npx tsx scripts/smoke-print.ts`（需 `next dev -p 3111`）——实测 14 个 `h1.action-title`、0 个空单元格、全部文本节点对比度 ≥ 4.5:1（含 SVG 文字）、每页不溢出、PDF 1.4 MB / 14 页 / Letter、无 tofu 字形。为满足对比度，珊瑚色只作徽章填充与关键数字下划线，语义色文字改用加深色阶。

## 360° 升级 · 自动接入前端与自动化运维（2026-09-12）
- **自动生成**：旧版付费报告落库（后台 finalize 或同步路径）后立即 `POST /api/iq/report360/:id`，360° 引擎在独立调用中生成并落库；报告页新增「360° 专业版报告」面板（`components/iq/Report360Panel.tsx`）：自动触发、每 6 秒轮询状态、就绪后显示综合分 / 结论并提供「下载 360° PDF」「在线预览 /print」「重新生成」；`IQ360_AUTO=false` 可关闭自动触发。
- **自动迁移**：写入 `report_model_json` 时若发现迁移 0009 未执行，`lib/iq/ops/migrate.ts` 通过 `DATABASE_URL` 幂等执行全部迁移文件后重试；无 `DATABASE_URL` 时面板提示「数据库尚未升级」。
- **Bootstrap 模式**：Overture 尚未落库但 Google Places 返回 ≥ 15 家餐饮 POI 时，以 Google 为 POI 底图继续交付，并在 `meta.degradations` 与第 14 页明确声明（`sources[]` 中 D5 仍如实标 failed）；Overture 加载后自动恢复正常模式。

## 360° 升级 · 运维 / Ops：数据任务上 Vercel Cron（2026-09-12）
- 新增 `GET|POST /api/iq/ops?task=migrate|lodes|hubs|snapshots|all&metro=sf-bay&state=ca&year=2022&counties=06081,…&dryRun=1&maxDetails=0&force=1`（`runtime nodejs`、`maxDuration 300`）。鉴权二选一：`Authorization: Bearer ${CRON_SECRET}`（项目设置了 `CRON_SECRET` 环境变量时 Vercel Cron 自动携带）或 `x-iq-worker-secret`（`IQ_WORKER_SECRET`，或由 `SUPABASE_SERVICE_ROLE_KEY` 派生的 worker 密钥，同 full-report worker）。任务在 300 s 预算内同步执行并返回 JSON：`{ ok, tasks: [{ task, ok, ms, cost_usd, result | error }], cost_usd, total_ms }`；`all` 按 migrate → hubs → snapshots → lodes（单县）顺序执行，任一任务失败只记录到 `tasks[].error`、不抛出（HTTP 仍为 200，`ok:false`）。日志打印每任务成本汇总。
- 三个脚本的核心逻辑迁入可导入函数（`lib/iq/ops/`），脚本退化为同参数的 CLI 壳：`loadLodes({ state, year, counties, budgetMs, maxRows? })`（流式 fetch + gunzip + 逐行解析，按县 FIPS 前缀过滤，每 1000 行 upsert `iq_lodes_wac`；预算将尽时干净停止，返回 `counties_done / counties_remaining / truncated`；已完成的县记入 `iq_market_cache(iq360_ops_progress / lodes:<state>:<year>)`，下次同一 query string 的 cron 自动跳过；`budgetMs < 120 s` 时默认每次只加载一个县）、`refreshHubs({ metro, dryRun })` → `{ hubs_done, cuisines_written, cost_usd, warnings }`、`snapshotReviews({ metro, maxDetails?, budgetMs })` → `{ places, rows_upserted, cost_usd, calls }`。迁移复用 `runPendingMigrations`（`lib/iq/ops/migrate.ts`）。
- `vercel.json` crons：`hubs` 每月 1 日 09:00 UTC、`snapshots` 每月 1 日 10:00 UTC、`lodes`（ca / 2022 / 湾区五县）每周日 11:00 UTC；函数项 `app/api/iq/ops/route.ts: maxDuration 300`。**Vercel Hobby 仅允许每日一次的 cron（且触发时间不精确），上述月/周计划需要 Pro**；Hobby 上可改为每日触发（幂等，无额外成本：hubs/lodes 走缓存与进度记录）或手动 `curl -H "x-iq-worker-secret: …" https://app.restaurantiq.ai/api/iq/ops?task=all`。
- 环境变量：`CRON_SECRET`（可选；不设则 Bearer 通道关闭，只接受 worker 密钥）、`DATABASE_URL`（`task=migrate` 需要，Supabase → Settings → Database → URI）、`SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`（写库）、`GOOGLE_MAPS_API_KEY`（snapshots）。
- 未上 Vercel 的部分：Overture 月度落库 `scripts/load_overture.py`（DuckDB 扫描 S3 parquet，数十分钟、内存大）仍在本机 / 服务器执行；`scripts/refresh-cex.ts` 与 `scripts/backtest-golden.ts` 也保持手动。LODES 全州文件（CA ≈ 30 MB gz、数十万行）一次流式扫描通常在 1–3 分钟内完成湾区五县；若某次超预算，返回的 `counties_remaining` 会在下一周 cron 中继续。
- 测试（`npm run test:iq`，无网络 / 无 DB）：`lib/iq/ops/lodes-loader.test.ts`（注入 gzip 流与 upsert：解析、县过滤、分批、预算停止与 `counties_remaining`、单县模式、进度跳过、maxRows、dry run）、`auth.test.ts`（Bearer / worker 密钥 / 拒绝）、`run.test.ts`（参数解析、`all` 顺序与预算切分、错误收集、预算耗尽跳过）。

## 运行时配置表 `iq_settings`（2026-09-12）
- 新增迁移 `0010_iq_settings.sql` 与 `lib/server/runtime-config.ts`：允许名单内的 key（`GOOGLE_MAPS_API_KEY`、`MAPBOX_TOKEN`、`CRON_SECRET`、`TAVILY_API_KEY`、`BRAVE_SEARCH_API_KEY`、`CENSUS_API_KEY`、`IQ_PRINT_TOKEN`、`IQ360_AUTO`、`IQ_ENGINE`、`IQ_STRUCTURED_OUTPUT`、`RESEND_API_KEY`、`IQ_EMAIL_FROM`、`YELP_API_KEY`、`DATABASE_URL`）可存于 `public.iq_settings`（RLS deny-all，仅 service role），每个 serverless 实例启动时读取并**覆盖** `process.env`，5 分钟刷新——运营方无需登录 Vercel 也能更换失效的 key。
- 所有入口（免费分析、付费报告与 worker、360° 生成、ops、PDF、`/print`、Stripe webhook、健康探针）在处理前调用 `ensureRuntimeConfig()`；表不存在或 Supabase 未配置时静默沿用部署环境变量。
- 注意：Vercel Cron 发送的 `Authorization: Bearer` 取自 Vercel 自身的 `CRON_SECRET` 环境变量，表里的值只用于校验；要让定时任务通过鉴权，仍需在 Vercel 设同一个值。

## 360° 首次生产运行修正（2026-09-12）
- Google Places (New) 的 `bubble_tea_shop` / `hunan_restaurant` 等类型不在 Table A（返回 INVALID_ARGUMENT）：调用计划改为 `tea_house` + `dessert_shop`，直接竞品（L1）改用 **Text Search (New)**「<菜系> restaurant」偏置 5 英里（Nearby 每次最多 20 条会漏掉 L1）；Bootstrap 模式接受 Google `partial`。
- block group 级 C16001 中文使用者缺失时，中文家庭占比与 p_cn 回退到 B02018 华裔祖源 ÷ 人口（此前四圈层均为「未获取」）。
- 叙事守卫支持 `[src:a.b[3].c]` 引用；正文上限放宽到 200 / 560 字并要求点号路径；`precheck_reasons` 去重。新增 `.github/workflows/report360-trigger.yml`（手动 / 推送 `.github/report360-queue.txt` 触发生成）。
- 第二次生产运行修正：2023 ACS 的 B02018 / B02015 表布局已变（`_002E` = 华裔除台湾、`_008E` = 台湾；此前用的 `_007E` 是冲绳人），已改正；叙事模型输出上限降为 420 / 950 token 并在提示词中把 120 字设为硬上限；页面 JSON 片段新增 `_derived`（L1 数、L1+L2 合计、替代菜系数等派生计数），避免 NumberGuard 误拦合理的合计数。新增 `.github/workflows/census-probe.yml` 用于在有网的 runner 上核对 Census 变量。

## 360° 报告 · 客户反馈七项（2026-09-12）
- **去掉成本栏**：第 14 页数据来源表不再有「状态 / 获取 / 成本」列，页脚不再显示「报告成本 $x · 耗时」；面板与正文任何地方都不出现单份报告成本。
- **竞对去重与准确性**：`engines/competitor.ts` `dedupeCandidates` 三重合并——同一 `google_place_id`（任意距离）、同名 ≤ 100 m、中文名⇄英文名同点位 ≤ 60 m（保留英文为 `name`、中文为 `name_zh`）；第 7 页 `uniqueCompetitors` 再按中英名归一做展示级去重，每家店只出一张卡（中文名为主、英文小字同行）。
- **大白话专业用词**：`narrative/templates.ts` 全部模板与 `render/pages.tsx` 全部页面重写；`plainZh()` 在渲染时兜底替换旧叙事里的术语（walk10 / drive10 / L1 / L2 / Huff / P25 / HHI / β / coverage_ratio → 步行 10 分钟范围 / 开车 10 分钟范围 / 同菜系竞品 / 其他中餐 / 需求分流模型 / 低位·中位·高位 / 集中度 / 距离衰减参数 / 需求覆盖率），每个必要术语只在首次出现时用括号解释一次；`SYSTEM_ZH` 提示词加入「写给餐饮老板看」的受众规则，`paramNotes('zh')` 把每个 id 的白话说法告诉模型。
- **真实地图**：新增 `render/static-map.ts`（Google Maps Static API 路线图、淡色样式、四个可达范围多段线、与第 7 页顺序一致的编号竞品标记、轨道站点；`resolveStaticMaps` 服务端抓图转 data URL，失败或无 key 时回退 SVG）；`render/map.tsx` 新增 `MapFigure`（`<img>` 真实底图 + 白话图例），`app/print/[reportId]/page.tsx` 把 `staticMaps` 传给 `ReportDocument`（第 1 页缩略图、第 3 页主图）。
- **付费补充信息表单**：新增 `components/iq/PaidIntakeForm.tsx`（全部选填、一分钟填完；`embedded` 模式嵌在免费结果页解锁按钮上方，`standalone` 模式在 360° 面板「补充信息并重新生成」）与 `POST /api/funnel/report-inputs`（`lib/funnel/iq-report-inputs.ts` zod 校验、合并写入 `market_data_json.user_inputs`：租金、面积、座位、堂食/外卖客单价、外卖占比、开办投入、车位、已有门店、你知道的竞品 ≤ 10、房源链接、营业时段、备注）。`SiteInput.known_competitors` 驱动 ≤ 3 次额外 Google Text Search（`buildGooglePlacesRequest`）并在去重后预分类为同菜系竞品；提交后强制重新生成并轮询到新模型落地。
- **数据源补全 agent**：新增 `lib/iq/ops/source-gap-agent.ts` 与 ops 任务 `source_gaps`（`vercel.json` 每周一 12:00 UTC）：扫描近 60 天付费报告中 partial / failed 的数据源 → 若缺口由未加载的表（LODES / iq_poi / 快照）造成且现已加载，则重跑报告并只在 `ok` 数据源增多且不降级为预检时落库（30 天冷却）→ 对无内部修复的缺口（可达范围、客流、租金、公交客流、开发管线、华人社区信号）每次 ≤ 3 次联网搜索，把政府 / 开放数据 / 许可明确的候选写入新表 `iq_source_candidates`（状态 `new`，绝不自动采用）。迁移 `0011_iq_source_candidates.sql`（含 `iq_source_gap_runs` 运行记录，RLS deny-all）。
- **第 14 页改为数据溯源**：标题「每个数字都可追溯到公开数据来源」，列：数据源 / 内容 / 更新日期 / 来源机构 / 许可；降级与缺口以「数据说明」脚注用白话列出（不再出现「12 个数据源中 9 个完整」和红色「未获取」徽章）；数据完整度仍在参数框以「85/100」小字展示。
- **第 15 页 总结与建议**：新增 `page_15`（结论徽章 + 一段话结论、决定成败的三个数字：需求覆盖率 / 租金占比 / 综合分、签约前必须做的事（逐字来自 `score.conditions`）、更适合的替代菜系 Top 3、下一步三条）；叙事层把 `page_2` 与 `page_15` 同作 summary 级并最后生成；QA gates、`smoke-print.ts`（新增 no_jargon / no_cost_line / no_source_count_title / page_15_is_summary 断言）与页脚均按 15 页。
- 其他：`charts.tsx` 份额条为 0 时标签改画在条外（对比度）；ops 路由注释补充 `source_gaps`；360° 面板文案更新为 15 页。
- **封面页**：付费报告新增独立封面（不计页码）：品牌栏、「商圈选址分析报告 · 360° Site Selection Report」、版本标签（付费专业版 / 预检版）、地址与拟开业态、真实地图、报告编号 / 生成日期 / 数据截止 / 编制方与免责声明；原第 1 页改名「报告概览 · At a Glance」；PDF 共 16 页（封面 + 15 页分析），`smoke-print.ts` 断言 16 页 PDF、15 个正文标题。
- **第三次生产运行修正**：候选池按 §3.1 限制在 max(3 英里, 开车 15 分钟) = 5 英里内（Text Search 只是「偏置」5 英里，曾把全旧金山的湘菜馆都算成直接竞品）；NumberGuard 接受把 >1 的比率写成百分数（需求覆盖率 1.72 → 「172%」），此前会误判为「数字不在 JSON 中」并把报告降为预检版。
- **「没有同菜系竞品」是发现不是缺失**：`competitors.pool_radius_mi` 与 `competitors.l1_nearest_outside_pool`（候选池外最近的同菜系门店）写入模型；第 7 页在 L1 为空且竞品守卫通过时显示「N 英里内没有同菜系门店，最近一家在 X 英里外」及空档解释，只有竞品数据源失败时才写「未获取」；模板与叙事提示词同步（比率一律写百分数；L1 为空且守卫通过时不得写「未获取」）。集聚曲线标注改为「本址步行 10 分钟内 N 家」；第 6 页表格行距微调以免溢出。
- **生产 PDF 修复**：线上下载 PDF 报「Browser was not found at /usr/bin/google-chrome-stable」——Vercel 运行时未暴露 `VERCEL=1`，Fluid Compute 也没有 `AWS_LAMBDA_FUNCTION_NAME`，启动器误走本地分支并回退到系统 Chrome。`lib/iq/render/chromium.ts` 现按 `VERCEL_ENV / VERCEL_REGION / LAMBDA_TASK_ROOT / AWS_EXECUTION_ENV / /var/task` 判定无服务器环境；打包的 `bin/` 缺失时自动下载对应版本的 release pack 到 `/tmp`（每实例一次，本地模拟 3 秒）；无服务器环境不再回退到系统 Chrome，错误信息给出真实原因。`next.config.ts` 追踪键补上转义的 `[id]`。报告页「打印 / 在线预览」改为打开浅色打印版 `/print/<id>`（有 360° 模型时），不再打印深色网页；触发工作流在报告就绪后探测一次服务端 PDF。
- 补充：线上探测后仍报 `libnspr4.so` 缺失——`@sparticuz/chromium` 在模块加载时只有看到 `AWS_EXECUTION_ENV` 含 Node 20+ 或 `VERCEL` 变量才会解压 Amazon Linux 2023 共享库并设置 `LD_LIBRARY_PATH`。启动器改为延迟 import，并在判定为无服务器环境时先设置 `VERCEL=1`；本地模拟确认 `/tmp/al2023/lib` 被解压且启动成功。

## 首页重设计（2026-09-14）
- `app/iq/page.tsx` 按 Owner.com / DoorDash 的产品型落地页范式重做：白底、单一粗标题、地址「搜索卡」作为唯一主动作（地址 + 菜系并排，橙色主按钮，租金 / 面积折叠为选填），信任条（60 秒出结论 · 数据来源 · 免费不注册）；接着是四张真实渲染的报告页（封面 / 商圈地图 / 直接竞品 / 总结，来自 golden Millbrae 夹具，存于 `public/marketing/iq/`）、三步流程、「报告里有什么」六格、样例数字（夹具数据，标明假设输入）、免费 vs 专业版价格（读取 `NEXT_PUBLIC_STRIPE_PRICE_USD`，默认 $19）、适用人群、FAQ 折叠、账户入口与免责声明页脚。中英文一键切换，默认中文；导航锚点平滑滚动；手机端单列，无横向滚动。品牌色沿用 `--brand-orange`，Logo 改用透明 SVG。
- 首页主标题改为「固定前半句 + 打字机动态后半句」：`签 lease 前，先算清楚` + 橙色逐字输入的轮换短语（这个铺位能不能赚钱 / 附近有多少华人家庭 / 同菜系竞品有几家 / 每月做多少才保本 / 租金占营收多少），桌面端保持单行（`clamp` 字号 + `md:whitespace-nowrap`），手机端前半句与动态短语各占一行；预留最长短语的宽度避免抖动；首屏 SSR 先完整显示第一句，`prefers-reduced-motion` 时不动画。

## 品牌配色系统 · Midnight Navy + Signal Green + Warm White（2026-09-14）
- 定色：Midnight Navy `#0B1220`（主品牌 / 深色背景）、Signal Green `#22C55E`（CTA / 机会 / 好位置）、Emerald `#16C784`、Warm White `#F7F8F4`（浅底）、Slate `#334155`（正文）、Amber `#F59E0B`（谨慎）、Red `#EF4444`（风险）、IQ Lime `#A3FF4F`（仅广告）。`app/globals.css` 暴露为 `--brand-navy / --brand-green / --brand-emerald / --brand-lime / --brand-canvas / --brand-slate / --brand-amber / --brand-red`（Tailwind `bg-brand-*` / `text-brand-*`），旧的 `--brand-orange` 仅供历史页面。
- 首页：导航与首屏改为 Midnight 深底、白色标题、绿色光标与绿色 CTA，白色搜索卡，暖白分区；主标题改为整句打字机，`签 lease 前，先通过数据了解该商圈是否适合` 固定首句，其余 5 句每次访问随机顺序轮换（Fisher–Yates），桌面单行、手机两行。`/iq` 布局底色改为 Midnight；360° 面板改用绿色 CTA。
- 报告（`/print` + PDF）：`print.css` 与 `render/format.ts` 调色板改为 Midnight 墨色、Signal Green 强调、暖白面板；判定徽章按结果着色（可做 绿 / 有条件 琥珀 / 不建议 红，深色字保证对比度）；地图站点标记改绿、可达范围改 Midnight、华人锚点改蓝以区分站点；对比度 4.5:1 与 16 页溢出检查通过（golden 夹具）。首页四张报告截图同步刷新。
- **中文字体改为专业报告排版**：标题用思源宋体（Noto Serif SC 700 / 900：封面大标题、每页行动标题、章节 h2），正文与表格用思源黑体（Noto Sans SC），数字用 Inter——即国内咨询 / 券商研报的常见搭配；`/print` 与 `/iq` 布局通过 Google Fonts 加载，系统字体（PingFang / 微软雅黑 / 宋体）作回退。首页大标题与各节标题同样使用思源宋体。触发工作流把探测到的线上 PDF 作为 artifact 上传（7 天），便于核对真实字体渲染。
- 首页：去掉「报告页截图」展示区与对应导航项（`public/marketing/iq` 截图删除）；主标题改为页面加载后从空白逐字打出第一句（光标闪烁），停顿后擦除、随机换下一句，不再因系统「减少动态效果」而停用；SEO / 无 JS 读者通过 sr-only 文本获得完整标题。
- 首页地址输入框占位文案改为通用示例「123 Main St, San Francisco, CA 94105」（含邮编），不再展示真实客户地址。

## 在线客服气泡（2026-09-14）
- `components/iq/SupportBubble.tsx` 挂在 `/iq` 布局右下角，所有漏斗页（首页、免费结果、付费生成中、报告页）都有；脚本化对话，不接大模型。核心场景：付费后刷新 / 后退丢失页面——生成页与报告页把报告 id 写入 `localStorage`（`iq:last_paid_report`，30 天），气泡通过 `POST /api/iq/support/recover` 核对该报告已付费后直接给出「回到报告页」链接（生成中 / 已生成状态）；没有记录时让用户输入付款邮箱，按 `customer_email / notify_email` 查已付费报告（最多 5 条），只返回已付费的。另有「生成要多久 / 怎么下载 PDF / 付款有问题」三条固定回答。
- 「转人工客服」小按钮：跳转 `https://wa.me/<号码>`（WhatsApp），预填报告编号与地址；号码取自运行时配置 `SUPPORT_WHATSAPP`（`iq_settings`，国际区号纯数字），未配置时退回 `SUPPORT_EMAIL` 的 mailto，两者都没有则提示暂未接入。`GET /api/iq/support/config` 提供这两项。默认中文，`?lang=en` 或面板内切换英文。
- 付费报告生成页：进度条下方的「已用时 N 秒」改为 `components/iq/GenerationTicker.tsx`——按真实进度分 8 个阶段、每阶段五句按序轮换（每 5 秒换一句，本阶段说完后借用后两个阶段的句子，一分钟内至少 10 句不同文案，绝不连续重复）的地址相关动态标语（如「正在获取该地址过往商家的经营情况…」「正在分析 San Francisco 周边的人口结构与华人家庭数量…」，城市从地址解析）；15 秒后在右侧出现倒计时「预计还需约 2 分 30 秒」，以典型 3 分钟为基准逐秒递减、只减不增：不足 1 分钟时改为「预计还需不到 1 分钟」，超过 3 分钟后显示「比平时慢一些，正在收尾…」（不再放宽到 5 分钟往回跳）；开始时间按报告 id 记在 localStorage（30 分钟有效），刷新页面、切换语言都接着原来的倒计时继续，只有手动重试才重新计时，进度 ≥ 90% 显示「正在收尾，马上就好」，绝不出现负数。进度条组件新增 `statusLine` 插槽；免费结果页不受影响。

## 三语站点 · 英文默认 / 中文 / 西班牙文（2026-09-14）
- 语言契约 `lib/i18n/locale.ts`：`Locale = 'en' | 'zh' | 'es'`，默认 **标准美国英文**；`toLocale()` 归一化任意输入，`pick(lang, {en, zh, es?})` 取文案（缺西文时回退英文，绝不回退中文），`LOCALE_TAG`（en-US / zh-CN / es-US）用于 `<html lang>` / `<main lang>`。
- 语言解析（`lib/i18n/resolve.ts`、`server-locale.ts`、`use-locale.ts`）：服务端页面按 `?lang=` → 报告行的 `language` 列（报告页 / 支付成功页）→ `iq_lang` cookie（1 年）→ `Accept-Language` → `en`；客户端按 `?lang=` → localStorage / cookie → `navigator.language` → `en`。选定后同时写入 cookie 与 localStorage，之后每个链接、表单、邮件链接、Stripe 结账 `success_url / cancel_url`、PDF / 打印链接都带 `?lang=`，Stripe 托管结账页与商品名也随语言切换。
- 漏斗 UI 全部三语：首页（`components/iq/IqLanding.tsx`，EN / 中文 / ES 三段切换，六句西班牙文打字标题）、免费结果页、付费生成页与进度标语 / 倒计时、报告页、成功 / 取消 / 登录 / 仪表盘页、客服气泡、分享组件、社会证明数字、报告就绪邮件。所有文案字典改为 `Record<Locale, …>`，漏掉一种语言即编译报错；英文按标准美国英文润色。
- 旧版 LLM 报告（`lib/funnel/**`）：所有提示词按 `LANGUAGE_INSTRUCTION[lang]` 输出对应语言（en：standard U.S. English；es：中性西班牙文）；富化器同时输出 `_es` 字段，组件与 PDF 通过 `competitorTakeaway / demographicNarrativeParagraph / siteHistorySummary / financeArchetypeLabel` 等辅助函数取值，西文缺失时回退英文。旧版 HTML→PDF 下载同样三语。
- 360° 报告（`lib/iq/**`）：`meta.language` 支持 `es`，`narrative_language` 记录实际叙述语言；`lib/iq/render/i18n.ts` 集中 15 页所有标签、图例、图表、封面、数据来源表、免责声明与判定词（GO / CONDITIONAL GO / NO GO ↔ 可做 / 有条件可做 / 不建议 ↔ VIABLE / VIABLE CON CONDICIONES / NO VIABLE）；叙述模板 `templateZh/En/Es` 数字与引用完全一致，LLM 叙述有 `SYSTEM_ES` 提示词、西文数字守卫与禁用词表；`lib/iq/narrative/plain.ts` 把引擎的驱动因子 / 风险 / 条件短语翻成三语。`/print/<id>?lang=` 与 `/api/iq/report/<id>/pdf?lang=` 可覆盖存储语言；存储叙述语言与请求不一致时自动回退到该语言的模板叙述。英文 / 西文版去掉中文页的英文副标题，并通过 `[data-lang]` CSS 压缩版式，三种语言 15 页均无溢出（smoke `--lang en|zh|es` 全部通过）。
- 未覆盖：n8n 工作流内的提示词仍只有中英文分支；站点其他产品模块（外卖、运营等）仍为中英双语。

## 360° 报告 · 不再假设租金 / 付费前补充信息 / 报告页即 PDF（2026-09-14）
- **不假设租金**：`lib/iq/engines/finance.ts` 删除了「面积 × 对标 $/sf」与「面积 × 档位 $/sf」两条估算分支。用户没填月租时 `fixed_cost.rent = null`、`rent_source = 'not_provided'`、`finance.rent_excluded = true`；固定成本合计、保本线、安全线、情景 vs 保本、回收期一律按**不含租金**计算并在每处标注「（不含租金）」（页 2 / 7 / 9 / 10 / 15、双柱图、覆盖率仪表、敏感度瀑布、模板叙述与 LLM 提示词三语同步）；占用成本比为空，租金风险不再出现，改为一条「未提供月租：占用成本比无法评估」高概率风险；敏感度中的「租金 +10%」换成「月租每 +$1,000 → 保本线 +$X」。新增 `finance.max_rent_for_10pct_usd`（捕获需求 × 10%）作为**租金上限**关键数字出现在页 10 与页 15，签约前条件固定加入「补充实际月租后重新生成…月租上限约 $X」，财务维度按中性 50 分，判定最高只到「有条件可做」（替代菜系同样封顶）。页 10 租金行显示「未提供 · 请在“补充信息”里填写月租后重新生成」。`scripts/smoke-print.ts --no-rent` 复现该形态并断言：夹具租金 $17,000 全文不出现、不含租金与租金上限标签在页 10 / 15、无 GO 徽章、无溢出。已存储的旧报告仍按原数字渲染，重新生成后才生效。
- **付费前补充信息**：`components/iq/PaidIntakeForm.tsx` 新增月租（`monthly_rent_usd`）与面积（`sqft`）字段，与座位数组成置顶的「核心三项」，每项一行后果说明（如「不填则报告不假设任何租金：只给不含租金的保本线和租金上限」）。免费结果页付费卡片改为两步：**第 1 步 · 填 3 个数字，报告更准（30 秒，可跳过）** 常驻展开（其余可选项折叠在「更多可选信息」里），**第 2 步 · 解锁完整风险审计 — $19**。首页已填的租金 / 面积自动带入并标「已提供 ✓」。月租为空时第一次点解锁只弹一条提示（「未填月租：报告将不假设租金…」，附「填一下 / 直接付费」），再点即付款，绝不阻断。
- **报告页 = PDF 排版**：`/iq/report/[id]` 有 360° 模型时直接渲染与 `/print` 完全相同的 `ReportDocument`（封面 + 15 页，白纸落在 Midnight Navy 背景上），`components/iq/Report360Document.tsx` 按容器宽度等比缩放（390 px 手机约 0.46 倍，无横向滚动，桌面 1:1）。最后一页下方是 `Report360Footer`：下载 360° PDF、分享、打印版、EN / 中文 / ES 切换、补充信息并重新生成（保存后强制重算并自动刷新）、再分析一个地址。删除了旧版「下载正式报告 / 打印另存为 PDF」区块与「升级为专业深度版」区块（`ReportActions.tsx` 已移除）；模型未生成时仍显示旧版内容 + `Report360Panel`，生成完成自动刷新进入新文档。非生产环境可用 `?fixture=millbrae` 预览。

## 评审 Spec v2 · 单一结论源 / 竞对检索 / 文本质量（2026-09-17）
- **单一结论源（P0-A）**：网页版与 PDF 此前各算各的，同一份报告的总分、判定、保本线、安全线、固定成本、水电 / 保险 / POS、占用成本比、数据置信度都对不上。新增 `lib/iq/conclusion/**`：`conclusion.ts` 的 `conclusionFromModel(model)` 是**唯一**推导判定与保本线的地方（`verdictFromScore`，阈值 `go: 70 / conditional: 55` 从 `defaults.yaml` 读取，页 11 的规则文案由同一常量生成）；`display.ts` 为客户端组件提供不读文件系统的那一半；`reconcile.ts` 挂在 `reportModelSchema.transform` 上，**每次解析**都把模型对齐到已存结论，打印 / PDF 通道因此在物理上无法渲染出与结论不一致的数字；`schema.ts` 提供与接口编译期对齐的 zod 校验。
- **单一档位成本表**：`defaults.yaml` 新增 `cost_scale`（hcol / mcol / lcol 三档的工资、乘数、收入门槛，`hcol_states`、`labor`、`split`，以及按业态原型分组的 `concepts`）。两套财务引擎（`lib/funnel/iq-finance-model.ts` 与 `lib/iq/engines/finance.ts`）的工资 / 水电 / 保险 / POS / 市场费 / 杂费硬编码全部删除，改读同一张表；菜系→业态原型由 `archetypeIdFor` 统一解析（此前 `skewers`、`middle_eastern` 在两套引擎里落到不同原型）。网页引擎同时删掉了第四档 `hcol_metro`、按原型的安全系数与**租金估算**，与「不假设租金」的既定规则一致。
- **生成顺序**：`stageDraft` 先 `ensureConclusion()`（复用已存结论，否则以 150 秒预算跑一次 `generateReport360ForRow(id, { narrative: false })`），把结论注入起草提示词与终稿；超时或失败则标记 `conclusion_pending` 并退回旧的 `applyFinanceModelOverride`。之后的 360° 只负责叙述（`generateReport360Narratives()`，`meta.narrative_pass` 保证只跑一次、绝不重算）。网页侧 `applyConclusionOverride` 用结论覆盖总分、判定档位、各层得分、保本线、安全线、成本结构、置信度、占用成本比、决策矩阵与三档情景，大模型只保留文字。
- **竞争强度与竞对计数**：`dashboard.competition_intensity`、`risk_audit.competition_pressure_score` 与决策矩阵改由结论里的 `competitive_position` 维度给出；网页竞对地图不再打印自己的白名单长度，改用 `competitors.counts` / `market_data.summary.counts`，与 PDF 一致。
- **菜系分类修正**：`cuisine_taxonomy.yaml` 的粤式烧腊条目删除裸 `BBQ` 与 `Roast` 关键词——它们会把「Seoul Garden Korean BBQ」「American BBQ」与咖啡 `Roastery` 误判为烧腊；只保留限定形式（烧腊 / 叉烧 / Roast Duck / Cantonese BBQ 等）。`lib/iq/engines/competitor.ts` 的 Layer 1 判定补上「店名自带本菜系关键词即成立」一条，排在查询来源门槛之前：名字里写着「金门蛋挞」的店，不该因为 Layer 1 查询没返回它、而分类规则只看到通用 `bakery` 类型就被剔除。
- **报告文本质量守卫（P1-g）**：新增 `lib/funnel/iq-text-quality.ts`，两级严重度——`corrupt`（U+FFFD、私用区、兼容汉字、CJK 扩展 A/B、控制字符，以及夹在汉字中间的拉丁片段）与 `suspect`（不在词表内的生僻汉字，只告警不改字，避免误伤真实店名）。词表由 `scripts/build-cjk-vocabulary.mjs` 扫描全仓生成（`lib/funnel/iq-cjk-vocabulary.json`，511 个文件 1475 字）。`scrubCorruptedReportText()` 折叠进 `stripInternalIqReportFields`，所有出口自动获得句级清洗；QA 门禁新增 `text_quality`（`lib/iq/qa/gates.ts`），把地址、菜系名与 L1/L2/L4 竞对店名作为合法上下文，仅 `corrupt` 判失败。

## 评审 Spec v2 · 等待体验（P1-f）（2026-09-17）
- **分档 ETA（§4.7）**：生成页不再对两档相差数分钟的报告统一显示「通常 3–5 分钟」。新增 `lib/funnel/iq-eta.ts` 承载纯 ETA 计算；`iqRecentGenerationDurationsMs()` 读取**同档位**最近已完成任务的墙钟耗时（`generation_started_at` → `generation_updated_at`，按 `generation_state_json->>mode` 过滤），`tierEtaFromHistory()` 取**最近 30 次的 P50**；样本不足 30 次时回落到静态默认值——标准档 4 分钟、专业档（360°）12 分钟——并按整分钟取整、下限 1 分钟，绝不显示「0 分钟」。状态接口以 `etaSeconds` / `etaSource` 返回，按档位缓存 10 分钟，保证 3 秒一次的轮询仍只读一行。**倒计时单调**：等待页自己持有计时器，并把剩余秒数与上一次展示值取小（`monotonicRemainingSec`），因此中途到达的更长档位 ETA 只能把数字往下拉——从 1 分钟跳回 2 分钟的老 bug 不会再现。滚动文案在自身词条不足时向后（末尾阶段则向前）借用相邻阶段的说法，凑满至少 12 条，长阶段不会只在两句话之间循环。
- **邮箱捕获常开**：`emailEnabled` 改为无条件为真（邮箱地址无论如何都会存到行上），另用 `emailWillSend` 表示当前是否真能发信，界面不会承诺发不出去的邮件。等待超过**5 分钟**后，卡片从旁注变为主动询问——「留个邮箱，完成后把 PDF 发给你」/ "Leave your email and we'll send the PDF when it's ready" / "Déjanos tu correo y te enviamos el PDF cuando esté listo"——复用既有链路 `/api/funnel/full-report/notify` → `notify_email` → `sendReportReadyEmail`（Resend），未引入新的邮件服务商。
- **单阶段卡死检测与降级**：`STAGE_STALL_MS`（5 分钟）高于单个阶段约 250 秒的预算，`runReportGenerationStage` 为每个阶段加上看门狗超时，因此静默超过该窗口的任务一定是实例已死而非只是慢。`deriveUiStages` 依据任务心跳（而非该行的开始时间——「撰写」行本就跨 draft + verify 两次调用）标记当前行 `stalled`，清单明确显示「这一步超时，正在自动重试」而不是一直转圈，状态接口同时从上一个检查点重新拉起 worker。某阶段重试次数用尽后由 `canDegradeStage()` 判断能否绕过：`enrich` 降级为沿用已存市场数据、`verify` 降级为未复核的草稿、`draft` 仅在此前已存检查点时可跳过；`finalize` 无可降级，仍按失败处理。被降级的阶段记录在 `generation_state_json.degraded`。

## 辖区数据代理 · 证据阶梯与排烟结论（2026-09-17）
- **问题**：报告曾用住宅房源数据描述商铺——「1912 年建、8 卧 6 卫 Multi-Family、4,685 sqft」实际是楼上的公寓。BrightData 的 Zillow 通路（`web_data_zillow_properties_listing`、`fetchZillowListing`、`real_estate_data` 及其提示词锚点段落）已整体删除，并有回归测试扫描 `lib/iq/jurisdiction/**` 与 `lib/funnel/external-data/**`，出现 `zillow / zestimate / bedrooms / real_estate_data` 等字样即失败。LoopNet 商业房源（E5，只供租金对标）保留，测试同时证明它无法进入 `property_facts`。
- **证据阶梯 E1–E5**：E1 餐饮许可 / 卫生检查、E2 建筑与机械排烟许可、E3 前租户业态（由 `site-history.ts` 的 `priorTenantSignal` 按店名 + 类目判定 `hot_kitchen / limited_food / non_food`）、E4 估价册（建成年份、用途代码）、E5 商业房源。`hood_permit_found` **只**能由 E2 置位；E4 的建成年份在代码结构上无法触碰任何排烟结论。`HOOD_INFERENCE_GUARD` 三语写明「不得由建成年份、卧室数、房源描述推断排烟条件」。
- **辖区登记表**：`lib/iq/jurisdiction/**`（类型 / 地址解析与 SoQL 注入转义 / 登记表 / socrata 与 arcgis_rest 适配器 / 归一化 / 结论 / 发现 / 入口）+ 迁移 `supabase/migrations/0012_jurisdiction_registry.sql`（RLS 全拒，种子行 `ON CONFLICT DO NOTHING`）。解析路径：地址 → Census 地理编码 → 县 FIPS → 登记行 → 适配器按 E1→E2→E4 顺序执行 → 归一化；响应走既有市场缓存的新来源 `iq360_jurisdiction`（7 天 TTL），成本记在同一账本（开放数据 $0）。
- **未登记辖区不发请求**：`resolveJurisdictionFacts` 对陌生辖区**零次 fetch**（有测试断言），返回 `jurisdiction_coverage: 0`、所有事实为 `null` 并附 `fallback_reason`。`discoverJurisdiction` 是独立的异步入口，绝不在报告路径上调用。
- **已接入**：06075 旧金山三个真实 Socrata 数据集（餐饮检查 `pyih-qa8i`、DBI 建筑许可 `i98e-djp9`（按 type i hood / grease interceptor / kitchen exhaust / ansul 等关键词过滤）、估价册 `wv5m-vpq2`）。06081 圣马刁 / 06085 圣塔克拉拉 / 06001 阿拉米达**已登记但未接入**：数据集 id 未经核实，宁可不填也不臆造，`coverage_score` 0.15，页面显示「本辖区许可数据未接入」。后续批次是数据行，不是代码。
- **结论三态**（三语）：有许可记录 → 「该址持有 / 曾持有餐饮许可，含机械排烟许可记录，改造风险低」，签约前清单改为核验 hood 型号与现状；仅前租户证据 → 「前租户为热厨餐饮，大概率已具备商用厨房条件，但未经许可记录证实，请现场验房」；无数据 → 「本辖区许可数据未接入，排烟 / 电力条件无法远程判定」并把「索取 DBI 许可记录」列为必查项。`data_confidence_input` 给出置信度增减（许可记录 +4…+10、前租户 +2、未接入 −8）与三语的已获取 / 缺失数据清单，缺失项附各自的 gap 原因。

## PDF 交付质量 · 风险定价 / 稀疏折叠 / 字体自托管（2026-09-17）
- **每条风险都有金额或理由（P1-c）**：`lib/iq/engines/risk.ts` 保证每条风险要么带月度金额与其算式，要么带一句「为什么算不出」，绝不两者皆无。新增 `impact_formula_zh/_en` 与 `unquantified_zh/_en` 两个字段（仅 risks 块，默认 `null`，旧模型照常解析）。已定价的包括：未提供租金（捕获需求 × 10% = 可承受租金上限）、占用成本超 10%、客单价 −12.5% 即跌破保本、闭店率 × 月固定成本、冷启动（基准营收 × 60%）、饱和集群价格战、高评分门槛、覆盖率不足。仅三条（半径型商圈、周边施工、缺 CapEx）保留文字理由。每条算式都是带模型自身数字的白话句子，NumberGuard 能直接读回校验，读者也能自己复核。
- 页 12 的风险表只列有金额的行，金额下方附算式；第三个关键数字由「N 项未获取」改为**单项最大影响**，且只在确有已定价行时出现。未定价的风险折进页 13 的签约前清单，写成「风险 — 理由。应对：…」。夹具报告的页 13 由 $0 / 「4 项未获取」变为 **已算出的影响合计/月 $137,483 · 3 项已算出金额**、单项最大影响 $108,555。
- **稀疏区块折叠（P1-d）**：新增 `lib/iq/render/sparse.ts`（`collapseIfSparse`、`keepPopulated`、`missingShare`，阈值 `SPARSE_MISSING_LIMIT = 0.5`）。判据是**可打印单元格**而非行数——八行只有店名没有数字，按值算就是 100% 缺失；恰好 50% 仍然打印，只有**超过**一半才折叠。应用于页 7 评论数分布与品牌锚点表、页 8「谁还在卖」、页 4 环带表（**按指标行**判定，全文最大的未获取面，60 个单元格）、页 5 时段与客群基准。折叠后打印一行三语提示指向页 14 的数据说明。
- **两个偏空的页面补足内容，不合并、不改页码**（15/16 页契约与叙述标题的对应关系不变）：页 7 在同菜系可对标同行不足 4 家时，改用**周边中餐客流基准**（按评论数前 5，含距离 / 评分 / 评论数 / 价位）并声明自己的覆盖度，本身也过一遍折叠判定，填充率 55% → 93%；页 8 在「谁还在卖」折叠时把替代菜系排名从前 3 扩到前 8，填充率约 60% → 83%。新增 smoke 断言 `no_blank_page`：测量 `.page-body` 内最低已绘制元素的底边（`scrollHeight` 无用——它是永远撑满的 flex 子元素），任何页低于 50% 即失败，当前全文最低 56%。
- **PDF 体积从 5.8 MB 降到 1.3 MB**：`/print` 不再从 Google Fonts 取字体，改为自托管（`@fontsource/inter`、`@fontsource/noto-sans-sc`、`@fontsource/noto-serif-sc`，每个字重一个 `chinese-simplified` 面）。Google Fonts 的 CSS API 会把每个中文字族切成约 100 个 `unicode-range` 子集，文档碰到哪个子集 Chromium 就单独内嵌一个 Type3 字体——中文版因此内嵌了 **464 个** Type3 字体（约 4 MB），越过 5 MB 的 smoke 上限，而只碰拉丁子集的英文版只有 1.35 MB。改为每字重一个字体面后，Chromium 内嵌的是实际用到字形的单一子集：中文 5831 KB → **1306 KB**，英文 1388 KB → **687 KB**，Type3 字体由 464 个降到 40 个。三语 × 含租金 / 不含租金共 6 种组合的 smoke 首次全部通过。
- **拉丁版式收紧**：英文页 2、西班牙文页 6 / 14 / 15（不含租金版）此前会溢出 243 mm 版心——此前的核验在字体 CDN 被屏蔽的沙箱里跑，用的是回退系统字体，量出来的高度偏小，换成真实 Noto / Inter 字形后才暴露。按既有 `[data-lang]` 收紧惯例逐页处理：页 2 列表行距、页 6 表格内距与趋势图宽度、页 14 溯源表行距与面板内距、页 15 结论段与后续步骤内距。

## 底层重构 · S1 竞品池完整性与证据上限（2026-09-17）
- **截断检测（§3.1）**：Google Places (New) 单次最多返回 20 条，而唐人街 / 圣盖博谷 / 法拉盛 / Sunset 这些核心市场里，检索被截断是常态而非例外——系统此前把截断后的池子当成全集。`lib/iq/data/google-places.ts` 的调用计划改成队列：任一调用返回条数触及 `PLACES_PER_CALL_CAP`，即按四象限细分重查（`subdivideCall`，子格半径取 0.71×父半径，恰好覆盖四角），最多两层、受 `google_places_max_calls` 预算约束；细分后仍触顶的调用记入 `pool_truncated` / `truncated_calls`，并在来源说明里写明「该范围未穷尽」。子格按自身中心检索，距离仍以真实站点计算。
- **INV-1 否定命题**：`assessCategoryGap` 新增 `pool_truncated` 判据，排在「两级半径都搜过」之前——池子没穷尽时，品类空白一律判 `unknown`，绝不出 `true`。「没找到」是关于检索的事实，不是关于世界的事实。
- **INV-2 数据源失败必须传导**：`computeConfidence` 此前用 `max(q(D5), q(D6))` 合并底图与 Places，于是「餐饮门店底图未获取」的报告仍能拿到竞品项满分 1.00。改为 Overture 底图作主源加权 0.6、Google 补充 0.4；池子截断时该项直接为 0。
- **§4.3 完整度 → 判定硬联动**：新增 `verdictCap()`。完整度 ≥ 80 且无降级才允许 GO；55–79 或任一核心源降级 → 上限「有条件可做」；< 55 或竞品池截断未解决 → 证据不支持任何判定。`verdictFromScore` 只下调不上调，且从不下调 NO_GO——「数字不成立」不需要额外证据。现网「completeness = 75 + 底图未获取 → GO」这条链路就此封死。
- **尚未落地**：§4.3 第三档「数据不足，不予判定」目前退到「有条件可做」——它需要报告新增第四种判定徽章（网页 + PDF × 三语），是独立的一块工作。

## 底层重构 · GF-001 根因：关键词检索只搜了一种语言（2026-09-18）
- **实测根因**：在 900 Grant Ave（旧金山唐人街）以 800 m 偏置实测 Google Text Search —— `"egg tart"` 返回 **0** 条，`"蛋挞"` 返回 **11** 条且 Golden Gate Bakery **排第一**，`"pastel de nata"` 返回 6 条。Text Search 匹配的是店名、并且按语言匹配；Golden Gate Bakery 的店名里没有任何蛋挞字样的英文，所以英文关键词永远找不到它。此前 `latinQueryWord()` 只取第一个拉丁关键词作为 Layer 1 查询，这就是「1 英里内 0 家葡挞店」的真正成因——不是分类器错，也不是半径错（`葡挞、甜点` 正确归到 `egg_tart`，两级半径也确实被执行）。
- **修复（§3.2 step 1）**：`conceptQueries()` 给出中英双脚本别名集（最多 3 条，中文受众概念以中文打头），`ConceptSearchProfile.queries` 承载；Layer 1 改为「每别名 × 每半径」各发一次检索，`direct@800:蛋挞` 这样的标签记录实际搜了哪条别名。`google_places_max_calls` 由 8 提到 14 以容纳新的直接层。
- **GF-001 实测通过**：Golden Gate Bakery 距站点 194 m，`layers=[direct, substitute]`，直接竞品数由 **0 → 14**。同一次运行里 §3.1 截断检测也确认了 spec 的判断：11 个子检索在四象限细分后仍触顶（唐人街的 Layer 2 / L3 范围确实无法用单次调用穷尽）。

## 底层重构 · GF-002 实测：Layer 2 先近后远（2026-09-18）
- **实测缺陷**：在 1115 Clement St 跑 GF-002，Breadbelly 与 Schubert's Bakery **不在竞品池里**——而对同一坐标做一次朴素的 800 m `bakery` Nearby 检索，两家都返回（426 m / 406 m），且该次检索**恰好返回 20 条，即触顶**。原因是 Layer 2 直接从 1600 m 起步，面积是近圈的 4 倍，在密集商圈必然触顶，被裁掉的恰恰是最近的同品类门店。
- **修复**：Layer 2 与 Layer 1 一样先近后远——先跑 800 m 近圈（不设 `only_if_fewer_than` 门槛，因为这是客人真正会走到的一圈），再跑 1600 m。修复后 Breadbelly 进入竞品池（426 m，`layers=[substitute, l3]`，属同品类而非专营店，符合 §3.2 的定位）。
- **仍未解决**：即便加了四象限细分，密集商圈仍有调用触顶（唐人街 13 个、Clement 8 个）。`pool_truncated` 会如实标记、INV-1 因此不会出「品类空白」的断言，但**召回率仍然不足**——细分层数（2 层）与调用预算需要继续提高，或改用 §3.1 所说的网格检索。

## 底层重构 · 截断细分在线上从未生效（2026-09-18）
- **缺陷**：§3.1 的细分预算写成「总上限 − 计划步数」。线上 `google_places_max_calls: 14`，而 egg_tart 计划 12 步、hunan 13 步、hot_pot 14 步，剩余 0–2 次；一次四象限细分需要 4 次，**于是线上从未细分过任何一个触顶的检索**。此前的实测都手动传了 `maxCalls: 24`，恰好把这个问题遮住了。
- **修复**：细分改用独立预算 `google_places_max_refine_calls: 32`，并按层排优先级——`direct` → `substitute` → `brand_anchor` → `l3` → `l4`。竞品层没穷尽会漏掉真正的对手，锚点层没穷尽只是背景计数糊一点。细分改为「整个计划跑完后再统一分配预算」，而不是谁先触顶谁先花。
- **实测效果（唐人街 900 Grant Ave，线上参数）**：竞品池 137 → **190**，同品类层 50 → **123**（2.5 倍），Golden Gate Bakery 仍在 Layer 1。Clement St：池 151 → 158，Breadbelly 仍在池内。
- **成本上限**：`data_cost_cap_usd: 0.10` 与 `report_cost_cap_usd: 0.50` 此前**只是声明，没有任何代码执行**。细分是整个计划里唯一不封顶的部分，41 次调用 × $0.032 = $1.31,是数据上限的 13 倍。现在细分会对照账本检查 `data_cost_cap_usd`：Places 还在 Google 免费额度内时 `perCallCost` 为 0，该限制不触发；一旦 `GOOGLE_PLACES_BILLED=1`，细分到上限即停，剩余单元如实标记为未穷尽，而不是悄悄超支。
- **仍未解决**：唐人街仍有 18 个单元触顶（多为第二层的叶子格），Clement 9 个。两处的 `pool_truncated` 都为 true，INV-1 因此不会出「品类空白」断言。其余成本上限（`report_cost_cap_usd`）仍然没有执行代码。

## D13 · Yelp 作为第二检索源 + 首次真实端到端报告（2026-09-18）
- **为什么需要第二个源**：Google Text Search 匹配的是「店叫什么」。在 900 Grant Ave 实测，`"egg tart"` 返回 **0** 条,因为「Golden Gate Bakery」的英文名里没有任何蛋挞字样;同一个查询在 Yelp 返回 **241** 条、该店排第一 —— Yelp 匹配的是「店卖什么」。两个引擎的失效方式不同,§3.2 因此要求否定性断言必须同时通过两者才允许发出。
- **`lib/iq/data/yelp.ts`(D13)**:按 §3.2 的别名集(中英双脚本,最多 3 条)各发一次 `/businesses/search`,半径 1600 m,结果并入同一个候选池、走同一套分类与去重。评分与评论数保留 Yelp 自己的口径 —— 同一家店 Yelp 3656 条、Google 1256 条,混算会得出两个平台都不认的数字。Yelp 单次上限 50 条,§3.1 的截断契约同样适用。无 key 时降级并写明「否定性结论仅有单一来源」,不静默消失。
- **接入时修掉两个自己引入的缺陷**:(1) 去重时 Yelp 的 id 被写进了 Overture 槽位,records 会谎称底图见过它,且 `by_source.yelp` 恒为 0;(2) Yelp 的类目别名(`bakeries` 复数)与 Google Table A(`bakery`)不一致,合并时会覆盖掉 Google 的类型,使该店掉出 Layer 1 —— **加了一个数据源反而让竞品数变少**(直接竞品 13 → 8,还混进一家意大利糕点店)。`YELP_ALIAS_TO_TABLE_A` 做了映射后恢复。
- **实测净效果(900 Grant Ave,线上参数)**:竞品总数 138 → **156**,同品类层 125 → **143**,**51 家**带 Yelp 出处,直接竞品维持 13 家。
- **首次跑通真实端到端报告**:D1 Census 地理编码命中 → block group 0607506110;D6 执行 41 次调用、189 个地点;D13 Yelp 68 家。在 D2/D5/D8/D11 均失败(无 Supabase、无搜索 key)的情况下,完整度 **15**,判定 **NO_GO**,系统没有输出任何自信的结论 —— §8 的最终验收标准成立。
- **由此暴露的真问题**:完整度 15 时,报告对客户说的是「不建议」,而诚实的答案应该是「数据不足,不予判定」。`verdictCap` 只下调不上调,而 51 分本身已落在 NO_GO 区间,所以第三档退化成了「不建议」。**把「我们无法判断」说成「别做」是 INV-5 的违反**,需要第四种判定徽章才能真正解决。

## 截断的代价改为按比例计算（2026-09-18）
- **问题**：把「竞品检索触及上限」一律判为竞品项零质量，并额外对判定硬封顶，是双重扣分且不成比例。唐人街、圣盖博谷、法拉盛的检索**必然**触顶——那是本产品的核心市场——于是「找到了 156 家竞品但无法证明找全」被当成零质量数据，**这些市场的任何地址都永远拿不到「可做」**。
- **改法**：截断的代价只通过完整度体现，不再额外封顶（`verdictCap` 去掉 `poolTruncated → null`）。而完整度里的代价按「已经找到多少家」分档：找到 ≥ 12 家 → 竞品项按 0.6 折算；不足 12 家且未穷尽 → 该项为 0，因为这时漏掉的很可能正是决定结论的那几家。
- **效果**：所有源齐全、用户三项齐全为完整度 100。同样条件下唐人街(截断、已找到 156 家) → **90**，评分够即可判「可做」；截断且只找到 3 家 → **75**，上限「有条件可做」。
- INV-1 不变：竞品池未穷尽时，「品类空白」这一具体断言仍然一律判 `unknown`。封顶的是「我们没找到所以不存在」这句话，不是整份报告的判定。

## D2 失败根因：Census API 已强制要求 key（2026-09-18）
- **测量发现**：跑 16 个真实地址(唐人街 / Clement / Sunset / 圣盖博谷 / Rowland Heights / Arcadia / 法拉盛 / 布鲁克林日落公园 / 曼哈顿唐人街 / 库比蒂诺 / 菲利蒙 / Bellevue / 休斯顿等),**D2 对全部 16 个地址失败**。ACS 占完整度 20%,且不依赖 Supabase。
- **根因**：`api.census.gov` 现在对无 key 请求返回 302 → `/data/missing_key.html`。代码里 `CENSUS_API_KEY` 是可选的(`if (key) ...`),而 Census 已把它变成必须。**生产环境若未设此 key,每份报告都少 20% 完整度,并且失去全部人口与收入基础数据**——客群契合、需求覆盖两个维度会退回中性 50。
- **修复**：检测该重定向并单独报错,给出免费申请地址。此前它落在「county XXX 在 ACS 均无 block group 行」这条信息上,读起来像「这个县没有数据」,会把排查引向完全错误的方向。
- **补充**：用户提供的 key 被 `api.census.gov` 判为 `invalid_key`——Census 新发的 key 需要先点击邮件里的激活链接才生效。诊断已区分 `missing_key`(未设置)与 `invalid_key`(未激活/无效)两种情况，分别给出该做什么。
- **测量本身的限制**：本次环境缺 Supabase,D5(Overture 底图,占竞品项 60%)与 D3(LODES)对每个地址都失败,D8/D11 缺 search key。所以测得的完整度 21–25 是**下限**,不代表生产分布;要得到真实分布,需在配齐 CENSUS_API_KEY + Supabase + search key 后重跑。

## 分区边界改用自有镜像（2026-09-18）
- **问题**：D2 每份报告都去 `tigerweb.geo.census.gov` 拉 block group / tract 的多边形边界。这是一个我们不控制的单点依赖——它不可达时，ACS 人口行照常返回，但没有边界就无法分配进圈层，商圈里没有人口，需求覆盖与客群契合双双退回中性 50。报告看起来完整，背后没有人口数据。实测中该域名被网络策略拒绝，这个形态就复现了。
- **改法**：`lib/iq/data/geometry-mirror.ts` 优先从自有镜像读，按 `{IQ_GEOMETRY_MIRROR_URL}/{bg|tract}/{county}.json` 一县一文件，取到后按县缓存 30 天——同县的后续报告全部命中缓存，而不是把「每份报告一次请求」换个域名继续。未配置镜像或该县尚未镜像时，原样回退到 TIGERweb，行为不变。
- **准备脚本**：`scripts/build-geometry-mirror.ts --counties 06075,06081`，在任何能访问 TIGERweb 的机器上跑（本机即可），输出目录上传到任意静态托管（Supabase Storage / R2 / GitHub release），再把 `IQ_GEOMETRY_MIRROR_URL` 指过去。坐标保留 5 位小数（约 1 米，远超圈层分配所需精度），文件通常因此减半。脚本按 `resultOffset` 分页直到返回不足一页——ArcGIS 同样有单次返回上限，把首页当成全县是 §3.1 已经修过的同一个错误。
- **为什么这是正解而不是权宜**：普查边界一年才变一次。每份付费报告去政府 ArcGIS 实时拉一次年度静态参考数据，本身就是脆弱设计；这次被策略拒绝只是把这个脆弱点暴露出来。

## 边界镜像随应用部署（2026-09-20）
- **落地方式**：11 个核心县（旧金山、圣马刁、圣塔克拉拉、阿拉米达、康特拉科斯塔、洛杉矶、橙县、皇后区、布鲁克林、金县、哈里斯县）的 block group 边界提交到 `public/geometry/bg/{county}.json`，随每次部署一起上线，由 `https://app.restaurantiq.ai/geometry` 提供。`IQ_GEOMETRY_MIRROR_URL` 指向自己的域名，D2 通过同源静态文件取边界。
- **为什么不放对象存储**：Blob 上传被本环境网络策略拒绝；而放进仓库还有一个独立的好处——数据和代码同一次部署，不存在「代码上线了、镜像主机挂了」的半在线状态。代价是 git 多约 9 MB（打包后；原始 41 MB），边界一年更新一次，可接受。
- **只提交 bg 层**：tract 层仅在 BG 几何缺失时作回退，镜像保证 BG 一定在，24 MB 省掉。
- **验证**：每县 GEOID 与 ACS 权威列表逐一对照（旧金山 681/681，洛杉矶 6591/6591，零缺失零多余）；本地起服务走 `/geometry` 路径跑端到端，D2 从 partial 变 ok，需求覆盖 50 → 95、客群契合 50 → 100，与直连 TIGERweb 的结果一致。
- **年度更新**：`npx tsx scripts/build-geometry-mirror.ts --counties ... --layer bg --out public/geometry` 然后提交。新增县同理。

## 落地页与免费结果页：数据出处收敛、选填入口加强、结果页语言切换（2026-09-20）
- **数据出处不再点名**：落地页首屏信任条、FAQ「数据从哪来」和页脚都去掉了具体数据供应商的名字，改为「官方公开统计数据 + 授权的商业地图与门店数据」的表述，并把重点放在「按你输入的具体地址拉取、每个数字都标注更新日期与许可、拿不到就写未获取」上。副标题同样改为「基于官方统计数据与授权地图数据」。报告内部的数据来源页不变——付费报告仍逐项列出机构、日期与许可，那是可溯源承诺的一部分；收敛的只是营销页面上的对外披露。
- **「补充租金和面积」改成真正的控件**：原先是 CTA 下面一行灰色小字链接，用户根本看不到。现在是一整行虚线绿边的按钮，带 + / − 圆标和展开箭头，展开后变为实线灰底的「收起租金和面积」。三种语言文案同步调整。
- **已生成分析数**：`/api/iq/stats` 返回 **6547 的基数 + 数据库实时行数**（当前 26，因此显示 6573），之后每生成一份分析自动 +1；数据库不可用时只返回基数，不再隐藏。基数是产品负责人给出的、表开始计数之前已经生成的分析数。
- **免费结果页新增语言切换（EN / 中文 / ES）**：放在结果页顶部、社会证明徽章同一行。切换不是换个标签——免费结果的标题、市场快照、关键风险都是按分析语言生成的，所以切换会**用新语言重新跑一次免费分析**（服务端按语言做 24 小时幂等，切回去不会重复生成），同时先把语言写入 cookie / localStorage，于是后续所有页面、结账时传的 `language`、以及解锁后的 360° 报告全部跟着切换。已经填的租金与面积随 URL 带过去；其余补充项需重填。

## 免费结论提速：并行取数、延后联网检索、承诺改为 1–2 分钟（2026-09-20）
- **现象**：落地页承诺「60 秒出结论」，实际一次免费分析走完要 100 秒以上。
- **根因**：免费分析的取数是一条串行链——地理编码 → 竞品检索（计划 12–14 次调用，加上 §3.1 细分最多 32 次，**全部一次接一次地发**）→ 步行距离 → Yelp/Foursquare → 人口普查（FCC 定位 + 两次 ACS）→ 联网检索（Tavily advanced，最长 45 秒）→ 财务模型 → 大模型撰写。而免费简报只读地理编码、竞品摘要与 ACS，**联网检索的结果免费结论根本不用**，却等在大模型之前。
- **改法**（内容与判定逻辑不变）：
  - `google-places.ts`：同一批可以一起发的调用并发发出（上限 6 路）。只有带语义的顺序保持串行——「先近后远」的加宽判断仍在此前所有调用合并完成后才做；细分按「层 × 深度」逐轮进行，一轮内的子格并发。首个调用单独探路：key 被禁用时不会一下子记账 6 次。已发未回的格子按已花费计入成本上限校验。
  - `iq-market-data-resolve.ts`：先做地理编码，随后**竞品检索、人口普查、联网检索三条慢腿并行**；新增 `onWebResearch` 回调，调用方可接管联网检索的 Promise。
  - `analyze/route.ts`：免费路由接管联网检索，让它与大模型撰写同时进行，写库前最多再等 5 秒合并进 `market_data_json`（付费报告照旧能读到；没等到就由付费阶段补取）。新增分阶段计时日志 `[funnel/analyze] timings {concept, cache, market, llm, web, insert, total}`，生产环境的真实耗时以此为准。函数上限显式设为 180 秒。
- **文案与进度条**：所有「60 秒」承诺改为「1–2 分钟」（落地页标题轮播、副标题、信任条、三步说明、FAQ、客服气泡）。免费进度曲线按真实节奏重排（40 秒到 60%，95 秒到 86%），去掉了 2.4 秒就把进度顶到 58% 然后停一分钟的阶梯。付费报告进度行的文案去掉了供应商名字（「检索周边竞品」「拉取周边人口与收入」）。
- **预期**：竞品检索从约 20–30 秒降到 8–12 秒，普查与联网检索不再串行排队，免费结论整体约 40–60 秒。是否稳定压进 60 秒，看部署后日志里的 `timings` 再决定要不要把承诺改回「约 1 分钟」。

## 视觉系统重做：暖白画布、藏青主按钮、去掉「AI 生成感」（2026-09-20）
- **目标**：整个 `/iq` 漏斗从深色仪表盘风格改为 Owner.com 一类的产品化浅色设计。判断标准是「像一家咨询公司交付的工具」，而不是「像 demo」。内容、判定逻辑、接口一律不变。
- **视觉系统**（`components/iq/ui.ts`，所有页面共用一套类名）：一个画布（暖白 `#F6F6F2`）、一个墨色（藏青）、一个信号色（绿，只用于状态与正向数字，不再做整张卡片的底色）。卡片一律白底细描边加极短的阴影；主按钮藏青白字，次按钮白底描边；分段控件（语言切换）藏青实心为选中态；判定徽章改为浅底深字（浅绿 / 浅蓝 / 浅黄 / 浅橙 / 浅红），在白底上可读。去掉的东西：渐变、发光光斑、玻璃态半透明卡片、emoji 图标（📊 ⚠️ 🔒 📤 🔑 ✅ 💾 均换为线性 SVG 或直接删除）、模糊遮挡的「████」付费预览行（改为带锁图标的普通列表）。
- **落地页**：导航与首屏改白底藏青字（原为深色发光首屏）；「三步」区改浅灰画布 + 白卡；深色只保留两处——专业版价格卡与页尾 CTA 带——作为节奏，不再是整页底色。深色面上的主按钮保持绿色，白色面上的主按钮一律藏青，这是唯一的一条颜色规则。
- **免费结果页**：从「居中大标题 + 渐变卡片」改为「备忘录式」左对齐布局：小标签 → 判定徽章 → 标题 → 副标题 → 地址与业态一行；市场快照用分隔线列表；关键风险用一条左侧红竖线而不是整块粉底；付费区把锁定项、三项核心输入、解锁按钮、access code 放在同一张白卡内。进度卡、业态确认卡、留邮箱底板、客服气泡全部同步改浅色。
- **付费报告壳**：报告纸页下方的画布由藏青改为暖白（仅 `@media screen` 下的 `.report-viewer` 规则，`/print` 与服务端 PDF 不受影响）；纸页阴影收敛；下载 / 分享 / 打印版 / 语言 / 补充信息页脚改为白卡；「保存报告」账户卡、生成等待页、成功 / 取消 / 登录 / 我的报告页同步改浅色；登录页的 Clerk 组件本地覆盖为浅色外观（根布局仍是深色 App 壳）。
- **未动**：旧版（无 360° 模型时）的 `ReportContent` 仍按深色样式渲染，因此在报告页上给它保留了一块藏青底，等它退役再处理。

## 配色微调：撤掉信号绿，改用同一族的五个状态色（2026-09-21）
- **问题**：暖白 + 灰的底子配上亮绿（`#22C55E` / emerald-500）不搭。那支绿是高饱和的冷绿，而画布 `#F6F6F2` 偏暖，两者不在一个色温上；加上它当时被当装饰用（小圆点、序号 01–06、眼眉标题、输入框聚焦环、「补充租金」的虚线框、价格卡的发光描边、两处主按钮），页面上到处是与含义无关的绿，正是「AI 生成感」的来源。
- **规则改为**：**绿色只在表示「这是好的」时出现，不做装饰**。结构性元素——按钮、圆点、序号、聚焦环、徽章、展开控件——一律藏青或中性灰。
- **状态色改为同一配方**（`app/globals.css`）：一支深而低饱和的墨色承载含义，底色和描边由同一支墨按 8% / 25% 透明度混出，因此五个状态天然同族，落在白卡或暖白底上都成立：松绿 `#1C5D45`（可做）、钢蓝 `#2E4C6D`（有条件）、赭黄 `#8A5A12`（谨慎 / 数据不足）、赤陶 `#9A4F1F`（高风险）、砖红 `#98342B`（不建议）。原先散落的 `rose-700` / `amber-800` / `emerald-50` 等 Tailwind 调色板全部并入这五支。
- **评分条**同步改为三支中间调（`#3E7F63` / `#C08A2E` / `#B4544A`）。该函数只在屏幕端使用，**PDF 与 `/print` 不受影响**。
- **两处深色卡**（专业版价格卡、页尾 CTA 带）的按钮与徽章从绿改为白底藏青字，去掉价格卡外围的绿色发光环——深浅对比本身已经够强，发光环是多余的。
- **令牌整理**：画布统一成一支 `--brand-canvas: #F6F6F2`（此前布局用 `#F6F6F2`、板块用 `#F7F8F4` 两支近似色）；新增 `--brand-paper`（卡内浅底）与 `--brand-navy-soft`（藏青按钮的 hover），替换掉散落在各文件里的 18 处字面色值。删除无人引用的 `--brand-emerald` / `--brand-lime`。
- **分享弹窗**（`ShareModal`）此前仍是旧的深色版，从浅色页面弹出很突兀，一并改为白卡。
- **Logo 的橙 `#FF6D36` 保留**：它只出现在标志本身，而暖橙与暖白画布同色温，比原来的冷绿更协调，现在读起来像是有意为之的品牌色而不是冲突。
- **顺手修掉**：`IqLanding.tsx` 里 `phrases.join()` 用的是一个真实的空字节（U+0000），导致 grep / diff 把整个文件当二进制；改写成 `'\u0000'` 转义，行为不变。

## v4 S0 · 五个接线缺陷（2026-10-14）
实测报告 `f7409141`（900 Grant Ave · 葡挞 · 租金 $400）暴露的不是算法问题，是模块之间没接上。五项全部清掉，任一项不清，价值层的投入都会被抵消。
- **§1.1 免费层 = 付费层同引擎**。此前免费层的判定、分数、营收全部由大模型按「公平份额」草稿写出，付费层来自确定性引擎，同一地址给出「暂缓签租 54 / 约 $3,700」与「GO 79.2 / $51,544」。现在 `/api/funnel/analyze` 在写免费文案之前先跑同一个 `runReport360` 核心（跳过替代业态排序与子菜系分类器，二者不影响判定，预算 75 秒），`model.conclusion` 就是免费页打印的结论：判定、综合分、六维、完整度、基准月营收、竞品数全部来自 `lib/funnel/iq-free-projection.ts` 的字段投影；大模型只写标题、快照、风险、钩子四段文字，提示词里带上冻结结论的硬约束。核心模型连同模板叙事和 QA 门控结果存进新行的 `report_model_json`，付费任务通过 `ensureConclusion` 直接复用，不再重算。核心超时或失败时，免费结果如实标为「数据不足」（`engine: llm_fallback`，无分数），不再退回第二套数字。结果页评分卡改读 `conclusion`。黄金用例 GF-006 锁定：free.verdict == paid.verdict、free.score == paid.score、free.revenue == paid.revenue。
- **§1.2 完整度门槛接到判定上**。封面、摘要、总结打印的是 `score.verdict`，而它来自没有证据门控的原始映射；只有当行上已存结论时 `reconcile` 才会把结论的判定抄回去。现在 pipeline 在冻结结论后直接写 `score.verdict = conclusion.verdict`。门槛统一为报告自己印在方法页上的那一套：完整度 < 60 → 最高「有条件可做」；< 45 → 第四种判定 **「数据不足，不予判定」（INSUFFICIENT_DATA）**，只输出已核实事实与补数指引；竞品池质量（置信度里的竞品分项）< 0.4 → 同上（该报告实测 0.24）。此前 80/55 的两档与 60 的预检门槛三者不一致。第四种判定贯穿 `Verdict` 类型、zod、PDF 三语标签、模板措辞、免费层五档（映射到 need_more_data）；封面、第 2 页、第 15 页在不予判定时徽章下印一句说明。证据不足时连 NO_GO 也撤回——「不建议」仍是一个判断，而真话是「无法判断」。
- **§1.3 异常输入阻断**。新增 `lib/iq/engines/input-sanity.ts`：租金依次对照走廊中位数 ±60%（有租金比对时）、$/sqft 合理区间（有面积时）、成本档的月租下限（`defaults.yaml input_sanity.rent_floor_usd`，hcol $1,200）；面积与客单价各有合理区间。命中的租金 / 客单价**不进入财务模型**（按未提供计算），判定锁定「有条件可做」，`model.input_sanity[]` 记录字段、原因、对照基准。确认条（`InputSanityBar`）出现在免费结果页与 360° 页脚：净租金 / NNN 基础租 / 优惠期 / 填错了，答案经 `/api/funnel/report-inputs` 写入 `user_inputs.rent_confirmation`，下一次生成读到即放行；「填错了」则该数字作废。$400 那一单现在会被 hcol 下限拦下。
- **§1.4 PDF 缺字**。根因不是字重没嵌，是 `print.css` 的 `--font-latin` 字体栈里没有任何中文字体：Vercel 的 Chromium 只带 Open Sans，于是表头、「分钟」「未获取」「预检版」这些落在 Latin 样式单元格里的中文没有字体可回退，全部变方块（893 个）。栈末尾加上已嵌入的 `'Noto Sans SC'`，地图 SVG 的两处标签同样处理。新增字形门控 `lib/iq/render/glyph-check.ts`：渲染后用 pdf-parse 2.x 提取文本，统计 U+0000 / U+FFFD 并与页面可见中文字符数比对（≥ 97%），不通过先等字体稳定再渲染一次，再不通过则不交付（503，可重试，产品语言提示）。本地探针：中文版 0 个未映射字形、6737/6863 中文字符存活。第 7 页评论量柱状图改为按固定高度区域放行数（中文 8 家、拉丁版有回退表时 6 家），注释里的家数随数据生成，不再裁到第 6 家。顺手修掉 `menu-import.ts` 对 pdf-parse 1.x 调用形态的残留。
- **§1.5 专业版空转**。专业版此前只重写 `full_report_json`（旧网页正文），而客户阅读与打印的 360° 文档来自 `report_model_json`，从未被改写——9 分钟后逐字相同是必然的。现在专业版的可见增量是：把 enrich 阶段取回的深度研究 / 联网检索 / 竞品评论分析摘要作为补充证据注入各页叙事重写（数字不变，`meta.narrative_pass = 'llm-pro'`）；没有额外证据时直接记为 `no_change`。升级生命周期 `state.upgrade`（scheduled / running / ready / no_change / failed）由状态接口返回，自动升级的失败不再只写日志。360° 页新增 `UpgradeWatch`：只有真的改了才刷新，失败或无增量就如实说一句；旧正文的「稍后自动替换」改为同样的真话。13% 处停 5 分钟对应 enrich 阶段第一个检查点之前的调用失效，由既有的 5 分钟自愈重启处理，未改。

## v4 S1 · 租金上限：客户能拿去和房东谈的那一个数（2026-10-14）
- **为什么**：保本线（"你每月要做到 $41,287"）是一个结果；客户真正拿去谈判的是"我在这里最多能付多少租金"。所有输入早已在财务模型上，这只是报告一直没算出来的算术，不是新的数据源。
- **引擎** `lib/iq/engines/rent-ceiling.ts`（`computeRentCeiling`，纯函数）：锚点 `demand_lo` 取保守口径——悲观营收情景再按模型捕获需求封顶，绝不只按产能算。`safe`（建议上限）= demand_lo × 目标占用成本比（10%；烘焙/甜品/奶茶 8%，`defaults.yaml rent_ceiling.target_ratio`），与核查清单里租金条件引用的是同一个数；`critical`（临界点）= demand_lo × 边际贡献率 − 不含租金固定成本，超过即亏；`stress`（压力情景上限）= 客流下降 25% 后的建议上限。临界点低于建议上限时，说明铺位连目标租金都承受不起：`affordable = false`，页面直说并用保本线解释，而不是打印三个零。有要价（且通过合理性检查）时，页面给出每月差额、36 个月租期总额和三条等价谈判项：免租期每月 ≈ 要价 ÷ 12、$10,000 TI 补贴按 36 个月摊 ≈ $278 / 月、百分比租金封顶以保守需求为门槛。没有要价时，上限就是谈判目标，不编造任何数字。
- **模型**：`model.value_modules.rent_ceiling`（zod `rentCeilingSchema`）；S1 之前存储的模型在读取时回填（渲染加载器与叙述生成入口的 `backfillRentCeiling`），客户无需重新生成。
- **文档**：新增 **「租金上限」** 页，为 16 页中的第 2 页（封面 + 16 页）：三条上限按月租 / 年租 / 占用成本比列出、要价对比框、等价项清单、口径行；中/英/西模板叙述引用 `[src:value_modules.rent_ceiling.*]` 与 `[src:finance.breakeven_monthly]`。`print.css` 的分页选择器改为按页 id（`.page[data-page-id='page_rent']`），以后插页不再牵动各页版式规则。Millbrae 夹具三种语言均零溢出。
- **§3 价值块**：执行摘要新增"这份报告为你做了什么"：最近的直接竞争者、租金上限、第一条签约前条件或最大风险、报告价格——四行客户可以复述给合伙人的话。
- **免费版付费墙**新增第七条锁定项：租金上限。
- **黄金用例 GF-007**（`rent-ceiling.test.ts`）：凡有营收情景的报告必带三条上限；可承受的铺位 safe ≤ critical；stress ≤ safe；差额 × 租期月数等于租期总额；Millbrae 的 NO GO 用例报告 `affordable: false`，且 safe 与核查清单的租金条件相同。

## v4 §2.7 · 决策稳健性：红队审查页（2026-12-02）
- **为什么**：老板提供的参考方法论（麦肯锡 / BCG / Esri / Placer 式商圈分析）对一个结论提了三个报告此前没回答的问题：换一套评分权重结论还成立吗、什么证据会推翻它、压力之下会怎样。三者都是模型已有数字的算术，所以做成确定性引擎，而不是再加提示词。
- **引擎** `lib/iq/engines/decision-robustness.ts`（`computeDecisionRobustness`，纯函数；常数在 `defaults.yaml robustness`）：(1) **权重敏感性**——把已存的六个维度分按五套权重重新加总（报告默认、需求优先、财务优先、竞争优先、等权，每套合计 100），每个总分走同一套判定阈值与证据门槛；页面写明"5 套里有 N 套得出这个结论"及总分区间。(2) **临界值**——对月捕获需求、月租金、不含租金的固定成本三个变量，分别给出结论降一档和升一档的数值：每次只动一个变量，在现值 0–10 倍内扫描，只重算读取它的两个维度（需求覆盖、财务可行），以增量加在已存分数上，因此不扰动时与已存总分完全一致；每个变量带证据等级（已核实 / 用户填报 / 模型估算 / 推论 / 未知——租金用户填了是"用户填报"，没填是"未知"）。(3) **压力行**——基准情景下营收 −10 / −20 / −30%、食材 +3 个点、人工 +10%、租金 +10% 的月经营利润与是否保本；另给保本所需的每日最低订单数和六个月固定成本的现金储备。(4) 结论所依赖的六个数字的**证据等级**。数据完整度封顶结论时页面直说，不让任何权重"抬"上去。
- **模型**：`model.value_modules.robustness`（zod `robustnessSchema`）；流水线在结论冻结后计算；已存模型在读取时与租金上限一起回填（`backfillValueModules`）。
- **文档**：新增 **「决策稳健性」** 页，为 17 页中的第 14 页（封面 + 17 页），紧随风险登记之后：权重表、临界值表、压力表、两个韧性数字和证据等级行；中/英/西模板叙述引用 `[src:value_modules.robustness.*]`。执行摘要的价值块增加一行（权重稳定性 + 临界值）。摘要页重新排版以在三种语言下都不压到结尾段：保本图限高、支撑列标签与数值上下排布、英/西价值块文案缩短。Millbrae 夹具三种语言 17 页零重叠。
- **Millbrae 夹具**：五套权重下均为不建议（总分 35.0–44.8）；捕获需求要达到 $139,492 / 月（4.54 倍）才到有条件可做；租金在 0–10 倍内都改变不了结论；每一行压力情景都低于保本线；保本需每天 186 单，基准情景 160 单。
- **免费版付费墙**新增第八条锁定项"红队复核"；页数文案改为 17 页（含封面 18 页）。
- **黄金用例 GF-008**（`decision-robustness.test.ts`）：默认方案复现已存分数与结论；每套权重合计 100；临界值落在现值和档位的正确一侧；压力行单调且不高于基准行；人工抬到 GO 的铺位能说出需求和租金降档点；没填租金 → 等级"未知"且无租金行；回填幂等。
- **留待后续**：参考资料中的评论挖掘、Popular Times 客流和多地址排名属于 v4 S2 / S4，需要数据源；36 个月现金流模型属于 S3。

## 审计整改 · PHASE 01「停止发布系统无法辩护的数字」（2026-12-02）
专业级质量审计以报告 93963e5c（2406 19th Ave, San Francisco）为对象，指出数据完整度 55% 的一次运行仍打印了 $835,235 的捕获需求、两个不同的租金上限和 754% 的覆盖率。本次实现其路线图的 PHASE 01；下列每一项都是带测试的确定性规则，2406 19th Ave 成为永久回归用例（`qa/regression-19thave.test.ts`，夹具 `qa/fixtures/report_model_19thave.json` 即当时生成的生产模型）。
- **§3.1 唯一租金上限（财务指标注册表）。** `finance.max_rent_for_10pct_usd` 与 `value_modules.rent_ceiling.safe` 现为同一公式（`rentCeilingSafe`：保守情景按捕获需求封顶 × 原型目标占用比）；签约条件、风险登记与总结页都引用注册表数字。被审计报告第 3 页印 $21,275、第 12/16/18 页印 $83,524；现在全报告只有 $21,275，QA 门槛会拦下任何条件文本引用不同上限的模型。已存模型在读取时对齐（`backfillValueModules`），包括无租金条件与被计价的租金风险行。
- **§3.4 营收受门店产能约束。** 客户未填座位与面积时，按需求标定的情景翻台最多只能放大到 `基准 × 1.5`（`finance.capacity_cap_multiple`）；那次 51 座每天翻 8 次的运行现被封顶在 3.0 并标记 `capacity_bound`。情景表的"单数"列改为"堂食人次 + 外卖单"。基准情景经营利润率超过 25%（`operating_margin_review_max`，对照 NRA 2024 全服务餐厅税前利润中位 2.8%）触发复核提示，印在财务页。
- **§3.2 需求边界与竞品边界匹配。** 竞品池半径改为实际返回数据的来源覆盖范围（仅 Overture 底图加载时为 5 英里；只有 Yelp 返回时为 1.0 英里），`alignCaptureToCoverage` 把超出该半径的圈层从捕获需求中剔除，并在需求页列为"未计入"，绝不静默丢弃。被审计那次运行的 3 与 5 英里圈（$672,611 / 月）被剔除。圈层份额改为占捕获总额的份额，上班人群午市池单独成段，图表分段之和等于总额（修复 92% vs 80.5% 的口径不一致）。
- **§3.3 直线半径不再冒充车程。** 圈层为直线半径时，封面图注、地图图例、商圈表、需求图、口径行与模板叙述一律写"直线 3 英里半径（非实际车程）"。
- **§3.6 语言口径，不是族裔。** ACS 语言表的占比在全报告标为"中文家庭推算人口（估算）"，包括经过通俗化层的引擎备注；客群四类标为"模型权重"，口径说明重写。
- **§10 缺失即 N/A，不再给中性 50。** 输入缺失的维度 `scored: false`（分 0、权重 0），总分按 `score.scored_weight` 重新归一；竞品源未通过守卫时竞争维度 N/A，未填租金时财务维度 N/A。判定门槛读取已评估权重：低于 60 不判定（INSUFFICIENT_DATA），低于 80 不给 GO。评分页打印 N/A 行与已评估权重。
- **§10 发布门槛。** 预检版（或任何未判定的运行）不发布综合评分、需求覆盖率、租金上限、替代菜系排名与总结页的决定性数字；封面、摘要、租金、品类、稳健性与总结页带"未发布"面板，列出面向客户的原因与补齐项；需求页与财务页加"估算值 · 未经验证 · 不作为结论"标签；相应模板叙述不出现任何数字。INSUFFICIENT_DATA 徽章为灰蓝色，绝不是绿色。
- **§2.4 / §7 未知不是零。** POI 来源全部失败时，锚点数打印"未获取"，关店率打印"未获取"，不再是 0 与 0%。
- **§7 客户 PDF 不再出现调试文本。** 引擎备注在打印前降为产品语言（`customerFacing`）：无脚本路径、无 API 错误码、无来源编号。
- **§7 页码引用。** 所有"见第 N 页"在加载时经页序（`lib/iq/narrative/page-numbers.ts`）解析；S1/S2 插页曾让摘要把评分页引作第 11 页（实为第 12 页）。
- **§2.3 交通口径诚实。** 可达维度的说明改为"重轨（BART / Caltrain）步行可达：否；轻轨与公交未检查"；Muni GTFS 属 PHASE 02。
- **§7（免费页）与 §10（业态）。** 核心未判定时，免费页大标题改为确定性文案（"数据不足，暂不判定"），不再出现模型写的"有条件可做"；重新生成时会转发客户确认过的业态 id（那次运行把煲仔饭重新归为"中餐 · 其他"）。
- **本阶段未做（需要数据源）：** 铺位身份与经营历史（DataSF / MLS）、Muni 交通（GTFS）、真实等时圈、评论挖掘、本地销售税趋势、Huff 校准、36 个月现金流、候选铺位对比、30 页重分章。对应审计路线图 PHASE 02–05。

## 运行时配置优先级：密钥以部署环境为准，数据库只补缺（2026-12-04）
- **事故**：生产环境一直在用 9 月重新生成过的 Google 密钥。`iq_settings` 运行时配置表（`lib/server/runtime-config.ts`）在每次函数启动时把存储的 `GOOGLE_MAPS_API_KEY` 行覆盖到 `process.env` 上，压过了 Vercel 的变量——所以在控制台改了三次、重新部署三次都没用，而且控制台里看不出原因。最终靠查表定位，先改行值，再做本次修改。
- **规则**：白名单键分两类。*设置项*（`GOOGLE_PLACES_BILLED`、`IQ360_AUTO`、`IQ_ENGINE`、`IQ_STRUCTURED_OUTPUT`、`IQ_EMAIL_FROM`、`SUPPORT_WHATSAPP`、`SUPPORT_EMAIL`）仍由数据库覆盖部署环境，运维可免部署切换。*密钥*（`GOOGLE_MAPS_API_KEY`、`MAPBOX_TOKEN`、`CRON_SECRET`、`TAVILY_API_KEY`、`BRAVE_SEARCH_API_KEY`、`CENSUS_API_KEY`、`IQ_PRINT_TOKEN`、`RESEND_API_KEY`、`YELP_API_KEY`、`DATABASE_URL`）只要部署环境有非空值就以部署环境为准；表里的行只在部署缺少该键时作为兜底。被压住的行按名字记录日志（`[runtime-config] iq_settings rows ignored …`），便于删除或同步。
- `applyRuntimeRows` 为纯函数并有单元测试（`lib/server/runtime-config.test.ts`，已纳入 `npm run test:iq`）。

## 审计整改 · PHASE 02「铺位有身份，门口有轻轨」（2026-12-07）
审计路线图第二阶段补上 PHASE 01 文档里标为「需要数据源」的两项：这个地址登记的是谁，以及可达性评分一直忽略的本地公交与轻轨。两者都是确定性数据源，带夹具与测试；2406 19th Ave 仍是回归用例（`qa/regression-19thave.test.ts`，由待办改为真实断言）。
- **§2.3 Muni 轻轨与公交（D9 扩展）。** SFMTA 的 GTFS 压缩包无法访问，于是站点 ↔ 线路关系改用 DataSF 上 SFMTA 自己的导出数据：《Muni Stops》（站点）× 《Muni Simple Routes》（线路），均为 ODC-PDDL 许可。`scripts/refresh-muni-stops.ts` 按几何关系推导（站点距线路 ≤ 25 m，且同一条街上 80–600 m 外另一站点也在线路上，才算该线路经停——仅在路口横穿的线路不会被归到该站），写出 `lib/iq/params/muni_stops.json`（2,997 站、62 条线，数据截至 2026-04-08；KBUS 一类替代班车不计）。`lib/iq/data/transit.ts` 新增 `local_transit`：步行 800 m 内每条有站的线路及其最近站点与距离，分为轻轨 / 有轨电车 / 缆车 / 快线 / 快速 / 普通公交。站点库之外（旧金山以外任何地址）结果标 `coverage: 'outside'`，报告写「未检查」，绝不写「无公交」。可达维度的轨道档位（`scoreRailAccess`）改为：门口重轨 100 · 步行可达轻轨 80 · 快线/快速公交或 1.5 km 内重轨 60 · ≥ 2 条普通公交 40 · 其余 20；驱动因素一行写明线路与距离，`plain.ts` 对每种写法都有英西译法。2406 19th Ave：L Taraval 25 m、28R 40 m、28 / 91 / 48 / 66 / 57，K / M 在 West Portal 779 m——档位从 20 升到 80（旧版把该址评成了没有任何交通）。商圈地图页新增「门口交通」一行；轻轨站带坐标，地图图例改为「轨道 / 轻轨站」。
- **§2.1 铺位身份（新数据源 D14）。** `lib/iq/data/sf-business-registry.ts` 以匹配地址的街道行加站点 25 m 圆查询 DataSF《Registered Business Locations》：该地址每一个登记商号及其业主、起止日期、执照描述（含餐厅面积档）与自报 NAICS 代码。`summarizeSiteIdentity` 为纯函数并有夹具测试；模型新增 `site_identity`（历次租户、在册名称、最近一次登记及其距今天数、历史餐厅、面积档、十年换手数）。封面信息表增加「铺位历史」一行（每个商号一条，在册优先、新者在前，并附执照面积档）；若该地址存在一年内的新登记，风险登记册增加一条不计金额的风险——铺位可能已被承租。旧金山以外该数据源列为不适用，`site_identity` 保持 null——空白从不当作结论。它不占置信度权重（提供事实，不参与评分）。2406 19th Ave：S & E Cafe 自 2012 年在册（两任业主），执照为 1,000–2,000 平方英尺餐厅，且 **Kan Woo Shun LLC 于 2026-10-31 在该地址新登记了一家全服务餐厅（NAICS 722511）**，距报告 37 天。
- **域名**：`data.sf.gov`（DataSF 从 data.sfgov.org 重定向至此）只在旧金山地址运行时需要；Muni 站点表已提交进仓库，不需联网。
- **测试**：Muni 表结构与分类、19th Ave 排序、Millbrae 在覆盖范围外、D9 失败契约；D14 地址键、汇总、不适用时不发请求、缓存命中、HTTP 失败；回归用例在中 / 英 / 西三语渲染封面历史行与门口交通行，英文驱动因素不夹中文。全套 416 / 416。
- **路线图仍未完成**：直线半径运行的真实等时圈、评论挖掘、销售税趋势、Huff 校准、36 个月现金流模型、候选址对标、30 页重新分章（PHASE 03–05）。

## 预检版打印排版整治（2026-12-08）
- **原因**：重新生成的 2406 19th Ave 中文预检版 PDF 有四页正文压到页尾（执行摘要、决策稳健性、签约前核查、方法与数据源），英文 / 西班牙文版有九页。PHASE 01 加入的「暂不发布」面板，加上 PHASE 02 的门口交通行、铺位历史行和 D14 来源行，把本就排满的页面挤出了页框。
- **工具**（不需要启动 Next 服务）：`scripts/print-layout-render.ts` 把夹具模型渲染成带 `print.css` 与自托管字体的独立 HTML；`scripts/print-layout-measure.mjs` 逐页逐语言测量正文距页尾的余量，并按生产参数输出 PDF；`scripts/pdf-text-overlap.py` 检出 PDF 中文字框相交的行（对生产 PDF 同样可跑）。夹具 `qa/fixtures/report_model_19thave_phase02.json` 是审计模型注入 PHASE 02 字段后的版本。
- **改动**：暂不发布的版本在摘要页不画保本线图、每栏只列两项；稳健性页在每格都是「受完整度封顶」时不印临界值表；签约前核查把无金额风险放到租约文件一栏之下，超过三条时省去「为何算不出金额」从句，90 天计划改为两栏列表而非画出的时间轴；方法页去掉逐行相同的抓取日期（统一写在数据说明行），免责声明不再重复预检原因；结论页只列前四项缺失输入并给出计数；封面示意图高度限制为静态缩略图高度；集聚曲线保留宽度但限制高度；西班牙文在最密的几页再缩一档。合并重复的预检原因（完整性守卫复述来源失败）；「评分类指标标」、座位/面积缺失说明、业态未确认降级项与新商户登记风险在英西版本都有译文，不再夹带中文；带租金上限的签约条件重新可译为西班牙文。
- **结果**：中文 18 页文字零重叠；英文、西班牙文仅剩摘要页与结论页上一个换行的关键数字小标签。

## 数据底座：报告背后的批量加载，放到能跑的地方（2026-12-10）
- **原因**：2406 19th Ave 报告停在预检版（完整度 54 / 60），是因为三项批量加载从未在生产跑过：Overture 餐饮门店底图（D5，权重最大，单独补上即可过 60）、LODES 就业点（D3）、Mapbox 等时圈（D4，缺 token）。业主提供的参考方法论（OwlSight Location Intelligence 主提示 §3「官方优先、批量下载、缓存的开放数据，定期刷新」）正是代码已有的设计，缺的只是一个能跑它的地方。
- **发现**：LODES 的 Vercel 周任务从未写入一行——`CRON_SECRET` 只存在于 `iq_settings` 表，Vercel 因而不附带 Authorization 头，ops 路由返回 401；Overture 加载器需要 DuckDB，在 Vercel 上跑不了，且 places 的 schema 已漂移（2026-11-18.0 版 `categories` 改为 `taxonomy` 结构体）。
- **改动**：`scripts/load_overture.py` 适配新的 taxonomy 结构，支持预下载的 DuckDB 扩展（`DUCKDB_EXTENSION_DIR`）与出站代理 / CA（`HTTPS_PROXY`、`SSL_CERT_FILE`），并固定匿名 S3 凭据，避免环境里无关的 `AWS_*` 变量干扰公共桶读取。本地验证：湾区 43,525 行，4.6 秒（餐厅、咖啡、烘焙、超市、银行、学校；营业 34,144 / 已关 2,360 / 未知 7,021）。LODES 加载器同样验证通过（旧金山县：扫描 201,108 个 block，保留 5,013 行，4 秒）。新增 `.github/workflows/data-refresh.yml`，用 GitHub 运行器按需与每月执行两项加载，密钥取自仓库 secrets `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`；缺少时报错停止、不写入。
- **导入通道**（`POST /api/iq/ops?task=poi_import`，与其他 ops 任务同一密钥，请求体 `{rows}` 最多 2,000 行，`lib/iq/ops/poi-import.ts`）：加载器输出的 JSON 可以从任何能跑 DuckDB 但没有数据库密钥的机器推送；zod 校验，每 500 行一批 upsert，`first_seen` 与 `sub_cuisine*` 分类列永不覆盖。已有测试。
- **2026-12-10 已在生产完成**：五县 LODES 2022（38,813 个 block）经 ops 路由加载；湾区 Overture 底图（43,525 个地点，2026-11-18.0 版）经导入通道加载。
- **第三阶段分类器**（ops 任务 `classify_poi`，`lib/iq/ops/classify-poi.ts`）：表加载后 D5 仍为「部分」，因为没有任何一行带子菜系标签——逐份报告的管线只在内存里分类候选门店，结果随手丢弃。该任务用同一套确定性分类器（类目映射 → 名称关键词 → 中餐类目兜底）扫描某都会区所有未检查的行，把 `sub_cuisine` / 置信度 / 方法写回表，规则放不下的行标为 `none` 以便重跑时跳过；按预算运行、可续跑。刷新工作流在每次 Overture 加载后调用它。已有测试。
- **运维步骤**：添加这两个仓库 secrets，让每月的「Data refresh」保持数据最新；在 Vercel 设置 `MAPBOX_TOKEN` 与 `CRON_SECRET`，等时圈与既有定时任务才能工作。

## 评审整改 · P0「统一数据口径、站得住的人工成本、带区间的估算」（2026-12-10）
业主对 2406 19th Ave 完整版的产品评审（62 / 100：「现在值 $29–59，数字可信后才值 $199」）列出三项 P0 缺陷，均已用确定性规则修复并有测试。
- **跨页数据矛盾。** 每一处都来自存储的 LLM 叙述把正确的数字绑到了错误的半径（「0.5 英里内已有 29 家」——29 是 5 英里竞品池；「步行 10 分钟内 447 家」——步行圈只有 21 家），或来自确定性面板用了读者看不到的分母。新增 `lib/iq/narrative/binding-guard.ts`：读出句子里断言的每一对（半径，门店数），中英西三语、两种语序，对照模型在该半径下实际持有的数字（步行圈 → `walk10_l1_l2_count`；主商圈 → 新增的 `counts.primary_ring`；竞品池半径 → 直接 / 同品类 / 合计 / L3 / 锚点）。生成时运行（不通过的页面与数字守卫失败同样处理，回退模板），渲染时对已存叙述再跑一次。密度行现在印出分子（「直线 3 英里内中餐 269 家 ÷ 383,941 人」，每万人 7.0 可以复核）；都会区同菜系门店数是规则标注底图的下限，不会低于实际找到的直接竞品（此前 29 家旁边印了 0）；有直接竞品时「无专营店」改为「已找到 29 家直接竞品；另有 14 家同品类门店兼售」。
- **人工成本。** 原来是业态原型的满员人手，与门店无关（12 FTE → 每月 $53,893，51 座、每天 48 单的餐厅，占不含租金固定成本 86%，判定全系于此）。`lib/iq/conclusion/cost-scale.ts` 的 `staffingFor` 现按「开门最低班次（后厨＋前厅 × 营业小时 × 天数）」与「预计客量按业态每工时单数所需工时」取大值，加店长，封顶于业态满员；各业态基准在 `defaults.yaml cost_scale.staffing`。两套财务引擎（360° 的 `finance.ts` 与网页版 `iq-finance-model.ts`）调用同一个函数、同样输入，跨引擎一致性测试照常通过。模型带 `finance.labor_detail`（岗位、FTE、工时、时薪、负担、依据），财务页在成本表下印出，并注明店长一项是业主自营可省的部分。2406 19th Ave：$53,893 → $30,970（6.9 FTE），不含租金保本线 $110,848 → $70,276。
- **没有证据的精确。** 捕获需求带区间：同一 Huff 模型以距离衰减指数 ±0.5（证据最弱的参数）重跑，按同一覆盖范围对齐——`demand.captured_range_monthly_usd` 与 `captured_range_method`，印在需求页与其模板叙述里。原来只说「$31,540」，现在说「$31,540，区间 $X–$Y」。
- **售价一行。** 「本报告售价 $19」印的是代码默认值；现在只在部署声明了价格时才印。
- 全套测试 423 / 423（绑定守卫、人工配置、跨引擎财务、回归用例）。

## 业态分类：日式饭团 / 便当（2026-12-10）
- **原因**：1115 Clement St 测试（「日式饭团」）被归为泛日料：报告把一家饭团柜台和 563 家日本餐厅对标，客单价 $28、10 名人手，捕获需求 $27.4 万/月。自由文本分类器按最长关键词优先，「日式」与「饭团」同长打平。
- **改动**：新增业态 `onigiri`（类目 asian_other、大众客群、日常型、客单 $12、外带 80%、早市/午市时段、4 FTE、成本原型 `coffee_bakery`、独立检索画像：onigiri / 饭团 / musubi / rice ball / bento；替代：寿司、poke、便当、日式熟食、紫菜包饭），关键词长度足以压过「日式」/「Japanese」（日式饭团、饭团专门店、日式便当、Onigiri、Musubi、Japanese Rice Ball 等）。财务原型新增 `onigiri` 行（食材 30%、包材 5%、每百平方英尺 1.5 座、默认 800 平方英尺、翻台 8）。分类表测试更新为 37 个业态。
- **Clement St 结果**：直接竞品 15 家 + 同品类 111 家，客单 $12，4 FTE（$17,964），不含租金保本线 $42,054，捕获需求 $48,495（区间 $44,400–$52,506），有条件可做 67.9 分。已知限制：第一层文本检索命中「onigiri」时，会把只是提到饭团的泛日料店也提升为直接竞品；中餐业态用的「评论证据 → 兼售」拆分尚未应用到小众非中餐业态。
- **竞品页**：对标带以自身背景加分隔线绘制，品牌锚点说明限两行，长说明不再透进对标带标题。

## 直接竞品：定义了另一个业态的门店类型不够格（2026-12-15）
- **原因**：1115 Clement St 日式饭团报告里，直接竞品混入了 Moku Yakitori-Ya、Jin Pot Shabu House、Kabuto 等日料店。`onigiri` 用 `japanese_restaurant` 类型检索，而任何带有该业态匹配类型的第一层检索命中都会被提升为直接竞品——但 `japanese_restaurant` 是定义 `japanese`（日料）业态的映射，与饭团无关。
- **规则**（`lib/iq/data/search-profile.ts`）：属于另一个业态映射的门店类型，不再作为本业态的第一层匹配类型（仍用于检索）。第一层需要店名带本业态关键词（onigiri / musubi / 饭团 / bento 等）或已被分类为本业态。业态自己的映射类型始终保留。37 个业态里只有 `onigiri` 借用了别人的类型，其他业态不受影响。
- **测试**：`competitor.test.ts`——饭团画像保留 `japanese_restaurant` 作为检索类型但不作匹配类型；六个 `japanese_restaurant` 命中中只有 Bento Peak、Onigiri Kororin、Musubi Kai 被提升。全套 424 / 424。

## 强制重新生成不再在 300 秒上限处整轮丢失（2026-12-15）
- **事故**：重新生成 1115 Clement St 日式饭团报告时接口返回 202，但什么都没保存；Vercel 在 300 秒处终止了函数。已存的耗时说明了原因：Clement St 的确定性核心只要 46–48 秒，而 2406 19th Ave 的一次完整强制生成用了 285 秒，几乎全花在 17 页由模型撰写的叙述上。强制路径在同一次调用里先跑核心再跑叙述，最后才保存。
- **改动**（`app/api/iq/report360/[id]/route.ts`）：强制重新生成改为与付费流程同样的顺序——先用模板文字跑完核心并立即保存；只有本次调用还剩至少 150 秒时才开始叙述阶段，否则留给之后一次非强制 POST（状态接口新增 `narrative_pass` 字段）。叙述阶段（`generateNarratives`）接受 `deadlineAt`：来不及在截止前完成的页面直接用模板文字，阶段按时返回并保存，存储的标记保持 `template`，下一次 POST 会补完。两条路由路径都设在上限前 25 秒截止。
- **测试**：`generate.test.ts`——截止时间已过则不调用模型、全部页面用模板；截止时间很远则不受影响。全套 425 / 425。
