'use strict';

/* ============ state ============ */
let DATA = null;
let cards = [];            // sorted by sortOrder
let chapters = [];         // [{name, cards:[...]}]
let formulas = [];         // sorted by sortOrder
let fChapters = [];        // [{name, items:[...]}]
const SUBJECT_KEY = 'zhaozhao.subject.v1';
function loadSubject() {
  try { return localStorage.getItem(SUBJECT_KEY) === 'english' ? 'english' : 'math'; }
  catch (e) { return 'math'; }
}
const state = {
  subject: loadSubject(),  // 'math' | 'english' (V4.0, persisted)
  mode: 'cards',           // math: 'cards' | 'formulas' | 'practice'
  eMode: 'methods',        // english: 'methods'|'grammar'|'writing'|'practice'
  enSel: {                 // english per-board selection (mirrors cards/formulas)
    methods: { group: null, item: null, phoneGroup: '全部', open: new Set(), shown: null },
    grammar: { group: null, item: null, phoneGroup: '全部', open: new Set(), shown: null },
    writing: { group: null, item: null, phoneGroup: '全部', open: new Set(), shown: null },
  },
  enPager: {},             // english method sortOrder -> example index
  query: '',
  chapter: '全部',
  open: new Set(),         // sortOrder ids
  selecting: false,
  selected: new Set(),     // sortOrder ids
  pager: {},               // sortOrder -> example index
  pagerDir: null,          // pending example-slide animation {id, dir}
  shownDetail: null,       // sortOrder currently shown in detail view (for enter animation)
  chipsOpen: false,
  inPrint: false,
  printKind: 'cards',    // print view: 'cards' 册子 | 'wrong' 错题本
  wrongPrintAns: false,  // 错题导出是否带答案/解析
  detailChapter: null,     // tablet detail view: current chapter name
  detailCard: null,        // tablet detail view: selected card sortOrder
  fChapter: null,          // formula mode (tablet): current chapter name
  fItem: null,             // formula mode (tablet): selected entry sortOrder
  shownFDetail: null,      // formula sortOrder currently shown (enter animation)
  fPhoneChapter: '全部',   // formula mode (phone list): chapter filter
  fOpen: new Set(),        // formula mode (phone list): expanded entry sortOrders
  chPickerOpen: false,     // sidebar chapter picker expanded
  mPickerOpen: false,      // phone chapter picker expanded
  phoneDetail: null,       // phone layout A: {kind,id,board} detail page, null=list
  phoneListScroll: 0,
};

const $ = (s, r) => (r || document).querySelector(s);

/* static web edition version (V1.0 first release, V1.1 master-detail layout,
   V1.2 step badges + motion polish, V1.3 on-demand bottom bar + version display,
   V1.4 fixed-height example pager: box sized by the tallest example of the card,
   V1.8 example bodies split into intro / step / self-check blocks at render
   time, and sidebar scrolling no longer chains into the detail pane,
   V1.9 hint sentences （套路：/记住：/…有讲究：…) inside example bodies are
   lifted into warm gold callout blocks at render time,
   V2.0 new 公式定理 section (plan B): top mode switch 题型卡 | 公式定理,
   formula mode reuses the master-detail shell — chapter tabs + numbered
   entry list on the left, one entry (body / 成立条件 / 备注） on the right,
   V2.1 formula section layout: the chapter switcher collapses to a single
   row (current chapter + chevron) in both modes and on both layouts, and
   formula bodies are laid out one formula / statement per line (blocks
   split on \n in the data; ' || ' inside a line renders as two cells)
   instead of one running paragraph,
   V2.2 fixes: collapsed chapter picker no longer leaves a stray white bar
   under it; example pager restored for cards whose examples arrived merged
   into one body （例题一（…）：…例题二（…）：… is split back into pages at
   render time); 泰勒公式与常用麦克劳林展开 merged into one formula entry,
   V2.3 收藏 + 置顶 (both modes): star / pin toggles in the detail header
   (phone: top of the expanded card), small markers in list rows, a
   「★ 我的收藏」 entry atop the chapter picker listing the current
   board's favorites across chapters, pinned entries float to the top of
   their list; marks persist in localStorage only,
   V2.4 AI 出题： a third mode 「练一练」 (random draw / by chapter / by
   card type, 基础/中档， problem first, stepped solution on reveal,
   会了/没会 recorded in local stats) plus an 「AI 出一道同类题」 button
   at the foot of every card detail; calls the user's own DeepSeek / GLM
   key (typed into the in-app settings, kept in localStorage only,
   never in code or data.json) straight from the browser),
   V2.5 practice scope pickers （按章节 / 按题型） are custom dark
   dropdowns in the chapter-picker style instead of native <select>
   (whose expanded list is a white sheet that clashes with the theme);
   the three mode-switch labels stay on one line (nowrap + tighter
   padding/font so 公式定理 no longer wraps in the sidebar); and the
   practice sidebar (previously empty) holds 统计 + 错题本： grading
   没会 saves the problem (cap 100, localStorage) for later review,
   with per-chapter practice stats alongside the totals,
   V2.6 motion lightened across the board (junhao: switching felt too
   heavy): every transition/animation <=200ms ease-out, no overshoot
   or scale pop, slide/fade offsets shrunk — light and quick, kept,
   V2.7 练一练真题模式： scope gains a fourth segment 真题 with the
   2021–2026 数学二 papers (22 questions each: stem + options +
   reference answer + chapter tag, lazy-loaded from exams.json so the
   daily data.json regeneration never touches it); whole-paper order
   or random draw, answer shown on reveal, and the 解析 is generated
   on the spot by the user's own AI key in 固定套路 step format and
   cached in localStorage per year+number (no third-party 解析 text
   is shipped); grading feeds the same stats / 错题本. Same release:
   the tablet sidebar folds away via an edge toggle (state kept in
   localStorage, shared across all three boards; phones unaffected),
   V2.8 AI 解析公式定界符归一化：DeepSeek 偶尔用 \[...\] / \(...\)
   定界公式（原始 LaTeX 直接显示），渲染入口统一转成 $$...$$ /
   $...$ 再走 KaTeX——既有 $ 内容与真题题干里的 \\( 换行不误伤，
   旧错题本 / 真题解析缓存自动恢复正常显示；出题与解析提示词同时
   明令禁止这两种定界符,
   V2.9 练一练扩功能第一批（刷题体验）：真题自动判分（选择点选提交、
   填空输入比对带等价写法容错归一化、比对不上自判兜底，解答题
   保持自评）；做题计时（题目区 mm:ss，统计记平均用时）；分级
   提示（AI 三级、逐条展开、不泄露答案，真题提示按年份+题号缓存）；
   错题重练（遮答案重答、做对移出/做错保留更新日期、超 3 天标
   「该复习了」）；收藏题目（题目区星标，左栏收藏题列表与错题本
   并列）。统计/错题/收藏同存 localStorage，旧存档兼容，
   V3.0 练一练扩功能第二批：整卷模拟考（3 小时倒计时、答题卡、
   存疑标记、交卷后解答题滑杆自评、成绩单 + 历史成绩趋势、错题
   自动入本）、真题按题型（pattern 标签）/按章节跨年份专练、错题本
   导出打印（A4 打印页，可选带答案，下载打印文件 / 直接打印）；
   真题数据扩到 2011–2026，pattern 缺失的旧数据降级为「其他」,
   V3.1 练一练扩功能第三批（智能分析）：薄弱点分析（按章节/题型
   正确率排行，练满 3 题才纳入）+ 智能组卷（一键 10 题真题按
   薄弱章节/题型加权抽题不重复，逐题判分计时入错题本，做完小结；
   数据不足时按题型卡所在章出题）；AI 出题难度自适应（默认开，
   连对 3 题升中档、连错 2 题降基础，手动选难度优先到下一次判分，
   真题不受影响）；进度图表（近 14 天练习量柱 + 正确率线、九章
   +线代掌握度横条，纯 SVG/CSS 手绘）；每日目标（默认 5 题，
   设置里可改 3/5/10，顶部进度 + 连续达标天数，今日推荐按进度
   章节与薄弱点混合抽真题，全部自动记录）。统计结构扩展
   byType/daily/goal/adaptive 并兼容旧存档（新维度从现在起记）,
   V3.2 智能组卷按钮只在真题模式显示（原先随机/按章节/按题型
   的 AI 出题模式下也挂着，点击跳真题组卷，被指多余）,
   V3.3 模拟考自动存档：进行中/自评中的整卷每 0.5 秒存 localStorage，
   刷新或平板重启后自动恢复（倒计时按真实时间继续走，超时自动交卷）,
   V3.4 错题本/收藏题列表预览不再漏原始 LaTeX：题干预览把公式展平
   成可读文本（√、上下标、希腊字母、(a)/(b) 分式），平板左栏与
   手机折叠区块同修；全站审计其余预览处（成绩单/组卷小结/薄弱点/
   搜索）只显示章节题型名，无泄漏，
   V3.5 日期统一本地时区：错题本/收藏题/错题打印/模拟考历史的日期
   原用 UTC（toISOString），凌晨 0–8 点会记成前一天、「该复习了」
   也会早一天触发，全部改用与每日目标相同的 todayKey() 本地日期
   （旧存档日期字符串不变、照常显示）；题型卡搜索纳入固定套路
   正文与前提条件，按方法关键词也能搜到卡，
   V3.6 练一练控制区切换动画收敛到按钮本身：.practice 容器原带
   fadeUp 入场动画，而每次点切换按钮（范围/真题方式/难度/自适应）
   都会重建该节点，整张卡片跟着重播动画、看着别扭。去掉容器动画，
   卡片切换时保持静止；新选中的按钮带一次性 just-on/just-off 类做
   背景与文字色的轻过渡（重渲染下普通 transition 不会触发），
   下拉展开与题目区动画不变,
   V4.0 英语模式：左栏顶部「数学 | 英语」模式切换（记 localStorage，
   默认数学）；英语镜像数学三段——解题方法（方法卡，结构同题型卡）|
   语法公式（条目同公式手册）| 写作套路（模板条目），左栏列表+右栏
   详情、分组折叠、搜索、收藏置顶（与数学分开记）、左栏折叠全部
   复用；英语数据独立 english.json 懒加载，不进 data.json,
   V4.1 每日自检小修：题型总述正文不再重复「题型总述：」前缀（渲染层
   剥离，卡片数据不动）；例题翻页箭头提亮；章节掌握度章名不再截断；
   搜索时统计行显示匹配数；搜索占位符去掉会被裁切的省略号；首屏加
   加载提示；收藏星标去掉缩放动画（守 ≤200ms 无缩放规范）,
   V4.2 英语内容排版落实分块标识（junhao 批评语法条目正文平铺如长
   文章）：渲染层逐行分类——小节头成加粗标题（红竖条）、「结构：/
   例：/标志词：」等行首标签加粗上色、块与块浅底分组分隔；写作
   模板句加粗、中文注退灰、留空 ___ 高亮；方法卡例题的段落/题目/
   选项/答案行首标签突出、选项带字母徽章，易错点编号分行。数学侧
   渲染不动，english.json 内容文字不改，
   V4.3 英语内容按名师公开技巧整理优化（刘晓燕/唐迟/田静/宋逸轩/
   潘赟等，条数结构不变）：阅读串题干与六病排除、完形词性与情绪
   方向、长难句去插入先主句、语法加判断法、写作每段总分总与
   万能原因、句型组装,
   V4.4 平板分栏顶部对齐（junhao：左右高度不一致）：两栏同为
   24px 顶距 + 40px 标题/信息行 + 12px 间隔，卡片上边缘与
   数学|英语切换器上边缘同在 76px，练一练控制卡与三段切换
   上边缘对齐；只动 ≥768px 顶部 CSS，手机单列不受影响,
   V4.5 练一练题目区填满 + 手写草稿区（junhao 方案 C）：平板题目卡
   拉伸占满控制区下方剩余高度，题干在上、操作按钮贴底，中间是
   canvas 草稿区（手指/触控笔 Pointer Events、笔压线宽、防误触、
   清空/撤销）；笔迹按题目 timerKey 保存，整页重渲染（提示/看解析/
   判分）重绘不丢、换题自动清空、看解析保留对照；手机草稿区
   40vh 自然高度，同类题区只加草稿不拉伸，模拟考不动,
   V4.6 每日自检（2026-12-14）：实点走查数学三段+英语三段全通过、
   无原始 LaTeX 泄漏；练一练「自适应」开关开启色由红改绿，与难度
   选中红区分、不再像双选；英语每日优化 3 条（主谓一致三原则+判断
   三步、道歉信审题与任务三点、小标题转折后是重点），条数结构不变,
   V4.7 草稿区放大 + 可折叠（junhao 平板实测：太小、有时用不上）：
   平板练一练放宽到 1020px、题目卡内边距收窄、草稿贴近卡片边缘
   并 flex 吃满剩余高度，手机 45dvh、同类题加高；点头部整行折叠/
   展开（只剩细栏、撤销清空隐藏），折叠状态记 localStorage，
   笔迹跨折叠与旋转保留重绘,
   V4.8 每日自检（2026-12-15）：实点走查数学三段+英语三段全通过、
   无原始 LaTeX 泄漏、草稿折叠与判分反馈正常；英语每日优化 3 条
   （词义猜测补 refer to 指代往前找+词缀兜底、被动语态判断三步+
   进行时被动+need doing、邀请信审题分对象+任务三点打勾），
   条数结构不变 15/30/12,
   V4.9 每日自检（2026-12-16）：修搜索跨组不一致——详情模式在当前
   章/组搜不到但别组有匹配时自动跳到首个匹配所在组（数学题型卡/
   公式/英语三板块同修，收藏夹内搜索不跳出），手机列表搜索跨组
   显示全部匹配；英语每日优化 3 条（完形逻辑词先判方向+otherwise
   例题、定语从句判断三步+that 禁用情形+整句指代、建议信审题分
   对象+任务三点打勾），条数结构不变 15/30/12,
   V5.0 草稿区修折叠 + 增强（junhao 平板截图：同类题草稿折叠后
   仍留大片空白、功能太少）：折叠行改 minmax(0,0fr) 并在折叠态
   把 canvas 高度归零，固定高 canvas（同类题 380px/手机 45dvh）
   不再撑住折叠行，所有草稿区同修；头部加可选笔色（白/黄/红/
   蓝/绿小色点，选择记 localStorage，笔迹带色、旧笔迹不变色）；
   撤销旁加恢复（redo），无可撤销/恢复时置灰，画新笔清恢复栈,
   V5.1 每日自检（2026-12-17）：真题填空判分容错补齐键盘符号——
   手打 √2 / π/4 / ≤ / × 等与答案里的 \sqrt / \pi 归一化对齐，
   数值比对支持 sqrt(...)（√2 与 2/√2 这类等价值也能判对），
   并修 numericValue 里 e 的占位符未还原（2e 参与数值比对时恒失败）；
   英语每日优化 3 条（主旨题中心句位置+同义改写验证、虚拟语气
   判断三步+含蓄条件、图表作文先审题挑数据+保分策略），条数不变,
   V5.2 英语语法公式扩充高频条目（junhao 2026-12-18 凌晨：优化的
   同时保证高频语法覆盖）：grammar 30→42，新增介词高频搭配/动词
   短语/构词法/限定词/倍数增减/as 多重用法/句子主干/插入语同位语/
   宾语补足语/系动词感官动词/do 强调代替/介词+doing，归入现有五组
   组内顺延 sortOrder 连续，methods 15、writing 12 不变,
   V5.3 每日自检（2026-12-18）：数据/线上/渲染走查无 bug；英语
   每日优化 3 条高频（细节题 NOT 反选+程度偷换+例题三、非谓语
   总表固定搭配组加标签+mean/need doing、申请/推荐信审题打勾
   +认识时长），条数 15/42/12 不变,
   V5.4 每日自检（2026-12-19）：数据/线上/渲染走查无 bug；英语
   每日优化 3 条高频（推断题转折后方向+评价词定态度+例题三、
   连接词正文补转折/因果/递进等分组标题+although 与 but 不
   同现、图表开头补对比句+饼图折线图用词区分），条数不变,
   V5.5 修滚动穿透复发（junhao 平板实测：英语解题方法左滑右也滑）：
   根因是右栏走文档滚动、左栏仅内容溢出时才是滚动容器，英语左栏
   条目少不满屏时滑动穿透到文档带动右栏（数学章卡多溢出故不显）；
   平板分栏改 #app 定高 100dvh、左右栏各自 overflow-y:auto +
   overscroll-behavior:contain，六板块共用容器一并隔离，手机单列
   与打印页文档滚动不受影响,
   V5.6 英语模式加「练一练」（junhao 选方案 C：内置题库 + AI 出题）：
   英语四段切换；english.json 新增 practice 题库（语法选择 40 题紧扣
   42 条高频语法 + 完形短篇 3 篇×5 空，自编）；AI 出题复用 DeepSeek
   设置（完形/语法选择/阅读小篇/翻译，基础/中档）；点选判分+解析、
   翻译自评、计时；统计与错题本独立存 zhaozhao.enPractice.v1，
   左栏统计+错题本、手机折叠错题本，无草稿区,
   V5.7 左栏板块切换器重排（junhao 平板截图：英语四段挤成一团）：
   左栏英语四段改两行两列等宽（每格约 108px），数学三段一行
   加宽间距；上下切换器统一 gap/内边距/圆角，选中态加粗；
   手机四段一行本就宽裕不变。纯样式，功能内容不动,
   V5.8 英语切换器改方案 A（junhao 选定，V5.7 两行两列仍嫌丑）：
   标签缩短为方法/语法/写作/练一练，一行四段等宽，撤销 2×2
   grid，保留 V5.7 间距/圆角/选中加粗；板块内全称标题不变，
   数学三段不变，手机同理一行四段短标签，
   V5.9 修切换后旧题残留（junhao 平板截图：英语练一练切了来源/
   范围，下方还是上一道旧题）：切换来源/范围/难度立即换对应题
   ——题库当场抽、AI 自动生成（无 key 只清成占位不弹设置），
   生成代次令牌防慢响应覆盖新选择；数学练一练同类切换（范围/
   难度/章节题型选择器）一并修，真题方式/选择器本就清题占位,
   V6.0 英语练一练补齐（镜像数学侧，数据仍隔离存 enPractice）：
   分级提示三级（有 key 走 AI、无 key 题库题拆解析且抹掉正确
   选项防漏答案）；收藏题目（星标+左栏/手机折叠收藏题，上限
   100）；错题重练（遮答案重答、做对移出/做错更新日期、超
   3 天标「该复习了」）；按语法点专练（42 点下拉带题库题数，
   题库优先抽、抽完或无题时 AI 按该点出题）,
   V6.1 英语统计激励（镜像数学 V3.1，数据仍隔离存 enPractice）：
   薄弱点（题型/语法点各最低 3、练满 3 题才排行）；每日目标
   （默认 5 可改 3/5/10、连续达标、做今日推荐按剩余量与薄弱点
   抽题、题库优先 AI 补、本地日期跨天重置）；进度图表（近 14 天
   量柱+正确率线、题型掌握度横条，每日记录自本批起记不回填）；
   难度自适应（默认开、连对 3 升中档连错 2 降基础、手动优先到
   下次判分，题库/AI/专练都生效）,
   V6.2 英语内容扩展（第三批）：方法卡 AI 同类题（15 张按卡出
   阅读/完形/新题型/翻译一题、每卡状态独立、计入英语统计）；
   写作练（练一练 AI 范围加「写作」：AI 出小作文题→写作→
   AI 按 15 分制批改，计 1 题）；翻译每日一句（内置 30 句
   按日期轮换、离线不用 key、自评计入统计）,
   V6.3 草稿区按正常绘图软件全面升级（junhao 触控笔到货，工具栏
   方案 A 顶部一行）：橡皮整笔/像素双模式（像素擦除记 op 可撤销、
   整笔擦除/清空也可撤销）、钢笔/铅笔/荧光笔+粗细滑杆、10 色+
   自定义取色、直线/矩形/椭圆（直线吸附水平垂直对角）、背景
   空白/横线/方格、导出 PNG（深底+当前背景纹）；防误触三层——
   只认笔开关默认开（手指手掌不落笔、可关记住）、关时笔附近/
   大面积手掌/第二指仍忽略、手掌滚动中途取消笔迹；笔尾/侧键
   若浏览器上报 buttons 位则临时像素橡皮。工具状态全记住；
   同批加全屏书写（junhao 追加）：整屏覆盖（Fullscreen API 优先、
   fixed 覆盖层兜底、Esc 可退），顶部工具栏、题目区在上方（题干+
   静态选项、长题滚动）、下方大书写区；题干上覆盖透明批注 canvas
   同套工具圈画，批注按题单独存（key::anno）独立撤销栈、工具栏
   撤销/清空/导出跟随最后触摸的面，退出重进批注保留，折叠状态
   与全屏互不干扰,
   V6.4 两修（junhao 平板实测）: 全屏覆盖层顶部加安全边距
   max(env(safe-area-inset-top),28px)，工具栏不再与系统状态栏
   重叠；数学/英语练一练不再自动出题——进入与切换来源/范围/
   难度只清到写明当前选择的占位态（题库切换照常即显、免费），
   点「开始出题」才调用 AI，已有正在做的题回来仍显示原题,
   V6.5 草稿区缩放（junhao 选方案 C：双指手势 + 工具栏按钮都要）:
   双指捏合缩放 50%–400%（中点为中心）+ 双指拖动平移，只认笔开时
   手指只管缩放不落笔，关时单指写字、第二指落下取消手指笔迹转
   手势；工具栏放大/缩小/百分比复位。视图变换套在 stage 上，背景
   纹、题干批注与笔迹一起缩放平移，笔粗细存画布坐标随缩放，导出
   仍按原始画布大小；缩放状态按面独立存 pad（草稿/批注各一份、
   新题 100%、回旧题保留该题视图），折叠/全屏进出不丢,
   V6.6 修草稿区笔写着写着失效（junhao 平板实测：蓝牙未断、笔
   按键可用，笔尖书写失效，放回磁吸充电才恢复——指针状态卡死）:
   笔尖落笔永远优先（残留 active 先收尾、触摸/手势状态全清）、
   笔按键悬停按下不建笔迹、笔接触 move 无 active 时自愈补建、
   hover move 发现抬笔丢失自动收尾、pointerdown 看门狗（笔落下
   未建笔迹则强制重置重试）、lostpointercapture/blur/隐藏/全屏
   变化全清理、残留触摸指针过期清理,
   V6.7 取消草稿区双指缩放手势（junhao 平板实测：手掌和笔一起
   落下时笔写不出来，要求只保留工具栏缩放按钮）: 双指捏合/平移
   全部移除，手指触摸不再跟踪成手势——只认笔开时 touch 不落笔
   不触发任何动作，关时单指写字、第二指/手掌不干扰正在写的
   笔；工具栏放大/百分比复位/缩小（50%–400%）保留，放大后靠
   按钮围绕可见中心缩放+复位，不加单指拖动平移（防手掌抢画布，
   笔好写优先）；V6.6 笔尖自愈逻辑保留,
   V6.8 修草稿区缩放后可写区变小（junhao 平板截图：51% 时画布缩
   成中间一小块、只有那块能写，要求全部区域都可以写）: 视图变换
   从 stage 的 DOM transform 移进 canvas 绘制层——canvas 始终铺满
   草稿容器，缩放只改笔迹/背景纹/题干文字的显示比例，任意比例
   下四角边缘都可落笔（坐标可超出原 [0,1] 范围，导出自动扩到
   含全部笔迹）；已有笔迹屏幕位置与旧模型逐像素一致,
   V6.9 修 V6.8 后笔又失效+系统上滑回桌面不灵敏（junhao 平板
   实测）：落笔/移动路径全程异常兜底（旧版 onPointerDown 一抛错
   看门狗根本轮不到执行）、视图/坐标非有限值自愈、canvas 上下文
   丢失自动恢复；全屏改纯覆盖层不再请求原生 Fullscreen（原生全屏
   会吞掉底部系统手势），覆盖层底部留 28px 系统手势区，草稿
   canvas 的 touch-action:none 不再贴屏幕底边,
   V7.0 草稿区笔失效全面排查（junhao 实测 V6.6/V6.9 两次修后仍
   复发，要求全面检查并区分笔/app 问题）: 逐行审计全部 pointer
   路径后修掉真问题——笔侧键 buttons 位 2 不再当临时橡皮（握笔
   误压侧键时整笔变像素橡皮、写一笔擦一笔，看起来像笔死了，
   放回充电换个握法又恢复，与实测最吻合；笔尾位 32 保留）、
   悬停守卫收窄为只拦侧键/笔尾悬停按下（笔尖 button/pressure
   上报异常不再被吞）、看门狗对笔尖落笔无条件必达、接触 move
   自愈改看 pressure（buttons 上报为 0 也能补建）、coalesced
   事件空数组兜底、canvas 上下文丢失且不恢复时换新 canvas 节点
   自愈、window/document 监听改全局注册表（旧版每次重渲染每块
   canvas 各加一份永不移除，长会话越积越多）、重绘按线宽分批+
   超长笔迹抽稀防卡顿假死；新增诊断模式（长按「草稿」标题
   开关，角落显示最近指针事件流水：类型/pressure/buttons/落笔
   或丢弃原因，失效时截图即可定位是笔没发事件还是 app 丢弃）,
   V7.1 笔失效复查（junhao 新实测：重新配对后 WPS Word 里写十来
   分钟正常、电量>80%；首发在有招、某画板也失灵过——变量三：
   配对状态/电量/原生 vs WebView 路径）：代码侧补齐低压容忍——
   pen down 无条件落墨（pressure=0、button 2/5 也不再当悬停吞，
   低电量/配对异常时压力上报断续不能让笔死）、接触中 pressure
   与 buttons 同时掉到 0 时 1.5s 内继续加点不断笔（旧版立刻收尾
   且 move 自愈要求 pressure>0 或 buttons 位，低压段整段丢墨）、
   getCoalescedEvents 抛错兜底；长写性能：超长笔迹书写中即抽稀、
   荧光笔/图形预览/整笔橡皮全量重绘改 rAF 合并（旧版每个 move
   全量重放，长会话越写越卡像假死）；诊断增强：最近落笔距今
   大字、down/move/up/cancel 计数、事件间隔、压力范围、零压
   落笔次数、平板电量（网页读不到笔电量，如实标注），失效截图
   可区分没收到 down（笔/配对/系统侧）与收到被丢（app 侧）,
   V7.2 笔失效深挖（junhao 实测：重配对、电量>80% 后 WPS 写十来
   分钟正常，回有招约两分半失效，锁定 WebView/网页路径）:
   时间线索审计——做题计时器只改文本节点、草稿笔迹不落盘、
   localStorage 只在工具/颜色变更时写，均与两分半无关；真问题
   三处：①被忽略的手掌/手指 touch 落下旧版不 preventDefault
   不捕获，手掌久压时 WebView/系统手势可接管并 cancel 掉笔
   （WPS 原生路径无此层），现忽略的 touch 一律 preventDefault
   +捕获+吞掉其 move/up；②每笔收尾全量重放全部笔迹，写得
   越久每笔收尾越卡（O(n²) 累积），现墨迹增量绘制后收尾不再
   全量重绘；③pointer capture 只靠隐式释放，现收尾显式释放。
   另加 2s 看门狗清陈旧 active、pen enter 接触自愈、诊断流水
   加最后事件汇总；壳子 v1.4 同步关系统自动手写识别、防父容器
   拦截触控笔事件,
   V7.3 收录 2027 真题（junhao 2026-12-20 定 12-22 同批收）:
   数学二 2027 整卷 22 题进练一练真题库（exams.json 现
   2011–2027；题干+参考答案经新东方整卷与 GitHub 回忆整理版
   PDF 两源交叉核对、逐题验算，解析仍按需 AI 生成不抄第三方）；
   英语二大小作文真题（考生回忆版，非官方原卷）进写作练——
   占位页直接列小作文（Jack 回信，约100词/10分）与大作文
   （新生适应专业图表，约150词/15分，多选百分比按排序比较
   写已在题面注明），点开即写、复用 AI 批改（按各题满分与
   字数批，小作文 6 分/大作文 9 分算过保分线），不用 key 也能
   打开题目 */
/* V7.4 iPhone 版（PWA）：manifest+主屏幕图标+全屏 meta，Safari 添加到主屏幕即全屏打开，桌面名「有招」 */
/* V7.5 iPhone 优化：PWA 安全区、输入框16px防iOS自动放大、44px触控、滚动时顶栏收起只留数学|英语+板块切换 */
/* V7.6 手机版布局A（junhao 选定）：底部导航 题型卡|公式|练一练|英语，顶部只留搜索，列表全屏点卡进详情带返回；功能与平板一致 */
/* V7.7 启动页（junhao 要求）：手机/平板每天首次打开显示一句名言轮换+考研倒计时，点按进入，同日再开不挡 */
/* V7.8 手机导航定版（junhao 选1悬浮毛玻璃）：顶部数学|英语胶囊切换，底部悬浮毛玻璃胶囊+白滑块弹性滑动，只放当前模式板块 */
/* V7.9 整体动画（junhao 要求）：切板块/模式淡入上浮、列表卡片交错入场、进详情右滑、返回左滑、按压反馈 */
/* V8.0 启动页极简（junhao 要求参考高级软件）：只留一句名言+出处，底部小字有招，点任意处进入 */
/* V8.1 资源版本号防缓存（junhao 手机卡旧版）：index.html 引用 style/app 带 ?v= 版本号，每次发版同步升 */
/* V8.2 打开提速（junhao 反馈慢）：Service Worker 缓存优先秒开、KaTeX 延后加载不挡首屏、数据走缓存 */
/* V8.3 右滑退出+顶部动画（junhao 要求）：详情左缘右滑跟手退出、退出渗出动画、顶部收缩过渡、数学|英语滑块 */
/* V8.4 章节选择限高内滚动修复 */
/* V8.5 版本号在招招致题标题旁（junhao 要求，手机平板都显示） */
/* V8.6 主屏幕书签自动更新（junhao 问为何书签不更新）：每次打开/切回前台查新版，有新版自动刷新一次 */
/* V8.7 右滑跟手优化（junhao 反馈生硬卡顿）：动画填充不再压拖动、rAF 节流、translate3d GPU、方向锁定更早 */
/* V8.8 启动名言每次打开都显示（junhao 要求），随机一句不重样轮换 */
/* V8.9 名言淡化进入+修刷新两次（junhao 反馈）：自动更新刷新时跳过名言，只出现一次 */
const APP_VERSION = 'V8.9';

/* ============ favorites & pins （收藏 / 置顶） ============
   Personal marks live in localStorage only — data.json is public and
   carries no per-user fields. Cards have no id in data.json and their
   sortOrder shifts whenever a new card is inserted into an earlier
   chapter, so cards are keyed by title (unique across the board);
   formulas carry a stable id and are keyed by that. The two boards are
   stored separately. Unknown keys (renamed / removed entries) never
   match anything and are pruned after data load. */
const FAV_VIEW = '★ 我的收藏';
const MARKS_KEY = 'zhaozhao.marks.v1';
const marks = {
  cards: { fav: new Set(), pin: new Set() },
  formulas: { fav: new Set(), pin: new Set() },
  enMethods: { fav: new Set(), pin: new Set() },
  enGrammar: { fav: new Set(), pin: new Set() },
  enWriting: { fav: new Set(), pin: new Set() },
};
function markKey(mode, item) { return mode === 'cards' ? item.title : item.id; }
function loadMarks() {
  try {
    const raw = JSON.parse(localStorage.getItem(MARKS_KEY) || 'null');
    if (!raw) return;
    for (const mode of Object.keys(marks)) {
      for (const kind of ['fav', 'pin']) {
        const arr = raw[mode] && raw[mode][kind];
        if (Array.isArray(arr)) marks[mode][kind] = new Set(arr);
      }
    }
  } catch (e) { /* corrupted storage: start clean */ }
}
function saveMarks() {
  try {
    const out = {};
    for (const mode of Object.keys(marks)) {
      out[mode] = { fav: [...marks[mode].fav], pin: [...marks[mode].pin] };
    }
    localStorage.setItem(MARKS_KEY, JSON.stringify(out));
  } catch (e) { /* storage unavailable: marks just won't persist */ }
}
function pruneMarks() {
  let changed = false;
  const prune = (mode, items) => {
    if (!items.length) return;
    const valid = new Set(items.map(it => markKey(mode, it)));
    for (const kind of ['fav', 'pin']) {
      for (const k of [...marks[mode][kind]]) {
        if (!valid.has(k)) { marks[mode][kind].delete(k); changed = true; }
      }
    }
  };
  prune('cards', cards);
  prune('formulas', formulas);
  if (enData) {
    prune('enMethods', enBoards.methods);
    prune('enGrammar', enBoards.grammar);
    prune('enWriting', enBoards.writing);
  }
  if (changed) saveMarks();
}
function isFav(mode, item) { return marks[mode].fav.has(markKey(mode, item)); }
function isPin(mode, item) { return marks[mode].pin.has(markKey(mode, item)); }
function boardItems(mode) {
  if (mode === 'cards') return cards;
  if (mode === 'formulas') return formulas;
  if (mode === 'enMethods') return enBoards.methods;
  if (mode === 'enGrammar') return enBoards.grammar;
  if (mode === 'enWriting') return enBoards.writing;
  return [];
}
function favCount(mode) {
  return boardItems(mode).filter(it => isFav(mode, it)).length;
}
/* Pinned entries float to the top of their list; the partition is stable,
   so pinned entries keep sortOrder among themselves and so do the rest
   (input lists are already sortOrder-sorted). */
function pinnedFirst(mode, list) {
  const pin = [], rest = [];
  for (const it of list) (isPin(mode, it) ? pin : rest).push(it);
  return pin.concat(rest);
}
let justMarked = null; /* "mode:kind:key" — the toggle button to pop once */
function toggleMark(mode, kind, item) {
  const set = marks[mode][kind];
  const key = markKey(mode, item);
  set.has(key) ? set.delete(key) : set.add(key);
  saveMarks();
  justMarked = mode + ':' + kind + ':' + key;
  render();
  justMarked = null;
}
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3H4v2h7v6c0 .55.45 1 1 1s1-.45 1-1v-6h7v-2h-1c-1.66 0-3-1.34-3-3z"/></svg>';
/* The two icon-only toggles shown in a detail header (tablet) or at the
   top of an expanded card (phone): hollow / grey when off, filled star
   in warm gold and filled pin in accent red when on. */
function markButtonsHTML(mode, item) {
  const key = markKey(mode, item);
  const btn = (kind, svg, label) =>
    '<button class="mark-btn ' + kind + (marks[mode][kind].has(key) ? ' on' : '') +
    (justMarked === mode + ':' + kind + ':' + key ? ' pop' : '') +
    '" data-mark="' + kind + '" aria-label="' + label + '" title="' + label + '">' + svg + '</button>';
  return '<span class="mark-btns">' + btn('fav', STAR_SVG, '收藏') + btn('pin', PIN_SVG, '置顶') + '</span>';
}
/* Small markers riding on list rows so marked entries are recognisable
   at a glance without opening them. */
function markBadgesHTML(mode, item) {
  let h = '';
  if (isPin(mode, item)) h += '<span class="mark-badge pin">' + PIN_SVG + '</span>';
  if (isFav(mode, item)) h += '<span class="mark-badge fav">' + STAR_SVG + '</span>';
  return h ? '<span class="mark-badges">' + h + '</span>' : '';
}
loadMarks();

/* ============ text / math ============ */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escAttr(s) { return esc(s).replace(/"/g, '&quot;'); }
function fmtInline(text) {
  let h = esc(text);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return h.replace(/\n/g, '<br>');
}
/* AI replies sometimes delimit math with \[...\] / \(...\) instead of
   $$...$$ / $...$ (DeepSeek does this intermittently), which the KaTeX
   setup here never sees, so the raw TeX shows through in 解析. Normalize
   those delimiters to $ form before any splitting or rendering.
   Existing $...$ / $$...$$ spans are copied verbatim, and a \[ or \(
   that is really a LaTeX line break \\ followed by a bracket (cases
   rows like \\(x+1) in the 真题 stems) is left alone. Idempotent, so
   错题本 / 真题解析 text cached before this fix renders correctly
   again without clearing storage. */
function normalizeMathDelims(text) {
  const s = String(text == null ? '' : text);
  if (!s.includes('\\[') && !s.includes('\\(')) return s;
  /* delimiters nested inside an outer \[..\] / \(..\) pair are already
     math: drop the inner delimiter characters (and any stray $) so the
     converted $$..$$ / $..$ stays valid KaTeX */
  const stripInner = (inner) => {
    let r = '';
    for (let k = 0; k < inner.length; k++) {
      const c = inner[k];
      if (c === '\\' && '[]()'.includes(inner[k + 1] || '') && inner[k - 1] !== '\\') { k++; continue; }
      if (c === '$' && inner[k - 1] !== '\\') continue;
      r += c;
    }
    return r;
  };
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('$$', i)) {
      const end = s.indexOf('$$', i + 2);
      if (end < 0) { out += s.slice(i); break; }
      out += s.slice(i, end + 2); i = end + 2; continue;
    }
    if (s[i] === '$' && s[i - 1] !== '\\') {
      const nl = s.indexOf('\n', i + 1);
      const end = s.indexOf('$', i + 1);
      if (end > 0 && (nl < 0 || end < nl)) { out += s.slice(i, end + 1); i = end + 1; continue; }
      out += s[i]; i++; continue;
    }
    if (s[i] === '\\' && (s[i + 1] === '[' || s[i + 1] === '(') && s[i - 1] !== '\\') {
      const disp = s[i + 1] === '[';
      const close = disp ? '\\]' : '\\)';
      let j = s.indexOf(close, i + 2);
      while (j >= 0 && s[j - 1] === '\\') j = s.indexOf(close, j + 1);
      if (j >= 0) {
        const inner = stripInner(s.slice(i + 2, j));
        out += disp ? '$$' + inner + '$$' : '$' + inner + '$';
        i = j + 2; continue;
      }
    }
    out += s[i]; i++;
  }
  return out;
}
/* Format a field: display math $$...$$ kept intact for KaTeX, rest as inline text. */
function fmt(text) {
  const parts = normalizeMathDelims(text).split(/(\$\$[\s\S]*?\$\$)/g);
  return parts.map(p => {
    if (p.startsWith('$$') && p.endsWith('$$') && p.length >= 4) {
      return '<span class="dispmath">' + esc(p) + '</span>';
    }
    return fmtInline(p);
  }).join('');
}
function typeset(root) {
  if (window.renderMathInElement && root) {
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
        ],
        throwOnError: false,
      });
    } catch (e) { /* KaTeX unavailable (offline): raw TeX stays readable */ }
  }
}
/* Hint sentences inside an example body （套路：…, 记住：…, 小技巧：…,
   …有讲究：…) are lifted out of the running text into warm gold callout
   blocks (.ex-hint) so a tip never stays buried inside a paragraph.
   splitHints partitions a raw text segment into plain / hint pieces: a hint
   runs from its marker to the first '。' — or, when the marker is a lead-in
   line that hands over to a $$ derivation, to the end of that line or the
   start of the $$ block, whichever boundary comes first. The split runs on
   the raw text BEFORE KaTeX typesetting; markers never contain $ and cuts
   never fall inside a $$…$$ pair (verified over all 60 example bodies), so
   no formula can be cut in half. */
const HINT_MARK_RE = /(套路|小技巧|通法|记住结论|记住|提示|注意|关键|诀窍|要点|经验|[^\s，。；\n]{1,6}有讲究)([:：])/g;
function splitHints(text) {
  const out = [];
  let last = 0;
  HINT_MARK_RE.lastIndex = 0;
  let m;
  while ((m = HINT_MARK_RE.exec(text)) !== null) {
    const start = m.index;
    const after = start + m[0].length;
    const rest = text.slice(after);
    let end = text.length;
    const di = rest.indexOf('。');
    const ni = rest.indexOf('\n');
    const mi = rest.indexOf('$$');
    let cut = -1, incl = 0;
    if (di >= 0) { cut = di; incl = 1; }
    if (ni >= 0 && (cut < 0 || ni < cut)) { cut = ni; incl = 0; }
    if (mi >= 0 && (cut < 0 || mi < cut)) { cut = mi; incl = 0; }
    if (cut >= 0) end = after + cut + incl;
    if (start > last) out.push({ hint: false, s: text.slice(last, start) });
    out.push({ hint: true, mark: m[1] + m[2], s: text.slice(after, end) });
    last = end;
    HINT_MARK_RE.lastIndex = end;
  }
  if (last < text.length) out.push({ hint: false, s: text.slice(last) });
  return out;
}
function hintHTML(p) {
  return '<div class="ex-hint"><span class="hint-mark">' + esc(p.mark) + '</span>' +
    fmt(p.s.replace(/^\s+/, '')) + '</div>';
}
/* Render one raw segment (the intro, one step's text, or the self-check
   text) as blocks: hint pieces become .ex-hint callouts, plain pieces
   become paragraphs; when a step / self-check tag is given it rides on the
   first plain piece, and later plain pieces of a self-check stay muted. */
function segmentHTML(seg, tag) {
  const pieces = splitHints(seg);
  let h = '';
  let tagUsed = false;
  for (const p of pieces) {
    if (p.hint) { h += hintHTML(p); continue; }
    const t = p.s.trim();
    if (!t) continue;
    if (tag && !tagUsed) {
      h += '<p class="ex-block ' + (tag.check ? 'ex-check' : 'ex-step') + '">' +
        '<span class="ex-tag' + (tag.check ? ' check' : '') + '">' + tag.marker + '</span>' +
        '<span class="ex-text">' + fmt(t) + '</span></p>';
      tagUsed = true;
    } else {
      h += '<p class="ex-block' + (tag && tag.check ? ' ex-muted' : '') + '">' + fmt(t) + '</p>';
    }
  }
  if (tag && !tagUsed) {
    h = '<p class="ex-block ' + (tag.check ? 'ex-check' : 'ex-step') + '">' +
      '<span class="ex-tag' + (tag.check ? ' check' : '') + '">' + tag.marker + '</span>' +
      '<span class="ex-text"></span></p>' + h;
  }
  return h;
}

/* Lay out one example body as readable blocks. The split runs on the raw
   text BEFORE KaTeX typesetting (the step / self-check markers never contain
   $, so no formula can be cut in half): everything before the first step
   marker is the intro block, each 第X步 starts its own step block with a
   small red tag, and 自检 becomes a muted block of its own. A body with no
   marker stays a single paragraph (the wider .example-body line-height in
   CSS still applies). Hint sentences are lifted out by segmentHTML. */
function exampleBodyHTML(body) {
  /* normalize first so splitHints sees $$ boundaries (not \[) and never
     cuts a hint in the middle of a display formula */
  const text = normalizeMathDelims(body);
  if (!/(第[一二三四五]步|自检)/.test(text)) return segmentHTML(text, null);
  const parts = text.split(/(第[一二三四五]步|自检)/g);
  let h = segmentHTML(parts[0], null);
  for (let i = 1; i < parts.length; i += 2) {
    const marker = parts[i];
    const rest = (parts[i + 1] || '').replace(/^\s*[，、：:]\s*/, '');
    h += segmentHTML(rest, { marker, check: marker === '自检' });
  }
  return h;
}

/* ============ data ============ */
async function load() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    DATA = await res.json();
  } catch (e) {
    $('#content').innerHTML = '<div class="nav-empty">数据加载失败：请确认 data.json 与本页在同一目录。</div>';
    return;
  }
  cards = (DATA.cards || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const map = new Map();
  for (const c of cards) {
    if (!map.has(c.chapter)) map.set(c.chapter, []);
    map.get(c.chapter).push(c);
  }
  chapters = Array.from(map, ([name, cs]) => ({ name, cards: cs }));
  formulas = (DATA.formulas || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const fmap = new Map();
  for (const f of formulas) {
    if (!fmap.has(f.chapter)) fmap.set(f.chapter, []);
    fmap.get(f.chapter).push(f);
  }
  fChapters = Array.from(fmap, ([name, items]) => ({ name, items }));
  pruneMarks();
  buildNav();
  render();
}

function matchesQuery(c) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const hay = [c.title, c.mnemonic, c.template, c.essence, c.features,
    c.methods, c.preconditions, c.pitfalls, c.example]
    .join('\n').toLowerCase();
  return hay.includes(q);
}
function cardMatches(c) {
  if (!state.query && state.chapter !== '全部' && c.chapter !== state.chapter) return false;
  return matchesQuery(c);
}

/* ============ tablet detail view (master-detail, >=768px) ============ */
function isTablet() {
  return !!(window.matchMedia && window.matchMedia('(min-width: 768px)').matches);
}
function ensureDetailSelection() {
  if (!chapters.length) return;
  if (state.detailChapter === FAV_VIEW) {
    const favs = pinnedFirst('cards', cards.filter(c => isFav('cards', c)));
    if (favs.length && !favs.some(c => c.sortOrder === state.detailCard)) {
      state.detailCard = favs[0].sortOrder;
    }
    return;
  }
  if (!state.detailChapter || !chapters.some(ch => ch.name === state.detailChapter)) {
    state.detailChapter = chapters[0].name;
  }
  const ch = chapters.find(x => x.name === state.detailChapter);
  if (ch && ch.cards.length && !ch.cards.some(c => c.sortOrder === state.detailCard)) {
    state.detailCard = pinnedFirst('cards', ch.cards)[0].sortOrder;
  }
  if (state.query && ch && !ch.cards.some(matchesQuery)) {
    const hit = cards.find(matchesQuery);
    if (hit) { state.detailChapter = hit.chapter; state.detailCard = hit.sortOrder; }
  }
}
function detailListCards() {
  if (state.detailChapter === FAV_VIEW) {
    /* favorites across chapters, sortOrder order, pinned first;
       search filters within the favorites */
    return pinnedFirst('cards',
      cards.filter(c => isFav('cards', c) && matchesQuery(c)));
  }
  const ch = chapters.find(x => x.name === state.detailChapter) || chapters[0];
  if (!ch) return [];
  return pinnedFirst('cards', ch.cards.filter(matchesQuery));
}
function setDetailChapter(name) {
  state.detailChapter = name;
  state.chapter = name;
  if (name === FAV_VIEW) {
    const favs = pinnedFirst('cards', cards.filter(c => isFav('cards', c)));
    if (favs.length) state.detailCard = favs[0].sortOrder;
  } else {
    const ch = chapters.find(x => x.name === name);
    if (ch && ch.cards.length) state.detailCard = pinnedFirst('cards', ch.cards)[0].sortOrder;
  }
  render();
}

/* ============ formula section （公式定理， plan B) ============ */
function fMatchesQuery(f) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const hay = [f.title, f.category, f.body, f.conditions, f.note, f.chapter]
    .join('\n').toLowerCase();
  return hay.includes(q);
}
function ensureFSelection() {
  if (!fChapters.length) return;
  if (state.fChapter === FAV_VIEW) {
    const favs = pinnedFirst('formulas', formulas.filter(f => isFav('formulas', f)));
    if (favs.length && !favs.some(f => f.sortOrder === state.fItem)) {
      state.fItem = favs[0].sortOrder;
    }
    return;
  }
  if (!state.fChapter || !fChapters.some(ch => ch.name === state.fChapter)) {
    state.fChapter = fChapters[0].name;
  }
  const ch = fChapters.find(x => x.name === state.fChapter);
  if (ch && ch.items.length && !ch.items.some(f => f.sortOrder === state.fItem)) {
    state.fItem = pinnedFirst('formulas', ch.items)[0].sortOrder;
  }
  if (state.query && ch && !ch.items.some(fMatchesQuery)) {
    const hit = formulas.find(fMatchesQuery);
    if (hit) { state.fChapter = hit.chapter; state.fItem = hit.sortOrder; }
  }
}
function fDetailListItems() {
  if (state.fChapter === FAV_VIEW) {
    return pinnedFirst('formulas',
      formulas.filter(f => isFav('formulas', f) && fMatchesQuery(f)));
  }
  const ch = fChapters.find(x => x.name === state.fChapter) || fChapters[0];
  if (!ch) return [];
  return pinnedFirst('formulas', ch.items.filter(fMatchesQuery));
}
function setFChapter(name) {
  state.fChapter = name;
  if (name === FAV_VIEW) {
    const favs = pinnedFirst('formulas', formulas.filter(f => isFav('formulas', f)));
    if (favs.length) state.fItem = favs[0].sortOrder;
  } else {
    const ch = fChapters.find(x => x.name === name);
    if (ch && ch.items.length) state.fItem = pinnedFirst('formulas', ch.items)[0].sortOrder;
  }
  render();
}
/* A formula body is stored as lines (split on \n): every line renders as
   its own block so a table of formulas reads one-per-row instead of one
   long running paragraph whose line height jumps with every tall
   fraction. A line containing ' || ' renders as a row of cells (used to
   pair up short table entries two-per-row on wide panes; cells wrap back
   to one-per-row when narrow). A short line without math that ends with
   a colon is a group heading （第一组： / 第二组（差值型）： …). A line that
   is a single $$…$$ formula renders as a centered display block. */
function fBodyBlocks(body) {
  const lines = String(body == null ? '' : body).split('\n')
    .map(s => s.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.includes(' || ')) {
      const cells = line.split(' || ')
        .map(c => '<span class="f-cell">' + fmt(c.trim()) + '</span>').join('');
      return '<div class="f-line f-row">' + cells + '</div>';
    }
    const disp = /^\$\$[\s\S]*\$\$$/.test(line);
    const group = !line.includes('$') && line.length <= 16 && /[:：]$/.test(line);
    return '<div class="f-line' + (disp ? ' disp' : '') + (group ? ' f-group' : '') + '">' +
      fmt(line) + '</div>';
  }).join('');
}
function formulaBodyHTML(f, condLabel) {
  let h = '<div class="f-body">' + fBodyBlocks(f.body) + '</div>';
  if (f.conditions) h += sectionHTML(condLabel || '成立条件', fmt(f.conditions));
  if (f.note) {
    h += '<div class="ex-hint f-note"><span class="hint-mark">备注：</span>' +
      fmt(String(f.note).replace(/^\s+/, '')) + '</div>';
  }
  return h;
}

/* ============ english typography (V4.2) ============
   junhao's standing rule (math 例题分块 V1.8 / 提示特显 V1.9 / 公式
   一条一行 V2.1): no entry body may read as one flat article — every
   sub-section head must be visibly marked, lead-in labels （结构：/
   例：/标志词：…) must stand out, blocks must be clearly separated.
   English grammar/writing bodies are stored as plain lines, so the
   renderer classifies each line (head / label row / pattern row /
   note row) and groups rows under their head into shallow blocks.
   Content text in english.json is untouched. */
function enInline(s) {
  return fmt(s).replace(/_{2,}/g, '<span class="en-blank">___</span>');
}
/* One text run with quiet structure: a trailing （…）annotation goes
   muted, and an English sentence followed by its Chinese gloss keeps
   the English bright and the gloss muted. */
function enTextHTML(s) {
  let t = String(s == null ? '' : s).trim();
  let ann = '';
  const am = t.match(/^([\s\S]*?)（([^（）]*)）$/);
  if (am && am[1].trim()) { t = am[1].trim(); ann = am[2]; }
  let h;
  const gm = t.match(/^([\x20-\x7e—]+[.!?])\s+([一-鿿][\s\S]*)$/);
  if (gm) {
    h = '<span class="en-en">' + enInline(gm[1]) + '</span> ' +
      '<span class="en-zh">' + enInline(gm[2]) + '</span>';
  } else {
    h = enInline(t);
  }
  if (ann) h += '<span class="en-ann">（' + enInline(ann) + '）</span>';
  return h;
}
const EN_LABEL_RE = /^([^，。；、：:（(]{1,20})[:：]\s*(\S[\s\S]*)$/;
function enClassify(line) {
  const l = line.trim();
  /* 框架： / 模板一（感谢信）： / 上升： — a short line ending in a
     colon is a section head */
  if (/[:：]$/.test(l) && l.length <= 26 && !l.includes('。')) {
    return { kind: 'head', text: l.replace(/[:：]$/, '') };
  }
  const m = l.match(EN_LABEL_RE);
  if (m) {
    const pre = m[1].trim();
    if (/[一-鿿]/.test(pre) ||
        /^(it|this|that|they\/them|that\/those|one|itself|can\/could|may\/might|must|should\/ought to|Time|Place|Present)$/.test(pre) ||
        (/^[A-Za-z][A-Za-z /+']{1,18}$/.test(pre) && /[一-鿿]/.test(m[2]))) {
      return { kind: 'label', label: pre, text: m[2].trim() };
    }
  }
  if (/[。！？]$/.test(l) && /[一-鿿]/.test(l) && !/^[A-Za-z]/.test(l)) {
    return { kind: 'note', text: l };
  }
  /* English pattern / template sentence lines (when = 时间…,
     remember to do = …, Dear ___ ,…, when/while/as…) */
  if (!/[一-鿿]/.test(l) || /^[A-Za-z_]/.test(l)) {
    return { kind: 'pattern', text: l };
  }
  /* a short Chinese phrase with no label colon is a section head
     （经常、习惯、客观真理 / 将要发生 / 作主语 …) */
  return { kind: 'head', text: l };
}
function enRowHTML(r) {
  if (r.kind === 'subhead') {
    return '<div class="en-subh">' + enInline(r.text) + '</div>';
  }
  if (r.kind === 'label') {
    const cls = r.label === '例' ? 'en-lab ex'
      : (r.label === '结构' || r.label === '核心公式' || r.label === '共同骨架')
        ? 'en-lab struct' : 'en-lab';
    return '<p class="en-row"><span class="' + cls + '">' + esc(r.label) + '：</span>' +
      '<span class="en-rowtext">' + enTextHTML(r.text) + '</span></p>';
  }
  if (r.kind === 'pattern') {
    return '<p class="en-row en-pattern">' + enTextHTML(r.text) + '</p>';
  }
  return '<p class="en-row en-note">' + enTextHTML(r.text) + '</p>';
}
/* Grammar / writing entry body: heads open a block, rows group under
   it; a head immediately after another head (框架：→ 第一段…：,
   当名词用… → 作主语） becomes a sub-head inside the block instead of
   an empty block of its own. 使用场合 keeps its section label and
   易错 keeps the gold callout, with the mark de-duplicated. */
function enEntryBodyHTML(it, condLabel) {
  const lines = String(it.body || '').split('\n')
    .map(s => s.trim()).filter(Boolean);
  const blocks = [];
  let cur = null;
  const open = (head) => { cur = { head: head || '', rows: [] }; blocks.push(cur); };
  for (const line of lines) {
    const c = enClassify(line);
    if (c.kind === 'head') {
      if (cur && cur.head && !cur.rows.length) {
        cur.rows.push({ kind: 'subhead', text: c.text });
      } else {
        open(c.text);
      }
      continue;
    }
    if (!cur) open('');
    cur.rows.push(c);
  }
  let h = '<div class="en-blocks">' + blocks.map(b => {
    let bh = '<div class="en-block">';
    if (b.head) bh += '<div class="en-h">' + enInline(b.head) + '</div>';
    bh += b.rows.map(enRowHTML).join('');
    return bh + '</div>';
  }).join('') + '</div>';
  if (it.conditions) {
    h += sectionHTML(condLabel || '使用场合', enParaHTML(it.conditions));
  }
  if (it.note) {
    const note = String(it.note).trim();
    const warn = /^易错[:：]/.test(note);
    h += '<div class="ex-hint f-note"><span class="hint-mark">' +
      (warn ? '易错：' : '备注：') + '</span>' +
      enInline(note.replace(/^易错[:：]\s*/, '')) + '</div>';
  }
  return h;
}
/* A prose field （题干特征 / 本质 / 使用场合…): a lead-in label
   （题干常见问法：/ 识别信号：/ 把握程度：…) is bolded and coloured,
   and 识别信号 starts its own row instead of trailing the paragraph. */
function enParaHTML(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  return t.split(/(?=识别信号[:：])/).map(p => {
    const s = p.trim();
    const m = s.match(/^([^，。；、：:（(]{2,12})[:：]([\s\S]+)$/);
    if (m && /[一-鿿]/.test(m[1])) {
      return '<p class="en-row"><span class="en-lab">' + esc(m[1].trim()) + '：</span>' +
        '<span class="en-rowtext">' + enTextHTML(m[2].trim()) + '</span></p>';
    }
    return '<p class="en-row">' + enTextHTML(s) + '</p>';
  }).join('');
}
/* 易错点 stored as 1. …。2. …。3. … — one numbered row each, never
   one running paragraph. */
function enPitfallsHTML(text) {
  const t = String(text || '').trim();
  const parts = t.split(/(?=\d+[.、]\s)/).filter(s => s.trim());
  if (parts.length < 2) return enParaHTML(t);
  return parts.map(p => {
    const m = p.trim().match(/^(\d+)[.、]\s*([\s\S]*)$/);
    return '<p class="en-pit"><span class="en-pitnum">' + m[1] + '</span>' +
      '<span class="en-rowtext">' + enTextHTML(m[2].trim()) + '</span></p>';
  }).join('');
}
/* English method-card example body: 段落/题目/答案 lead-ins get the
   same label treatment, options get letter badges, steps keep the
   red step tags and 套路/注意/记住 keep the gold callout — the same
   standard as the math example blocks. */
function enExampleBodyHTML(body) {
  const lines = String(body || '').split('\n')
    .map(s => s.trim()).filter(Boolean);
  return lines.map(line => {
    let m;
    if ((m = line.match(/^(第[一二三四五]步)[:：]\s*([\s\S]*)$/))) {
      return '<p class="ex-block ex-step"><span class="ex-tag">' + m[1] + '</span>' +
        '<span class="ex-text">' + enTextHTML(m[2]) + '</span></p>';
    }
    if ((m = line.match(/^自检[:：]\s*([\s\S]*)$/))) {
      return '<p class="ex-block ex-check"><span class="ex-tag check">自检</span>' +
        '<span class="ex-text">' + enTextHTML(m[1]) + '</span></p>';
    }
    if ((m = line.match(/^(套路|注意|记住)[:：]\s*([\s\S]*)$/))) {
      return '<div class="ex-hint"><span class="hint-mark">' + m[1] + '：</span>' +
        enTextHTML(m[2]) + '</div>';
    }
    if ((m = line.match(/^([A-D])[.、]\s*([\s\S]*)$/))) {
      return '<p class="en-opt"><span class="en-optlet">' + m[1] + '</span>' +
        '<span class="en-rowtext">' + enTextHTML(m[2]) + '</span></p>';
    }
    if ((m = line.match(/^(段落|原句|中文大意|题目|答案|参考译文|答案大意|考点|为什么对|为什么错|要点)[:：]\s*([\s\S]*)$/))) {
      const cls = (m[1] === '答案' || m[1] === '参考译文' || m[1] === '答案大意' || m[1] === '为什么对')
        ? 'en-lab ans' : 'en-lab';
      const tcls = m[1] === '中文大意' ? 'en-rowtext en-zh' : 'en-rowtext';
      return '<p class="en-row en-exrow"><span class="' + cls + '">' + m[1] + '：</span>' +
        '<span class="' + tcls + '">' + enTextHTML(m[2]) + '</span></p>';
    }
    return '<p class="ex-block">' + enTextHTML(line) + '</p>';
  }).join('');
}

/* ============ nav (sidebar: chapter picker + card list; phone: picker) ============ */
/* Collapsible chapter picker, shared by the sidebar (tablet) and the top
   bar (phone) in both modes: collapsed it is a single quiet row — the
   current chapter's name plus a chevron; expanding lists every chapter
   one per row (current highlighted), and picking a chapter collapses it
   again. The open flag lives in state so re-renders keep it. */
/* picker label: the favorites entry's star rides in warm gold */
function pickerNameHTML(name) {
  if (name === FAV_VIEW) return '<span class="fav-star">★</span> 我的收藏';
  return esc(name);
}
function buildChapterPicker(container, opts) {
  if (!container) return;
  container.innerHTML = '';
  if (opts.items.length <= 1) {
    const d = document.createElement('div');
    d.className = 'side-ch-name';
    d.textContent = opts.current || (opts.items[0] ? opts.items[0].name : '');
    container.appendChild(d);
    return;
  }
  const wrap = document.createElement('div');
  wrap.className = 'ch-picker' + (opts.open ? ' open' : '');
  const head = document.createElement('button');
  head.className = 'ch-picker-head';
  head.setAttribute('aria-expanded', opts.open ? 'true' : 'false');
  head.innerHTML = '<span class="ch-picker-name">' + pickerNameHTML(opts.current) + '</span>' +
    '<span class="ch-picker-chev">▾</span>';
  head.onclick = () => opts.toggle();
  wrap.appendChild(head);
  const lw = document.createElement('div');
  lw.className = 'ch-picker-listwrap';
  const list = document.createElement('div');
  list.className = 'ch-picker-list';
  for (const it of opts.items) {
    const b = document.createElement('button');
    b.className = 'ch-picker-item' + (it.name === opts.current ? ' on' : '');
    b.innerHTML = '<span class="ch-picker-iname">' + pickerNameHTML(it.name) + '</span>' +
      (it.count != null ? '<span class="n">' + it.count + '</span>' : '');
    b.onclick = () => opts.pick(it.name);
    list.appendChild(b);
  }
  lw.appendChild(list);
  wrap.appendChild(lw);
  container.appendChild(wrap);
}
function buildSideChapter() {
  buildChapterPicker($('#sideChapter'), {
    items: [{ name: FAV_VIEW, count: favCount('cards') }]
      .concat(chapters.map(ch => ({ name: ch.name, count: ch.cards.length }))),
    current: state.detailChapter,
    open: state.chPickerOpen,
    toggle: () => { state.chPickerOpen = !state.chPickerOpen; buildNav(); },
    pick: (name) => { state.chPickerOpen = false; setDetailChapter(name); },
  });
}
function buildCardNav() {
  const nav = $('#cardNav');
  if (!nav) return;
  nav.innerHTML = '';
  const list = detailListCards();
  if (!list.length && state.detailChapter === FAV_VIEW) {
    const d = document.createElement('div');
    d.className = 'nav-empty';
    d.textContent = favCount('cards') ? '没有匹配的收藏' : '还没有收藏';
    nav.appendChild(d);
  }
  list.forEach((c, i) => {
    const ch = chapters.find(x => x.name === c.chapter);
    const idx = ch ? ch.cards.indexOf(c) + 1 : 0;
    const num = idx > 0 ? idx : i + 1;
    const picked = state.selected.has(c.sortOrder);
    const b = document.createElement('button');
    b.className = 'cnav-item' + (c.sortOrder === state.detailCard ? ' on' : '');
    let h = '<span class="num">' + String(num).padStart(2, '0') + '</span>' +
      '<span class="ttl">' + esc(c.title) + '</span>' + markBadgesHTML('cards', c);
    if (state.selecting) h += '<span class="pick' + (picked ? ' on' : '') + '"></span>';
    b.innerHTML = h;
    b.onclick = () => {
      if (state.selecting) {
        picked ? state.selected.delete(c.sortOrder) : state.selected.add(c.sortOrder);
        render();
      } else {
        state.detailCard = c.sortOrder;
        render();
      }
    };
    nav.appendChild(b);
  });
}
function buildNav() {
  if (state.subject === 'english') {
    if (state.eMode === 'practice') {
      for (const sel of ['#sideChapter', '#cardNav', '#chapterChips']) {
        const n = $(sel);
        if (n) n.innerHTML = '';
      }
      return;
    }
    buildEnNav(); return;
  }
  if (state.mode === 'practice') {
    /* the practice board has no chapter nav; clear the containers so
       nothing stale shows when switching back */
    for (const sel of ['#sideChapter', '#cardNav', '#chapterChips']) {
      const n = $(sel);
      if (n) n.innerHTML = '';
    }
    return;
  }
  if (state.mode === 'formulas') { buildFNav(); return; }
  ensureDetailSelection();
  buildSideChapter();
  buildCardNav();
  buildChapterPicker($('#chapterChips'), {
    items: [{ name: FAV_VIEW, count: favCount('cards') },
      { name: '全部', count: cards.length }]
      .concat(chapters.map(ch => ({ name: ch.name, count: ch.cards.length }))),
    current: state.chapter,
    open: state.mPickerOpen,
    toggle: () => { state.mPickerOpen = !state.mPickerOpen; buildNav(); },
    pick: (name) => { state.mPickerOpen = false; setChapter(name); },
  });
}
function setChapter(name) {
  state.chapter = name;
  buildNav();
  render();
}
/* formula mode nav: same shell as cards — sidebar chapter picker + numbered
   entry list (with a small category tag), phone chapter picker on top */
function buildFNav() {
  ensureFSelection();
  buildChapterPicker($('#sideChapter'), {
    items: [{ name: FAV_VIEW, count: favCount('formulas') }]
      .concat(fChapters.map(ch => ({ name: ch.name, count: ch.items.length }))),
    current: state.fChapter,
    open: state.chPickerOpen,
    toggle: () => { state.chPickerOpen = !state.chPickerOpen; buildNav(); },
    pick: (name) => { state.chPickerOpen = false; setFChapter(name); },
  });
  const nav = $('#cardNav');
  if (nav) {
    nav.innerHTML = '';
    const list = fDetailListItems();
    if (!list.length && state.fChapter === FAV_VIEW) {
      const d = document.createElement('div');
      d.className = 'nav-empty';
      d.textContent = favCount('formulas') ? '没有匹配的收藏' : '还没有收藏';
      nav.appendChild(d);
    }
    list.forEach((f) => {
      const ch = fChapters.find(x => x.name === f.chapter);
      const idx = ch ? ch.items.indexOf(f) + 1 : 0;
      const b = document.createElement('button');
      b.className = 'cnav-item' + (f.sortOrder === state.fItem ? ' on' : '');
      b.innerHTML = '<span class="num">' + String(idx).padStart(2, '0') + '</span>' +
        '<span class="ttl">' + esc(f.title) + '</span>' + markBadgesHTML('formulas', f) +
        '<span class="ftag">' + esc(f.category) + '</span>';
      b.onclick = () => { state.fItem = f.sortOrder; render(); };
      nav.appendChild(b);
    });
  }
  buildChapterPicker($('#chapterChips'), {
    items: [{ name: FAV_VIEW, count: favCount('formulas') },
      { name: '全部', count: formulas.length }]
      .concat(fChapters.map(ch => ({ name: ch.name, count: ch.items.length }))),
    current: state.fPhoneChapter,
    open: state.mPickerOpen,
    toggle: () => { state.mPickerOpen = !state.mPickerOpen; buildNav(); },
    pick: (name) => { state.mPickerOpen = false; state.fPhoneChapter = name; render(); },
  });
}
/* ============ card rendering ============ */
function sectionHTML(label, bodyHTML, cls) {
  return '<div class="sec ' + (cls || '') + '"><div class="sec-label">' + esc(label) +
    '</div><div class="sec-body">' + bodyHTML + '</div></div>';
}
function methodsHTML(methods) {
  return String(methods || '').split('\n').filter(l => l.trim()).map(l => {
    const m = l.match(/^\s*(\d+)[.、．]\s*([\s\S]*)$/);
    if (m) {
      return '<p class="mline step"><span class="snum">' + m[1] + '</span><span class="stext">' + fmt(m[2]) + '</span></p>';
    }
    return '<p class="mline" style="font-weight:700;margin-top:6px;">' + fmt(l) + '</p>';
  }).join('');
}
/* Some cards' examples arrive merged into a single body written as
   例题一（套路名）：…例题二（套路名）：… (the daily data regeneration only
   splits on 【例题N · 套路名】 markers, so this older writing style came
   through as one page and the pager stacked every example vertically).
   Split such a body back into one page per 例题N（…）： marker, lifting the
   parenthetical into the page title; wording is otherwise untouched. */
function splitMergedExamples(body) {
  const text = String(body || '');
  const re = /(?:^|\n)例题[一二三四五]（([^）]*)）：/g;
  const marks = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    marks.push({ at: m.index + (text[m.index] === '\n' ? 1 : 0), title: m[1], bodyAt: m.index + m[0].length });
  }
  if (marks.length < 2) return null;
  const out = [];
  if (marks[0].at > 0 && text.slice(0, marks[0].at).trim()) {
    out.push({ title: '', body: text.slice(0, marks[0].at).trim() });
  }
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].at : text.length;
    out.push({ title: mk.title, body: text.slice(mk.bodyAt, end).trim() });
  });
  return out;
}
function examplesOf(c) {
  if (Array.isArray(c.examples) && c.examples.length) {
    if (c.examples.length === 1) {
      const split = splitMergedExamples(c.examples[0].body);
      if (split) return split;
    }
    return c.examples;
  }
  return splitMergedExamples(c.example) || [{ title: '', body: c.example || '' }];
}
function exampleHTML(c, en) {
  const exs = examplesOf(c);
  const pager = en ? state.enPager : state.pager;
  const idx = Math.min(pager[c.sortOrder] || 0, exs.length - 1);
  const ex = exs[idx];
  const dir = (state.pagerDir && state.pagerDir.id === c.sortOrder) ? state.pagerDir.dir : 0;
  if (dir) state.pagerDir = null;
  let h = '<div class="example-box" data-card="' + c.sortOrder + '"' + (en ? ' data-en="1"' : '') + '>';
  h += '<div class="example-head"><span class="t">例题 · 完整过程</span>';
  if (ex.title) h += '<span class="method">' + fmt(ex.title) + '</span>';
  h += '</div>';
  /* All bodies of this card share one grid cell (.example-stack in CSS):
     the stack is as tall as the tallest example, inactive ones are only
     visibility-hidden, so paging never changes the box height and the
     sections below (易错点, 口诀) stay put. */
  h += '<div class="example-stack">';
  exs.forEach((e, i) => {
    let cls = 'example-body';
    if (i === idx) {
      cls += ' active';
      if (dir) cls += dir > 0 ? ' slide-next' : ' slide-prev';
    }
    h += '<div class="' + cls + '">' +
      (en ? enExampleBodyHTML(e.body) : exampleBodyHTML(e.body)) + '</div>';
  });
  h += '</div>';
  if (exs.length > 1) {
    h += '<div class="pager-nav"><button class="pager-arrow" data-pager="-1" aria-label="上一道">‹</button><div class="pager-dots">';
    exs.forEach((_, i) => { h += '<span class="dot' + (i === idx ? ' on' : '') + '"></span>'; });
    h += '</div><button class="pager-arrow" data-pager="1" aria-label="下一道">›</button></div>';
  }
  return h + '</div>';
}
/* card data's template field carries its own 「题型总述：」 lead-in;
   the section label already says it, so strip the duplicate prefix
   at render time (data.json / space content stay untouched) */
function templateText(c) {
  return String(c.template || '').replace(/^题型总述[:：]\s*/, '');
}
function cardBodyHTML(c) {
  let h = '';
  h += sectionHTML('题型总述', fmt(templateText(c)));
  h += sectionHTML('本质', fmt(c.essence));
  h += sectionHTML('题干特征', fmt(c.features));
  h += sectionHTML('固定套路', methodsHTML(c.methods));
  if (c.preconditions) h += sectionHTML('前提条件', fmt(c.preconditions));
  h += sectionHTML('例题', exampleHTML(c));
  h += sectionHTML('易错点', fmt(c.pitfalls), 'warn');
  h += '<div class="sec"><div class="sec-label">口诀</div><div class="mnemonic-banner">' + fmt(c.mnemonic) + '</div></div>';
  h += aiCardSectionHTML(c);
  return h;
}
function renderList() {
  state.shownDetail = null;
  const content = $('#content');
  content.innerHTML = '';
  let visible = 0;
  /* favorites view is one cross-chapter group; otherwise chapter groups */
  const groups = state.chapter === FAV_VIEW
    ? [{ name: FAV_VIEW, all: cards.filter(c => isFav('cards', c)), favView: true }]
    : chapters.map(ch => ({ name: ch.name, all: ch.cards, favView: false }));
  for (const g of groups) {
    const vis = pinnedFirst('cards',
      g.all.filter(c => g.favView ? matchesQuery(c) : cardMatches(c)));
    if (!vis.length) continue;
    const head = document.createElement('div');
    head.className = 'chapter-head';
    let hh = '<h2>' + pickerNameHTML(g.name) + '</h2><span class="ccount">' + g.all.length + ' 张</span><span class="spacer"></span>';
    if (!g.favView) {
      hh += '<button class="link-btn" data-expand="' + esc(g.name) + '">展开本章</button>';
      if (state.selecting) hh += '<button class="link-btn" data-selall="' + esc(g.name) + '">全选本章</button>';
    }
    head.innerHTML = hh;
    content.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cards';
    vis.forEach((c) => {
      visible++;
      const ch = chapters.find(x => x.name === c.chapter);
      const idxInChapter = ch ? ch.cards.indexOf(c) + 1 : 0;
      const el = document.createElement('article');
      el.className = 'card' + (state.open.has(c.sortOrder) ? ' open' : '') + (state.selected.has(c.sortOrder) ? ' selected' : '');
      el.id = 'card-' + c.sortOrder;
      let h = '<div class="card-head">';
      h += '<span class="card-check' + (state.selected.has(c.sortOrder) ? ' on' : '') + '"></span>';
      h += '<span class="card-num">' + String(idxInChapter).padStart(2, '0') + '</span>';
      h += '<div class="card-titles"><div class="card-title">' + esc(c.title) + '</div>';
      h += '<div class="card-mnemonic">口诀：' + fmt(c.mnemonic) + '</div>';
      h += '<div class="card-meta">' + markBadgesHTML('cards', c) + '<span>' + esc(c.source || '') + '</span>';
      if (examplesOf(c).length) h += '<span class="tag">含例题</span>';
      h += '</div></div><span class="card-chev">▾</span></div>';
      if (state.open.has(c.sortOrder)) {
        h += '<div class="card-body"><div class="card-marks">' + markButtonsHTML('cards', c) + '</div>' +
          cardBodyHTML(c) + '</div>';
      }
      el.innerHTML = h;
      el.addEventListener('click', (ev) => onCardClick(ev, c));
      grid.appendChild(el);
    });
    content.appendChild(grid);
  }
  $('#emptyState').hidden = visible > 0;
  updateChrome();
  typeset(content);
}
function updateChrome() {
  const st = $('#statsText');
  if (state.subject === 'english') {
    if (state.eMode === 'practice') {
      $('#btnSelectMode').hidden = true;
      $('#selectTools').hidden = true;
      setBottomBar(false);
      return;
    }
    const board = state.eMode;
    const items = enBoards[board];
    const groups = enGroups[board];
    const sel = state.enSel[board];
    const favEmpty = (sel.group === FAV_VIEW || sel.phoneGroup === FAV_VIEW) &&
      favCount(EN_MARK_MODE[board]) === 0;
    const unit = board === 'methods' ? '张' : '条';
    st.textContent = '共 ' + items.length + ' ' + unit + ' · ' + groups.length + ' 组' +
      (state.query ? ' · 匹配 ' + items.filter(it => enMatches(board, it)).length + ' ' + unit : '');
    $('#emptyState').textContent = favEmpty ? '还没有收藏' : '没有找到匹配的内容。';
    $('#btnSelectMode').hidden = true;
    $('#selectTools').hidden = true;
    setBottomBar(false);
    return;
  }
  if (state.mode === 'practice') {
    $('#btnSelectMode').hidden = true;
    $('#selectTools').hidden = true;
    setBottomBar(false);
    return;
  }
  /* in the favorites view with nothing favorited yet, the empty state
     says so plainly instead of blaming the search */
  const favViewEmpty =
    (state.mode === 'cards' &&
      (state.chapter === FAV_VIEW || state.detailChapter === FAV_VIEW) &&
      favCount('cards') === 0) ||
    (state.mode === 'formulas' &&
      (state.fPhoneChapter === FAV_VIEW || state.fChapter === FAV_VIEW) &&
      favCount('formulas') === 0);
  if (state.mode === 'formulas') {
    st.textContent = '共 ' + formulas.length + ' 条 · ' + fChapters.length + ' 章' +
      (state.query ? ' · 匹配 ' + formulas.filter(fMatchesQuery).length + ' 条' : '');
    $('#emptyState').textContent = favViewEmpty ? '还没有收藏' : '没有找到匹配的条目。';
    $('#btnSelectMode').hidden = true;
    $('#selectTools').hidden = true;
    setBottomBar(false);
    return;
  }
  $('#emptyState').textContent = favViewEmpty ? '还没有收藏' : '没有找到匹配的卡片。';
  if (state.selecting) {
    st.innerHTML = '共 ' + cards.length + ' 张卡 · ' + chapters.length + ' 章&nbsp;&nbsp;·&nbsp;&nbsp;已勾选 <span class="cnt">' +
      state.selected.size + '</span> 张待打印';
  } else {
    st.textContent = '共 ' + cards.length + ' 张卡 · ' + chapters.length + ' 章' +
      (state.query ? ' · 匹配 ' + cards.filter(matchesQuery).length + ' 张' : '');
  }
  $('#btnSelectMode').hidden = state.selecting;
  $('#selectTools').hidden = !state.selecting;
  setBottomBar(state.selecting && state.selected.size > 0);
}
/* Bottom bar is on-demand: it slides in only in selection mode once at least
   one card is picked, and slides back out when the selection empties. */
let barTimer = null;
function setBottomBar(show) {
  const bb = $('#bottomBar');
  if (show) {
    $('#bottomCount').innerHTML = '已选 <span class="cnt">' + state.selected.size + '</span> 张';
    clearTimeout(barTimer);
    if (bb.hidden) {
      bb.hidden = false;
      bb.classList.remove('bar-out');
      void bb.offsetWidth; /* restart the slide-in transition */
      bb.classList.add('bar-in');
    }
    document.body.classList.add('bar-shown');
    return;
  }
  document.body.classList.remove('bar-shown');
  if (bb.hidden) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    bb.hidden = true;
    bb.classList.remove('bar-in', 'bar-out');
    return;
  }
  bb.classList.remove('bar-in');
  bb.classList.add('bar-out');
  clearTimeout(barTimer);
  barTimer = setTimeout(() => { bb.hidden = true; bb.classList.remove('bar-out'); }, 240);
}
function hideBottomBarNow() {
  clearTimeout(barTimer);
  const bb = $('#bottomBar');
  bb.hidden = true;
  bb.classList.remove('bar-in', 'bar-out');
  document.body.classList.remove('bar-shown');
}
function renderDetail() {
  ensureDetailSelection();
  const list = detailListCards();
  if (list.length && !list.some(c => c.sortOrder === state.detailCard)) {
    state.detailCard = list[0].sortOrder;
  }
  const content = $('#content');
  content.innerHTML = '';
  const c = cards.find(x => x.sortOrder === state.detailCard);
  if (!c || !list.length) {
    $('#emptyState').hidden = false;
    updateChrome();
    return;
  }
  $('#emptyState').hidden = true;
  const ch = chapters.find(x => x.name === c.chapter);
  const num = ch ? ch.cards.indexOf(c) + 1 : 0;
  const el = document.createElement('article');
  el.className = 'detail' + (state.shownDetail !== c.sortOrder ? ' enter' : '');
  state.shownDetail = c.sortOrder;
  let h = '<div class="detail-head"><span class="card-num">' + String(num).padStart(2, '0') + '</span><div class="card-titles">';
  h += '<div class="detail-title">' + esc(c.title) + '</div>';
  h += '<div class="card-mnemonic">口诀：' + fmt(c.mnemonic) + '</div>';
  h += '<div class="card-meta"><span>' + esc(c.source || '') + '</span>';
  if (examplesOf(c).length) h += '<span class="tag">含例题</span>';
  h += '</div></div>' + markButtonsHTML('cards', c) + '</div>';
  h += '<div class="detail-body">' + cardBodyHTML(c) + '</div>';
  el.innerHTML = h;
  el.addEventListener('click', (ev) => {
    if (onCardAIClick(ev, c)) return;
    const mb = ev.target.closest('[data-mark]');
    if (mb) { toggleMark('cards', mb.dataset.mark, c); return; }
    const pb = ev.target.closest('[data-pager]');
    if (pb) pagerStep(ev.target.closest('.example-box'), parseInt(pb.dataset.pager, 10));
  });
  content.appendChild(el);
  updateChrome();
  typeset(content);
}
/* formula mode, tablet: one entry's full detail in the right pane */
function renderFDetail() {
  ensureFSelection();
  const list = fDetailListItems();
  if (list.length && !list.some(f => f.sortOrder === state.fItem)) {
    state.fItem = list[0].sortOrder;
  }
  const content = $('#content');
  content.innerHTML = '';
  const f = formulas.find(x => x.sortOrder === state.fItem);
  if (!f || !list.length) {
    $('#emptyState').hidden = false;
    updateChrome();
    return;
  }
  $('#emptyState').hidden = true;
  const ch = fChapters.find(x => x.name === f.chapter);
  const num = ch ? ch.items.indexOf(f) + 1 : 0;
  const el = document.createElement('article');
  el.className = 'detail' + (state.shownFDetail !== f.sortOrder ? ' enter' : '');
  state.shownFDetail = f.sortOrder;
  let h = '<div class="detail-head"><span class="card-num">' + String(num).padStart(2, '0') + '</span><div class="card-titles">';
  h += '<div class="detail-title">' + esc(f.title) + '</div>';
  h += '<div class="card-meta"><span class="ftag big">' + esc(f.category) + '</span><span>' + esc(f.chapter) + '</span></div>';
  h += '</div>' + markButtonsHTML('formulas', f) + '</div>';
  h += '<div class="detail-body">' + formulaBodyHTML(f) + '</div>';
  el.innerHTML = h;
  el.addEventListener('click', (ev) => {
    const mb = ev.target.closest('[data-mark]');
    if (mb) toggleMark('formulas', mb.dataset.mark, f);
  });
  content.appendChild(el);
  updateChrome();
  typeset(content);
}
/* formula mode, phone: chapter-grouped entry list, tap an entry to expand */
function renderFList() {
  state.shownFDetail = null;
  const content = $('#content');
  content.innerHTML = '';
  let visible = 0;
  const groups = state.fPhoneChapter === FAV_VIEW
    ? [{ name: FAV_VIEW, all: formulas.filter(f => isFav('formulas', f)) }]
    : fChapters
      .filter(ch => state.query || state.fPhoneChapter === '全部' || ch.name === state.fPhoneChapter)
      .map(ch => ({ name: ch.name, all: ch.items }));
  for (const g of groups) {
    const vis = pinnedFirst('formulas', g.all.filter(fMatchesQuery));
    if (!vis.length) continue;
    const head = document.createElement('div');
    head.className = 'chapter-head';
    head.innerHTML = '<h2>' + pickerNameHTML(g.name) + '</h2><span class="ccount">' + g.all.length + ' 条</span>';
    content.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cards';
    vis.forEach((f) => {
      visible++;
      const ch = fChapters.find(x => x.name === f.chapter);
      const idxInChapter = ch ? ch.items.indexOf(f) + 1 : 0;
      const el = document.createElement('article');
      el.className = 'card' + (state.fOpen.has(f.sortOrder) ? ' open' : '');
      let h = '<div class="card-head">';
      h += '<span class="card-num">' + String(idxInChapter).padStart(2, '0') + '</span>';
      h += '<div class="card-titles"><div class="card-title">' + esc(f.title) + '</div>';
      h += '<div class="card-meta">' + markBadgesHTML('formulas', f) +
        '<span class="ftag">' + esc(f.category) + '</span></div></div>';
      h += '<span class="card-chev">▾</span></div>';
      if (state.fOpen.has(f.sortOrder)) {
        h += '<div class="card-body"><div class="card-marks">' + markButtonsHTML('formulas', f) + '</div>' +
          formulaBodyHTML(f) + '</div>';
      }
      el.innerHTML = h;
      el.addEventListener('click', (ev) => {
        const mb = ev.target.closest('[data-mark]');
        if (mb) { toggleMark('formulas', mb.dataset.mark, f); return; }
        if (!isTablet()) {
          state.fChapter = state.fPhoneChapter === FAV_VIEW ? FAV_VIEW : f.chapter;
          state.fItem = f.sortOrder;
          phoneOpenDetail('formulas', f.sortOrder);
          return;
        }
        state.fOpen.has(f.sortOrder) ? state.fOpen.delete(f.sortOrder) : state.fOpen.add(f.sortOrder);
        render();
      });
      grid.appendChild(el);
    });
    content.appendChild(grid);
  }
  $('#emptyState').hidden = visible > 0;
  updateChrome();
  typeset(content);
}
/* ============ english mode （英语模式， V4.0) ============
   Mirrors the math boards: 解题方法 (method cards, same shape as 题型卡
   minus the AI section) | 语法公式 (entries, same shape as 公式定理) |
   写作套路 (template entries). Data lives in english.json, lazy-loaded
   on first entry so the daily math sync (which regenerates data.json)
   never touches it. Marks are stored per english board, separate from
   math. */
let enData = null;
let enLoading = false;
let enLoadFailed = false;
const enBoards = { methods: [], grammar: [], writing: [] };
const enGroups = { methods: [], grammar: [], writing: [] }; // [{name, items}]
const EN_MARK_MODE = { methods: 'enMethods', grammar: 'enGrammar', writing: 'enWriting' };
const EN_BOARD_LABEL = { methods: '解题方法', grammar: '语法公式', writing: '写作套路', practice: '练一练' };
let enPracticeBank = []; // english.json practice[] (V5.6), filled by loadEnglish
const EN_COND_LABEL = { grammar: '使用场合', writing: '适用场合' };

async function loadEnglish() {
  if (enData || enLoading) return;
  enLoading = true;
  try {
    const res = await fetch('english.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    enData = await res.json();
    enPracticeBank = Array.isArray(enData.practice) ? enData.practice : [];
    for (const board of Object.keys(enBoards)) {
      const items = (enData[board] || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
      enBoards[board] = items;
      const map = new Map();
      for (const it of items) {
        if (!map.has(it.group)) map.set(it.group, []);
        map.get(it.group).push(it);
      }
      enGroups[board] = Array.from(map, ([name, its]) => ({ name, items: its }));
    }
    enLoadFailed = false;
    pruneMarks();
  } catch (e) {
    enLoadFailed = true;
  }
  enLoading = false;
  if (state.subject === 'english') render();
}
function setSubject(s) {
  state.phoneDetail = null;
  if (state.subject === s) { render(); window.scrollTo(0,0); return; }
  if (state.selecting) exitSelect();
  state.subject = s;
  try { localStorage.setItem(SUBJECT_KEY, s); } catch (e) { /* won't persist */ }
  state.chPickerOpen = false;
  state.mPickerOpen = false;
  /* search does not carry across subjects */
  state.query = '';
  for (const sel of ['#searchInput', '#searchInputM']) { const n = $(sel); if (n) n.value = ''; }
  for (const sel of ['#searchClear', '#searchClearM']) { const n = $(sel); if (n) n.hidden = true; }
  syncSubjectSwitch();
  if (s === 'english') loadEnglish();
  render();
}
function syncSubjectSwitch() {
  const en = state.subject === 'english';
  document.body.classList.toggle('subject-english', en);
  document.querySelectorAll('.subj-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.subject === state.subject);
  });
  /* math-only body classes must not leak into english mode;
     mode-practice is shared by both subjects' 练一练 (V5.6) and is
     owned by syncModeSwitch */
  document.body.classList.toggle('mode-formulas', !en && state.mode === 'formulas');
  syncModeSwitch();
}
function enMatches(board, it) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const fields = board === 'methods'
    ? [it.title, it.group, it.template, it.essence, it.features, it.methods,
       it.preconditions, it.pitfalls, it.mnemonic,
       (it.examples || []).map(e => e.title + '\n' + e.body).join('\n')]
    : [it.title, it.group, it.category, it.body, it.conditions, it.note];
  return fields.join('\n').toLowerCase().includes(q);
}
function ensureEnSelection(board) {
  const groups = enGroups[board];
  if (!groups.length) return;
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  if (sel.group === FAV_VIEW) {
    const favs = pinnedFirst(mm, enBoards[board].filter(it => isFav(mm, it)));
    if (favs.length && !favs.some(it => it.sortOrder === sel.item)) {
      sel.item = favs[0].sortOrder;
    }
    return;
  }
  if (!sel.group || !groups.some(g => g.name === sel.group)) {
    sel.group = groups[0].name;
  }
  const g = groups.find(x => x.name === sel.group);
  if (g && g.items.length && !g.items.some(it => it.sortOrder === sel.item)) {
    sel.item = pinnedFirst(mm, g.items)[0].sortOrder;
  }
  if (state.query && g && !g.items.some(it => enMatches(board, it))) {
    const hit = enBoards[board].find(it => enMatches(board, it));
    if (hit) { sel.group = hit.group; sel.item = hit.sortOrder; }
  }
}
function enDetailList(board) {
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  if (sel.group === FAV_VIEW) {
    return pinnedFirst(mm,
      enBoards[board].filter(it => isFav(mm, it) && enMatches(board, it)));
  }
  const g = enGroups[board].find(x => x.name === sel.group) || enGroups[board][0];
  if (!g) return [];
  return pinnedFirst(mm, g.items.filter(it => enMatches(board, it)));
}
function setEnGroup(board, name) {
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  sel.group = name;
  if (name === FAV_VIEW) {
    const favs = pinnedFirst(mm, enBoards[board].filter(it => isFav(mm, it)));
    if (favs.length) sel.item = favs[0].sortOrder;
  } else {
    const g = enGroups[board].find(x => x.name === name);
    if (g && g.items.length) sel.item = pinnedFirst(mm, g.items)[0].sortOrder;
  }
  render();
}
function buildEnNav() {
  const board = state.eMode;
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  if (!enData) {
    for (const selq of ['#sideChapter', '#cardNav', '#chapterChips']) {
      const n = $(selq);
      if (n) n.innerHTML = '';
    }
    return;
  }
  ensureEnSelection(board);
  buildChapterPicker($('#sideChapter'), {
    items: [{ name: FAV_VIEW, count: favCount(mm) }]
      .concat(enGroups[board].map(g => ({ name: g.name, count: g.items.length }))),
    current: sel.group,
    open: state.chPickerOpen,
    toggle: () => { state.chPickerOpen = !state.chPickerOpen; buildNav(); },
    pick: (name) => { state.chPickerOpen = false; setEnGroup(board, name); },
  });
  const nav = $('#cardNav');
  if (nav) {
    nav.innerHTML = '';
    const list = enDetailList(board);
    if (!list.length && sel.group === FAV_VIEW) {
      const d = document.createElement('div');
      d.className = 'nav-empty';
      d.textContent = favCount(mm) ? '没有匹配的收藏' : '还没有收藏';
      nav.appendChild(d);
    }
    list.forEach((it) => {
      const g = enGroups[board].find(x => x.name === it.group);
      const idx = g ? g.items.indexOf(it) + 1 : 0;
      const b = document.createElement('button');
      b.className = 'cnav-item' + (it.sortOrder === sel.item ? ' on' : '');
      let h = '<span class="num">' + String(idx).padStart(2, '0') + '</span>' +
        '<span class="ttl">' + esc(it.title) + '</span>' + markBadgesHTML(mm, it);
      if (board !== 'methods' && it.category) {
        h += '<span class="ftag">' + esc(it.category) + '</span>';
      }
      b.innerHTML = h;
      b.onclick = () => { sel.item = it.sortOrder; render(); };
      nav.appendChild(b);
    });
  }
  buildChapterPicker($('#chapterChips'), {
    items: [{ name: FAV_VIEW, count: favCount(mm) },
      { name: '全部', count: enBoards[board].length }]
      .concat(enGroups[board].map(g => ({ name: g.name, count: g.items.length }))),
    current: sel.phoneGroup,
    open: state.mPickerOpen,
    toggle: () => { state.mPickerOpen = !state.mPickerOpen; buildNav(); },
    pick: (name) => { state.mPickerOpen = false; sel.phoneGroup = name; render(); },
  });
}
function enMethodBodyHTML(c) {
  let h = '';
  h += sectionHTML('题型总述', enParaHTML(templateText(c)));
  h += sectionHTML('本质', enParaHTML(c.essence));
  h += sectionHTML('题干特征', enParaHTML(c.features));
  h += sectionHTML('固定套路', methodsHTML(c.methods));
  if (c.preconditions) h += sectionHTML('前提条件', enParaHTML(c.preconditions));
  h += sectionHTML('例题', exampleHTML(c, true));
  h += sectionHTML('易错点', enPitfallsHTML(c.pitfalls), 'warn');
  h += '<div class="sec"><div class="sec-label">口诀</div><div class="mnemonic-banner">' + fmt(c.mnemonic) + '</div></div>';
  h += enMethodAISectionHTML(c);
  return h;
}
function enBodyHTML(board, it) {
  return board === 'methods'
    ? enMethodBodyHTML(it)
    : enEntryBodyHTML(it, EN_COND_LABEL[board]);
}
function renderEn(t) {
  const board = state.eMode;
  if (board === 'practice') { renderEnPractice(); return; }
  const content = $('#content');
  if (!enData) {
    content.innerHTML = '<div class="nav-empty">' +
      (enLoadFailed ? '英语数据加载失败：请确认 english.json 与本页在同一目录。' : '英语内容加载中…') +
      '</div>';
    $('#emptyState').hidden = true;
    updateChrome();
    return;
  }
  if (t) renderEnDetail(board);
  else renderEnList(board);
}
function renderEnDetail(board) {
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  ensureEnSelection(board);
  const list = enDetailList(board);
  if (list.length && !list.some(it => it.sortOrder === sel.item)) {
    sel.item = list[0].sortOrder;
  }
  const content = $('#content');
  content.innerHTML = '';
  const it = enBoards[board].find(x => x.sortOrder === sel.item);
  if (!it || !list.length) {
    $('#emptyState').hidden = false;
    updateChrome();
    return;
  }
  $('#emptyState').hidden = true;
  const g = enGroups[board].find(x => x.name === it.group);
  const num = g ? g.items.indexOf(it) + 1 : 0;
  const el = document.createElement('article');
  el.className = 'detail' + (sel.shown !== it.sortOrder ? ' enter' : '');
  sel.shown = it.sortOrder;
  let h = '<div class="detail-head"><span class="card-num">' + String(num).padStart(2, '0') + '</span><div class="card-titles">';
  h += '<div class="detail-title">' + esc(it.title) + '</div>';
  if (board === 'methods') {
    h += '<div class="card-mnemonic">口诀：' + fmt(it.mnemonic) + '</div>';
    h += '<div class="card-meta"><span>' + esc(it.group) + '</span>';
    if (examplesOf(it).length) h += '<span class="tag">含例题</span>';
    h += '</div>';
  } else {
    h += '<div class="card-meta"><span class="ftag big">' + esc(it.category || '') + '</span><span>' + esc(it.group) + '</span></div>';
  }
  h += '</div>' + markButtonsHTML(mm, it) + '</div>';
  h += '<div class="detail-body">' + enBodyHTML(board, it) + '</div>';
  el.innerHTML = h;
  el.addEventListener('click', (ev) => {
    if (board === 'methods' && onEnMethodAIClick(ev, it)) return;
    const mb = ev.target.closest('[data-mark]');
    if (mb) { toggleMark(mm, mb.dataset.mark, it); return; }
    const pb = ev.target.closest('[data-pager]');
    if (pb) pagerStep(ev.target.closest('.example-box'), parseInt(pb.dataset.pager, 10));
  });
  content.appendChild(el);
  updateChrome();
  typeset(content);
}
function renderEnList(board) {
  const sel = state.enSel[board];
  const mm = EN_MARK_MODE[board];
  sel.shown = null;
  const content = $('#content');
  content.innerHTML = '';
  let visible = 0;
  const groups = sel.phoneGroup === FAV_VIEW
    ? [{ name: FAV_VIEW, items: enBoards[board].filter(it => isFav(mm, it)) }]
    : enGroups[board]
      .filter(g => state.query || sel.phoneGroup === '全部' || g.name === sel.phoneGroup);
  for (const g of groups) {
    const vis = pinnedFirst(mm, g.items.filter(it => enMatches(board, it)));
    if (!vis.length) continue;
    const head = document.createElement('div');
    head.className = 'chapter-head';
    head.innerHTML = '<h2>' + pickerNameHTML(g.name) + '</h2><span class="ccount">' +
      g.items.length + (board === 'methods' ? ' 张' : ' 条') + '</span>';
    content.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cards';
    vis.forEach((it) => {
      visible++;
      const gg = enGroups[board].find(x => x.name === it.group);
      const idxInGroup = gg ? gg.items.indexOf(it) + 1 : 0;
      const el = document.createElement('article');
      el.className = 'card' + (sel.open.has(it.sortOrder) ? ' open' : '');
      let h = '<div class="card-head">';
      h += '<span class="card-num">' + String(idxInGroup).padStart(2, '0') + '</span>';
      h += '<div class="card-titles"><div class="card-title">' + esc(it.title) + '</div>';
      if (board === 'methods') {
        h += '<div class="card-mnemonic">口诀：' + fmt(it.mnemonic) + '</div>';
        h += '<div class="card-meta">' + markBadgesHTML(mm, it) + '<span>' + esc(it.group) + '</span>';
        if (examplesOf(it).length) h += '<span class="tag">含例题</span>';
        h += '</div>';
      } else {
        h += '<div class="card-meta">' + markBadgesHTML(mm, it) +
          '<span class="ftag">' + esc(it.category || '') + '</span></div>';
      }
      h += '</div><span class="card-chev">▾</span></div>';
      if (sel.open.has(it.sortOrder)) {
        h += '<div class="card-body"><div class="card-marks">' + markButtonsHTML(mm, it) + '</div>' +
          enBodyHTML(board, it) + '</div>';
      }
      el.innerHTML = h;
      el.addEventListener('click', (ev) => {
        if (board === 'methods' && onEnMethodAIClick(ev, it)) return;
        const mb = ev.target.closest('[data-mark]');
        if (mb) { toggleMark(mm, mb.dataset.mark, it); return; }
        const pb = ev.target.closest('[data-pager]');
        if (pb) {
          pagerStep(ev.target.closest('.example-box'), parseInt(pb.dataset.pager, 10));
          return;
        }
        if (!isTablet()) {
          sel.group = sel.phoneGroup === FAV_VIEW ? FAV_VIEW : it.group;
          sel.item = it.sortOrder;
          phoneOpenDetail('en', it.sortOrder, board);
          return;
        }
        sel.open.has(it.sortOrder) ? sel.open.delete(it.sortOrder) : sel.open.add(it.sortOrder);
        render();
      });
      grid.appendChild(el);
    });
    content.appendChild(grid);
  }
  $('#emptyState').hidden = visible > 0;
  updateChrome();
  typeset(content);
}

/* ============ english 练一练 (V5.6, junhao 方案 C) ============
   内置题库 (english.json practice[]: 语法选择 + 完形短篇, self-authored,
   keyed to the 42 high-frequency grammar entries) + AI 出题 reusing the
   math board's DeepSeek settings/channel (aiChat, key stays local).
   Stats + 错题本 live under their own key, isolated from math practice.
   No scratch pad here — english questions don't need one. */
/* ENP-PURE-START (pure helpers, stub-tested without the DOM) */
const ENP_KIND_LABEL = {
  grammar: '语法选择', cloze: '完形填空', reading: '阅读小篇', translation: '翻译',
  newtype: '新题型', writing: '写作',
};
function enNormAnswer(a, options) {
  if (typeof a === 'number' && isFinite(a)) {
    const i = a >= 1 && a <= 4 ? a - 1 : a;
    return i >= 0 && i <= 3 ? 'ABCD'[i] : null;
  }
  const t = String(a == null ? '' : a).trim();
  if (!t) return null;
  const m = t.match(/^([A-Da-d])(?:[.、)）\s]|$)/);
  if (m && t.length <= 3) return m[1].toUpperCase();
  if (Array.isArray(options)) {
    const i = options.findIndex(o => String(o).trim() === t);
    if (i >= 0) return 'ABCD'[i];
    const m2 = t.match(/^([A-Da-d])[.、)）]\s*(.+)$/);
    if (m2 && String(options['ABCD'.indexOf(m2[1].toUpperCase())] || '').trim() === m2[2].trim()) {
      return m2[1].toUpperCase();
    }
  }
  return /^[A-Da-d]$/.test(t) ? t.toUpperCase() : null;
}
function enValidOptions(options) {
  return Array.isArray(options) && options.length === 4 &&
    options.every(o => typeof o === 'string' && o.trim());
}
function enParseChoice(q, needStem) {
  if (!q || typeof q !== 'object' || !enValidOptions(q.options)) return null;
  const answer = enNormAnswer(q.answer, q.options);
  if (!answer) return null;
  const stem = String(q.stem || q.question || q.problem || '').trim();
  if (needStem && !stem) return null;
  return {
    stem, options: q.options.map(o => String(o).trim()), answer,
    explanation: String(q.explanation || q.solution || q.analysis || '').trim(),
  };
}
/* Tolerant parse of the AI reply per scope; null when unusable. */
function parseEnAI(text, scope) {
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (s) => {
    let j;
    try { j = JSON.parse(s); } catch (e) { return null; }
    if (!j || typeof j !== 'object') return null;
    if (scope === 'grammar') {
      const q = enParseChoice(j, true);
      return q ? { stem: q.stem, options: q.options, answer: q.answer, explanation: q.explanation } : null;
    }
    if (scope === 'translation') {
      const stem = String(j.stem || j.sentence || j.problem || '').trim();
      const reference = String(j.reference || j.translation || j.answer || '').trim();
      if (!stem || !reference) return null;
      return { stem, reference, explanation: String(j.explanation || j.solution || '').trim() };
    }
    const passage = String(j.passage || j.text || j.stem || '').trim();
    const rawQs = Array.isArray(j.questions) ? j.questions
      : Array.isArray(j.blanks) ? j.blanks : null;
    if (!passage || !rawQs) return null;
    const questions = rawQs.map(q => enParseChoice(q, scope === 'reading'))
      .filter(Boolean);
    const min = scope === 'cloze' ? 3 : 2;
    if (questions.length < min) return null;
    return { passage, questions: questions.slice(0, 5) };
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) r = tryParse(m[0]);
  return r || null;
}
function buildEnAIPrompt(scope, difficulty, point) {
  const level = difficulty === '中档'
    ? '难度中档：可以有一点干扰项和长一点的句子，但不要超纲。'
    : '难度基础：句子短、结构清楚，干扰项不要太绕。';
  const common = '你是考研英语二命题老师。学生英语基础较弱，目标是过单科线。' +
    '词汇控制在考研英语二大纲内，句子别太长。' + level +
    '只输出一个 JSON 对象，不要 markdown 代码块，不要任何解释文字。' +
    '解析用中文，分行写，行首标签固定用「考点：」「为什么对：」「为什么错：」「套路：」，' +
    '行与行之间用 \\n 分隔；为什么错要逐个说明其他选项为什么不对。';
  const schemas = {
    grammar: '出一道语法选择题（单句四选一，考高频语法：介词搭配/固定短语/从句/非谓语/主谓一致/虚拟/倒装/限定词等），' +
      '题干中用 ___ 表示空格。JSON 格式：{"stem":"英文题干，空格写 ___","options":["选项A","选项B","选项C","选项D"],"answer":"B","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}。' +
      'answer 只写正确选项的字母。先自己核对答案唯一正确再输出。',
    cloze: '出一篇完形填空：英文短文约 120 词，挖 5 个空，空位在文中写成 (1) ___ (2) ___ 依次编号，' +
      '考连接词逻辑、固定搭配、介词、时态、代词指代等高频点。每空四选一。' +
      'JSON 格式：{"passage":"英文短文，含 (1) ___ 等空位","questions":[{"options":["A","B","C","D"],"answer":"A","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}]}，questions 共 5 个，与空位顺序对应。' +
      'answer 只写字母。先自己核对每空答案唯一正确再输出。',
    reading: '出一篇阅读小篇：英文短文约 120-160 词，话题贴近校园/社会/科技，再出 3 道四选一小题' +
      '（主旨/细节/推断/词义各选其一，不要全是细节题）。' +
      'JSON 格式：{"passage":"英文短文","questions":[{"stem":"英文题干","options":["A","B","C","D"],"answer":"C","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}]}，questions 共 3 个。' +
      'answer 只写字母。先自己核对答案在文中确有依据再输出。',
    translation: '出一道英译汉翻译题：一句英文长句（15-25 词，含一个从句或非谓语结构），给出参考译文和要点解析。' +
      'JSON 格式：{"stem":"英文原句","reference":"参考译文（中文）","explanation":"考点：...\\n要点：...\\n套路：..."}。' +
      '解析讲清句子主干、从句/非谓语怎么拆、关键词怎么译。',
  };
  let user = schemas[scope] || schemas.grammar;
  if (point && point.title) {
    /* 按语法点专练 (V6.0): the question must test this one point */
    user = '只考这个语法点：「' + point.title + '」' +
      (point.group ? '（' + point.group + '）' : '') +
      '，题干和选项都要围绕它设计，不要考别的点。' + user;
  }
  return [
    { role: 'system', content: common },
    { role: 'user', content: user },
  ];
}
function enBankPool(bank, type, difficulty) {
  const all = (bank || []).filter(it => it && it.type === type);
  const fit = all.filter(it => it.difficulty === difficulty);
  return fit.length ? fit : all;
}
function enUnitFromBank(item) {
  if (!item) return null;
  if (item.type === 'cloze') {
    return {
      kind: 'cloze', source: 'bank', bankId: item.id,
      group: item.group || '', difficulty: item.difficulty || '基础',
      passage: item.stem || '',
      items: (item.questions || []).map(q => ({
        stem: '', options: q.options, answer: q.answer,
        explanation: q.explanation || '',
      })),
    };
  }
  return {
    kind: 'grammar', source: 'bank', bankId: item.id,
    group: item.group || '', difficulty: item.difficulty || '基础',
    passage: '',
    items: [{
      stem: item.stem || '', options: item.options, answer: item.answer,
      explanation: item.explanation || '',
    }],
  };
}
function enUnitFromAI(parsed, scope, difficulty) {
  if (!parsed) return null;
  if (scope === 'translation') {
    return {
      kind: 'translation', source: 'ai', bankId: '', group: '',
      difficulty: difficulty || '基础', passage: '',
      items: [{ stem: parsed.stem, reference: parsed.reference, explanation: parsed.explanation || '' }],
    };
  }
  if (scope === 'grammar') {
    return {
      kind: 'grammar', source: 'ai', bankId: '', group: '',
      difficulty: difficulty || '基础', passage: '',
      items: [{ stem: parsed.stem, options: parsed.options, answer: parsed.answer, explanation: parsed.explanation || '' }],
    };
  }
  return {
    kind: scope, source: 'ai', bankId: '', group: '',
    difficulty: difficulty || '基础', passage: parsed.passage || '',
    items: (parsed.questions || []).map(q => ({
      stem: q.stem || '', options: q.options, answer: q.answer,
      explanation: q.explanation || '',
    })),
  };
}
/* ---- V6.1 统计激励：薄弱点 / 每日目标 / 进度 / 自适应 (pure) ----
   byKind （题型）/ byPoint （语法点）/ daily （日期→练/会）/
   goalTarget/goalDone （每日目标）/ adaptive （开关+连对连错）
   joined the enPractice save; pre-V6.1 saves load with them
   defaulting empty — daily recording starts with this batch and
   is never backfilled from the old totals. */
/* drill units carry the grammar point's short title as their group
   while bank units carry the bank group; fold both spellings of a
   point into one byPoint key so its record never splits in two */
const EN_POINT_ALIAS = {
  '一般时态总表': '时态与语态', '进行时总表': '时态与语态',
  '完成时总表': '时态与语态', '情态动词基本用法': '情态动词表推测',
  '定语从句 · 关系代词': '定语从句',
  '定语从句 · 关系副词与限定 / 非限定': '定语从句',
  '状语从句 · 时间与条件': '状语从句',
  '状语从句 · 让步 / 原因 / 目的 / 结果': '状语从句',
  '虚拟语气 · if 条件句': '虚拟语气',
  '虚拟语气 · should 型与 wish': '虚拟语气',
  '不定式 to do': '非谓语动词', '动名词与现在分词 doing': '非谓语动词',
  '过去分词 done': '非谓语动词',
  'to do / doing / done 区别总表': '非谓语动词',
  '介词 + doing 固定结构': '介词 + doing',
  '倍数与增减表达（图表作文）': '倍数与增减表达',
  '强调句 it is / was... that': '强调句',
  'it 形式主语与形式宾语': 'it 形式主语',
  '否定': '否定转移', '冠词 a / an / the 与零冠词': '冠词',
  '动词短语固定搭配（完形高频）': '动词短语固定搭配',
};
/* the two points with no bank questions yet: a weak record there
   can only be drilled by AI, so the recommend plan needs the id */
const EN_POINT_ID_BY_KEY = {
  '句子主干识别（长难句地基）': 'g37', '插入语与同位语识别': 'g38',
};
function enPointKey(group) {
  const g = String(group || '').trim();
  return EN_POINT_ALIAS[g] || g;
}
/* one graded item into every counter; meta = {kind, group, today}
   (today is the caller's local date key — Asia/Shanghai device
   day, never UTC). Only grammar items carry a 语法点： cloze blanks
   test mixed points and AI grammar without a drill point has no
   honest attribution, so neither is filed under a point. */
function enRecordStats(stats, ok, meta) {
  if (!stats.byKind) stats.byKind = {};
  if (!stats.byPoint) stats.byPoint = {};
  if (!stats.daily) stats.daily = {};
  if (!Array.isArray(stats.goalDone)) stats.goalDone = [];
  if (![3, 5, 10].includes(stats.goalTarget)) stats.goalTarget = 5;
  stats.total += 1;
  if (ok) stats.ok += 1;
  const m = meta || {};
  const bump = (map, key) => {
    if (!key) return null;
    const s = map[key] || (map[key] = { total: 0, ok: 0 });
    s.total += 1;
    if (ok) s.ok += 1;
    return s;
  };
  if (m.kind && ENP_KIND_LABEL[m.kind]) bump(stats.byKind, m.kind);
  if (m.kind === 'grammar') bump(stats.byPoint, enPointKey(m.group));
  if (m.today) {
    const d = bump(stats.daily, m.today);
    if (d && d.total >= stats.goalTarget &&
        !stats.goalDone.includes(m.today)) {
      stats.goalDone.push(m.today);
      if (stats.goalDone.length > 400) {
        stats.goalDone = stats.goalDone.slice(-400);
      }
    }
  }
  return stats;
}
/* grade one item into the english stats; a wrong answer files the
   prebuilt entry into the 错题本 (newest last, capped) */
function enApplyGrade(stats, entry, ok, meta) {
  enRecordStats(stats, ok, meta);
  if (!ok && entry) {
    stats.wrong.push(entry);
    while (stats.wrong.length > 100) stats.wrong.shift();
  }
  return stats;
}
/* ---- V6.0: 按语法点专练 / 分级提示 / 收藏 / 错题重练 (pure) ---- */
/* bank practice[] groups keyed to the 42 grammar entries they drill;
   a shared pool （状语从句 covers both 状语 entries, 非谓语动词 all
   four 非谓语 entries…) counts for each point it can serve. Points
   absent here （句子主干/插入语） have no bank questions yet and go
   straight to AI. english.json itself is untouched. */
const EN_GRAMMAR_BANK_GROUPS = {
  g1: ['时态与语态'], g2: ['时态与语态'], g3: ['时态与语态'],
  g4: ['被动语态'], g5: ['情态动词表推测'], g29: ['情态动词表推测'],
  g40: ['系动词与感官动词'],
  g6: ['名词性从句'], g7: ['定语从句'], g8: ['定语从句'],
  g9: ['状语从句'], g10: ['状语从句'],
  g11: ['虚拟语气'], g12: ['虚拟语气'], g36: ['as 的多重用法'],
  g13: ['非谓语动词'], g14: ['非谓语动词'], g15: ['非谓语动词'],
  g16: ['非谓语动词'], g17: ['独立主格结构'], g39: ['宾语补足语'],
  g42: ['介词 + doing'],
  g18: ['比较结构'], g35: ['倍数与增减表达'], g19: ['倒装句'],
  g20: ['强调句'], g21: ['it 形式主语'], g22: ['there be 句型'],
  g23: ['否定转移'], g24: ['省略与反意疑问句'],
  g41: ['do 强调与代替'],
  g25: ['主谓一致'], g26: ['冠词'], g27: ['代词指代'],
  g28: ['连接词与逻辑关系'], g30: ['并列连词搭配'],
  g31: ['介词高频搭配'], g32: ['动词短语固定搭配'],
  g33: ['构词法与词性转换'], g34: ['限定词辨析'],
};
function enGrammarBankPool(bank, grammarId, difficulty) {
  const groups = EN_GRAMMAR_BANK_GROUPS[grammarId] || [];
  const all = (bank || []).filter(it =>
    it && it.type === 'grammar' && groups.includes(it.group));
  const fit = all.filter(it => it.difficulty === difficulty);
  return fit.length ? fit : all;
}
function enGrammarBankCount(bank, grammarId) {
  const groups = EN_GRAMMAR_BANK_GROUPS[grammarId] || [];
  return (bank || []).filter(it =>
    it && it.type === 'grammar' && groups.includes(it.group)).length;
}
function enPointShortTitle(title) {
  return String(title || '').split(/[：:]/)[0].trim();
}
/* 错题重练 grade: counts into the stats like a normal try; 做对
   removes the entry, 做错 keeps it and refreshes its date (never a
   duplicate) — the english twin of math recordGrade's wrongId path */
function enApplyRedoGrade(stats, wrongId, ok, today, meta) {
  enRecordStats(stats, ok, Object.assign({}, meta, { today }));
  if (ok) {
    stats.wrong = stats.wrong.filter(w => w.id !== wrongId);
  } else {
    const w = stats.wrong.find(x => x.id === wrongId);
    if (w) w.date = today;
  }
  return stats;
}
/* 收藏题 identity: bank questions by id+blank, AI questions by their
   own text — toggling the same question twice un-favorites it */
function enFavKey(e) {
  if (!e) return '';
  if (e.bankId) return 'bank:' + e.bankId + ':' + (e.blank || 0);
  return 'ai:' + (e.kind || '') + ':' + (e.blank || 0) + ':' +
    String(e.passage || '').slice(0, 120) + '|' +
    String(e.stem || '').slice(0, 160);
}
function enToggleFav(stats, entry) {
  const k = enFavKey(entry);
  if (!Array.isArray(stats.favorites)) stats.favorites = [];
  if (stats.favorites.some(f => enFavKey(f) === k)) {
    stats.favorites = stats.favorites.filter(f => enFavKey(f) !== k);
    return false;
  }
  stats.favorites.push(entry);
  while (stats.favorites.length > 100) stats.favorites.shift();
  return true;
}
/* ---- 今日推荐抽题计划 (V6.1, pure): fill `n` graded items
   weighted toward the weak 题型/语法点. 题库优先 — grammar/cloze
   come from the bank (never repeating a seen bank id while unseen
   ones remain); AI only fills what the bank cannot serve: 阅读/
   翻译 (no bank questions at all) and a weak point with no bank
   questions. Without any weak data yet （练满 3 题才算） the plan
   stays on bank grammar/cloze. A cloze passage counts its blanks
   and a reading piece its 3 questions, so the last unit may run
   past n — the session total follows the actual unit. ---- */
function enWeakness(s) {
  return s && s.total >= 3 ? 1 - s.ok / s.total : 0;
}
function enRecommendPlan(stats, bank, n, difficulty, hasKey, rng, seenIds) {
  const rand = rng || Math.random;
  const seen = new Set(seenIds || []);
  const pickWeighted = (cands) => {
    let sum = 0;
    for (const c of cands) sum += c.w;
    let r = rand() * sum;
    for (const c of cands) { r -= c.w; if (r < 0) return c; }
    return cands[cands.length - 1];
  };
  const byKind = (stats && stats.byKind) || {};
  const byPoint = (stats && stats.byPoint) || {};
  const hasWeak = ['grammar', 'cloze', 'reading', 'translation']
    .some(k => byKind[k] && byKind[k].total >= 3) ||
    Object.values(byPoint).some(s => s.total >= 3);
  const bankOf = (type) => (bank || []).filter(it => it && it.type === type);
  const diffFit = (it) => it.difficulty === difficulty ? 1.5 : 0.7;
  const specs = [];
  let size = 0;
  while (size < n) {
    const kinds = [];
    if (bankOf('grammar').length || hasKey) {
      kinds.push({ kind: 'grammar',
        w: hasWeak ? 1 + 3 * enWeakness(byKind.grammar) : 3 });
    }
    if (bankOf('cloze').length || hasKey) {
      kinds.push({ kind: 'cloze',
        w: hasWeak ? 1 + 3 * enWeakness(byKind.cloze) : 2 });
    }
    if (hasKey && hasWeak) {
      kinds.push({ kind: 'reading', w: 1 + 3 * enWeakness(byKind.reading) });
      kinds.push({ kind: 'translation',
        w: 1 + 3 * enWeakness(byKind.translation) });
    }
    if (!kinds.length) break;
    const kind = pickWeighted(kinds).kind;
    let spec = null;
    if (kind === 'reading' || kind === 'translation') {
      spec = { kind, source: 'ai', size: kind === 'reading' ? 3 : 1 };
    } else {
      let pool = bankOf(kind).filter(it => !seen.has(it.id));
      if (!pool.length && hasKey) {
        spec = { kind, source: 'ai', size: kind === 'cloze' ? 5 : 1 };
      } else {
        if (!pool.length) pool = bankOf(kind); /* no AI: cycle the bank */
        const cands = pool.map(it => ({
          it,
          w: diffFit(it) * (kind === 'grammar'
            ? 1 + 3 * enWeakness(byPoint[enPointKey(it.group)]) : 1),
        }));
        /* a weak point the bank cannot serve joins as an AI
           candidate, weighted like a weak bank question */
        if (kind === 'grammar' && hasKey) {
          for (const key of Object.keys(EN_POINT_ID_BY_KEY)) {
            const wk = enWeakness(byPoint[key]);
            if (wk > 0) {
              cands.push({ aiPoint: EN_POINT_ID_BY_KEY[key],
                w: 1.5 * (1 + 3 * wk) });
            }
          }
        }
        const got = pickWeighted(cands);
        if (got.aiPoint) {
          spec = { kind: 'grammar', source: 'ai', pointId: got.aiPoint, size: 1 };
        } else {
          seen.add(got.it.id);
          spec = {
            kind, source: 'bank', bankId: got.it.id,
            size: kind === 'cloze'
              ? Math.max(1, (got.it.questions || []).length) : 1,
          };
        }
      }
    }
    specs.push(spec);
    size += spec.size;
  }
  return specs;
}
/* A bank 解析拆成提示 must never name the answer: the correct
   option's text is blanked out wherever it appears （考点 lines love
   to write the collocation itself, e.g. depend on), and any
   「选 X / 答案是 X」 phrasing is dropped. */
function enSanitizeHint(text, item) {
  let t = String(text || '');
  const opt = item && item.options && item.answer
    ? String(item.options['ABCD'.indexOf(item.answer)] || '').trim() : '';
  if (opt) {
    const escRe = opt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp('(^|[^A-Za-z])' + escRe + '(?![A-Za-z])', 'gi'),
      (m, pre) => pre + '＿＿');
  }
  t = t.replace(/(选|答案[是为：:]?|故选)\s*[A-D]\b/g, '＿＿');
  return t.trim();
}
function enExplanationParts(explanation) {
  const parts = {};
  for (const line of String(explanation || '').split('\n')) {
    const m = line.trim().match(/^(考点|为什么对|为什么错|套路|注意|要点)[:：]\s*([\s\S]*)$/);
    if (m && !parts[m[1]]) parts[m[1]] = m[2].trim();
  }
  return parts;
}
/* Three local hints without any AI key: 思路方向 (from the kind /
   group, no 解析 content) → 关键一步 （考点 line, sanitized) →
   接近完整方法 （套路/注意/为什么对 line, sanitized). Translation
   never quotes its 解析 (it carries the reference wording) — pure
   method steps instead. */
function enLocalHints(unit, item, idx) {
  const kind = (unit && unit.kind) || 'grammar';
  const group = (unit && unit.group) || '';
  const parts = enExplanationParts(item && item.explanation);
  const clean = (s) => enSanitizeHint(s, item);
  let h1, h2, h3;
  if (kind === 'translation') {
    h1 = '先找句子主干：谁（主语）做了什么（谓语），其余都是修饰。';
    h2 = '关键一步：把从句和非谓语结构圈出来，想清它们修饰谁、表什么关系（时间/原因/让步）。';
    h3 = '接近完整方法：先译主干，再把修饰成分按中文语序补回去；生词先猜大意，别卡在单个词上。';
  } else if (kind === 'cloze') {
    h1 = '先看这个空在文中的作用：是连接前后句的逻辑词，还是和前后词构成固定搭配？读空的前后一句再选。';
    h2 = parts['考点'] ? '关键一步：这空考的是「' + clean(parts['考点']) + '」，先按这个方向排除。'
      : '关键一步：把四个选项分别代回空里读一遍，看哪个和前后句的意思、搭配都顺。';
    h3 = parts['套路'] ? '接近完整方法：' + clean(parts['套路'])
      : parts['注意'] ? '接近完整方法：' + clean(parts['注意'])
      : '接近完整方法：先定逻辑关系（转折/因果/举例/递进），再看固定搭配，最后用排除法剩一个。';
  } else if (kind === 'newtype') {
    h1 = '先看空缺处前后句在说什么：这一段的中心意思是什么，空缺处需要承上还是启下？';
    h2 = parts['考点'] ? '关键一步：这题考的是「' + clean(parts['考点']) + '」，先按这个方向排除。'
      : '关键一步：找代词指代、连接词和重复出现的关键词，选项要和前后句衔接得上。';
    h3 = parts['套路'] ? '接近完整方法：' + clean(parts['套路'])
      : '接近完整方法：逐个选项代回空里读一遍，意思断裂、指代不明、和段落中心无关的先排除。';
  } else if (kind === 'reading') {
    h1 = '先分清题型：主旨、细节、推断还是词义？不同题型回原文找的位置不一样。';
    h2 = parts['考点'] ? '关键一步：这题考的是「' + clean(parts['考点']) + '」，带着题干关键词回原文定位。'
      : '关键一步：圈出题干关键词，回原文找对应的那一句，答案一般就在那句附近。';
    h3 = parts['套路'] ? '接近完整方法：' + clean(parts['套路'])
      : '接近完整方法：把每个选项和原文对照，原文没提的、说反的、太绝对的都先排除。';
  } else {
    h1 = group
      ? '先定考点类型：这题属于「' + group + '」。看空格在句中作什么成分、前后跟什么词搭配，别急着逐个试选项。'
      : '先看空格在句中作什么成分、前后跟什么词搭配，别急着逐个试选项。';
    h2 = parts['考点'] ? '关键一步：这题考的是「' + clean(parts['考点']) + '」，先按这个方向排除。'
      : '关键一步：把四个选项分别代回空格读一遍，看哪个结构完整、搭配成立。';
    h3 = parts['套路'] ? '接近完整方法：' + clean(parts['套路'])
      : parts['注意'] ? '接近完整方法：' + clean(parts['注意'])
      : parts['为什么对'] ? '接近完整方法：' + clean(parts['为什么对'])
      : '接近完整方法：先排除结构不成立的，再在剩下的里面比意思和搭配。';
  }
  return [h1, h2, h3];
}
const EN_HINT_LEVELS = [
  '只给思路方向：点明这是什么题型/考点、第一步应该想什么，不给具体搭配和答案。',
  '给关键一步：指出要看的结构或搭配关系，但不要把题做完。',
  '给接近完整的方法：列出主要判断步骤（每步看什么），但不写出最终答案。',
];
function buildEnHintPrompt(ctx, level, prevHints) {
  const system = '你是考研英语二老师，给学生分级提示：只启发，不代做，绝不泄露最终答案（不说选哪个字母、不直接写出正确选项或参考译文）。学生英语基础较弱，提示用中文、说得直白。';
  let user = '题型：' + (ENP_KIND_LABEL[ctx.kind] || ctx.kind) +
    (ctx.group ? '（' + ctx.group + '）' : '') + '\n';
  if (ctx.passage) {
    user += '短文：\n' + ctx.passage + '\n';
    if (ctx.blank) user += '现在做的是第 ' + ctx.blank + ' 空。\n';
  }
  if (ctx.stem) user += '题目：' + ctx.stem + '\n';
  if (ctx.options && ctx.options.length) {
    user += '选项：' + ctx.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('  ') + '\n';
  }
  if (ctx.answer) user += '参考答案（仅供你把握方向，绝不能告诉学生）：' + ctx.answer + '\n';
  if (ctx.reference) user += '参考译文（仅供你把握方向，绝不能告诉学生）：' + ctx.reference + '\n';
  if (ctx.explanation) user += '参考解析（仅供你把握方向，不要照抄，不要泄露最终答案）：\n' + ctx.explanation + '\n';
  if (prevHints.length) {
    user += '已经给过的提示：\n' + prevHints.map((h, i) => '提示' + (i + 1) + '：' + h).join('\n') + '\n';
  }
  user += '现在给第 ' + level + ' 级提示，要求：' + EN_HINT_LEVELS[level - 1] + '\n' +
    '只输出提示本身，一到三句话，不要重复题目，不要 markdown 代码围栏。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

/* ---- V6.2 内容扩展 (pure): 方法卡同类题 / 写作练 / 每日一句 ---- */
/* a method card's 同类题 kind follows its group: 阅读理解 cards
   drill a reading question, 完形 a cloze blank, 新题型 a 七选五/
   小标题 choice, 翻译 a translation sentence — always ONE graded
   item per generation, so a card review stays a quick check */
function enMethodKind(card) {
  const g = (card && card.group) || '';
  if (g === '完形填空') return 'cloze';
  if (g === '新题型') return 'newtype';
  if (g === '翻译') return 'translation';
  return 'reading';
}
function buildEnMethodPrompt(card, difficulty) {
  const kind = enMethodKind(card);
  const level = difficulty === '中档'
    ? '难度中档：可以有一点干扰项和长一点的句子，但不要超纲。'
    : '难度基础：句子短、结构清楚，干扰项不要太绕。';
  const common = '你是考研英语二命题老师。学生英语基础较弱，目标是过单科线。' +
    '词汇控制在考研英语二大纲内，句子别太长。' + level +
    '只输出一个 JSON 对象，不要 markdown 代码块，不要任何解释文字。' +
    '解析用中文，分行写，行首标签固定用「考点：」「为什么对：」「为什么错：」「套路：」，' +
    '行与行之间用 \\n 分隔；为什么错要逐个说明其他选项为什么不对；' +
    '套路一句要扣住下面这张方法卡的套路，让学生做完能对上卡片。';
  const cardText = '方法卡：「' + card.title + '」（' + card.group + '）\n' +
    '本质：' + String(card.essence || '').trim() + '\n' +
    '题干特征：' + String(card.features || '').trim() + '\n' +
    '固定套路：\n' + String(card.methods || '').trim() + '\n' +
    '口诀：' + String(card.mnemonic || '').trim() + '\n' +
    '请只针对这张卡的方法出一道同类题：考的必须是这个方法，不要考别的题型，不要照抄卡片例题。';
  const schemas = {
    reading: '出一篇阅读小篇：英文短文约 100-140 词，话题贴近校园/社会/科技，只出 1 道四选一小题，' +
      '题型必须正是这张卡的方法（如主旨题就问主旨、词义题就划词问意思）。' +
      'JSON 格式：{"passage":"英文短文","stem":"英文题干","options":["选项A","选项B","选项C","选项D"],"answer":"B","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}。' +
      'answer 只写正确选项的字母。先自己核对答案在文中确有依据、唯一正确再输出。',
    cloze: '出一篇完形短文：英文约 70-100 词，只挖 1 个空，空位在文中写成 (1) ___，' +
      '这个空必须正是这张卡的方法所考的点（如逻辑关系词就挖连接词、词汇辨析就挖近义词）。四选一。' +
      'JSON 格式：{"passage":"英文短文，含 (1) ___ 空位","stem":"","options":["选项A","选项B","选项C","选项D"],"answer":"A","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}。' +
      'answer 只写字母。先自己核对答案唯一正确再输出。',
    newtype: '出一道新题型题，按这张卡的方法二选一：卡是「新题型七选五」就写英文短文约 90 词、挖 1 个空写成 ___，' +
      '四个选项是四个英文句子（只有一个能填回空里、与前后衔接）；卡是「新题型小标题」就写一个英文段落约 80 词，' +
      '四个选项是四个英文小标题（只有一个概括段落中心），题干写 Which of the following is the best title for the paragraph?' +
      'JSON 格式：{"passage":"英文短文或段落","stem":"英文题干（七选五可留空）","options":["选项A","选项B","选项C","选项D"],"answer":"C","explanation":"考点：...\\n为什么对：...\\n为什么错：...\\n套路：..."}。' +
      'answer 只写字母。先自己核对答案唯一正确再输出。',
    translation: '出一道英译汉翻译题：一句英文长句（15-25 词，含一个从句或非谓语结构，正好能用这张卡的拆分方法），' +
      '给出参考译文和要点解析。' +
      'JSON 格式：{"stem":"英文原句","reference":"参考译文（中文）","explanation":"考点：...\\n要点：主干是...，从句/非谓语...\\n套路：..."}。' +
      '解析讲清句子主干、从句/非谓语怎么拆、关键词怎么译。',
  };
  return [
    { role: 'system', content: common },
    { role: 'user', content: cardText + '\n' + schemas[kind] },
  ];
}
/* tolerant parse of a 方法卡同类题 reply; choice kinds accept a
   questions[0] wrapper too, translation reuses parseEnAI */
function parseEnMethodAI(text, kind) {
  if (kind === 'translation') return parseEnAI(text, 'translation');
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (str) => {
    let j;
    try { j = JSON.parse(str); } catch (e) { return null; }
    if (!j || typeof j !== 'object') return null;
    const inner = Array.isArray(j.questions) && j.questions.length
      ? j.questions[0] : (Array.isArray(j.blanks) && j.blanks.length
        ? j.blanks[0] : null);
    const q = enParseChoice(inner || j, false);
    if (!q) return null;
    const passage = String(j.passage || j.text || '').trim();
    const stem = q.stem || String(j.stem || j.question || '').trim();
    if (!passage && !stem) return null;
    return {
      passage, stem, options: q.options, answer: q.answer,
      explanation: q.explanation,
    };
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) r = tryParse(m[0]);
  return r || null;
}
/* ---- 写作练： AI 出小作文题 + AI 批改 (15 分制, 英语二小作文
   满分) ---- */
function enWordCount(text) {
  const m = String(text || '').match(/[A-Za-z]+(?:['-][A-Za-z]+)*|\d+(?:[.,]\d+)?/g);
  return m ? m.length : 0;
}
function buildEnWritingTaskPrompt(difficulty, avoidType) {
  const level = difficulty === '中档'
    ? '情境可以稍复杂一点，要点之间带一点转折，但要求必须写得清楚。'
    : '情境简单、贴近校园生活，要点直白，不要绕弯。';
  const system = '你是考研英语二命题老师。学生英语基础较弱，目标是过单科线，写作走保分路线。' +
    '只输出一个 JSON 对象，不要 markdown 代码块，不要任何解释文字。';
  const user = '出一道英语二小作文题：从书信（邀请/道歉/建议/感谢/投诉/申请/推荐）、通知、会议纪要里选一种' +
    (avoidType ? '（不要再出「' + avoidType + '」，换一种）' : '') +
    '，约 100 词（80-120 词）。' + level +
    '题目用中文写情境和要求，学生不用猜：情境一两句说清谁写给谁、为什么写；' +
    '要求 2-3 条，每条一个要点。署名统一用 Li Ming，不要让学生写真名。' +
    'JSON 格式：{"type":"邀请信","title":"邀请外教参加英语角","situation":"中文情境：你是学生会成员李明，想邀请外教 Smith 教授参加下周五的英语角活动。",' +
    '"requirements":["说明活动的时间和地点","介绍活动内容","表达希望对方参加，并请对方回复"]}。' +
    'type 只写文体名，title 一句话，requirements 是字符串数组。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
function parseEnWritingTask(text) {
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (str) => {
    let j;
    try { j = JSON.parse(str); } catch (e) { return null; }
    if (!j || typeof j !== 'object') return null;
    const situation = String(j.situation || j.prompt || j.task || '').trim();
    let reqs = Array.isArray(j.requirements) ? j.requirements
      : Array.isArray(j.points) ? j.points : [];
    reqs = reqs.map(r => String(r || '').trim()).filter(Boolean).slice(0, 4);
    if (!situation && !reqs.length) return null;
    return {
      type: String(j.type || '小作文').trim() || '小作文',
      title: String(j.title || '').trim(),
      situation, requirements: reqs,
    };
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) r = tryParse(m[0]);
  return r || null;
}
/* ---- 2027 英语二作文真题（考生回忆版，非官方原卷；2026-12-22
   收录，题面经新东方/希赛两处回忆版交叉核对一致）: built into
   the 写作练 so they open without an AI key; grading reuses the
   AI flow below with each task's own word target and full score
   （小作文 10 分 / 大作文 15 分）. 大作文百分比是多选占比、合计
   超 100%，按排序/比较写，不是构成占比——题面里明说，批改
   prompt 也带上这条，免得 AI 按构成占比批。 ---- */
const EN_EXAM_WRITING_TASKS = {
  small: {
    type: '2027 真题 · 小作文（考生回忆版）',
    title: '给 Jack 的回信',
    situation: 'Directions: Suppose you and Jack are working on a project together, and he has sent you an email, saying he may have to quit due to a tight schedule. Write him a reply to',
    requirements: [
      'express your desire to continue the collaboration（表达希望继续合作）',
      'suggest what can be done next（提出后续安排建议）',
      '约 100 词；不要写自己的真名，署名用 Li Ming；不要写地址',
    ],
    targetWords: 100, wordRange: '80-120', fullScore: 10, passScore: 6,
    note: '考生回忆版，非官方原卷。',
  },
  big: {
    type: '2027 真题 · 大作文（考生回忆版）',
    title: '新生适应所选专业的方式（图表作文）',
    situation: 'Write an essay based on the chart below. 图表：某高校新生适应所选专业的方式——读专业相关书籍 52.7%、参加相关社团 44.5%、听讲座/参加竞赛 43.0%、实践活动 35.6%、制定学习计划 33.9%。',
    requirements: [
      'describe and interpret the chart（描述并解读图表：抓最高项与最低项对比）',
      'give your comments（给出评论/原因分析）',
      '约 150 词，写在答题卡上（15 分）',
      '注意：百分比是多选占比、合计超过 100%，按排序/比较来写，不要当构成占比',
    ],
    targetWords: 150, wordRange: '120-180', fullScore: 15, passScore: 9,
    note: '考生回忆版，非官方原卷；图表为文字转述。',
  },
};
function buildEnWritingGradePrompt(task, text, wordCount) {
  const fullScore = task.fullScore || 15;
  const targetWords = task.targetWords || 100;
  const wordRange = task.wordRange || '80-120';
  const system = '你是考研英语二写作老师，批改作文。学生英语基础较弱，目标是过单科线：' +
    '点评用中文、直白、保分导向——先肯定能拿分的地方，再抓最影响分数的错误，' +
    '改法只给简单、拿得准的表达，不要炫高级词汇长难句。' +
    '只输出一个 JSON 对象，不要 markdown 代码块，不要任何解释文字。';
  const user = '题目（' + task.type + (task.title ? ' · ' + task.title : '') + '）：\n' +
    (task.situation ? '情境：' + task.situation + '\n' : '') +
    (task.requirements && task.requirements.length
      ? '要求：\n' + task.requirements.map((r, i) => (i + 1) + '. ' + r).join('\n') + '\n' : '') +
    '字数要求约 ' + targetWords + ' 词（' + wordRange + ' 词），学生实际写了 ' + wordCount + ' 词。\n' +
    (task.note ? '题面说明：' + task.note + '\n' : '') +
    '学生作文：\n' + text + '\n' +
    '请批改，JSON 格式：{"score":9,"comment":"中文总评：内容是否扣题、结构、语言，三方面各一句",' +
    '"errors":[{"original":"学生原句（照抄）","fixed":"改好的句子（简单表达）","why":"中文说明为什么错、记住什么"}],' +
    '"suggestions":["改写建议：把哪句换成什么保分表达，中文说明+英文例句"],' +
    '"model":"参考范文，约 ' + targetWords + ' 词，简单句为主，学生能套用"}。' +
    'score 是 0-' + fullScore + ' 分（本题满分 ' + fullScore + ' 分），可以带 .5；按内容、结构、语言综合给，' +
    '字数明显不足或跑题要扣分并在 comment 里说清。errors 最多 6 条，只挑最重要、最常犯的，' +
    '没有明显错误就给空数组。suggestions 2-3 条。model 范文要覆盖题目全部要求' +
    (task.fullScore === 10 ? '，署名 Li Ming' : '') + '。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
/* tolerant parse of the grading reply: a 百分制 score (>15) is
   folded back to the 15 分制， error/suggestion shapes vary */
function parseEnWritingGrade(text, fullScore) {
  const maxScore = fullScore || 15;
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (str) => {
    let j;
    try { j = JSON.parse(str); } catch (e) { return null; }
    if (!j || typeof j !== 'object') return null;
    let score = typeof j.score === 'number' ? j.score
      : parseFloat(String(j.score || '').replace(/[^\d.]/g, ''));
    if (!isFinite(score)) return null;
    if (score > 20 && score <= 100) score = score / 100 * maxScore;
    score = Math.max(0, Math.min(maxScore, Math.round(score * 2) / 2));
    const errors = (Array.isArray(j.errors) ? j.errors : [])
      .map(e => {
        if (!e || typeof e !== 'object') return null;
        const original = String(e.original || e.wrong || e.sentence || '').trim();
        const fixed = String(e.fixed || e.correct || e.correction || '').trim();
        const why = String(e.why || e.reason || e.explanation || '').trim();
        return (original || fixed) ? { original, fixed, why } : null;
      }).filter(Boolean).slice(0, 8);
    let suggestions = Array.isArray(j.suggestions) ? j.suggestions
      : Array.isArray(j.advice) ? j.advice
      : typeof j.suggestions === 'string' ? j.suggestions.split('\n') : [];
    suggestions = suggestions.map(x => String(x || '').trim())
      .filter(Boolean).slice(0, 5);
    return {
      score,
      comment: String(j.comment || j.overall || '').trim(),
      errors, suggestions,
      model: String(j.model || j.modelEssay || j.sample || '').trim(),
    };
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) r = tryParse(m[0]);
  return r || null;
}
/* ---- 翻译每日一句： built-in bank of 30 self-authored long
   sentences （大纲词汇）, picked deterministically by local date
   so the same day always shows the same sentence — offline, no
   key needed, and the 解析 is written once and stays correct ---- */
const EN_DAILY_BANK = [
  { en: 'The students who take part in regular exercise tend to perform better in exams than those who spend all day sitting in front of a screen.', zh: '经常参加锻炼的学生，考试表现往往比那些整天坐在屏幕前的学生更好。', trunk: 'The students tend to perform better in exams than those（学生往往比那些人考得好）', clause: 'who take part in regular exercise 修饰 students；who spend all day sitting… 修饰 those，两个定语从句对照', words: [['take part in', '参加'], ['tend to', '往往'], ['perform', '表现']] },
  { en: 'Although online courses make learning more convenient, they cannot completely replace the face-to-face communication that helps students stay motivated.', zh: '尽管网课让学习更方便，但它们无法完全取代面对面交流，而这种交流能帮助学生保持学习动力。', trunk: 'they cannot completely replace the face-to-face communication（它们无法完全取代面对面交流）', clause: 'Although… 让步状语从句；that helps students stay motivated 定语从句修饰 communication', words: [['convenient', '方便的'], ['replace', '取代'], ['motivated', '有动力的']] },
  { en: 'Faced with a growing number of choices, many young people find it difficult to decide what they really want to do after graduation.', zh: '面对越来越多的选择，许多年轻人发现很难决定毕业后自己真正想做什么。', trunk: 'many young people find it difficult to decide…（许多年轻人发现很难决定……）', clause: 'Faced with… 过去分词作状语；it 是形式宾语，to decide 是真宾语；what… 宾语从句', words: [['faced with', '面对'], ['a growing number of', '越来越多的'], ['graduation', '毕业']] },
  { en: 'It is widely believed that reading a little every day is more effective than trying to memorize a large number of words in one night.', zh: '人们普遍认为，每天读一点比试图在一夜之间记住大量单词更有效。', trunk: 'It is widely believed that…（人们普遍认为……）', clause: 'it 形式主语，that 从句是真主语；reading… 动名词作主语，与 trying… 作比较', words: [['widely', '广泛地'], ['effective', '有效的'], ['memorize', '记住']] },
  { en: 'The new library, which was built to provide students with a quiet place to study, has attracted more visitors than expected since it opened last month.', zh: '这座为给学生提供安静学习场所而建的新图书馆，自上月开放以来吸引的访客比预期的更多。', trunk: 'The new library has attracted more visitors than expected（新图书馆吸引的访客比预期的多）', clause: 'which was built… 非限定定语从句；to provide… 表目的；since it opened 时间状语', words: [['provide sb with sth', '为某人提供某物'], ['expected', '预期的'], ['attract', '吸引']] },
  { en: 'If you keep making the same mistakes in writing, it is necessary to find out why they happen instead of simply memorizing more model essays.', zh: '如果你在写作中总是犯同样的错误，就有必要找出错误发生的原因，而不是只背更多范文。', trunk: 'it is necessary to find out why they happen（有必要找出错误发生的原因）', clause: 'If… 条件状语；why… 宾语从句；instead of doing 而不是做某事', words: [['keep doing', '一直做'], ['necessary', '必要的'], ['model essay', '范文']] },
  { en: 'The more carefully you read the question, the less likely you are to choose an answer that the passage never mentions.', zh: '题目读得越仔细，就越不容易选到文章根本没提到的选项。', trunk: 'The more carefully you read…, the less likely you are to choose an answer（越仔细读，越不容易选错）', clause: 'the more…，the less… 越……越……；that the passage never mentions 定语从句修饰 answer', words: [['carefully', '仔细地'], ['likely', '可能的'], ['mention', '提及']] },
  { en: 'Many teachers point out that students often lose marks not because they know too little, but because they fail to express their ideas clearly.', zh: '许多老师指出，学生丢分常常不是因为知道得太少，而是因为没能把想法表达清楚。', trunk: 'Many teachers point out that students often lose marks（许多老师指出学生常常丢分）', clause: 'not because…，but because… 不是因为……而是因为……；fail to do 没能做成', words: [['point out', '指出'], ['lose marks', '丢分'], ['express', '表达']] },
  { en: 'When choosing a major, students should consider not only what they are interested in, but also whether they can find a suitable job in the future.', zh: '选择专业时，学生不仅应考虑自己的兴趣，还应考虑将来能否找到合适的工作。', trunk: 'students should consider not only…，but also…（学生不仅应考虑……，还应考虑……）', clause: 'When choosing… 省略主语的时间状语；what… / whether… 两个宾语从句', words: [['major', '专业'], ['suitable', '合适的'], ['consider', '考虑']] },
  { en: 'Only when we learn to manage our time wisely can we finish our daily tasks without feeling too much pressure.', zh: '只有学会明智地管理时间，我们才能在没有太大压力的情况下完成日常任务。', trunk: 'Only when… can we finish our daily tasks（只有……，我们才能完成日常任务）', clause: 'Only + 状语从句放句首，主句部分倒装 can we；without doing 没有做某事', words: [['manage', '管理'], ['wisely', '明智地'], ['pressure', '压力']] },
  { en: 'The method that was recommended by the teacher has proved useful for students who have difficulty remembering new words.', zh: '老师推荐的这种方法，已被证明对记单词有困难的学生很有用。', trunk: 'The method has proved useful for students（这种方法已被证明对学生有用）', clause: 'that was recommended… 定语从句；who have difficulty… 定语从句；have difficulty doing 做某事有困难', words: [['recommend', '推荐'], ['prove', '证明是'], ['difficulty', '困难']] },
  { en: 'As technology develops, more and more people prefer to pay by phone rather than carry cash when they go shopping.', zh: '随着技术发展，越来越多的人购物时更愿意用手机支付，而不是带现金。', trunk: 'more and more people prefer to pay by phone rather than carry cash（越来越多的人更愿意手机支付）', clause: 'As… 随着……；when they go shopping 时间状语；prefer to do rather than do 宁愿做……而不做……', words: [['develop', '发展'], ['prefer', '更喜欢'], ['cash', '现金']] },
  { en: 'What matters most in learning a language is not how many words you know, but whether you can use them in real situations.', zh: '学语言最重要的是什么，不是你知道多少单词，而是你能否在真实情境中使用它们。', trunk: 'What matters most… is not…，but…（最重要的是……，不是……而是……）', clause: 'What… 主语从句；how many… / whether… 作表语成分对照', words: [['matter', '重要'], ['situation', '情境'], ['real', '真实的']] },
  { en: 'He spent so much time playing games that he had little energy left for his studies at the end of the term.', zh: '他花了太多时间玩游戏，以至于学期末几乎没有精力学习了。', trunk: 'He spent so much time playing games that…（他花了太多时间玩游戏，以至于……）', clause: 'so…that… 结果状语；spend time doing 花时间做；left 作后置定语修饰 energy', words: [['spend', '花费'], ['energy', '精力'], ['term', '学期']] },
  { en: 'The small town where he grew up has changed a lot since a high-speed railway station was built there five years ago.', zh: '他长大的那个小镇，自五年前那里建了高铁站以来，已经发生了很大变化。', trunk: 'The small town has changed a lot（小镇发生了很大变化）', clause: 'where he grew up 定语从句；since… 时间状语；was built 被动语态', words: [['grow up', '长大'], ['high-speed', '高速的'], ['railway', '铁路']] },
  { en: 'The school has opened the gym in the evening so that students who have classes during the day can also exercise regularly.', zh: '学校晚上开放体育馆，以便白天有课的学生也能经常锻炼。', trunk: 'The school has opened the gym in the evening（学校晚上开放体育馆）', clause: 'so that… 目的状语（以便）；who have classes… 定语从句修饰 students', words: [['gym', '体育馆'], ['regularly', '经常地'], ['exercise', '锻炼']] },
  { en: 'If I had known the importance of English earlier, I would have spent more time reading and listening every day.', zh: '如果我早点知道英语的重要性，我每天就会花更多时间阅读和听力了。', trunk: 'If I had known…，I would have spent more time…（如果当时知道，就会花更多时间）', clause: '与过去事实相反的虚拟语气：had done / would have done', words: [['importance', '重要性'], ['earlier', '更早地'], ['spend time doing', '花时间做']] },
  { en: 'Regular review makes it easier for students to remember what they have learned in class.', zh: '经常复习能让学生更容易记住课堂上学到的内容。', trunk: 'Regular review makes it easier for students to remember…（经常复习让学生更容易记住……）', clause: 'it 形式宾语，to remember 是真宾语；what they have learned 宾语从句', words: [['regular', '经常的'], ['review', '复习'], ['easier', '更容易的']] },
  { en: 'Since the price of the course is quite high, many students choose to learn by themselves with the help of free online materials.', zh: '由于这门课价格相当高，许多学生选择借助免费的网络资料自学。', trunk: 'many students choose to learn by themselves（许多学生选择自学）', clause: 'Since… 原因状语（因为）；with the help of 借助', words: [['price', '价格'], ['by themselves', '靠自己'], ['material', '资料']] },
  { en: 'The book written by a young teacher offers practical advice to students preparing for the entrance examination.', zh: '这本由一位年轻教师写的书，为正在准备入学考试的学生提供了实用建议。', trunk: 'The book offers practical advice to students（这本书为学生提供实用建议）', clause: 'written by… 过去分词作定语（被写）；preparing for… 现在分词作定语（正在准备）', words: [['practical', '实用的'], ['advice', '建议'], ['entrance examination', '入学考试']] },
  { en: 'Learning from mistakes is often more valuable than simply getting the right answer without understanding why it is correct.', zh: '从错误中学习往往比只是得到正确答案、却不理解它为什么正确更有价值。', trunk: 'Learning from mistakes is more valuable than getting the right answer（从错误中学习更有价值）', clause: '动名词作主语与比较对象；why… 宾语从句；without doing 没有做某事', words: [['valuable', '有价值的'], ['simply', '只是'], ['correct', '正确的']] },
  { en: 'Students whose parents encourage them to read widely usually develop a stronger interest in learning.', zh: '父母鼓励他们广泛阅读的学生，通常会对学习产生更强的兴趣。', trunk: 'Students usually develop a stronger interest in learning（学生通常对学习兴趣更强）', clause: 'whose parents encourage them… 定语从句，whose 表所属；encourage sb to do 鼓励某人做', words: [['encourage', '鼓励'], ['widely', '广泛地'], ['develop', '培养/形成']] },
  { en: 'Before making an important decision, it is wise to collect enough information and listen to different opinions.', zh: '做重要决定之前，明智的做法是收集足够的信息，并听取不同意见。', trunk: 'it is wise to collect enough information and listen to different opinions（明智的做法是收集信息、听取意见）', clause: 'Before making… 省略主语的时间状语；it 形式主语，to collect… 真主语', words: [['decision', '决定'], ['wise', '明智的'], ['opinion', '意见']] },
  { en: 'Plastic bags should be used less often because they cause serious pollution and take a long time to break down in nature.', zh: '塑料袋应该少用，因为它们造成严重污染，而且在自然界中需要很长时间才能分解。', trunk: 'Plastic bags should be used less often（塑料袋应该少用）', clause: 'because… 原因状语；should be used 情态动词被动；take a long time to do 花很长时间做', words: [['pollution', '污染'], ['break down', '分解'], ['nature', '自然界']] },
  { en: 'Whether a part-time job helps or harms a student\'s study depends largely on how much time it takes up.', zh: '兼职对学生的学习是帮助还是伤害，很大程度上取决于它占用多少时间。', trunk: 'Whether… depends largely on how much time it takes up（……取决于它占用多少时间）', clause: 'Whether… 主语从句；how much… 宾语从句作 on 的宾语；depend on 取决于', words: [['part-time', '兼职的'], ['largely', '很大程度上'], ['take up', '占用']] },
  { en: 'While some students prefer studying alone in a quiet room, others learn better when they discuss problems with their classmates.', zh: '有些学生喜欢独自在安静的房间学习，而另一些学生在与同学讨论问题时学得更好。', trunk: 'some students prefer studying alone, others learn better（有些喜欢独自学，另一些讨论时学得更好）', clause: 'While… 表对比（而）；when… 时间状语', words: [['alone', '独自'], ['discuss', '讨论'], ['classmate', '同学']] },
  { en: 'To improve his writing, he began to keep a diary in English, recording what happened to him every day.', zh: '为了提高写作，他开始用英语写日记，记录每天发生在他身上的事。', trunk: 'he began to keep a diary in English（他开始用英语写日记）', clause: 'To improve… 目的状语；recording… 现在分词作伴随状语；what… 宾语从句', words: [['improve', '提高'], ['diary', '日记'], ['record', '记录']] },
  { en: 'The report shows that the number of people who use public transport has increased faster than that of people who drive private cars.', zh: '报告显示，使用公共交通的人数增长得比开私家车的人数更快。', trunk: 'the number of people… has increased faster than that of people…（……的人数增长更快）', clause: 'who use… / who drive… 两个定语从句；that 代替 the number 避免重复', words: [['report', '报告'], ['public transport', '公共交通'], ['increase', '增加']] },
  { en: 'You will not make real progress in English unless you are willing to make mistakes and learn from them.', zh: '除非你愿意犯错误并从中学习，否则你的英语不会取得真正的进步。', trunk: 'You will not make real progress unless…（除非……，否则不会有真正的进步）', clause: 'unless = if not（除非）；be willing to do 愿意做某事', words: [['progress', '进步'], ['willing', '愿意的'], ['mistake', '错误']] },
  { en: 'It was not until he failed the exam that he realized how important it was to review lessons regularly.', zh: '直到考试不及格，他才意识到经常复习功课有多重要。', trunk: 'It was not until… that he realized…（直到……，他才意识到……）', clause: 'not until 强调句型；how important… 宾语从句；it 形式主语', words: [['fail', '不及格'], ['realize', '意识到'], ['regularly', '经常地']] },
];
function enDailyIndex(dateKey, count) {
  const n = count || EN_DAILY_BANK.length;
  const p = String(dateKey || '').split('-').map(x => parseInt(x, 10));
  if (p.length !== 3 || p.some(x => !isFinite(x))) return 0;
  const days = Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  return ((days % n) + n) % n;
}
function enDailySentence(dateKey) {
  return EN_DAILY_BANK[enDailyIndex(dateKey)];
}
/* 解析 text for the 错题本 entry, so a 没会 daily sentence can be
   redone like any translation wrong entry */
function enDailyExplainText(s) {
  return '考点：长难句拆分\n要点：主干——' + s.trunk +
    '\n要点：从句——' + s.clause +
    '\n套路：先找主干（谁做了什么），再把从句和修饰成分按中文语序补回去；关键词：' +
    s.words.map(w => w[0] + ' ' + w[1]).join('、') + '。';
}
/* ENP-PURE-END */
const EN_PRACTICE_KEY = 'zhaozhao.enPractice.v1';
/* favorites （收藏题， V6.0) and the V6.1 统计激励 fields (byKind
   题型 / byPoint 语法点 / daily 每日记录 / goalTarget+goalDone
   每日目标 / adaptive 难度自适应） joined the same save; older
   saves load with them defaulting empty, wrong/favorite entries
   keep their shape, and daily is never backfilled. V6.2 adds
   dailyTrans （翻译每日一句： date -> {ok, text, revealed}) to
   the same save — old saves simply have no daily sentence yet */
const enPStats = {
  total: 0, ok: 0, wrong: [], favorites: [],
  byKind: {}, byPoint: {}, daily: {}, goalTarget: 5, goalDone: [],
  adaptive: { on: true, streak: 0 },
  dailyTrans: {},
};
function loadEnPStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(EN_PRACTICE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.total === 'number') enPStats.total = raw.total;
    if (typeof raw.ok === 'number') enPStats.ok = raw.ok;
    if (Array.isArray(raw.wrong)) {
      enPStats.wrong = raw.wrong.filter(w =>
        w && (typeof w.stem === 'string' || typeof w.passage === 'string'));
    }
    if (Array.isArray(raw.favorites)) {
      enPStats.favorites = raw.favorites.filter(w =>
        w && (typeof w.stem === 'string' || typeof w.passage === 'string'));
    }
    enPStats.byKind = loadCountMap(raw.byKind);
    enPStats.byPoint = loadCountMap(raw.byPoint);
    enPStats.daily = loadCountMap(raw.daily);
    if ([3, 5, 10].includes(raw.goalTarget)) {
      enPStats.goalTarget = raw.goalTarget;
    }
    if (Array.isArray(raw.goalDone)) {
      enPStats.goalDone = raw.goalDone
        .filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
    }
    if (raw.adaptive && typeof raw.adaptive === 'object') {
      enPStats.adaptive.on = raw.adaptive.on !== false;
      if (typeof raw.adaptive.streak === 'number' &&
          isFinite(raw.adaptive.streak)) {
        enPStats.adaptive.streak =
          Math.max(-9, Math.min(9, Math.round(raw.adaptive.streak)));
      }
    }
    if (raw.dailyTrans && typeof raw.dailyTrans === 'object') {
      const out = {};
      for (const k of Object.keys(raw.dailyTrans).sort().slice(-400)) {
        const v = raw.dailyTrans[k];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
        out[k] = {
          ok: typeof v.ok === 'boolean' ? v.ok : null,
          text: typeof v.text === 'string' ? v.text : '',
          revealed: !!v.revealed,
        };
      }
      enPStats.dailyTrans = out;
    }
  } catch (e) { /* start clean */ }
}
function saveEnPStats() {
  try { localStorage.setItem(EN_PRACTICE_KEY, JSON.stringify(enPStats)); }
  catch (e) { /* won't persist */ }
}
loadEnPStats();
const enP = {
  source: 'bank',            // 'bank' 题库 | 'ai' AI 出题
  bankScope: 'grammar',      // grammar | cloze
  aiScope: 'grammar',        // grammar | cloze | reading | translation
  difficulty: '基础',
  status: 'idle',            // idle | loading | problem | error
  error: '', errorAct: '',   // errorAct 'settings' adds a 去填 key button
  unit: null, idx: 0,
  picked: null, revealed: false, graded: null,
  reviewId: null, justSwitched: null,
  favId: null,               // 收藏题 entry open in the review view (V6.0)
  redo: null,                // 错题重练 state (see enPStartRedo, V6.0)
  drill: '',                 // 按语法点专练 grammar id, '' = 不限 (V6.0)
  drillSeen: [],             // bank ids already drawn for this point
  diffManual: false,         // manual difficulty pick pauses 自适应 (V6.1)
  diffMsg: '',               // last adaptive switch notice (V6.1)
  recommend: null,           // 今日推荐 session (see enPStartRecommend, V6.1)
  hints: [], hintLoading: false, hintError: '', // 分级提示 (V6.0)
  /* 写作练 (V6.2): AI task -> draft -> AI grade, kept across scope
     switches so a draft is never lost by tapping another tab */
  write: {
    status: 'idle',          // idle|loading|writing|grading|done|error
    task: null, text: '', result: null,
    error: '', errorPhase: '', warn: '',
    counted: false, lastType: '', gen: 0,
  },
  dailyOpen: false,          // 翻译每日一句小卡展开 (V6.2, session only)
  elapsedSec: 0, timerKey: '', lastBankId: '',
  gen: 0,                    // 出题代次：慢的 AI 响应不覆盖新选择 (V5.9)
};
function enPCurItem() {
  return enP.unit ? enP.unit.items[enP.idx] : null;
}
function enPStartUnit(unit) {
  enP.unit = unit;
  enP.idx = 0;
  enP.picked = null;
  enP.revealed = false;
  enP.graded = null;
  enP.reviewId = null;
  enP.favId = null;
  enP.redo = null;
  enP.hints = [];
  enP.hintLoading = false;
  enP.hintError = '';
  enP.status = 'problem';
  enP.error = '';
  enP.errorAct = '';
  enP.elapsedSec = 0;
  enP.timerKey = 'enp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  timerStartNew(enP.timerKey);
}
function enPDrawBank() {
  enP.gen += 1; /* invalidate any AI generation still in flight */
  if (!enData) { enP.status = 'error'; enP.error = '题库加载中，请稍等再点出题。'; enP.errorAct = ''; render(); return; }
  let pool = enBankPool(enPracticeBank, enP.bankScope, enP.difficulty);
  if (!pool.length) {
    enP.status = 'error';
    enP.error = '题库里还没有这类题。';
    enP.errorAct = '';
    render();
    return;
  }
  if (pool.length > 1 && enP.lastBankId) {
    const rest = pool.filter(it => it.id !== enP.lastBankId);
    if (rest.length) pool = rest;
  }
  const item = pool[Math.floor(Math.random() * pool.length)];
  enP.lastBankId = item.id;
  enPStartUnit(enUnitFromBank(item));
  render();
}
function enPDrillPoint() {
  return enP.drill
    ? enBoards.grammar.find(g => g.id === enP.drill) || null : null;
}
/* 按语法点专练 (V6.0): bank questions for the point first (each
   drawn once before any repeat); when the bank runs out — or has
   none for this point — AI writes one for the point. No key and
   no bank question left: say so plainly instead of a stale 题. */
function enPDrawDrill(allowAI) {
  const point = enPDrillPoint();
  if (!point) { enP.drill = ''; enPGo(); return; }
  if (!enData) { enP.status = 'error'; enP.error = '题库加载中，请稍等再点出题。'; enP.errorAct = ''; render(); return; }
  enP.gen += 1; /* invalidate any AI generation still in flight */
  const pool = enGrammarBankPool(enPracticeBank, point.id, enP.difficulty);
  let unseen = pool.filter(it => !enP.drillSeen.includes(it.id));
  if (!unseen.length && pool.length && !aiCurrent().key) {
    enP.drillSeen = []; /* no AI to fall back on: cycle the bank */
    unseen = pool;
  }
  if (unseen.length) {
    let draw = unseen;
    if (draw.length > 1 && enP.lastBankId) {
      const rest = draw.filter(it => it.id !== enP.lastBankId);
      if (rest.length) draw = rest;
    }
    const item = draw[Math.floor(Math.random() * draw.length)];
    enP.lastBankId = item.id;
    enP.drillSeen.push(item.id);
    const unit = enUnitFromBank(item);
    unit.group = enPointShortTitle(point.title);
    enPStartUnit(unit);
    render();
    return;
  }
  if (allowAI === false) { enPIdlePlaceholder(); render(); return; }
  if (aiCurrent().key) { enPRunAI(point); return; }
  enP.status = 'error';
  enP.error = '「' + enPointShortTitle(point.title) +
    '」题库里还没有题。填了 AI key 就能按这个语法点出题。';
  enP.errorAct = 'settings';
  enP.unit = null;
  render();
}
async function enPRunAI(point, scopeOverride) {
  if (!aiCurrent().key) { openAISettings(true); return; }
  /* snapshot the selection + generation: if the user switches again
     while this request is in flight, its late reply must not land
     on top of the newer choice (V5.9) */
  const gen = ++enP.gen;
  const scope = point ? 'grammar' : (scopeOverride || enP.aiScope),
    difficulty = enP.difficulty;
  enP.status = 'loading';
  enP.error = '';
  enP.errorAct = '';
  enP.reviewId = null;
  enP.favId = null;
  enP.redo = null;
  render();
  try {
    const content = await aiChat(buildEnAIPrompt(scope, difficulty, point), 0.7);
    if (gen !== enP.gen) return;
    const parsed = parseEnAI(content, scope);
    if (!parsed) throw new Error('AI 返回的内容不完整，没法用，请重试一次。');
    const unit = enUnitFromAI(parsed, scope, difficulty);
    if (point) unit.group = enPointShortTitle(point.title);
    enPStartUnit(unit);
  } catch (e) {
    if (gen !== enP.gen) return;
    enP.status = 'error';
    enP.error = (e && e.message) || '出题失败，请重试。';
    enP.errorAct = '';
  }
  render();
}
function enPGo() {
  if (enP.source === 'ai' && enP.aiScope === 'writing') {
    enPWriteGenerate();
    return;
  }
  if (enP.drill) { enPDrawDrill(); return; }
  if (enP.source === 'ai') enPRunAI();
  else enPDrawBank();
}
/* V6.4 idle placeholder: entering 练一练 or switching selection
   never calls the AI on its own (junhao: 有时候只想看一下，不想
   练题） — the placeholder names the current selection and waits
   for 开始出题. In-flight generations are invalidated so a slow
   reply can't land under a newer selection (V5.9). */
function enPIdlePlaceholder() {
  enP.gen += 1;
  enP.status = 'idle';
  enP.unit = null;
  enP.error = '';
  enP.errorAct = '';
  enP.picked = null;
  enP.revealed = false;
  enP.graded = null;
  enP.hints = [];
  enP.hintLoading = false;
  enP.hintError = '';
}
function enPIdleLabel() {
  const point = enPDrillPoint();
  const sel = point
    ? '专练 · ' + enPointShortTitle(point.title)
    : (enP.source === 'bank' ? '题库' : 'AI') + ' · ' +
      ENP_KIND_LABEL[enP.source === 'bank' ? enP.bankScope : enP.aiScope];
  return sel + ' · ' + enP.difficulty + '，点「开始出题」。';
}
/* V5.9 (junhao 平板截图）: switching 来源/范围/难度 used to only
   re-render the controls, leaving the previous problem sitting under
   the new selection. V6.4 revises the fix: a switch still clears
   the old problem so the board always matches the selection, but
   AI scopes land on the idle placeholder instead of auto-generating
   (bank draws on the spot — it's free). Discarding an ungraded
   problem records nothing (grading happens on pick). */
function enPSwitchRefresh() {
  enP.reviewId = null;
  enP.favId = null;
  enP.redo = null;
  if (enP.source === 'ai' && enP.aiScope === 'writing') {
    /* 写作练 (V6.2): a task/draft already on screen IS the writing
       view — switching back to it must not discard the draft; a
       fresh entry waits on the placeholder (V6.4, no auto-generate) */
    if (enP.write.task || enP.write.status === 'loading' ||
        enP.write.status === 'grading') { render(); return; }
    enP.write.gen += 1;
    enP.write.status = 'idle';
    enP.write.error = '';
    render();
    return;
  }
  if (enP.drill) { enPDrawDrill(false); return; }
  if (enP.source === 'bank') { enPDrawBank(); return; }
  enPIdlePlaceholder();
  render();
}
/* ---- V6.1: 判分记录 / 难度自适应 / 今日推荐 ---- */
/* what one graded item files under: 题型 + 语法点 + 本地日期 */
function enPGradeMeta() {
  const u = enP.unit;
  return { kind: u ? u.kind : '', group: u ? u.group : '', today: todayKey() };
}
/* 难度自适应 after a normal grade （题库/AI/专练都生效；错题重练
   不触发，照数学）: 连对 3 升中档、连错 2 降基础，手动选难度
   优先到下一次判分。Only the next draw uses the new difficulty —
   the graded question on screen is never redrawn. */
/* holder defaults to the 练一练 board; a 方法卡同类题 state passes
   itself so its own difficulty seg follows the same rule (V6.2) */
function enPAdaptiveAfterGrade(ok, holder) {
  const h = holder || enP;
  const ad = enPStats.adaptive;
  const r = adaptiveStep(ad.streak, ok, h.difficulty, ad.on,
    h.diffManual);
  ad.streak = r.streak;
  h.difficulty = r.difficulty;
  h.diffManual = r.manual;
  h.diffMsg = r.msg;
  saveEnPStats();
}
function enPAdaptiveToggleHTML(justClass, attr) {
  const on = enPStats.adaptive.on;
  return '<button class="pill-toggle' + (on ? ' on' : '') +
    (justClass ? ' ' + justClass : '') +
    '" ' + (attr || 'data-enp-adaptive-toggle') +
    ' aria-pressed="' + (on ? 'true' : 'false') +
    '" title="难度自适应：连对 3 题升中档，连错 2 题降基础">自适应</button>';
}
function enGoalTodayCount() {
  const d = enPStats.daily[todayKey()];
  return d ? d.total : 0;
}
/* 今日推荐 session (mirror of math 智能组卷/今日推荐）: a set of
   the remaining goal count, drawn one unit at a time so each draw
   re-plans on the freshest weakness/difficulty; answered through
   the normal question area so 判分/提示/收藏/错题本 all apply */
function enPStartRecommend(n) {
  const left = n || Math.max(1, enPStats.goalTarget - enGoalTodayCount());
  enP.recommend = {
    total: left, done: 0, ok: 0, seen: [], results: [],
    phase: 'doing', curSpec: null,
  };
  enP.drill = '';
  enP.reviewId = null;
  enP.favId = null;
  enP.redo = null;
  enPRecommendDraw();
}
function enPRecommendDraw(spec) {
  const rec = enP.recommend;
  if (!rec || rec.phase !== 'doing') return;
  enP.diffMsg = '';
  if (!spec) {
    if (rec.done >= rec.total) {
      rec.phase = 'done';
      rec.curSpec = null;
      enP.unit = null;
      enP.status = 'idle';
      render();
      return;
    }
    const plan = enRecommendPlan(enPStats, enPracticeBank,
      rec.total - rec.done, enP.difficulty, !!aiCurrent().key,
      Math.random, rec.seen);
    spec = plan[0] || null;
    if (!spec) { /* nothing drawable (bank not loaded yet) */
      enP.status = 'error';
      enP.error = '题库加载中，请稍等再点做今日推荐。';
      enP.errorAct = '';
      render();
      return;
    }
  }
  rec.curSpec = spec;
  if (spec.source === 'bank') {
    enP.gen += 1;
    const item = enPracticeBank.find(it => it.id === spec.bankId);
    if (!item) { rec.curSpec = null; enPRecommendDraw(); return; }
    if (!rec.seen.includes(item.id)) rec.seen.push(item.id);
    enP.lastBankId = item.id;
    const unit = enUnitFromBank(item);
    /* a multi-item unit may run past the remaining count: the
       session total follows the actual unit size */
    if (rec.done + unit.items.length > rec.total) {
      rec.total = rec.done + unit.items.length;
    }
    enPStartUnit(unit);
    render();
    return;
  }
  const point = spec.pointId
    ? enBoards.grammar.find(g => g.id === spec.pointId) || null : null;
  enPRunAI(point, spec.kind).then(() => {
    /* AI unit size can differ from the planned size (reading 2-5) */
    if (enP.recommend === rec && rec.phase === 'doing' &&
        enP.status === 'problem' && enP.unit &&
        rec.done + enP.unit.items.length > rec.total) {
      rec.total = rec.done + enP.unit.items.length;
      render();
    }
  });
}
function enPRecommendGrade(ok) {
  const rec = enP.recommend;
  if (!rec || rec.phase !== 'doing') return;
  rec.done += 1;
  if (ok) rec.ok += 1;
  rec.results.push({ kind: enP.unit ? enP.unit.kind : '', ok });
}
function enPRecommendHeadHTML() {
  const rec = enP.recommend;
  return '<div class="practice-controls smart-head">' +
    '<div class="smart-head-row"><span class="smart-title">今日推荐</span>' +
    '<span class="smart-pos">已做 ' + rec.done + ' / ' + rec.total +
    ' 题 · 已对 ' + rec.ok + '</span>' +
    '<button class="link-btn" data-enp-act="rec-exit">退出</button></div>' +
    '<div class="smart-progress"><span style="width:' +
    Math.round(rec.done / rec.total * 100) + '%"></span></div></div>';
}
function enPRecommendDoneHTML() {
  const rec = enP.recommend;
  const byKind = {};
  for (const r of rec.results) {
    const s = byKind[r.kind] || (byKind[r.kind] = { total: 0, ok: 0 });
    s.total += 1;
    if (r.ok) s.ok += 1;
  }
  const miss = Object.keys(byKind)
    .filter(k => byKind[k].ok < byKind[k].total)
    .sort((a, b) => (byKind[b].total - byKind[b].ok) -
      (byKind[a].total - byKind[a].ok));
  let h = '<div class="quiz-box smart-done">' +
    '<div class="smart-done-score">今日推荐完成：对 ' + rec.ok +
    ' / ' + rec.results.length + ' 题</div>';
  h += Object.keys(byKind).map(k =>
    rateBarHTML(ENP_KIND_LABEL[k] || k, byKind[k].ok / byKind[k].total,
      '对 ' + byKind[k].ok + '/' + byKind[k].total, false)).join('');
  h += '<div class="smart-done-note">' +
    (miss.length
      ? '还要补：' + miss.map(k => esc(ENP_KIND_LABEL[k] || k) +
          '（错 ' + (byKind[k].total - byKind[k].ok) + '）').join('、') +
        '，错题已进错题本'
      : '全对，状态很好') + '</div>';
  h += '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-enp-act="rec-again">再来一套</button>' +
    '<button class="btn btn-ghost" data-enp-act="rec-exit">返回</button></div></div>';
  return h;
}
/* 每日目标 line under the practice title (both layouts, mirror
   of math goalLineHTML with the english counters) */
function enGoalLineHTML() {
  const target = enPStats.goalTarget;
  const done = enGoalTodayCount();
  const streak = goalStreak(enPStats.goalDone, todayKey());
  const streakText = streak ? ' · 连续达标 ' + streak + ' 天' : '';
  if (done >= target) {
    return '<div class="goal-line"><span>今日目标已完成 ✓（' + done + '/' +
      target + '）' + streakText + '</span></div>';
  }
  return '<div class="goal-line"><span>今日目标 <b>' + done + '/' + target +
    '</b>' + streakText + '</span>' +
    (enP.recommend && enP.recommend.phase === 'doing' ? ''
      : '<button class="btn btn-outline goal-go" data-enp-act="daily">' +
        '做今日推荐（' + (target - done) + ' 题）</button>') + '</div>';
}
/* ---- 分析视图 (V6.1): 薄弱点 / 近 14 天 / 题型掌握度 ----
   Same hand-drawn bars + SVG as math; shared by the tablet
   sidebar and the phone fold block. */
function enWeakBlockHTML() {
  const kindWeak = weakRows(enPStats.byKind, 3);
  const pointWeak = weakRows(enPStats.byPoint, 3);
  let h = '<div class="analysis-title">薄弱点</div>';
  if (!kindWeak.length && !pointWeak.length) {
    return h + '<div class="side-wrong-empty">多练几道就能看出薄弱点了</div>';
  }
  const row = (r, label) => rateBarHTML(label, r.rate,
    Math.round(r.rate * 100) + '% · 练' + r.total, false);
  if (kindWeak.length) {
    h += '<div class="analysis-sub">题型</div>' +
      kindWeak.map(r => row(r, ENP_KIND_LABEL[r.name] || r.name)).join('');
  }
  if (pointWeak.length) {
    h += '<div class="analysis-sub">语法点</div>' +
      pointWeak.map(r => row(r, r.name)).join('');
  }
  return h;
}
function enMasteryBlockHTML() {
  let h = '<div class="analysis-title">题型掌握度</div>';
  for (const kind of ['cloze', 'grammar', 'reading', 'newtype', 'translation', 'writing']) {
    const s = enPStats.byKind[kind];
    if (!s || !s.total) {
      h += rateBarHTML(ENP_KIND_LABEL[kind], null, '未练', true);
    } else {
      h += rateBarHTML(ENP_KIND_LABEL[kind], s.ok / s.total,
        Math.round(s.ok / s.total * 100) + '% · 练' + s.total, false);
    }
  }
  return h;
}
function enAnalysisBlocksHTML() {
  return enWeakBlockHTML() + trendBlockHTML(enPStats.daily) +
    enMasteryBlockHTML();
}
/* phone: analysis in a fold block like 错题本 (hidden on tablet,
   where the sidebar carries it) */
function enPPhoneAnalysisHTML() {
  return '<div class="wrong-book">' +
    '<button class="wrong-book-head" data-enp-analysis-head aria-expanded="false">' +
    '<span>薄弱点 · 进度</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list analysis-list">' +
    enAnalysisBlocksHTML() + '</div></div></div>';
}

/* one saved-question entry (错题本 and 收藏题 share the shape);
   blank/bankId/group joined in V6.0 for 重练高亮 and 收藏去重 —
   older entries simply lack them and still render */
function enPEntry() {
  const u = enP.unit, it = enPCurItem();
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    tag: (u.source === 'bank' ? '题库' : 'AI') + ' · ' + ENP_KIND_LABEL[u.kind] +
      (u.group ? ' · ' + u.group : '') +
      (u.items.length > 1 ? ' · 第' + (enP.idx + 1) + (u.kind === 'cloze' ? '空' : '题') : ''),
    kind: u.kind, passage: u.passage || '', stem: it.stem || '',
    options: it.options || null, answer: it.answer || '',
    reference: it.reference || '', explanation: it.explanation || '',
    group: u.group || '', bankId: u.bankId || '',
    blank: u.items.length > 1 ? enP.idx + 1 : 0,
    date: todayKey(),
  };
}
function enPWrongEntry(ok) {
  return ok ? null : enPEntry();
}
function enPIsFavCurrent() {
  if (!enP.unit || !enPCurItem()) return false;
  const k = enFavKey(enPEntry());
  return enPStats.favorites.some(f => enFavKey(f) === k);
}
function enPToggleFavCurrent() {
  if (!enP.unit || !enPCurItem()) return;
  enToggleFav(enPStats, enPEntry());
  saveEnPStats();
  render();
}
/* ---- 分级提示 (V6.0): with a key the AI writes the three levels
   （思路方向/关键一步/接近完整方法， never the answer); without
   one, bank questions拆 their 解析 locally (sanitized) so hints
   still work. An AI failure falls back to the local拆解析 too. */
async function enPRequestHint(holder, ctx, isCurrent) {
  if (holder.hintLoading || holder.hints.length >= 3) return;
  const level = holder.hints.length + 1;
  const local = () => enLocalHints(
    { kind: ctx.kind, group: ctx.group },
    { options: ctx.options, answer: ctx.answer, explanation: ctx.explanation },
    ctx.blank)[level - 1];
  if (!aiCurrent().key) {
    holder.hints.push(local());
    holder.hintError = '';
    render();
    return;
  }
  holder.hintLoading = true;
  holder.hintError = '';
  render();
  try {
    const text = (await aiChat(buildEnHintPrompt(ctx, level, holder.hints), 0.3)).trim();
    if (!text) throw new Error('empty');
    if (isCurrent()) holder.hints.push(text);
  } catch (e) {
    if (isCurrent()) {
      if (ctx.explanation) holder.hints.push(local());
      else holder.hintError = (e && e.message) || '提示生成失败，请重试。';
    }
  }
  holder.hintLoading = false;
  render();
}
function enPHintCtx() {
  const u = enP.unit, it = enPCurItem();
  return {
    kind: u.kind, group: u.group || '', passage: u.passage || '',
    stem: it.stem || '', options: it.options || null,
    answer: it.answer || '', reference: it.reference || '',
    explanation: it.explanation || '',
    blank: u.items.length > 1 ? enP.idx + 1 : 0,
  };
}
function enPPick(letter) {
  const it = enPCurItem();
  if (!it || enP.revealed || enP.graded) return;
  enP.picked = letter;
  enP.revealed = true;
  enP.elapsedSec = timerStop();
  const ok = letter === it.answer;
  enP.graded = ok ? 'ok' : 'no';
  enApplyGrade(enPStats, enPWrongEntry(ok), ok, enPGradeMeta());
  enPRecommendGrade(ok);
  enPAdaptiveAfterGrade(ok);
  saveEnPStats();
  render();
}
function enPRevealTranslation() {
  if (enP.revealed) return;
  enP.revealed = true;
  enP.elapsedSec = timerStop();
  render();
}
function enPSelfGrade(ok) {
  if (enP.graded || !enP.revealed) return;
  enP.graded = ok ? 'ok' : 'no';
  enApplyGrade(enPStats, enPWrongEntry(ok), ok, enPGradeMeta());
  enPRecommendGrade(ok);
  enPAdaptiveAfterGrade(ok);
  saveEnPStats();
  render();
}
function enPNext() {
  if (enP.unit && enP.idx < enP.unit.items.length - 1) {
    enP.idx += 1;
    enP.picked = null;
    enP.revealed = false;
    enP.graded = null;
    enP.hints = [];
    enP.hintLoading = false;
    enP.hintError = '';
    enP.elapsedSec = 0;
    enP.timerKey = 'enp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    timerStartNew(enP.timerKey);
    render();
    return;
  }
  if (enP.recommend && enP.recommend.phase === 'doing') {
    enPRecommendDraw();
    return;
  }
  enP.diffMsg = '';
  enPGo();
}
/* ---- 错题重练 (V6.0): re-answer a wrong entry with the answer
   hidden, same tap-to-grade flow as the board; 做对移出错题本、
   做错保留并更新日期 (enApplyRedoGrade), stats count the try */
function enPStartRedo(w) {
  enP.redo = {
    wrongId: w.id,
    kind: w.kind || (w.options ? 'grammar' : 'translation'),
    tag: w.tag || '', group: w.group || '',
    passage: w.passage || '', stem: w.stem || '',
    options: w.options || null, answer: w.answer || '',
    reference: w.reference || '', explanation: w.explanation || '',
    blank: w.blank || 0,
    picked: null, revealed: false, graded: null,
    hints: [], hintLoading: false, hintError: '',
    elapsedSec: 0,
    timerKey: 'enredo-' + w.id + '-' + Date.now(),
  };
  enP.reviewId = null;
  enP.favId = null;
  timerStartNew(enP.redo.timerKey);
  render();
}
function enPRedoFinish(ok) {
  const r = enP.redo;
  r.graded = ok ? 'ok' : 'no';
  /* redo counts into 题型/语法点/每日/目标 like a normal try,
     but never triggers 难度自适应 or the 今日推荐 session */
  enApplyRedoGrade(enPStats, r.wrongId, ok, todayKey(),
    { kind: r.kind, group: r.group });
  saveEnPStats();
}
function enPRedoPick(letter) {
  const r = enP.redo;
  if (!r || r.revealed || r.graded) return;
  r.picked = letter;
  r.revealed = true;
  r.elapsedSec = timerStop();
  enPRedoFinish(letter === r.answer);
  render();
}
function enPRedoReveal() {
  const r = enP.redo;
  if (!r || r.revealed) return;
  r.revealed = true;
  r.elapsedSec = timerStop();
  render();
}
function enPRedoSelfGrade(ok) {
  const r = enP.redo;
  if (!r || r.graded || !r.revealed) return;
  enPRedoFinish(ok);
  render();
}
function enPRedoHintCtx(r) {
  return {
    kind: r.kind, group: r.group, passage: r.passage, stem: r.stem,
    options: r.options, answer: r.answer, reference: r.reference,
    explanation: r.explanation, blank: r.blank,
  };
}
function enPPassageHTML(unit) {
  if (!unit.passage) return '';
  let h = esc(unit.passage);
  if (unit.kind === 'cloze') {
    h = h.replace(/\((\d+)\)\s*___/g, (m, n) =>
      '<span class="en-blankchip' +
      (parseInt(n, 10) === enP.idx + 1 ? ' on' : '') + '">(' + n + ')</span>');
  }
  return '<div class="en-passage"><p>' + h + '</p></div>';
}
function enPExplanationHTML(it) {
  if (!it.explanation) return '';
  return '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
    '<div class="example-body">' + enExampleBodyHTML(it.explanation) + '</div></div>';
}
function enPUnitHTML() {
  const u = enP.unit, it = enPCurItem();
  if (!u || !it) return '';
  const last = enP.idx >= u.items.length - 1;
  const recDone = last && enP.recommend &&
    enP.recommend.phase === 'doing' &&
    enP.recommend.done >= enP.recommend.total;
  const nextLabel = recDone ? '完成'
    : last ? '下一题' : (u.kind === 'cloze' ? '下一空' : '下一小题');
  let tag = (u.source === 'bank' ? '题库' : 'AI') + ' · ' + ENP_KIND_LABEL[u.kind] +
    (u.group ? ' · ' + u.group : '') + ' · ' + u.difficulty;
  if (u.items.length > 1) {
    tag += ' · 第 ' + (enP.idx + 1) + '/' + u.items.length +
      (u.kind === 'cloze' ? ' 空' : ' 题');
  }
  let h = '<div class="quiz-box"><div class="quiz-head">' +
    '<span class="quiz-tag">' + esc(tag) + '</span>' +
    '<span class="quiz-head-right">' +
    '<button class="mark-btn fav' + (enPIsFavCurrent() ? ' on' : '') +
    '" data-enp-act="fav" aria-label="收藏这道题" title="收藏这道题">' +
    STAR_SVG + '</button>' +
    timerSpanHTML(enP.timerKey, enP.elapsedSec, !enP.revealed) +
    '</span></div>';
  h += enPPassageHTML(u);
  if (it.stem) h += '<div class="en-qstem">' + enInline(it.stem) + '</div>';
  h += hintsHTML(enP);
  if (u.kind === 'translation') {
    if (!enP.revealed) {
      h += '<div class="quiz-actions">' +
        hintButtonHTML(enP, 'data-enp-act="hint"') +
        '<button class="btn btn-accent" data-enp-act="reveal">看参考译文</button></div>';
    } else {
      h += '<div class="en-reference"><div class="quiz-sol-head">参考译文</div>' +
        '<p class="en-row"><span class="en-rowtext">' + esc(it.reference) + '</span></p></div>';
      h += enPExplanationHTML(it);
      if (!enP.graded) {
        h += '<div class="quiz-actions">' +
          '<button class="btn btn-accent" data-enp-act="self-ok">会了</button>' +
          '<button class="btn btn-ghost" data-enp-act="self-no">没会</button></div>';
      } else {
        h += '<div class="quiz-actions"><span class="quiz-graded">' +
          (enP.graded === 'ok' ? '已记：会了' : '已记：没会，已进错题本') + '</span>' +
          '<button class="btn btn-accent" data-enp-act="next">' + nextLabel + '</button></div>';
      }
    }
    return h + '</div>';
  }
  h += optionsHTML(it.options, enP.picked, enP.revealed, it.answer, 'data-enp-pick');
  if (!enP.revealed) {
    const hb = hintButtonHTML(enP, 'data-enp-act="hint"');
    if (hb) h += '<div class="quiz-actions">' + hb + '</div>';
  } else {
    h += judgeBannerHTML(enP.graded === 'ok', false);
    h += enPExplanationHTML(it);
    h += '<div class="quiz-actions">' +
      '<button class="btn btn-accent" data-enp-act="next">' + nextLabel + '</button></div>';
  }
  return h + '</div>';
}
/* 错题重练 view (V6.0): answer hidden until graded, hints allowed */
function enPRedoHTML(r) {
  let h = '<div class="quiz-box review-box">' +
    '<div class="review-head">' +
    '<button class="link-btn review-back" data-enp-redo-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">错题重练 · ' + esc(r.tag) + '</span>' +
    '<span class="quiz-head-right">' +
    timerSpanHTML(r.timerKey, r.elapsedSec, !r.revealed) + '</span></div>';
  if (r.passage) {
    h += '<div class="en-passage"><p>' + esc(r.passage).replace(/\((\d+)\)\s*___/g,
      (m, n) => '<span class="en-blankchip' +
        (parseInt(n, 10) === r.blank ? ' on' : '') + '">(' + n + ')</span>') +
      '</p></div>';
  }
  if (r.stem) h += '<div class="en-qstem">' + enInline(r.stem) + '</div>';
  h += hintsHTML(r);
  if (r.kind === 'translation' || !r.options) {
    if (!r.revealed) {
      h += '<div class="quiz-actions">' +
        hintButtonHTML(r, 'data-enp-redo-act="hint"') +
        '<button class="btn btn-accent" data-enp-redo-act="reveal">看参考译文</button></div>';
    } else {
      if (r.reference) {
        h += '<div class="en-reference"><div class="quiz-sol-head">参考译文</div>' +
          '<p class="en-row"><span class="en-rowtext">' + esc(r.reference) + '</span></p></div>';
      }
      h += enPExplanationHTML(r);
      if (!r.graded) {
        h += '<div class="quiz-actions">' +
          '<button class="btn btn-accent" data-enp-redo-act="self-ok">会了</button>' +
          '<button class="btn btn-ghost" data-enp-redo-act="self-no">没会</button></div>';
      } else {
        h += '<div class="quiz-actions"><span class="quiz-graded">' +
          (r.graded === 'ok' ? '做对了，已移出错题本 ✓' : '还不对，留在错题本里，下次再练') +
          '</span><button class="btn btn-accent" data-enp-redo-act="back">返回</button></div>';
      }
    }
    return h + '</div>';
  }
  h += optionsHTML(r.options, r.picked, r.revealed, r.answer, 'data-enp-redo-pick');
  if (!r.revealed) {
    const hb = hintButtonHTML(r, 'data-enp-redo-act="hint"');
    if (hb) h += '<div class="quiz-actions">' + hb + '</div>';
  } else {
    h += judgeBannerHTML(r.graded === 'ok', false);
    h += enPExplanationHTML(r);
    h += '<div class="quiz-actions"><span class="quiz-graded">' +
      (r.graded === 'ok' ? '做对了，已移出错题本 ✓' : '还不对，留在错题本里，下次再练') +
      '</span><button class="btn btn-accent" data-enp-redo-act="back">返回</button></div>';
  }
  return h + '</div>';
}
/* shared detail body for 错题 / 收藏题： passage (the saved blank
   highlighted), stem, options with the answer marked, 解析 */
function enPSavedBodyHTML(w) {
  let h = '';
  if (w.passage) {
    h += '<div class="en-passage"><p>' + esc(w.passage).replace(/\((\d+)\)\s*___/g,
      (m, n) => '<span class="en-blankchip' +
        (parseInt(n, 10) === w.blank ? ' on' : '') + '">(' + n + ')</span>') +
      '</p></div>';
  }
  if (w.stem) h += '<div class="en-qstem">' + enInline(w.stem) + '</div>';
  if (w.options && w.options.length) {
    h += '<div class="exam-options">' + w.options.map((o, i) => {
      const letter = 'ABCD'[i];
      return '<div class="exam-opt' + (w.answer === letter ? ' right' : '') + '">' +
        '<span class="exam-letter">' + letter + '</span>' +
        '<span class="exam-opt-body">' + esc(o) + '</span></div>';
    }).join('') + '</div>';
    if (w.answer) {
      h += '<div class="exam-answer">参考答案：<strong>' + esc(w.answer) + '</strong></div>';
    }
  }
  if (w.reference) {
    h += '<div class="en-reference"><div class="quiz-sol-head">参考译文</div>' +
      '<p class="en-row"><span class="en-rowtext">' + esc(w.reference) + '</span></p></div>';
  }
  if (w.explanation) {
    h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
      '<div class="example-body">' + enExampleBodyHTML(w.explanation) + '</div></div>';
  }
  return h;
}
function enPWrongDetailHTML(w) {
  return enPSavedBodyHTML(w) + '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-enp-wrong-redo="' + esc(w.id) + '">重练这道题</button>' +
    '<button class="btn btn-ghost" data-enp-wrong-remove="' + esc(w.id) + '">懂了，移出错题本</button></div>';
}
function enPFavDetailHTML(f) {
  return enPSavedBodyHTML(f) + '<div class="quiz-actions">' +
    '<button class="btn btn-ghost" data-enp-fav-remove="' + esc(f.id) + '">取消收藏</button></div>';
}
function enPPreviewText(w) {
  const t = String(w.stem || w.passage || '').replace(/\s+/g, ' ').trim();
  return t.length > 60 ? t.slice(0, 60) + '…' : t;
}
function buildEnPracticeSide() {
  const side = $('#practiceSide');
  if (!side) return;
  const st = enPStats;
  const rate = st.total ? Math.round(st.ok / st.total * 100) + '%' : '—';
  let h = '<div class="side-stats"><div class="side-sec-title">统计</div>' +
    '<div class="side-stats-main">已练 ' + st.total + ' 题 · 会了 ' + st.ok + ' 题</div>' +
    '<div class="side-stats-rate">正确率 ' + rate + '</div>';
  h += enAnalysisBlocksHTML();
  h += '</div><div class="side-wrong"><div class="side-sec-title">错题本（' +
    st.wrong.length + '）</div>';
  if (!st.wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of st.wrong.slice().reverse()) {
      h += '<button class="wrong-row' + (w.id === enP.reviewId ? ' on' : '') +
        '" data-enp-wrong-open="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || '') + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(enPPreviewText(w)) + '</span></button>';
    }
  }
  h += '</div><div class="side-wrong"><div class="side-sec-title">收藏题（' +
    st.favorites.length + '）</div>';
  if (!st.favorites.length) {
    h += '<div class="side-wrong-empty">还没有收藏题</div>';
  } else {
    for (const f of st.favorites.slice().reverse()) {
      h += '<button class="wrong-row' + (f.id === enP.favId ? ' on' : '') +
        '" data-enp-fav-open="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || '') + '</span>' +
        '<span class="wrong-first">' + esc(enPPreviewText(f)) + '</span></button>';
    }
  }
  side.innerHTML = h + '</div>';
  side.onclick = (ev) => {
    const wb = ev.target.closest('[data-enp-wrong-open]');
    if (wb) {
      enP.reviewId = wb.dataset.enpWrongOpen;
      enP.favId = null;
      enP.redo = null;
      render();
      return;
    }
    const fb = ev.target.closest('[data-enp-fav-open]');
    if (fb) {
      enP.favId = fb.dataset.enpFavOpen;
      enP.reviewId = null;
      enP.redo = null;
      render();
    }
  };
}
function enPPhoneWrongHTML() {
  const wrong = enPStats.wrong;
  let h = '<div class="wrong-book"><div class="wrong-book-headwrap">' +
    '<button class="wrong-book-head" data-enp-wrong-head aria-expanded="false">' +
    '<span>错题本（' + wrong.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button></div>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of wrong.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-enp-wrong-toggle="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || '') + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(enPPreviewText(w)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + enPWrongDetailHTML(w) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}
/* phone: collapsible 收藏题 under the 错题本 (tablet: sidebar list) */
function enPPhoneFavHTML() {
  const favs = enPStats.favorites;
  let h = '<div class="wrong-book">' +
    '<button class="wrong-book-head" data-enp-fav-head aria-expanded="false">' +
    '<span>收藏题（' + favs.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!favs.length) {
    h += '<div class="side-wrong-empty">还没有收藏题，题目区的星标可以收藏</div>';
  } else {
    for (const f of favs.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-enp-fav-toggle="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || '') + '</span>' +
        '<span class="wrong-first">' + esc(enPPreviewText(f)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + enPFavDetailHTML(f) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}

/* ---- 方法卡 AI 同类题 (V6.2): one graded item per generation,
   kind follows the card's group （阅读/完形/新题型/翻译）, state
   independent per card (math cardAI parity, no scratch pad —
   english doesn't need one). Grades count into the english stats
   (byKind/每日/目标）, wrong ones file into the 错题本， and the
   分级提示/收藏 machinery is shared with the 练一练 board. */
const enMethodAI = {};   // method id -> state
function enMethodAIState(c) {
  if (!enMethodAI[c.id]) {
    enMethodAI[c.id] = {
      difficulty: '基础', diffManual: false, diffMsg: '',
      status: 'idle',        // idle|loading|problem|error
      error: '', unit: null,
      picked: null, revealed: false, graded: null,
      hints: [], hintLoading: false, hintError: '',
      elapsedSec: 0, timerKey: '', gen: 0,
    };
  }
  return enMethodAI[c.id];
}
function enMethodEntry(c, st) {
  const u = st.unit, it = u.items[0];
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    tag: 'AI · ' + ENP_KIND_LABEL[u.kind] + ' · ' + c.title,
    kind: u.kind, passage: u.passage || '', stem: it.stem || '',
    options: it.options || null, answer: it.answer || '',
    reference: it.reference || '', explanation: it.explanation || '',
    group: c.title, bankId: '', blank: 0,
    date: todayKey(),
  };
}
async function enMethodGenerate(c) {
  if (!aiCurrent().key) { openAISettings(true); return; }
  const st = enMethodAIState(c);
  const gen = ++st.gen;
  const kind = enMethodKind(c);
  const difficulty = st.difficulty;
  st.status = 'loading';
  st.error = '';
  render();
  try {
    const content = await aiChat(buildEnMethodPrompt(c, difficulty), 0.7);
    if (gen !== st.gen) return;
    const parsed = parseEnMethodAI(content, kind);
    if (!parsed) throw new Error('AI 返回的内容不完整，没法用，请重试一次。');
    st.unit = kind === 'translation'
      ? { kind, source: 'ai', bankId: '', group: c.title, difficulty,
          passage: '',
          items: [{ stem: parsed.stem, reference: parsed.reference,
                    explanation: parsed.explanation || '' }] }
      : { kind, source: 'ai', bankId: '', group: c.title, difficulty,
          passage: parsed.passage || '',
          items: [{ stem: parsed.stem || '', options: parsed.options,
                    answer: parsed.answer,
                    explanation: parsed.explanation || '' }] };
    st.picked = null;
    st.revealed = false;
    st.graded = null;
    st.hints = [];
    st.hintLoading = false;
    st.hintError = '';
    st.elapsedSec = 0;
    st.timerKey = 'enm-' + c.id + '-' + Date.now();
    st.status = 'problem';
    timerStartNew(st.timerKey);
  } catch (e) {
    if (gen !== st.gen) return;
    st.status = 'error';
    st.error = (e && e.message) || '出题失败，请重试。';
  }
  render();
}
function enMethodGrade(c, st, ok) {
  st.graded = ok ? 'ok' : 'no';
  enApplyGrade(enPStats, ok ? null : enMethodEntry(c, st), ok,
    { kind: st.unit.kind, group: c.title, today: todayKey() });
  enPAdaptiveAfterGrade(ok, st);
  saveEnPStats();
  render();
}
function enMethodPassageHTML(st) {
  const u = st.unit;
  if (!u.passage) return '';
  let h = esc(u.passage);
  h = h.replace(/\((\d+)\)\s*___/g, (m, n) =>
    '<span class="en-blankchip on">(' + n + ')</span>');
  h = h.replace(/_{2,}/g, '<span class="en-blank">___</span>');
  return '<div class="en-passage"><p>' + h + '</p></div>';
}
function enMethodUnitHTML(c, st) {
  const u = st.unit, it = u.items[0];
  const tag = 'AI · ' + ENP_KIND_LABEL[u.kind] + ' · ' + c.title +
    ' · ' + u.difficulty;
  const favOn = enPStats.favorites.some(f =>
    enFavKey(f) === enFavKey(enMethodEntry(c, st)));
  let h = '<div class="quiz-box"><div class="quiz-head">' +
    '<span class="quiz-tag">' + esc(tag) + '</span>' +
    '<span class="quiz-head-right">' +
    '<button class="mark-btn fav' + (favOn ? ' on' : '') +
    '" data-enm-act="fav" aria-label="收藏这道题" title="收藏这道题">' +
    STAR_SVG + '</button>' +
    timerSpanHTML(st.timerKey, st.elapsedSec, !st.revealed) +
    '</span></div>';
  h += enMethodPassageHTML(st);
  if (it.stem) h += '<div class="en-qstem">' + enInline(it.stem) + '</div>';
  h += hintsHTML(st);
  if (u.kind === 'translation') {
    if (!st.revealed) {
      h += '<div class="quiz-actions">' +
        hintButtonHTML(st, 'data-enm-act="hint"') +
        '<button class="btn btn-accent" data-enm-act="reveal">看参考译文</button></div>';
    } else {
      h += '<div class="en-reference"><div class="quiz-sol-head">参考译文</div>' +
        '<p class="en-row"><span class="en-rowtext">' + esc(it.reference) + '</span></p></div>';
      h += enPExplanationHTML(it);
      if (!st.graded) {
        h += '<div class="quiz-actions">' +
          '<button class="btn btn-accent" data-enm-act="self-ok">会了</button>' +
          '<button class="btn btn-ghost" data-enm-act="self-no">没会</button></div>';
      } else {
        h += '<div class="quiz-actions"><span class="quiz-graded">' +
          (st.graded === 'ok' ? '已记：会了' : '已记：没会，已进错题本') + '</span>' +
          '<button class="btn btn-accent" data-enm-act="generate">再来一道</button></div>';
      }
    }
    return h + '</div>';
  }
  h += optionsHTML(it.options, st.picked, st.revealed, it.answer, 'data-enm-pick');
  if (!st.revealed) {
    const hb = hintButtonHTML(st, 'data-enm-act="hint"');
    if (hb) h += '<div class="quiz-actions">' + hb + '</div>';
  } else {
    h += judgeBannerHTML(st.graded === 'ok', false);
    h += enPExplanationHTML(it);
    h += '<div class="quiz-actions">' +
      '<button class="btn btn-accent" data-enm-act="generate">再来一道</button></div>';
  }
  return h + '</div>';
}
function enMethodAISectionHTML(c) {
  const st = enMethodAIState(c);
  let h = '<div class="ai-box">';
  h += '<div class="ai-box-head"><span class="ai-box-title">AI 同类题</span>' +
    '<div class="seg seg-sm">' +
    ['基础', '中档'].map(d => '<button class="seg-btn' +
      (st.difficulty === d ? ' on' : '') +
      '" data-enm-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
    enPAdaptiveToggleHTML('', 'data-enm-adaptive-toggle') +
    '<button class="btn btn-outline ai-gen-btn" data-enm-act="generate"' +
    (st.status === 'loading' ? ' disabled' : '') + '>' +
    (st.status === 'idle' ? 'AI 出一道同类题' : '再来一道') + '</button></div>';
  if (st.diffMsg) h += '<div class="diff-msg">' + esc(st.diffMsg) + '</div>';
  if (st.status === 'idle') {
    h += '<div class="en-ai-note">按这张卡的方法出一道' +
      ENP_KIND_LABEL[enMethodKind(c)] + '题，计入英语统计。</div>';
  } else if (st.status === 'loading') {
    h += '<div class="quiz-box"><div class="quiz-loading">AI 出题中<span class="quiz-dots">…</span></div></div>';
  } else if (st.status === 'error') {
    h += '<div class="quiz-box"><div class="quiz-error">' + esc(st.error) + '</div>' +
      '<div class="quiz-actions"><button class="btn btn-accent" data-enm-act="generate">重试</button></div></div>';
  } else if (st.status === 'problem' && st.unit) {
    h += enMethodUnitHTML(c, st);
  }
  return h + '</div>';
}
/* returns true when the click belonged to the AI box (so card
   open/close toggling and pager handling must not also fire) */
function onEnMethodAIClick(ev, c) {
  const diffBtn = ev.target.closest('[data-enm-diff]');
  if (diffBtn) {
    const st0 = enMethodAIState(c);
    st0.difficulty = diffBtn.dataset.enmDiff;
    st0.diffManual = true;
    st0.diffMsg = '';
    render();
    return true;
  }
  if (ev.target.closest('[data-enm-adaptive-toggle]')) {
    enPStats.adaptive.on = !enPStats.adaptive.on;
    enMethodAIState(c).diffMsg = '';
    saveEnPStats();
    render();
    return true;
  }
  const pick = ev.target.closest('[data-enm-pick]');
  if (pick && !pick.disabled) {
    const st = enMethodAIState(c);
    const it = st.unit && st.unit.items[0];
    if (it && !st.revealed && !st.graded) {
      st.picked = pick.dataset.enmPick;
      st.revealed = true;
      st.elapsedSec = timerStop();
      enMethodGrade(c, st, st.picked === it.answer);
    }
    return true;
  }
  const act = ev.target.closest('[data-enm-act]');
  if (!act) return false;
  const st = enMethodAIState(c);
  const a = act.dataset.enmAct;
  if (a === 'generate') enMethodGenerate(c);
  else if (a === 'reveal') {
    if (!st.revealed) {
      st.revealed = true;
      st.elapsedSec = timerStop();
      render();
    }
  } else if (a === 'self-ok' || a === 'self-no') {
    if (st.revealed && !st.graded) enMethodGrade(c, st, a === 'self-ok');
  } else if (a === 'fav') {
    if (st.unit) {
      enToggleFav(enPStats, enMethodEntry(c, st));
      saveEnPStats();
      render();
    }
  } else if (a === 'hint') {
    const u = st.unit, it = u && u.items[0];
    if (it) {
      enPRequestHint(st, {
        kind: u.kind, group: c.title, passage: u.passage || '',
        stem: it.stem || '', options: it.options || null,
        answer: it.answer || '', reference: it.reference || '',
        explanation: it.explanation || '', blank: 0,
      }, () => enMethodAIState(c).unit === u);
    }
  }
  return true;
}

/* 按语法点专练 picker (V6.0): the math practice dropdown, grouped
   by grammar group, each point labelled with its bank count (or
   AI 出题 when the bank has none for it yet) */
function enPDrillPickerHTML() {
  const groups = [{ label: null, items: [{ v: '', l: '不限语法点（按上面范围出题）' }] }];
  for (const g of enGroups.grammar) {
    groups.push({
      label: g.name,
      items: g.items.map(it => {
        const n = enGrammarBankCount(enPracticeBank, it.id);
        return {
          v: it.id,
          l: '专练 · ' + it.title + (n ? '（题库 ' + n + ' 道）' : '（AI 出题）'),
        };
      }),
    });
  }
  return practicePickerHTML(enP.drill, groups);
}

/* ---- 写作练 (V6.2): lives in the 练一练 AI scope row （写作） so
   stats/每日目标/AI 设置 are shared and the 写作板块 stays a
   template lookup. AI writes a 小作文 task (~100 词， Chinese
   situation + requirements), junhao writes in the box, AI grades
   on the 15 分制. One graded essay counts as 1 题 (byKind 写作，
   会了 = 9 分及以上， the 保分 pass mark); re-grading the same
   task after edits never double-counts. ---- */
async function enPWriteGenerate() {
  if (!aiCurrent().key) { openAISettings(true); return; }
  const w = enP.write;
  if (w.status === 'loading' || w.status === 'grading') return;
  const gen = ++w.gen;
  w.status = 'loading';
  w.error = '';
  w.errorPhase = '';
  w.warn = '';
  render();
  try {
    const content = await aiChat(
      buildEnWritingTaskPrompt(enP.difficulty, w.lastType), 0.8);
    if (gen !== w.gen) return;
    const task = parseEnWritingTask(content);
    if (!task) throw new Error('AI 返回的题目不完整，没法用，请重试一次。');
    w.task = task;
    w.lastType = task.type;
    w.text = '';
    w.result = null;
    w.counted = false;
    w.status = 'writing';
  } catch (e) {
    if (gen !== w.gen) return;
    w.status = 'error';
    w.errorPhase = 'task';
    w.error = (e && e.message) || '出题失败，请重试。';
  }
  render();
}
function enPWriteExam(key) {
  const task = EN_EXAM_WRITING_TASKS[key];
  if (!task) return;
  const w = enP.write;
  w.gen += 1; /* invalidate any AI generation still in flight */
  w.task = task;
  w.text = '';
  w.result = null;
  w.counted = false;
  w.error = '';
  w.errorPhase = '';
  w.warn = '';
  w.status = 'writing';
  render();
}
async function enPWriteGrade() {
  const w = enP.write;
  if (!w.task || w.status === 'grading' || w.status === 'loading') return;
  if (!aiCurrent().key) { openAISettings(true); return; }
  const words = enWordCount(w.text);
  if (words < 30) {
    w.warn = '先写够一点再批改：现在 ' + words + ' 词，至少写 30 词（目标约 ' +
      (w.task.targetWords || 100) + ' 词）。';
    render();
    return;
  }
  w.warn = '';
  w.error = '';
  w.errorPhase = '';
  const gen = ++w.gen;
  const task = w.task, text = w.text;
  w.status = 'grading';
  render();
  try {
    const content = await aiChat(
      buildEnWritingGradePrompt(task, text, words), 0.3);
    if (gen !== w.gen) return;
    const result = parseEnWritingGrade(content, task.fullScore || 15);
    if (!result) throw new Error('AI 返回的批改不完整，没法用，请重试一次。');
    w.result = result;
    w.status = 'done';
    if (!w.counted) {
      w.counted = true;
      const ok = result.score >= (task.passScore || 9);
      enRecordStats(enPStats, ok,
        { kind: 'writing', group: '', today: todayKey() });
      enPAdaptiveAfterGrade(ok);
      saveEnPStats();
    }
  } catch (e) {
    if (gen !== w.gen) return;
    w.status = w.result ? 'done' : 'writing';
    w.errorPhase = 'grade';
    w.error = (e && e.message) || '批改失败，请重试。';
  }
  render();
}
function enPWriteResultHTML(r) {
  const t = enP.write.task || {};
  const fullScore = t.fullScore || 15;
  const passScore = t.passScore || 9;
  const fmtScore = (x) => (Math.round(x * 10) % 10 === 0)
    ? String(Math.round(x)) : x.toFixed(1);
  let h = '<div class="en-blocks en-write-result">';
  h += '<div class="en-block"><div class="en-h">分数</div>' +
    '<p class="en-row"><span class="en-write-score">' + fmtScore(r.score) +
    '</span><span class="en-zh"> / ' + fullScore + ' 分（本题满分 ' + fullScore +
    ' 分，' + passScore + ' 分算过保分线）</span></p></div>';
  if (r.comment) {
    h += '<div class="en-block"><div class="en-h">总评</div>' +
      '<p class="en-row"><span class="en-rowtext">' + esc(r.comment) +
      '</span></p></div>';
  }
  h += '<div class="en-block"><div class="en-h">语法错误</div>';
  if (!r.errors.length) {
    h += '<p class="en-row"><span class="en-lab ans">没有明显语法错误：</span>' +
      '<span class="en-rowtext">句子基本都站得住，保分稳了。</span></p>';
  } else {
    r.errors.forEach((e, i) => {
      h += '<div class="en-write-err">' +
        '<p class="en-row"><span class="en-lab">原句 ' + (i + 1) + '：</span>' +
        '<span class="en-rowtext">' + esc(e.original) + '</span></p>' +
        '<p class="en-row"><span class="en-lab ans">改法：</span>' +
        '<span class="en-rowtext">' + esc(e.fixed) + '</span></p>' +
        (e.why ? '<p class="en-row"><span class="en-lab ex">为什么：</span>' +
          '<span class="en-rowtext">' + esc(e.why) + '</span></p>' : '') +
        '</div>';
    });
  }
  h += '</div>';
  if (r.suggestions.length) {
    h += '<div class="en-block"><div class="en-h">改写建议（保分表达）</div>' +
      r.suggestions.map(x =>
        '<p class="en-row"><span class="en-rowtext">' + esc(x) +
        '</span></p>').join('') + '</div>';
  }
  if (r.model) {
    h += '<div class="en-block"><div class="en-h">参考范文</div>' +
      r.model.split('\n').map(x => x.trim()).filter(Boolean).map(x =>
        '<p class="en-row en-pattern">' + esc(x) + '</p>').join('') + '</div>';
  }
  return h + '</div>';
}
function enPWriteHTML() {
  const w = enP.write;
  if (w.status === 'loading') {
    return '<div class="quiz-box"><div class="quiz-loading">AI 出题中<span class="quiz-dots">…</span></div></div>';
  }
  if (w.status === 'error' && w.errorPhase === 'task') {
    return '<div class="quiz-box"><div class="quiz-error">' + esc(w.error) +
      '</div><div class="quiz-actions">' +
      '<button class="btn btn-accent" data-enp-act="write-retry">重试</button>' +
      '</div></div>';
  }
  if (!w.task) {
    return '<div class="quiz-box"><div class="en-blocks"><div class="en-block">' +
      '<div class="en-h">2027 英语二作文真题（考生回忆版，非官方原卷）</div>' +
      '<p class="en-row"><span class="en-lab">小作文：</span>' +
      '<span class="en-rowtext">给合作伙伴 Jack 写回信，约 100 词，10 分</span></p>' +
      '<p class="en-row"><span class="en-lab">大作文：</span>' +
      '<span class="en-rowtext">新生适应所选专业的方式（图表），约 150 词，15 分</span></p>' +
      '<div class="quiz-actions">' +
      '<button class="btn btn-accent" data-enp-act="write-exam-small">练小作文</button>' +
      '<button class="btn btn-accent" data-enp-act="write-exam-big">练大作文</button>' +
      '</div>' +
      '<p class="en-row"><span class="en-lab">AI 出题：</span>' +
      '<span class="en-rowtext">点上方「开始出题」随机出一道小作文（' +
      esc(enP.difficulty) + '）。</span></p>' +
      '</div></div></div>';
  }
  const t = w.task;
  let h = '<div class="quiz-box en-write-box">';
  h += '<div class="quiz-head"><span class="quiz-tag">写作 · ' + esc(t.type) +
    (t.title ? ' · ' + esc(t.title) : '') + '</span></div>';
  h += '<div class="en-blocks"><div class="en-block">' +
    '<div class="en-h">题目</div>';
  if (t.situation) {
    h += '<p class="en-row"><span class="en-lab">情境：</span>' +
      '<span class="en-rowtext">' + esc(t.situation) + '</span></p>';
  }
  if (t.requirements.length) {
    h += '<p class="en-row"><span class="en-lab">要求：</span></p>' +
      t.requirements.map((r, i) =>
        '<p class="en-pit"><span class="en-pitnum">' + (i + 1) + '</span>' +
        '<span class="en-rowtext">' + esc(r) + '</span></p>').join('');
  }
  h += '<p class="en-row"><span class="en-lab">字数：</span>' +
    '<span class="en-rowtext">约 ' + (t.targetWords || 100) + ' 词（' +
    (t.wordRange || '80-120') + ' 词）' +
    (t.fullScore ? '，满分 ' + t.fullScore + ' 分' : '，署名用 Li Ming') +
    '。</span></p>';
  if (t.note) {
    h += '<p class="en-row"><span class="en-lab">说明：</span>' +
      '<span class="en-rowtext">' + esc(t.note) + '</span></p>';
  }
  h += '</div></div>';
  if (w.error && w.errorPhase === 'grade') {
    h += '<div class="quiz-error en-write-error">' + esc(w.error) +
      '原文还在，点下面重试。</div>';
  }
  h += '<textarea class="fill-input en-write-text" data-en-write-text rows="9" ' +
    'placeholder="Dear ...,' + '\n' + 'I am writing to ..." ' +
    (w.status === 'grading' ? 'disabled' : '') + '>' +
    esc(w.text) + '</textarea>';
  h += '<div class="en-wordcount"><span data-en-write-count>已写 ' +
    enWordCount(w.text) + ' 词</span><span class="en-zh"> · 目标约 ' +
    (t.targetWords || 100) + ' 词（' + (t.wordRange || '80-120') + '）</span></div>';
  if (w.warn) h += '<div class="diff-msg">' + esc(w.warn) + '</div>';
  h += '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-enp-act="write-grade"' +
    (w.status === 'grading' ? ' disabled' : '') + '>' +
    (w.status === 'grading' ? '批改中…'
      : w.result ? '修改后再批改' : '提交批改') + '</button></div>';
  if (w.result) h += enPWriteResultHTML(w.result);
  return h + '</div>';
}
/* ---- 翻译每日一句 (V6.2): built-in 30-sentence bank by local
   date, small card at the top of 练一练. Draft/revealed/graded
   state for the day persists in enPStats.dailyTrans; the first
   self-grade counts into the stats （翻译/每日/目标）, a 没会 files
   into the 错题本 for redo. No adaptive trigger (like 错题重练）. */
function enDailyRecord() {
  const today = todayKey();
  if (!enPStats.dailyTrans[today]) {
    enPStats.dailyTrans[today] = { ok: null, text: '', revealed: false };
  }
  return enPStats.dailyTrans[today];
}
function enDailyCardHTML() {
  const today = todayKey();
  const s = enDailySentence(today);
  const rec = enPStats.dailyTrans[today] || { ok: null, text: '', revealed: false };
  const status = rec.ok === true ? '今天已完成 ✓ 会了'
    : rec.ok === false ? '今天已完成 · 没会，已进错题本'
    : rec.revealed ? '已看参考，待自评' : '未做';
  let h = '<div class="en-daily' + (enP.dailyOpen ? ' open' : '') + '">';
  h += '<button class="en-daily-head" data-en-daily-head aria-expanded="' +
    (enP.dailyOpen ? 'true' : 'false') + '">' +
    '<span class="en-daily-title">翻译每日一句</span>' +
    '<span class="en-daily-status' + (rec.ok === true ? ' ok' : '') + '">' +
    status + '</span><span class="ch-picker-chev">▾</span></button>';
  h += '<p class="en-daily-sentence">' + esc(s.en) + '</p>';
  if (enP.dailyOpen) {
    h += '<div class="en-daily-body">';
    h += '<textarea class="fill-input en-daily-text" data-en-daily-text rows="3" ' +
      'placeholder="先自己译一遍，写在这里（也可以直接看参考译文）"' +
      (rec.ok != null ? ' readonly' : '') + '>' + esc(rec.text) + '</textarea>';
    if (!rec.revealed) {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-en-daily-act="reveal">看参考译文</button></div>';
    } else {
      h += '<div class="en-blocks en-daily-parse">';
      h += '<div class="en-block"><div class="en-h">参考译文</div>' +
        '<p class="en-row"><span class="en-rowtext">' + esc(s.zh) + '</span></p></div>';
      h += '<div class="en-block"><div class="en-h">长难句拆分</div>' +
        '<p class="en-row"><span class="en-lab struct">主干：</span>' +
        '<span class="en-rowtext">' + esc(s.trunk) + '</span></p>' +
        '<p class="en-row"><span class="en-lab">从句：</span>' +
        '<span class="en-rowtext">' + esc(s.clause) + '</span></p>' +
        '<p class="en-row"><span class="en-lab ex">关键词：</span>' +
        '<span class="en-rowtext">' +
        s.words.map(w => esc(w[0]) + ' ' + esc(w[1])).join(' · ') +
        '</span></p></div>';
      h += '</div>';
      if (rec.ok == null) {
        h += '<div class="quiz-actions">' +
          '<button class="btn btn-accent" data-en-daily-act="self-ok">会了</button>' +
          '<button class="btn btn-ghost" data-en-daily-act="self-no">没会</button></div>';
      } else {
        h += '<div class="quiz-actions"><span class="quiz-graded">' +
          (rec.ok ? '已记：会了，明天换新句' : '已记：没会，已进错题本，明天换新句') +
          '</span></div>';
      }
    }
    h += '</div>';
  }
  return h + '</div>';
}
function enDailyGrade(ok) {
  const rec = enDailyRecord();
  if (rec.ok != null) return;
  rec.ok = ok;
  rec.revealed = true;
  enRecordStats(enPStats, ok,
    { kind: 'translation', group: '', today: todayKey() });
  if (!ok) {
    const s = enDailySentence(todayKey());
    enPStats.wrong.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      tag: '每日一句 · 翻译', kind: 'translation', passage: '',
      stem: s.en, options: null, answer: '', reference: s.zh,
      explanation: enDailyExplainText(s),
      group: '', bankId: '', blank: 0, date: todayKey(),
    });
    while (enPStats.wrong.length > 100) enPStats.wrong.shift();
  }
  saveEnPStats();
  render();
}
/* typing in the writing / daily boxes updates state (and the word
   count) in place — a full render would drop focus mid-sentence */
function onEnPracticeInput(ev) {
  const wt = ev.target.closest('[data-en-write-text]');
  if (wt) {
    enP.write.text = wt.value;
    const c = document.querySelector('[data-en-write-count]');
    if (c) c.textContent = '已写 ' + enWordCount(wt.value) + ' 词';
    return;
  }
  const dt = ev.target.closest('[data-en-daily-text]');
  if (dt) {
    enDailyRecord().text = dt.value;
    saveEnPStats();
  }
}

function renderEnPractice() {
  const content = $('#content');
  content.innerHTML = '';
  $('#emptyState').hidden = true;
  const justSwitched = enP.justSwitched;
  enP.justSwitched = null;
  const justOn = (kind, value) =>
    justSwitched && justSwitched.kind === kind && justSwitched.value === value
      ? ' just-on' : '';
  const el = document.createElement('div');
  el.className = 'practice';
  let h = '<div class="practice-head"><div class="practice-title">练一练</div>' +
    '<button class="gear-btn" data-enp-act="settings" aria-label="AI 出题设置" title="AI 出题设置">' +
    GEAR_SVG + '</button></div>';
  h += '<div class="practice-stats">' +
    (enPStats.total
      ? '已练 ' + enPStats.total + ' 题 · 会了 ' + enPStats.ok + ' 题'
      : '还没练过，抽一道试试') + '</div>';
  h += enGoalLineHTML();
  h += enDailyCardHTML();
  const review = enP.reviewId
    ? enPStats.wrong.find(w => w.id === enP.reviewId) : null;
  if (enP.reviewId && !review) enP.reviewId = null;
  const favReview = enP.favId
    ? enPStats.favorites.find(f => f.id === enP.favId) : null;
  if (enP.favId && !favReview) enP.favId = null;
  if (enP.redo) {
    h += enPRedoHTML(enP.redo);
  } else if (review) {
    h += '<div class="quiz-box review-box">' +
      '<div class="review-head">' +
      '<button class="link-btn review-back" data-enp-act="back">← 返回出题</button>' +
      '<span class="quiz-tag">' + esc(review.tag || '') +
      (review.date ? ' · ' + esc(review.date) : '') + '</span>' +
      dueBadgeHTML(review) + '</div>' +
      enPWrongDetailHTML(review) + '</div>';
  } else if (favReview) {
    h += '<div class="quiz-box review-box">' +
      '<div class="review-head">' +
      '<button class="link-btn review-back" data-enp-act="back">← 返回出题</button>' +
      '<span class="quiz-tag">★ ' + esc(favReview.tag || '') +
      (favReview.date ? ' · ' + esc(favReview.date) : '') + '</span></div>' +
      enPFavDetailHTML(favReview) + '</div>';
  } else if (enP.recommend) {
    if (enP.recommend.phase === 'done') {
      h += enPRecommendDoneHTML();
    } else {
      h += enPRecommendHeadHTML();
      if (enP.diffMsg) {
        h += '<div class="diff-msg">' + esc(enP.diffMsg) + '</div>';
      }
      if (enP.status === 'loading') {
        h += '<div class="quiz-box"><div class="quiz-loading">AI 出题中<span class="quiz-dots">…</span></div></div>';
      } else if (enP.status === 'error') {
        h += '<div class="quiz-box"><div class="quiz-error">' + esc(enP.error) + '</div>' +
          '<div class="quiz-actions"><button class="btn btn-accent" data-enp-act="rec-retry">重试</button>' +
          (enP.errorAct === 'settings'
            ? '<button class="btn btn-ghost" data-enp-act="settings">去填 AI key</button>' : '') +
          '</div></div>';
      } else if (enP.status === 'problem' && enP.unit) {
        h += enPUnitHTML();
      }
    }
  } else {
    const scopes = enP.source === 'bank'
      ? [['grammar', '语法选择'], ['cloze', '完形填空']]
      : [['cloze', '完形填空'], ['grammar', '语法选择'],
         ['reading', '阅读小篇'], ['translation', '翻译'],
         ['writing', '写作']];
    const curScope = enP.source === 'bank' ? enP.bankScope : enP.aiScope;
    const writingScope = enP.source === 'ai' && enP.aiScope === 'writing';
    h += '<div class="practice-controls">';
    h += '<div class="seg">' + [['bank', '题库'], ['ai', 'AI 出题']]
      .map(([v, l]) => '<button class="seg-btn' + (enP.source === v ? ' on' : '') +
        justOn('source', v) + '" data-enp-source="' + v + '">' + l + '</button>').join('') + '</div>';
    h += '<div class="seg' + (scopes.length > 4 ? ' seg-many' : '') + '">' + scopes
      .map(([v, l]) => '<button class="seg-btn' + (curScope === v ? ' on' : '') +
        justOn('scope', v) + '" data-enp-scope="' + v + '">' + l + '</button>').join('') + '</div>';
    if (enData && !writingScope) h += enPDrillPickerHTML();
    h += '<div class="practice-row"><div class="seg seg-sm">' +
      ['基础', '中档'].map(d => '<button class="seg-btn' + (enP.difficulty === d ? ' on' : '') +
        justOn('diff', d) + '" data-enp-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
      enPAdaptiveToggleHTML(justSwitched && justSwitched.kind === 'adaptive'
        ? (enPStats.adaptive.on ? 'just-on' : 'just-off') : '') +
      '<button class="btn btn-accent practice-go" data-enp-act="go"' +
      ((writingScope
        ? (enP.write.status === 'loading' || enP.write.status === 'grading')
        : enP.status === 'loading') ? ' disabled' : '') + '>' +
      (writingScope
        ? (enP.write.status === 'loading' ? '出题中…'
          : enP.write.status === 'grading' ? '批改中…'
          : enP.write.task ? '换一题' : '开始出题')
        : enP.status === 'loading' ? '出题中…'
        : enP.status === 'idle' ? '开始出题'
        : enP.status === 'error' ? '出题' : '换一道') +
      '</button></div>';
    if (enP.diffMsg) {
      h += '<div class="diff-msg">' + esc(enP.diffMsg) + '</div>';
    }
    h += '</div>';
    if (writingScope) {
      h += enPWriteHTML();
    } else if (enP.status === 'loading') {
      h += '<div class="quiz-box"><div class="quiz-loading">AI 出题中<span class="quiz-dots">…</span></div></div>';
    } else if (enP.status === 'error') {
      h += '<div class="quiz-box"><div class="quiz-error">' + esc(enP.error) + '</div>' +
        '<div class="quiz-actions"><button class="btn btn-accent" data-enp-act="go">重试</button>' +
        (enP.errorAct === 'settings'
          ? '<button class="btn btn-ghost" data-enp-act="settings">去填 AI key</button>' : '') +
        '</div></div>';
    } else if (enP.status === 'problem' && enP.unit) {
      h += enPUnitHTML();
    } else {
      h += '<div class="quiz-box"><div class="quiz-loading">' +
        esc(enPIdleLabel()) + '</div></div>';
    }
  }
  h += enPPhoneAnalysisHTML();
  h += enPPhoneWrongHTML();
  h += enPPhoneFavHTML();
  el.innerHTML = h;
  el.addEventListener('click', onEnPracticeClick);
  el.addEventListener('input', onEnPracticeInput);
  content.appendChild(el);
  buildEnPracticeSide();
  updateChrome();
  typeset(content);
}
function onEnPracticeClick(ev) {
  if (ev.target.closest('[data-en-daily-head]')) {
    enP.dailyOpen = !enP.dailyOpen;
    render();
    return;
  }
  const dailyAct = ev.target.closest('[data-en-daily-act]');
  if (dailyAct) {
    const a = dailyAct.dataset.enDailyAct;
    if (a === 'reveal') {
      enDailyRecord().revealed = true;
      saveEnPStats();
      render();
    } else if (a === 'self-ok') enDailyGrade(true);
    else if (a === 'self-no') enDailyGrade(false);
    return;
  }
  /* 专练 dropdown: toggle / pick in place like the math picker;
     picking a point draws a bank question at once, or waits on
     the placeholder when only AI can serve it (V6.4) */
  const pickerHead = ev.target.closest('[data-picker-head]');
  if (pickerHead) {
    const picker = pickerHead.closest('.practice-picker');
    const open = picker.classList.toggle('open');
    pickerHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const pickerItem = ev.target.closest('[data-picker-value]');
  if (pickerItem) {
    const v = pickerItem.dataset.pickerValue;
    if (v === enP.drill) {
      const picker = pickerItem.closest('.practice-picker');
      picker.classList.remove('open');
      picker.querySelector('[data-picker-head]')
        .setAttribute('aria-expanded', 'false');
      return;
    }
    enP.drill = v;
    enP.drillSeen = [];
    enPSwitchRefresh();
    return;
  }
  const src = ev.target.closest('[data-enp-source]');
  if (src) {
    if (enP.source !== src.dataset.enpSource) {
      enP.source = src.dataset.enpSource;
      enP.drill = ''; /* 来源/范围 switch leaves 专练 mode */
      enP.justSwitched = { kind: 'source', value: enP.source };
      enPSwitchRefresh();
    }
    return;
  }
  const scope = ev.target.closest('[data-enp-scope]');
  if (scope) {
    const v = scope.dataset.enpScope;
    const cur = enP.source === 'bank' ? enP.bankScope : enP.aiScope;
    if (v !== cur) {
      if (enP.source === 'bank') enP.bankScope = v;
      else enP.aiScope = v;
      enP.drill = '';
      enP.justSwitched = { kind: 'scope', value: v };
      enPSwitchRefresh();
    }
    return;
  }
  const diff = ev.target.closest('[data-enp-diff]');
  if (diff) {
    enP.diffManual = true; /* manual pick wins until next grade */
    enP.diffMsg = '';
    if (diff.dataset.enpDiff !== enP.difficulty) {
      enP.difficulty = diff.dataset.enpDiff;
      enP.justSwitched = { kind: 'diff', value: enP.difficulty };
      enPSwitchRefresh();
    } else {
      render();
    }
    return;
  }
  if (ev.target.closest('[data-enp-adaptive-toggle]')) {
    enPStats.adaptive.on = !enPStats.adaptive.on;
    enP.diffMsg = '';
    enP.justSwitched = { kind: 'adaptive', value: enPStats.adaptive.on };
    saveEnPStats();
    render();
    return;
  }
  const pick = ev.target.closest('[data-enp-pick]');
  if (pick && !pick.disabled) { enPPick(pick.dataset.enpPick); return; }
  const redoPick = ev.target.closest('[data-enp-redo-pick]');
  if (redoPick && !redoPick.disabled) { enPRedoPick(redoPick.dataset.enpRedoPick); return; }
  const redoAct = ev.target.closest('[data-enp-redo-act]');
  if (redoAct && enP.redo) {
    const a = redoAct.dataset.enpRedoAct;
    const r = enP.redo;
    if (a === 'back') { enP.redo = null; render(); }
    else if (a === 'reveal') enPRedoReveal();
    else if (a === 'self-ok') enPRedoSelfGrade(true);
    else if (a === 'self-no') enPRedoSelfGrade(false);
    else if (a === 'hint') {
      enPRequestHint(r, enPRedoHintCtx(r), () => enP.redo === r);
    }
    return;
  }
  const wrongRedo = ev.target.closest('[data-enp-wrong-redo]');
  if (wrongRedo) {
    const w = enPStats.wrong.find(x => x.id === wrongRedo.dataset.enpWrongRedo);
    if (w) enPStartRedo(w);
    return;
  }
  const bookHead = ev.target.closest(
    '[data-enp-wrong-head],[data-enp-fav-head],[data-enp-analysis-head]');
  if (bookHead) {
    const book = bookHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    bookHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const itemToggle = ev.target.closest('[data-enp-wrong-toggle],[data-enp-fav-toggle]');
  if (itemToggle) {
    const item = itemToggle.closest('.wrong-item');
    const detail = item.querySelector('.wrong-detail');
    detail.hidden = !detail.hidden;
    item.classList.toggle('open', !detail.hidden);
    return;
  }
  const wrongRemove = ev.target.closest('[data-enp-wrong-remove]');
  if (wrongRemove) {
    enPStats.wrong = enPStats.wrong.filter(w => w.id !== wrongRemove.dataset.enpWrongRemove);
    if (enP.reviewId === wrongRemove.dataset.enpWrongRemove) enP.reviewId = null;
    saveEnPStats();
    render();
    return;
  }
  const favRemove = ev.target.closest('[data-enp-fav-remove]');
  if (favRemove) {
    enPStats.favorites = enPStats.favorites.filter(f => f.id !== favRemove.dataset.enpFavRemove);
    if (enP.favId === favRemove.dataset.enpFavRemove) enP.favId = null;
    saveEnPStats();
    render();
    return;
  }
  const act = ev.target.closest('[data-enp-act]');
  if (!act) return;
  const a = act.dataset.enpAct;
  if (a === 'daily') enPStartRecommend();
  else if (a === 'rec-exit') {
    enP.recommend = null;
    enP.unit = null;
    enP.status = 'idle';
    enP.error = '';
    enP.errorAct = '';
    enP.picked = null;
    enP.revealed = false;
    enP.graded = null;
    render();
  }
  else if (a === 'rec-again' && enP.recommend) {
    enPStartRecommend(enP.recommend.results.length || enPStats.goalTarget);
  }
  else if (a === 'rec-retry' && enP.recommend) {
    enPRecommendDraw(enP.recommend.curSpec || undefined);
  }
  else if (a === 'go') enPGo();
  else if (a === 'write-grade') enPWriteGrade();
  else if (a === 'write-retry') enPWriteGenerate();
  else if (a === 'write-exam-small') enPWriteExam('small');
  else if (a === 'write-exam-big') enPWriteExam('big');
  else if (a === 'next') enPNext();
  else if (a === 'reveal') enPRevealTranslation();
  else if (a === 'self-ok') enPSelfGrade(true);
  else if (a === 'self-no') enPSelfGrade(false);
  else if (a === 'fav') enPToggleFavCurrent();
  else if (a === 'hint') {
    const unit = enP.unit, idx = enP.idx;
    enPRequestHint(enP, enPHintCtx(), () => enP.unit === unit && enP.idx === idx);
  }
  else if (a === 'back') { enP.reviewId = null; enP.favId = null; render(); }
  else if (a === 'settings') openAISettings(false);
}

let lastTablet = null;
function phoneOpenDetail(kind, id, board) {
  state.phoneListScroll = window.scrollY || 0;
  state.phoneDetail = { kind, id, board: board || null };
  render();
  window.scrollTo(0, 0);
}
function phoneCloseDetail() {
  const content = $('#content');
  if (content && window.innerWidth < 768 && !phoneCloseDetail._closing) {
    phoneCloseDetail._closing = true;
    content.classList.add('view-anim-exit');
    setTimeout(function(){
      phoneCloseDetail._closing = false;
      content.classList.remove('view-anim-exit');
      content.style.transform = ''; content.style.opacity = '';
      state.phoneDetail = null;
      render();
      window.scrollTo(0, state.phoneListScroll || 0);
    }, 190);
    return;
  }
  state.phoneDetail = null;
  render();
  window.scrollTo(0, state.phoneListScroll || 0);
}
function syncPhoneChrome() {
  if (window.__syncSubjPill) window.__syncSubjPill();
  const phone = !isTablet();
  const d = phone ? state.phoneDetail : null;
  document.body.classList.toggle('phone-detail', !!d);
  const bar = $('#phoneBackBar');
  if (bar) {
    bar.hidden = !d;
    if (d) {
      let title = '';
      if (d.kind === 'cards') { const c = cards.find(x => x.sortOrder === d.id); title = c ? c.chapter : ''; }
      else if (d.kind === 'formulas') { const f = formulas.find(x => x.sortOrder === d.id); title = f ? f.chapter : ''; }
      else if (d.kind === 'en') { const it = (enBoards[d.board] || []).find(x => x.sortOrder === d.id); title = it ? it.group : ''; }
      $('#phoneBackTitle').textContent = title;
    }
  }
  const nav = $('#phoneNav');
  if (nav) {
    if (nav.dataset.subject !== state.subject) {
      nav.dataset.subject = state.subject;
      const boards = state.subject === 'english'
        ? [['methods','方法'],['grammar','语法'],['writing','写作'],['practice','练一练']]
        : [['cards','题型卡'],['formulas','公式'],['practice','练一练']];
      nav.innerHTML = '<div class="phone-nav-pill"></div>' + boards.map(function(b){
        return '<button data-pmode="' + b[0] + '">' + b[1] + '</button>';
      }).join('');
      nav.querySelectorAll('[data-pmode]').forEach(function(b){
        b.onclick = function(){
          document.body.classList.remove('show-more');
          setMode(b.dataset.pmode);
          window.scrollTo(0, 0);
        };
      });
    }
    const cur = state.subject === 'english' ? state.eMode : state.mode;
    const btns = Array.from(nav.querySelectorAll('[data-pmode]'));
    let idx = 0;
    btns.forEach(function(b, i){
      const on = b.dataset.pmode === cur;
      b.classList.toggle('on', on);
      if (on) idx = i;
    });
    const pill = nav.querySelector('.phone-nav-pill');
    if (pill) {
      pill.style.width = 'calc((100% - 10px) / ' + btns.length + ')';
      pill.style.transform = 'translateX(' + (idx * 100) + '%)';
    }
  }
}
function render() {
  const t = isTablet();
  if (lastTablet === null) lastTablet = t;
  buildNav();
  const pd = !t ? state.phoneDetail : null;
  if (state.subject === 'english') {
    if (pd && pd.kind === 'en' && state.eMode !== 'practice') renderEnDetail(pd.board);
    else renderEn(t);
  }
  else if (state.mode === 'practice') renderPractice();
  else if (state.mode === 'formulas') {
    if (t || (pd && pd.kind === 'formulas')) renderFDetail();
    else renderFList();
  }
  else if ((t || (pd && pd.kind === 'cards')) && !state.selecting) renderDetail();
  else renderList();
  syncPhoneChrome();
  /* whole-app view animation (V7.9): only when the view actually
     changes (tab / subject / list<->detail), never on search typing
     or pager steps, so it stays smooth instead of flickering */
  const viewKey = state.subject + ':' + (state.subject === 'english' ? state.eMode : state.mode) +
    ':' + (state.phoneDetail ? 'detail' + state.phoneDetail.id : 'list');
  if (viewKey !== render._viewKey) {
    const wasDetail = render._viewKey && render._viewKey.indexOf(':detail') > -1;
    const isDetail = !!state.phoneDetail;
    render._viewKey = viewKey;
    const content = $('#content');
    if (content) {
      content.classList.remove('view-anim', 'view-anim-detail', 'view-anim-back');
      void content.offsetWidth;
      content.classList.add(isDetail ? 'view-anim-detail' : (wasDetail ? 'view-anim-back' : 'view-anim'));
      content.addEventListener('animationend', function h(){
        content.removeEventListener('animationend', h);
        content.classList.remove('view-anim', 'view-anim-detail', 'view-anim-back');
      });
    }
  }
  initScratchPads();
}
window.addEventListener('resize', () => {
  const t = isTablet();
  if (lastTablet !== null && t !== lastTablet) render();
  lastTablet = t;
});
function pagerStep(box, d) {
  if (!box) return;
  const id = parseInt(box.dataset.card, 10);
  const en = !!box.dataset.en;
  const c = en
    ? enBoards.methods.find(x => x.sortOrder === id)
    : cards.find(x => x.sortOrder === id);
  if (!c) return;
  const pager = en ? state.enPager : state.pager;
  const exs = examplesOf(c);
  let idx = (pager[id] || 0) + d;
  idx = Math.max(0, Math.min(exs.length - 1, idx));
  if (idx !== (pager[id] || 0)) {
    pager[id] = idx;
    state.pagerDir = { id, dir: d };
    render();
  }
}
function onCardClick(ev, c) {
  if (!state.selecting && onCardAIClick(ev, c)) return;
  const mb = ev.target.closest('[data-mark]');
  if (mb) { toggleMark('cards', mb.dataset.mark, c); return; }
  if (ev.target.closest('[data-pager]')) {
    pagerStep(ev.target.closest('.example-box'),
      parseInt(ev.target.closest('[data-pager]').dataset.pager, 10));
    return;
  }
  if (state.selecting) {
    state.selected.has(c.sortOrder) ? state.selected.delete(c.sortOrder) : state.selected.add(c.sortOrder);
    render();
    return;
  }
  if (!isTablet()) {
    state.detailChapter = state.chapter === FAV_VIEW ? FAV_VIEW : c.chapter;
    state.detailCard = c.sortOrder;
    phoneOpenDetail('cards', c.sortOrder);
    return;
  }
  state.open.has(c.sortOrder) ? state.open.delete(c.sortOrder) : state.open.add(c.sortOrder);
  render();
}

/* swipe on example bodies (delegated) */
let touchX = null;
document.addEventListener('touchstart', (e) => {
  const b = e.target.closest('.example-body');
  touchX = b ? e.touches[0].clientX : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX == null) return;
  const box = e.target.closest('.example-box');
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (!box || Math.abs(dx) < 42) return;
  const id = parseInt(box.dataset.card, 10);
  const en = !!box.dataset.en;
  const c = en
    ? enBoards.methods.find(x => x.sortOrder === id)
    : cards.find(x => x.sortOrder === id);
  if (!c) return;
  const pager = en ? state.enPager : state.pager;
  const exs = examplesOf(c);
  const d = dx < 0 ? 1 : -1;
  let idx = (pager[id] || 0) + d;
  idx = Math.max(0, Math.min(exs.length - 1, idx));
  if (idx !== (pager[id] || 0)) {
    pager[id] = idx;
    state.pagerDir = { id, dir: d };
    render();
  }
}, { passive: true });

/* chapter head buttons (delegated) */
document.addEventListener('click', (e) => {
  const ex = e.target.closest('[data-expand]');
  if (ex) {
    const ch = chapters.find(x => x.name === ex.dataset.expand);
    if (ch) ch.cards.forEach(c => state.open.add(c.sortOrder));
    render(); return;
  }
  const sa = e.target.closest('[data-selall]');
  if (sa) {
    const ch = chapters.find(x => x.name === sa.dataset.selall);
    if (ch) ch.cards.forEach(c => state.selected.add(c.sortOrder));
    render(); return;
  }
  const pc = e.target.closest('[data-pchip]');
  if (pc) {
    state.selected.delete(parseInt(pc.dataset.pchip, 10));
    buildPrint();
  }
});

/* ============ search / filter ============ */
function bindSearch(inputEl, clearEl, otherInput, otherClear) {
  if (!inputEl) return;
  inputEl.addEventListener('input', () => {
    state.query = inputEl.value.trim();
    clearEl.hidden = !inputEl.value;
    if (otherInput) { otherInput.value = inputEl.value; otherClear.hidden = !inputEl.value; }
    render();
  });
  clearEl.addEventListener('click', () => {
    inputEl.value = ''; state.query = ''; clearEl.hidden = true;
    if (otherInput) { otherInput.value = ''; otherClear.hidden = true; }
    render();
  });
}

/* ============ section mode switch （题型卡 | 公式定理 | 练一练） ============ */
const MATH_BOARDS = [
  { mode: 'cards', label: '题型卡' },
  { mode: 'formulas', label: '公式定理' },
  { mode: 'practice', label: '练一练' },
];
/* switch labels are short （方法/语法/写作/练一练， V5.8 junhao 方案 A)
   so four segments sit roomy in one row even in the 228px sidebar;
   board full names stay in EN_BOARD_LABEL / detail titles */
const EN_BOARDS = [
  { mode: 'methods', label: '方法' },
  { mode: 'grammar', label: '语法' },
  { mode: 'writing', label: '写作' },
  { mode: 'practice', label: '练一练' },
];
function syncModeSwitch() {
  const en = state.subject === 'english';
  const boards = en ? EN_BOARDS : MATH_BOARDS;
  const cur = en ? state.eMode : state.mode;
  /* both subjects' 练一练 share the practice chrome (no search/nav,
     sidebar stats + 错题本) */
  document.body.classList.toggle('mode-practice', cur === 'practice');
  document.querySelectorAll('.mode-switch').forEach(sw => {
    sw.querySelectorAll('.mode-btn').forEach((b, i) => {
      /* math has three boards, english four: the 4th button hides */
      b.hidden = i >= boards.length;
      if (b.hidden) return;
      b.dataset.mode = boards[i].mode;
      b.textContent = boards[i].label;
      b.classList.toggle('on', boards[i].mode === cur);
    });
  });
  const ph = en
    ? (state.eMode === 'methods' ? '搜索方法、口诀、易错点'
      : state.eMode === 'grammar' ? '搜索语法、结构、例句'
      : state.eMode === 'writing' ? '搜索模板、功能句' : '搜索')
    : (state.mode === 'formulas' ? '搜索公式、定理、定义' : '搜索题型、口诀、易错点');
  const si = $('#searchInput'); if (si) si.placeholder = ph;
  const sm = $('#searchInputM'); if (sm) sm.placeholder = ph;
}
function setMode(m) {
  state.phoneDetail = null;
  if (state.subject === 'english') {
    if (state.eMode === m) { render(); window.scrollTo(0,0); return; }
    state.eMode = m;
    state.chPickerOpen = false;
    state.mPickerOpen = false;
    syncModeSwitch();
    render();
    return;
  }
  if (state.mode === m) { render(); window.scrollTo(0,0); return; }
  if (state.selecting) exitSelect();
  state.mode = m;
  state.chPickerOpen = false;
  state.mPickerOpen = false;
  document.body.classList.toggle('mode-formulas', m === 'formulas');
  document.body.classList.toggle('mode-practice', m === 'practice');
  syncModeSwitch();
  render();
}

/* ============ selection mode ============ */
function enterSelect() {
  state.selecting = true;
  state.selected.clear();
  document.body.classList.add('selecting');
  render();
}
function exitSelect() {
  state.selecting = false;
  document.body.classList.remove('selecting');
  render();
}

/* ============ print view ============ */
function fmtDate(iso) {
  if (!iso) return '';
  const p = String(iso).split('-');
  if (p.length !== 3) return iso;
  return p[0] + '年' + parseInt(p[1], 10) + '月' + parseInt(p[2], 10) + '日';
}
function enterPrint(kind) {
  state.printKind = kind === 'wrong' ? 'wrong' : 'cards';
  state.inPrint = true;
  document.body.classList.add('in-print');
  $('#app').style.display = 'none';
  hideBottomBarNow();
  $('#printView').hidden = false;
  state.chipsOpen = false;
  buildPrint();
  window.scrollTo(0, 0);
}
function exitPrint() {
  state.inPrint = false;
  document.body.classList.remove('in-print');
  $('#app').style.display = '';
  $('#printView').hidden = true;
  render();
}
/* toolbar extras shared by both print kinds: the 错题 kind swaps the
   chips row / 清空 for 带答案 + 下载打印文件， and 直接打印 replaces
   the cards' 打印 / 存为 PDF label */
function syncPrintToolbar() {
  const wrong = state.printKind === 'wrong';
  const chipsRow = $('.print-chips-row');
  if (chipsRow) chipsRow.hidden = wrong;
  const clear = $('#btnPrintClear');
  if (clear) clear.hidden = wrong;
  const ansWrap = $('#wrongAnsWrap');
  if (ansWrap) ansWrap.hidden = !wrong;
  const dl = $('#btnDownloadPrint');
  if (dl) dl.hidden = !wrong;
  const dp = $('#btnDoPrint');
  if (dp) dp.textContent = wrong ? '直接打印' : '打印 / 存为 PDF';
}
function buildPrint() {
  syncPrintToolbar();
  if (state.printKind === 'wrong') { buildWrongPrint(); return; }
  const sel = cards.filter(c => state.selected.has(c.sortOrder));
  $('#printCount').innerHTML = '已选 <b>' + sel.length + '</b> / ' + cards.length + ' 张';
  const t = $('#chipsToggle');
  t.textContent = '已选卡片清单（' + sel.length + ' 张）· 点开可逐张移除 ' + (state.chipsOpen ? '▴' : '▾');
  t.setAttribute('aria-expanded', state.chipsOpen ? 'true' : 'false');
  const chipsEl = $('#printChips');
  chipsEl.hidden = !state.chipsOpen;
  chipsEl.innerHTML = sel.map((c, i) =>
    '<span class="pchip">' + String(i + 1).padStart(2, '0') + ' ' + esc(c.title) +
    '<button data-pchip="' + c.sortOrder + '" aria-label="移除">×</button></span>').join('');
  const bk = $('#booklet');
  if (!sel.length) {
    bk.innerHTML = '<div id="emptyState">还没有选中的卡片。</div>';
    return;
  }
  const chNames = [...new Set(sel.map(c => c.chapter))].join(' · ');
  let h = '<div class="booklet-cover"><div class="bch">' + esc(chNames) + '</div>' +
    '<div class="bmeta">共 ' + sel.length + ' 张题型卡 · skill v' + esc(DATA.skillVersion || '') +
    ' · ' + fmtDate(DATA.generatedAt) + '</div></div>';
  h += '<div class="toc"><div class="tt">本册目录</div>' + sel.map((c, i) =>
    '<div class="ti"><span class="no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.title) + '</div>').join('') + '</div>';
  sel.forEach((c, i) => {
    h += '<div class="bcard"><h3><span class="no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.title) + '</h3>';
    h += sectionHTML('题型总述', fmt(templateText(c)));
    h += sectionHTML('本质', fmt(c.essence));
    h += sectionHTML('题干特征', fmt(c.features));
    h += sectionHTML('固定套路', methodsHTML(c.methods));
    if (c.preconditions) h += sectionHTML('前提条件', fmt(c.preconditions));
    const exs = examplesOf(c);
    let exH = '';
    exs.forEach((ex, j) => {
      exH += '<div class="ex-title">例题' + ['一', '二', '三', '四', '五'][j] + (ex.title ? ' · ' + fmt(ex.title) : '') + '</div>' + fmt(ex.body);
    });
    h += sectionHTML('例题 · 完整过程', exH);
    h += sectionHTML('易错点', fmt(c.pitfalls), 'warn');
    h += '<div class="sec"><div class="sec-label">口诀</div><div class="mnemonic-banner">' + fmt(c.mnemonic) + '</div></div>';
    h += '</div>';
  });
  bk.innerHTML = h;
  typeset(bk);
}

/* ---- 错题本导出打印： same A4 print view / booklet styling as the
   card册子； withAns adds 参考答案 + 已缓存解析 (entries without a
   cached 解析 show the answer only), without it each question gets
   blank working lines to redo on paper ---- */
function enterWrongPrint() {
  state.wrongPrintAns = false;
  const cb = $('#wrongAnsCheck');
  if (cb) cb.checked = false;
  enterPrint('wrong');
}
function buildWrongPrintHTML(withAns) {
  const wrong = practiceStats.wrong;
  const today = todayKey();
  let h = '<div class="booklet-cover"><div class="bch">错题本</div>' +
    '<div class="bmeta">共 ' + wrong.length + ' 道 · ' + fmtDate(today) +
    (withAns ? ' · 带答案' : '') + '</div></div>';
  if (!wrong.length) return h + '<div id="emptyState">错题本是空的。</div>';
  wrong.forEach((w, i) => {
    h += '<div class="bcard wrong-print-item"><h3><span class="no">' +
      String(i + 1).padStart(2, '0') + '</span>' +
      esc(w.tag || w.chapter || '错题') +
      (w.date ? ' <span class="wp-date">' + esc(w.date) + '</span>' : '') + '</h3>';
    h += '<div class="quiz-problem">' + quizProblemHTML(w.problem) + '</div>';
    if (w.options && w.options.length) {
      h += '<div class="exam-options">' + w.options.map((o, j) => {
        const letter = 'ABCD'[j];
        return '<div class="exam-opt' +
          (withAns && w.answer === letter ? ' right' : '') + '">' +
          '<span class="exam-letter">' + letter + '</span>' +
          '<span class="exam-opt-body">' + fmt(o) + '</span></div>';
      }).join('') + '</div>';
    }
    if (withAns) {
      if (w.answer) {
        h += '<div class="exam-answer">参考答案：<strong>' + fmt(w.answer) + '</strong></div>';
      }
      const sol = w.solution ||
        (w.examYear && w.examNo ? examSolGet(w.examYear, w.examNo) : '');
      if (sol) {
        h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
          '<div class="example-body">' + exampleBodyHTML(sol) + '</div></div>';
      }
    } else {
      h += '<div class="wrong-workspace"></div>';
    }
    h += '</div>';
  });
  return h;
}
function buildWrongPrint() {
  const n = practiceStats.wrong.length;
  $('#printCount').innerHTML = '错题 <b>' + n + '</b> 道';
  const bk = $('#booklet');
  bk.innerHTML = buildWrongPrintHTML(state.wrongPrintAns);
  typeset(bk);
}
/* standalone print file: the same booklet HTML in a light A4 page with
   KaTeX from CDN (formulas stay raw TeX if opened offline) */
function wrongPrintFileHTML(withAns) {
  return '<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>错题本</title>' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">' +
    '<style>@page{size:A4;margin:16mm 14mm}' +
    'body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;' +
    'color:#111;background:#fff;font-size:12.5pt;line-height:1.65;margin:0 auto;' +
    'max-width:820px;padding:24px 18px}' +
    '.booklet-cover{border-bottom:2.5px solid #111;padding-bottom:12px;margin-bottom:8px}' +
    '.booklet-cover .bch{font-size:27px;font-weight:800}' +
    '.booklet-cover .bmeta{color:#444;margin-top:4px}' +
    '.bcard{border-top:1px solid #bbb;padding:18px 0 6px;break-inside:avoid-page}' +
    '.bcard h3{font-size:17px;margin:0 0 8px}' +
    '.bcard h3 .no{color:#c0272d;margin-right:10px}' +
    '.wp-date{color:#888;font-size:13px;font-weight:400}' +
    '.quiz-problem{font-size:16px;line-height:1.9;overflow-wrap:break-word}' +
    '.quiz-problem .ex-block{margin:0 0 8px}' +
    '.exam-options{display:flex;flex-direction:column;gap:8px;margin-top:14px}' +
    '.exam-opt{display:flex;gap:10px;padding:9px 12px;border:1px solid #ccc;border-radius:10px}' +
    '.exam-opt.right{border-color:#36b98a;background:#eefaf4}' +
    '.exam-letter{font-weight:700;color:#555;width:18px;text-align:center;flex:none}' +
    '.exam-answer{margin-top:14px}.exam-answer strong{color:#1d7a57}' +
    '.quiz-solution{margin-top:14px;border-top:1px solid #ddd;padding-top:12px}' +
    '.quiz-sol-head{font-weight:700;margin-bottom:8px}' +
    '.ex-hint{background:#fdf6e3;border-left:3px solid #e8b34b;padding:8px 12px;margin:8px 0}' +
    '.ex-tag{font-weight:700;color:#c0272d;margin-right:8px}' +
    '.wrong-workspace{height:118px;margin-top:12px;' +
    'background:repeating-linear-gradient(to bottom,transparent 0,transparent 29px,#ddd 29px,#ddd 30px)}' +
    '.katex-display{overflow-x:auto;padding:2px 0}' +
    '@media print{body{padding:0;max-width:none}}</style></head><body>' +
    buildWrongPrintHTML(withAns) +
    '<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"><\/script>' +
    '<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"><\/script>' +
    '<script>if(window.renderMathInElement)renderMathInElement(document.body,' +
    '{delimiters:[{left:"$$",right:"$$",display:true},{left:"$",right:"$",display:false}],' +
    'throwOnError:false});<\/script></body></html>';
}
function downloadWrongPrint() {
  if (!practiceStats.wrong.length) return;
  const blob = new Blob([wrongPrintFileHTML(state.wrongPrintAns)],
    { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '错题本-' + todayKey() + '.html';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ============ AI 出题 （练一练 + 同类题） ============
   The API key is junhao's own, typed into the in-app settings panel and
   kept in localStorage on this device only — it is never written into
   code or data.json (the repo is public). Two providers, each with its
   own saved key / base URL / model; generation calls the selected one
   straight from the browser (OpenAI-compatible /chat/completions).
   Verified 2026-12-11: DeepSeek's CORS preflight passes, so browser
   calls work; GLM's preflight returns no Access-Control-Allow-*
   headers, so browsers block direct calls — the settings panel says so
   when GLM is selected. */
const AI_SETTINGS_KEY = 'zhaozhao.ai.v1';
const AI_PROVIDERS = {
  deepseek: { label: 'DeepSeek', base: 'https://api.deepseek.com', model: 'deepseek-chat' },
  glm: { label: 'GLM（智谱）', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
};
const aiSettings = {
  provider: 'deepseek',
  providers: {
    deepseek: { key: '', base: AI_PROVIDERS.deepseek.base, model: AI_PROVIDERS.deepseek.model },
    glm: { key: '', base: AI_PROVIDERS.glm.base, model: AI_PROVIDERS.glm.model },
  },
};
function loadAISettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || 'null');
    if (!raw) return;
    if (raw.provider && aiSettings.providers[raw.provider]) aiSettings.provider = raw.provider;
    for (const p of Object.keys(aiSettings.providers)) {
      const s = raw.providers && raw.providers[p];
      if (!s) continue;
      if (typeof s.key === 'string') aiSettings.providers[p].key = s.key;
      if (s.base) aiSettings.providers[p].base = s.base;
      if (s.model) aiSettings.providers[p].model = s.model;
    }
  } catch (e) { /* corrupted storage: presets stand */ }
}
function saveAISettings() {
  try { localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(aiSettings)); } catch (e) { /* won't persist */ }
}
function aiCurrent() { return aiSettings.providers[aiSettings.provider]; }
loadAISettings();

/* practice stats + 错题本： shared by the 练一练 board and the card
   同类题 button. Stored together under zhaozhao.practice.v1; the shape
   grew from {total, ok} to also carry byChapter counts and the wrong
   list — old saves load with the new fields defaulting empty, so
   previously recorded practice is never lost. */
const PRACTICE_STATS_KEY = 'zhaozhao.practice.v1';
const WRONG_CAP = 100;
const FAV_CAP = 100;
/* timeTotal/timeCount feed 平均用时； favorites is 收藏题 (same entry
   shape as wrong). Both default empty so pre-V2.9 saves load intact. */
const practiceStats = {
  total: 0, ok: 0, byChapter: {}, wrong: [],
  timeTotal: 0, timeCount: 0, favorites: [],
  /* V3.1: byType （题型 pattern/卡标题）, daily （日期→练/会）,
     goalTarget/goalDone （每日目标）, adaptive （难度自适应开关+连对连错） */
  byType: {}, daily: {}, goalTarget: 5, goalDone: [],
  adaptive: { on: true, streak: 0 },
};
function loadCountMap(raw) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(raw)) {
      const v = raw[k];
      if (v && typeof v.total === 'number') {
        out[k] = { total: v.total, ok: typeof v.ok === 'number' ? v.ok : 0 };
      }
    }
  }
  return out;
}
function loadPracticeStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRACTICE_STATS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.total === 'number') practiceStats.total = raw.total;
    if (typeof raw.ok === 'number') practiceStats.ok = raw.ok;
    practiceStats.byChapter = loadCountMap(raw.byChapter);
    practiceStats.byType = loadCountMap(raw.byType);
    practiceStats.daily = loadCountMap(raw.daily);
    if ([3, 5, 10].includes(raw.goalTarget)) {
      practiceStats.goalTarget = raw.goalTarget;
    }
    if (Array.isArray(raw.goalDone)) {
      practiceStats.goalDone = raw.goalDone
        .filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
    }
    if (raw.adaptive && typeof raw.adaptive === 'object') {
      practiceStats.adaptive.on = raw.adaptive.on !== false;
      if (typeof raw.adaptive.streak === 'number' &&
          isFinite(raw.adaptive.streak)) {
        practiceStats.adaptive.streak =
          Math.max(-9, Math.min(9, Math.round(raw.adaptive.streak)));
      }
    }
    if (Array.isArray(raw.wrong)) {
      practiceStats.wrong = raw.wrong.filter(w =>
        w && typeof w.problem === 'string' && w.problem.trim());
    }
    if (typeof raw.timeTotal === 'number') practiceStats.timeTotal = raw.timeTotal;
    if (typeof raw.timeCount === 'number') practiceStats.timeCount = raw.timeCount;
    if (Array.isArray(raw.favorites)) {
      practiceStats.favorites = raw.favorites.filter(w =>
        w && typeof w.problem === 'string' && w.problem.trim());
    }
  } catch (e) { /* start clean */ }
}
function savePracticeStats() {
  try { localStorage.setItem(PRACTICE_STATS_KEY, JSON.stringify(practiceStats)); } catch (e) { /* won't persist */ }
}
/* grading a quiz: bump totals + its chapter (+ elapsed time into the
   平均用时 pool), and a 没会 also files the problem into the 错题本
   (newest last, oldest dropped past the cap). opts.wrongId marks a
   错题重练 grade: 做对 removes that entry instead of filing anything,
   做错 keeps it and refreshes its date (no duplicate entry). */
/* file one problem into the 错题本 (shared by grading and 模拟考）.
   A 真题 already in the book (same year+number) is refreshed in place
   — date bumped, missing answer/解析 filled — instead of duplicated. */
function addWrongEntry(quiz) {
  if (quiz.examYear && quiz.examNo) {
    const w = practiceStats.wrong.find(x =>
      x.examYear === quiz.examYear && x.examNo === quiz.examNo);
    if (w) {
      w.date = todayKey();
      if (!w.solution && quiz.solution) w.solution = quiz.solution;
      if (!w.answer && quiz.answer) w.answer = quiz.answer;
      if (!w.options && quiz.options) w.options = quiz.options;
      if (!w.qtype && quiz.qtype) w.qtype = quiz.qtype;
      savePracticeStats();
      return w;
    }
  }
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    problem: quiz.problem,
    solution: quiz.solution || '',
    answer: quiz.answer || '',
    qtype: quiz.qtype || '',
    options: quiz.options || null,
    examYear: quiz.examYear || null,
    examNo: quiz.examNo || null,
    tag: quiz.tag || quiz.chapter || '',
    chapter: quiz.chapter || '',
    pattern: quiz.pattern || '',
    cardTitle: quiz.cardTitle || '',
    difficulty: quiz.difficulty || '基础',
    date: todayKey(),
  };
  practiceStats.wrong.push(entry);
  while (practiceStats.wrong.length > WRONG_CAP) practiceStats.wrong.shift();
  savePracticeStats();
  return entry;
}
function recordGrade(quiz, ok, seconds, opts) {
  practiceStats.total += 1;
  if (ok) practiceStats.ok += 1;
  if (typeof seconds === 'number' && isFinite(seconds) && seconds >= 1) {
    practiceStats.timeTotal += seconds;
    practiceStats.timeCount += 1;
  }
  const ch = quiz.chapter || '';
  if (ch) {
    const s = practiceStats.byChapter[ch] ||
      (practiceStats.byChapter[ch] = { total: 0, ok: 0 });
    s.total += 1;
    if (ok) s.ok += 1;
  }
  const ty = quiz.pattern || quiz.cardTitle || '';
  if (ty && ty !== '其他') {
    const s = practiceStats.byType[ty] ||
      (practiceStats.byType[ty] = { total: 0, ok: 0 });
    s.total += 1;
    if (ok) s.ok += 1;
  }
  const today = todayKey();
  const d = practiceStats.daily[today] ||
    (practiceStats.daily[today] = { total: 0, ok: 0 });
  d.total += 1;
  if (ok) d.ok += 1;
  if (d.total >= practiceStats.goalTarget &&
      !practiceStats.goalDone.includes(today)) {
    practiceStats.goalDone.push(today);
    if (practiceStats.goalDone.length > 400) {
      practiceStats.goalDone = practiceStats.goalDone.slice(-400);
    }
  }
  const redoId = opts && opts.wrongId;
  if (redoId) {
    if (ok) {
      practiceStats.wrong = practiceStats.wrong.filter(w => w.id !== redoId);
    } else {
      const w = practiceStats.wrong.find(x => x.id === redoId);
      if (w) {
        w.date = todayKey();
        if (!w.solution && quiz.solution) w.solution = quiz.solution;
        if (!w.answer && quiz.answer) w.answer = quiz.answer;
      }
    }
  } else if (!ok) {
    addWrongEntry(Object.assign({}, quiz, { tag: quiz.tag || ch, chapter: ch }));
  }
  savePracticeStats();
}
function removeWrong(id) {
  practiceStats.wrong = practiceStats.wrong.filter(w => w.id !== id);
  savePracticeStats();
}
/* a wrong entry untouched for over 3 days is due for review */
function wrongDue(w) {
  if (!w || !w.date) return false;
  const then = new Date(w.date + 'T00:00:00');
  if (isNaN(then)) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.floor((today - then) / 86400000) > 3;
}
loadPracticeStats();

/* ---- V3.1 智能分析：薄弱点 / 智能组卷 / 自适应 / 每日目标 ----
   Pure helpers take their inputs as arguments where practical so the
   rules (weak ranking, weighted draw, streak thresholds, streak of
   goal days, trend series) can be stub-tested without the DOM. */
function dateKeyOf(d) {
  const p = (n) => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function todayKey(now) { return dateKeyOf(now || new Date()); }
function dayKeyOffset(key, delta) {
  const d = new Date(key + 'T00:00:00');
  d.setDate(d.getDate() + delta);
  return dateKeyOf(d);
}
function goalTodayCount() {
  const d = practiceStats.daily[todayKey()];
  return d ? d.total : 0;
}
/* consecutive goal days ending today (or yesterday, while today is
   still in progress) */
function goalStreak(goalDone, today) {
  const set = new Set(goalDone || []);
  let cur = set.has(today) ? today : dayKeyOffset(today, -1);
  let n = 0;
  while (set.has(cur)) { n += 1; cur = dayKeyOffset(cur, -1); }
  return n;
}
/* weakest first; a chapter/type needs >=3 graded tries to rank, so
   one unlucky question never brands a whole area weak */
function weakRows(map, limit) {
  return Object.keys(map || {})
    .map(name => ({ name, total: map[name].total, ok: map[name].ok }))
    .filter(r => r.total >= 3)
    .map(r => Object.assign(r, { rate: r.total ? r.ok / r.total : 0 }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total ||
      a.name.localeCompare(b.name, 'zh'))
    .slice(0, limit || 3);
}
function weaknessOf(s) {
  return s && s.total >= 3 ? 1 - s.ok / s.total : 0;
}
function hasWeakData(st) {
  const any = (map) => Object.values(map || {}).some(s => s.total >= 3);
  return any(st.byChapter) || any(st.byType);
}
/* chapters junhao is currently studying = chapters that have 题型卡 */
function progressChapters() {
  return new Set(chapters.map(ch => ch.name));
}
function smartWeight(entry, st, progress) {
  const ch = entry.q.chapter;
  const pat = patternOf(entry.q);
  if (!hasWeakData(st)) return progress.has(ch) ? 4 : 0.5;
  let w = 1 + 3 * weaknessOf(st.byChapter[ch]) +
    3 * weaknessOf(st.byType[pat]);
  if (progress.has(ch)) w += 0.5;
  return w;
}
/* weighted sampling without replacement (Efraimidis–Spirakis keys),
   so a smart set never repeats a question */
function buildSmartSet(n, rng, pool, st, progress) {
  const rand = rng || Math.random;
  const entries = pool || examAllEntries();
  const stats = st || practiceStats;
  const prog = progress || progressChapters();
  return entries
    .map(e => ({ e, k: Math.pow(Math.max(rand(), 1e-12),
      1 / smartWeight(e, stats, prog)) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, Math.max(0, Math.min(n, entries.length)))
    .map(x => x.e);
}
/* last `days` calendar days ending today, zero-filled */
function trendData(days, daily, today) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKeyOffset(today, -i);
    const d = (daily || {})[key] || { total: 0, ok: 0 };
    out.push({
      key, total: d.total, ok: d.ok,
      rate: d.total ? d.ok / d.total : null,
    });
  }
  return out;
}
/* difficulty adaptation rule: 连对 3 升中档、连错 2 降基础；
   a manual pick pauses adaptation until the next grade (that grade
   still updates the streak and may then switch). Returns the next
   streak/difficulty plus a one-line notice when it switched. */
function adaptiveStep(streak, ok, difficulty, on, manual) {
  let s = ok ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1;
  let diff = difficulty;
  let msg = '';
  if (on && s >= 3) {
    if (diff !== '中档') { diff = '中档'; msg = '连对 3 题，难度升到中档'; }
    s = 0;
  } else if (on && s <= -2) {
    if (diff !== '基础') { diff = '基础'; msg = '连错 2 题，难度降回基础'; }
    s = 0;
  }
  return { streak: s, difficulty: diff, msg, manual: false };
}
/* apply adaptation after an AI quiz grade; holder is practice or a
   card-AI state (both carry difficulty/diffManual/diffMsg) */
function adaptiveAfterGrade(holder, ok) {
  const ad = practiceStats.adaptive;
  const r = adaptiveStep(ad.streak, ok, holder.difficulty, ad.on,
    holder.diffManual);
  ad.streak = r.streak;
  holder.difficulty = r.difficulty;
  holder.diffManual = r.manual;
  if (r.msg) holder.diffMsg = r.msg;
  savePracticeStats();
}
function adaptiveToggleHTML(justClass) {
  const on = practiceStats.adaptive.on;
  return '<button class="pill-toggle' + (on ? ' on' : '') +
    (justClass ? ' ' + justClass : '') +
    '" data-adaptive-toggle aria-pressed="' + (on ? 'true' : 'false') +
    '" title="难度自适应：连对 3 题升中档，连错 2 题降基础">自适应</button>';
}

/* ---- 收藏题 (favorite problems, localStorage with the stats) ---- */
function favKeyOf(e) {
  return e && e.examYear && e.examNo
    ? 'exam-' + e.examYear + '-' + e.examNo
    : 'p:' + (e ? e.problem : '');
}
function isFavQuestion(e) {
  const k = favKeyOf(e);
  return practiceStats.favorites.some(f => f.key === k);
}
function toggleFavQuestion(e) {
  const k = favKeyOf(e);
  if (practiceStats.favorites.some(f => f.key === k)) {
    practiceStats.favorites = practiceStats.favorites.filter(f => f.key !== k);
  } else {
    practiceStats.favorites.push(Object.assign({}, e, {
      key: k,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date: todayKey(),
    }));
    while (practiceStats.favorites.length > FAV_CAP) practiceStats.favorites.shift();
  }
  savePracticeStats();
}
function removeFav(id) {
  practiceStats.favorites = practiceStats.favorites.filter(f => f.id !== id);
  savePracticeStats();
}

/* ---- 做题计时： one running clock for whichever question is on
   screen; starts when a question appears, stops on reveal/submit,
   resets on the next question. The interval only rewrites the
   [data-timer] text node, never a full render. ---- */
const quizTimer = { key: '', startedAt: 0, base: 0, running: false, iv: null };
function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}
function timerElapsed() {
  return quizTimer.base +
    (quizTimer.running ? (Date.now() - quizTimer.startedAt) / 1000 : 0);
}
function tickTimer() {
  const t = fmtClock(timerElapsed());
  document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = t; });
}
function timerStartNew(key) {
  quizTimer.key = key;
  quizTimer.base = 0;
  quizTimer.running = true;
  quizTimer.startedAt = Date.now();
  if (!quizTimer.iv) quizTimer.iv = setInterval(tickTimer, 500);
}
function timerStop() {
  if (quizTimer.running) {
    quizTimer.base = timerElapsed();
    quizTimer.running = false;
  }
  tickTimer();
  return quizTimer.base;
}
function timerSpanHTML(key, storedSec, running) {
  const live = running && quizTimer.key === key && quizTimer.running;
  return '<span class="quiz-timer"' + (live ? ' data-timer' : '') + '>' +
    fmtClock(live ? timerElapsed() : storedSec) + '</span>';
}

/* ---- 自动判分： fill-in answer comparison with tolerant
   normalization (spaces / $ / \dfrac / \left\right / \frac12 vs
   1/2 / sqrt(3) vs \sqrt3 / pi vs \pi / numeric equivalence), so
   equivalent writings are not marked wrong; anything still
   unmatched falls back to 我对了/我错了 self-judging in the UI. ---- */
function normalizeAnswer(s) {
  let t = String(s == null ? '' : s);
  t = t.replace(/\$/g, '');
  /* symbols a student actually types on a phone/tablet keyboard,
     mapped to the same form the LaTeX answer normalizes to */
  t = t.replace(/√\(([^()]*)\)/g, 'sqrt($1)')
    .replace(/√([0-9a-zA-Z.]+)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=')
    .replace(/[×·]/g, '*').replace(/÷/g, '/')
    .replace(/[−－]/g, '-');
  t = t.replace(/\\displaystyle|\\limits/g, '');
  t = t.replace(/\\[dt]frac/g, '\\frac');
  t = t.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '');
  t = t.replace(/\\(?:mathrm|text|operatorname|mathbf|boldsymbol|mathbb)\{([^{}]*)\}/g, '$1');
  t = t.replace(/\\quad|\\qquad/g, '');
  t = t.replace(/\\[,;:!]/g, '');
  let prev;
  do {
    prev = t;
    t = t.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  } while (t !== prev);
  t = t.replace(/\\frac(\d)(\d)/g, '($1)/($2)');
  t = t.replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)').replace(/\\sqrt(\d)/g, 'sqrt($1)');
  t = t.replace(/\^\{([^{}]+)\}/g, '^($1)').replace(/_\{([^{}]+)\}/g, '_($1)');
  t = t.replace(/\\pi/g, 'pi');
  t = t.replace(/\\([a-zA-Z]+)/g, '$1');
  t = t.replace(/[{}\\]/g, '');
  t = t.replace(/(?<!sqrt)\((\d+(?:\.\d+)?)\)/g, '$1');
  t = t.replace(/[，。；、：]/g, '');
  t = t.replace(/[一-鿿]/g, '');
  t = t.replace(/（/g, '(').replace(/）/g, ')').replace(/，/g, ',');
  t = t.replace(/\s+/g, '').toLowerCase();
  return t;
}
function numericValue(t) {
  let e = t.replace(/pi/g, '(' + Math.PI + ')');
  if (!/^[\d.+\-*/^()e]+$/.test(e.replace(/sqrt/g, '')) || !/\d/.test(e)) return null;
  e = e.replace(/([\d)])e/g, '$1*E').replace(/e(?=[\d(])/g, 'E*')
    .replace(/e/g, '(' + Math.E + ')').replace(/E/g, '(' + Math.E + ')');
  e = e.replace(/sqrt\(/g, 'Math.sqrt(');
  e = e.replace(/([\d)])(Math\.sqrt|\()/g, '$1*$2').replace(/\^/g, '**');
  try {
    const v = Function('"use strict";return(' + e + ')')();
    return typeof v === 'number' && isFinite(v) ? v : null;
  } catch (err) { return null; }
}
function answersMatch(input, answer) {
  const a = normalizeAnswer(input);
  const b = normalizeAnswer(answer);
  if (!a || !b) return false;
  if (a === b) return true;
  const na = numericValue(a), nb = numericValue(b);
  return na != null && nb != null &&
    Math.abs(na - nb) <= 1e-9 * Math.max(1, Math.abs(nb));
}

/* one quiz instance's state machine:
   idle → loading → problem → revealed → graded (error from loading) */
function newQuiz() {
  return {
    status: 'idle', tag: '', problem: '', solution: '', error: '', graded: null,
    chapter: '', cardTitle: '', difficulty: '基础',
    hints: [], hintLoading: false, hintError: '',
    elapsedSec: 0, timerKey: '',
  };
}
const practice = {
  scope: 'random',     // 'random' | 'chapter' | 'card' | 'exam'
  chapter: null,       // chapter name for scope=chapter （公式手册九章）
  cardTitle: null,     // card title for scope=card
  difficulty: '基础',   // '基础' | '中档'
  quiz: newQuiz(),
  reviewId: null,      // 错题本 entry open in the review view (tablet)
  favId: null,         // 收藏题 entry open in the review view (tablet)
  redo: null,          // 错题重练 state (see startRedo)
  examYear: '全部年份', // scope=exam: '全部年份' | '2011'..'2026'
  examWay: 'rand',     // scope=exam: 'seq' 整卷顺序 | 'rand' 随机抽题 |
                       // 'pattern' 按题型 | 'chapter' 按章节 | 'mock' 模拟考
  examPattern: null,   // way=pattern: pattern label being drilled
  examDrillChapter: null, // way=chapter: chapter being drilled (cross-year)
  mock: null,          // 模拟考 session (see mockStart), null when idle
  smart: null,         // 智能组卷/今日推荐 session {label,list,idx,results,phase}
  diffManual: false,   // manual difficulty pick pauses adaptation
  diffMsg: '',         // last adaptive switch notice
  justSwitched: null,  // one-shot {kind, value} for the button colour
                       // fade on the next render (V3.6); consumed and
                       // cleared by renderPractice so later re-renders
                       // (grading, hints…) never replay it
};
/* 真题 mode state: papers lazy-load from exams.json on first entry
   (kept out of data.json, which the daily sync regenerates); the
   解析 is AI-generated on reveal and cached per year+number */
const EXAM_SOL_KEY = 'zhaozhao.examSol.v1';
const exam = {
  data: null,          // {years:[{year, questions:[...]}]}
  loading: false,
  error: '',
  cur: null,           // {year, q} currently shown
  revealed: false,
  graded: null,        // 'ok' | 'no' for the current question
  gradedKeys: new Set(), // 'year-no' already graded this session
  solStatus: 'idle',   // idle | loading | done | none | error
  solution: '',
  solError: '',
  picked: null,        // 选择题： letter chosen before submit
  fill: '',            // 填空题： typed answer
  submitted: false,    // 自动判分 submitted (vs peeked via 看答案）
  correct: null,       // auto-grade result; null while self-judge pending
  selfJudgePending: false, // 填空比对不上，等我对了/我错了
  wasGraded: false,    // already graded earlier this session
  hints: [], hintLoading: false, hintError: '',
  elapsedSec: 0, timerKey: '',
};
function examSolCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_SOL_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) { return {}; }
}
function examSolGet(year, no) {
  const v = examSolCache()[year + '-' + no];
  return typeof v === 'string' && v.trim() ? v : '';
}
function examSolPut(year, no, text) {
  try {
    const cache = examSolCache();
    cache[year + '-' + no] = text;
    localStorage.setItem(EXAM_SOL_KEY, JSON.stringify(cache));
  } catch (e) { /* won't persist */ }
}
/* 分级提示 for 真题 are cached per year+number, like the 解析 */
const EXAM_HINT_KEY = 'zhaozhao.examHint.v1';
function examHintGet(year, no) {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_HINT_KEY) || 'null');
    const v = raw && raw[year + '-' + no];
    return Array.isArray(v) ? v.filter(h => typeof h === 'string') : [];
  } catch (e) { return []; }
}
function examHintPut(year, no, hints) {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_HINT_KEY) || 'null');
    const cache = raw && typeof raw === 'object' ? raw : {};
    cache[year + '-' + no] = hints;
    localStorage.setItem(EXAM_HINT_KEY, JSON.stringify(cache));
  } catch (e) { /* won't persist */ }
}
async function loadExams() {
  if (exam.data || exam.loading) return;
  exam.loading = true;
  exam.error = '';
  try {
    const res = await fetch('exams.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    if (!j || !Array.isArray(j.years) || !j.years.length) throw new Error('empty');
    exam.data = j;
    mockRestoreSaved();
  } catch (e) {
    exam.error = '真题数据加载失败，请检查网络后重试。';
  }
  exam.loading = false;
  if (state.mode === 'practice' && practice.scope === 'exam') render();
}
function examYears() {
  return exam.data ? exam.data.years.map(y => y.year) : [];
}
/* 题型标签： newer papers carry q.pattern; missing/blank degrades to
   「其他」 so pre-pattern data still drills as one bucket */
function patternOf(q) {
  return q && typeof q.pattern === 'string' && q.pattern.trim()
    ? q.pattern.trim() : '其他';
}
function examAllEntries() {
  const out = [];
  if (!exam.data) return out;
  for (const y of exam.data.years) {
    for (const q of y.questions) out.push({ year: y.year, q });
  }
  return out;
}
/* pattern picker order: most questions first, 「其他」 always last */
function examPatternCounts() {
  const m = new Map();
  for (const e of examAllEntries()) {
    const pat = patternOf(e.q);
    m.set(pat, (m.get(pat) || 0) + 1);
  }
  return [...m.entries()].map(([name, count]) => ({ name, count }))
    .sort((a, b) => ((a.name === '其他') - (b.name === '其他')) ||
      b.count - a.count || a.name.localeCompare(b.name, 'zh'));
}
/* chapter picker order: 高数九章 in book order, 线性代数 last */
function examChapterCounts() {
  const m = new Map();
  for (const e of examAllEntries()) {
    m.set(e.q.chapter, (m.get(e.q.chapter) || 0) + 1);
  }
  const order = fChapters.map(ch => ch.name).concat(['线性代数']);
  const rank = (name) => {
    const i = order.indexOf(name);
    return i < 0 ? order.length : i;
  };
  return [...m.entries()].map(([name, count]) => ({ name, count }))
    .sort((a, b) => rank(a.name) - rank(b.name) ||
      a.name.localeCompare(b.name, 'zh'));
}
function examPool() {
  if (!exam.data) return [];
  if (practice.examWay === 'pattern') {
    const pat = practice.examPattern ||
      (examPatternCounts()[0] || {}).name;
    return examAllEntries().filter(e => patternOf(e.q) === pat);
  }
  if (practice.examWay === 'chapter') {
    const ch = practice.examDrillChapter ||
      (examChapterCounts()[0] || {}).name;
    return examAllEntries().filter(e => e.q.chapter === ch);
  }
  const out = [];
  for (const y of exam.data.years) {
    if (practice.examYear !== '全部年份' && String(y.year) !== practice.examYear) continue;
    for (const q of y.questions) out.push({ year: y.year, q });
  }
  return out;
}
function examSetCur(entry) {
  exam.cur = entry;
  exam.revealed = false;
  exam.graded = null;
  exam.solStatus = 'idle';
  exam.solution = '';
  exam.solError = '';
  exam.picked = null;
  exam.fill = '';
  exam.submitted = false;
  exam.correct = null;
  exam.selfJudgePending = false;
  exam.wasGraded = exam.gradedKeys.has(entry.year + '-' + entry.q.no);
  exam.hints = examHintGet(entry.year, entry.q.no);
  exam.hintLoading = false;
  exam.hintError = '';
  exam.elapsedSec = 0;
  exam.timerKey = 'exam-' + entry.year + '-' + entry.q.no + '-' + Date.now();
  timerStartNew(exam.timerKey);
}
function examDrawRandom() {
  const pool = examPool();
  if (!pool.length) return;
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && exam.cur &&
      next.year === exam.cur.year && next.q.no === exam.cur.q.no) {
    next = pool[(pool.indexOf(next) + 1) % pool.length];
  }
  examSetCur(next);
}
function examSeqGo(idx) {
  const y = exam.data && exam.data.years.find(v => String(v.year) === practice.examYear);
  if (!y || !y.questions.length) return;
  const i = Math.max(0, Math.min(y.questions.length - 1, idx));
  examSetCur({ year: y.year, q: y.questions[i] });
}
/* AI 解析 for a 真题： prompt carries stem + options + reference
   answer; the stepped solution must land on that answer. Cached in
   localStorage so each question is generated at most once. */
function buildExamSolPrompt(year, q) {
  const opts = (q.options && q.options.length)
    ? '\n选项：\n' + q.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
  return [
    { role: 'system', content: '你是考研数学二老师，讲解真题时按固定套路分步写，结论必须与给定的参考答案一致。' },
    { role: 'user', content:
      '这是 ' + year + ' 年考研数学二真题第 ' + q.no + ' 题（' + q.type + '题，' + q.chapter + '）。\n' +
      '题干：\n' + q.stem + opts + '\n参考答案：' + q.answer + '\n' +
      '请写这道题的解析，要求：\n' +
      '1. 先一句话点明题型/考点，再「第一步 ……」「第二步 ……」分步写，每步标明在干什么；\n' +
      '2. 最后一行「自检：……」核对结果，结论必须与参考答案一致；可以带一句「套路：……」提示；\n' +
      '3. 公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符；\n' +
      '4. 只输出解析正文，不要重复题干，不要 markdown 代码围栏。' },
  ];
}
async function examExplain() {
  if (!exam.cur) return;
  const { year, q } = exam.cur;
  const cached = examSolGet(year, q.no);
  if (cached) { exam.solution = cached; exam.solStatus = 'done'; return; }
  if (!aiCurrent().key) { exam.solStatus = 'none'; return; }
  exam.solStatus = 'loading';
  exam.solError = '';
  render();
  try {
    const text = (await aiChat(buildExamSolPrompt(year, q), 0.3)).trim();
    if (!text) throw new Error('empty');
    /* the question may have changed while generating */
    if (exam.cur && exam.cur.year === year && exam.cur.q.no === q.no) {
      exam.solution = text;
      exam.solStatus = 'done';
    }
    examSolPut(year, q.no, text);
  } catch (e) {
    if (exam.cur && exam.cur.year === year && exam.cur.q.no === q.no) {
      exam.solStatus = 'error';
      exam.solError = (e && e.message) || '解析生成失败，请重试。';
    }
  }
  render();
}
function examEntry() {
  const { year, q } = exam.cur;
  return {
    problem: q.stem,
    solution: exam.solStatus === 'done' ? exam.solution : examSolGet(year, q.no),
    answer: q.answer,
    qtype: q.type,
    options: q.options || null,
    examYear: year,
    examNo: q.no,
    tag: year + ' 真题第 ' + q.no + ' 题 · ' + q.chapter +
      (patternOf(q) !== '其他' ? ' · ' + patternOf(q) : ''),
    chapter: q.chapter,
    pattern: patternOf(q),
    cardTitle: '',
    difficulty: '基础',
  };
}
/* record the grade once per question per session (auto or self) */
function examFinishGrade(ok) {
  const { year, q } = exam.cur;
  exam.graded = ok ? 'ok' : 'no';
  if (exam.gradedKeys.has(year + '-' + q.no)) return;
  exam.gradedKeys.add(year + '-' + q.no);
  recordGrade(examEntry(), ok, exam.elapsedSec);
}
function examGrade(ok) {
  if (!exam.cur || !exam.revealed || exam.graded) return;
  examFinishGrade(ok);
}
/* 自动判分 submit for 选择/填空： choice compares the letter, fill-in
   compares normalized text — a mismatch is not auto-failed, it shows
   the reference answer and waits for 我对了/我错了 self-judging so
   equivalent writings are never misjudged. */
function examSubmit() {
  if (!exam.cur || exam.submitted || exam.revealed) return;
  const { q } = exam.cur;
  if (q.type === '选择' && !exam.picked) return;
  if (q.type === '填空' && !exam.fill.trim()) return;
  exam.elapsedSec = timerStop();
  exam.submitted = true;
  exam.revealed = true;
  if (q.type === '选择') {
    exam.correct = exam.picked === q.answer;
    examFinishGrade(exam.correct);
  } else if (answersMatch(exam.fill, q.answer)) {
    exam.correct = true;
    examFinishGrade(true);
  } else {
    exam.correct = null;
    exam.selfJudgePending = true;
  }
  render();
  examExplain().then(() => render());
}
function examSelfJudge(ok) {
  if (!exam.selfJudgePending) return;
  exam.selfJudgePending = false;
  exam.correct = ok;
  examFinishGrade(ok);
  render();
}

/* ---- 分级提示： three levels, one click each, never the answer ---- */
const HINT_LEVELS = [
  '只给思路方向：点明这是什么题型、第一步应该想什么，不给具体公式和计算。',
  '给关键一步：指出关键变形或要用的公式/定理，但不要把题做完。',
  '给接近完整的方法：列出主要步骤框架（每步做什么），但不写出最终答案。',
];
function buildHintPrompt(ctx, level, prevHints) {
  const system = '你是考研数学二老师，给学生分级提示：只启发，不代做，绝不泄露最终答案。';
  let user = '题目：\n' + ctx.problem + '\n';
  if (ctx.answer) user += '参考答案（仅供你把握方向，绝不能告诉学生）：' + ctx.answer + '\n';
  if (ctx.solution) user += '参考解析（仅供你把握方向，不要照抄，不要泄露最终答案）：\n' + ctx.solution + '\n';
  if (prevHints.length) {
    user += '已经给过的提示：\n' + prevHints.map((h, i) => '提示' + (i + 1) + '：' + h).join('\n') + '\n';
  }
  user += '现在给第 ' + level + ' 级提示，要求：' + HINT_LEVELS[level - 1] + '\n' +
    '只输出提示本身，一到三句话，不要重复题目，不要 markdown 代码围栏。' +
    '公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
/* holder: quiz / exam / redo object carrying hints+hintLoading+hintError;
   ctx.isCurrent() guards against the question changing mid-flight */
async function fetchHint(holder, ctx) {
  if (holder.hintLoading || holder.hints.length >= 3) return;
  if (!aiCurrent().key) { openAISettings(true); return; }
  const level = holder.hints.length + 1;
  holder.hintLoading = true;
  holder.hintError = '';
  render();
  try {
    const text = (await aiChat(buildHintPrompt(ctx, level, holder.hints), 0.3)).trim();
    if (!text) throw new Error('empty');
    if (ctx.isCurrent()) {
      holder.hints.push(text);
      if (ctx.cacheKey) examHintPut(ctx.cacheKey.year, ctx.cacheKey.no, holder.hints);
    }
  } catch (e) {
    if (ctx.isCurrent()) {
      holder.hintError = (e && e.message) || '提示生成失败，请重试。';
    }
  }
  holder.hintLoading = false;
  render();
}
function hintsHTML(holder) {
  let h = '';
  holder.hints.forEach((hint, i) => {
    h += '<div class="hint-item"><span class="hint-lv">提示 ' + (i + 1) + '</span>' +
      '<span class="hint-text">' + fmt(hint) + '</span></div>';
  });
  if (holder.hintError) {
    h += '<div class="hint-item hint-err">' + esc(holder.hintError) + '</div>';
  }
  return h ? '<div class="hint-list">' + h + '</div>' : '';
}
function hintButtonHTML(holder, actAttr) {
  if (holder.hints.length >= 3) return '';
  const label = holder.hintLoading ? '提示生成中…'
    : holder.hints.length ? '再提示（' + (holder.hints.length + 1) + '/3）' : '提示';
  return '<button class="btn btn-ghost" ' + actAttr +
    (holder.hintLoading ? ' disabled' : '') + '>' + label + '</button>';
}
/* 收藏星标 for a question area; entry is what gets stored */
function favStarHTML(entry, actAttr) {
  const on = isFavQuestion(entry);
  return '<button class="mark-btn fav' + (on ? ' on' : '') + '" ' + actAttr +
    ' aria-label="收藏这道题" title="收藏这道题">' + STAR_SVG + '</button>';
}
const cardAI = {};     // card title -> {difficulty, quiz}
function cardAIState(c) {
  if (!cardAI[c.title]) {
    cardAI[c.title] = {
      difficulty: '基础', quiz: newQuiz(), diffManual: false, diffMsg: '',
    };
  }
  return cardAI[c.title];
}

/* ---- prompt ---- */
function stripMath(s) { return String(s || '').replace(/\$\$/g, '').replace(/\$/g, ''); }
function buildAIPrompt(opts) {
  const diff = opts.difficulty === '中档'
    ? '中档难度：在套路之上多一步变形，或组合两个知识点，但不要偏题怪题。'
    : '基础难度：套路直接套用，一步到两步能做完。';
  let scope;
  if (opts.card) {
    const c = opts.card;
    scope = '题型：「' + c.title + '」（' + c.chapter + '）\n' +
      '题干特征：' + stripMath(c.features) + '\n' +
      '固定套路：\n' + stripMath(c.methods) + '\n' +
      '口诀：' + stripMath(c.mnemonic) + '\n' +
      '请针对这个题型的套路出一道变式题：换数字、换函数形式都可以，但考的套路必须和上面一致；不要照抄任何现成例题。';
  } else {
    scope = '章节：「' + opts.chapter + '」\n' +
      '请从这一章的高频题型里选一个出题（固定套路型、稳拿分的那种），不要偏题怪题。';
  }
  const system = '你是考研数学二命题老师，只出数学二范围的题（高等数学+线性代数，不含概率论）。' +
    '你出的题题干完整、数字简单、结果整齐，解析按固定套路分步写。';
  const user = scope + '\n' + diff + '\n要求：\n' +
    '1. 题干必须完整自洽：已知条件和所求都写清，读者不用猜。\n' +
    '2. 出题后先自己完整算一遍，确认答案正确、结果整齐，再输出。\n' +
    '3. 解析按固定套路格式写：「第一步 ……」「第二步 ……」分步，每步标明在干什么；' +
    '最后一行「自检：……」核对结果；可以带一句「套路：……」提示。\n' +
    '4. 公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符。\n' +
    '5. 只输出一个 JSON 对象，不要 markdown 代码围栏，不要任何多余文字：' +
    '{"problem":"题干","solution":"解析"}。JSON 字符串里的换行写 \\n，反斜杠按 JSON 规则转义。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
/* Tolerant parse of the model's reply: strip a markdown fence, try JSON,
   then the first {...} block, then split on a 解析/解答 marker. Returns
   null when nothing usable came back (caller shows a retry). */
function parseAIProblem(text) {
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (s) => {
    try {
      const j = JSON.parse(s);
      if (j && typeof j.problem === 'string' && j.problem.trim()) {
        return { problem: j.problem.trim(), solution: String(j.solution || '').trim() };
      }
    } catch (e) { /* not JSON */ }
    return null;
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) { r = tryParse(m[0]); if (r) return r; }
  const idx = t.search(/【解析】|【解答】|解析[:：]|解答[:：]/);
  if (idx > 0) {
    const problem = t.slice(0, idx).replace(/^(题目|题干)[:：]\s*/, '').trim();
    const solution = t.slice(idx).replace(/^【?(解析|解答)】?[:：]?\s*/, '').trim();
    if (problem && solution) return { problem, solution };
  }
  return null;
}
/* one chat completion against the selected provider; returns the
   message text, throws a user-readable Error otherwise */
async function aiChat(messages, temperature) {
  const s = aiCurrent();
  const url = String(s.base || '').replace(/\/+$/, '') + '/chat/completions';
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 90000) : null;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + s.key },
      body: JSON.stringify({ model: s.model, messages, temperature }),
      signal: ctrl ? ctrl.signal : undefined,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('请求超时，请重试。');
    throw new Error('网络请求失败：可能是网络问题，或该接口不支持浏览器直连（GLM 就不支持，请在设置里换 DeepSeek）。');
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (!res.ok) {
    let msg = '';
    try { const j = await res.json(); msg = (j && j.error && j.error.message) || ''; } catch (e) { /* no JSON body */ }
    if (res.status === 401 || res.status === 403) {
      throw new Error('接口拒绝了请求（HTTP ' + res.status + '），多半是 API Key 不对，请到设置里检查。' + (msg ? '（' + msg + '）' : ''));
    }
    throw new Error('接口报错 HTTP ' + res.status + (msg ? '：' + msg : '') + '，请重试。');
  }
  const j = await res.json().catch(() => null);
  return j && j.choices && j.choices[0] && j.choices[0].message
    ? String(j.choices[0].message.content || '') : '';
}
async function aiGenerate(opts) {
  const content = await aiChat(buildAIPrompt(opts), 0.7);
  const parsed = parseAIProblem(content);
  if (!parsed || !parsed.solution) throw new Error('AI 返回的内容不完整，没法用，请重试一次。');
  return parsed;
}
/* shared generate flow for both entry points; no key yet → settings */
async function runQuiz(quiz, opts) {
  if (!aiCurrent().key) { openAISettings(true); return; }
  /* generation token (V5.9): switching scope/difficulty mid-flight
     starts a newer generation; a slow earlier reply must not land
     on top of it */
  const gen = quiz.gen = (quiz.gen || 0) + 1;
  quiz.status = 'loading';
  quiz.error = '';
  quiz.graded = null;
  render();
  try {
    const r = await aiGenerate(opts);
    if (gen !== quiz.gen) return;
    quiz.problem = r.problem;
    quiz.solution = r.solution;
    quiz.tag = opts.tag || '';
    quiz.chapter = opts.card ? opts.card.chapter : (opts.chapter || '');
    quiz.cardTitle = opts.card ? opts.card.title : '';
    quiz.difficulty = opts.difficulty || '基础';
    quiz.hints = [];
    quiz.hintLoading = false;
    quiz.hintError = '';
    quiz.elapsedSec = 0;
    quiz.timerKey = 'quiz-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    quiz.status = 'problem';
    timerStartNew(quiz.timerKey);
  } catch (e) {
    if (gen !== quiz.gen) return;
    quiz.status = 'error';
    quiz.error = (e && e.message) || '出题失败，请重试。';
  }
  render();
}
function gradeQuiz(quiz, ok, holder) {
  if (quiz.status !== 'revealed') return;
  quiz.status = 'graded';
  quiz.graded = ok ? 'ok' : 'no';
  recordGrade(quiz, ok, quiz.elapsedSec);
  if (holder) adaptiveAfterGrade(holder, ok);
}
function quizFavEntry(quiz) {
  return {
    problem: quiz.problem,
    solution: quiz.solution || '',
    answer: '',
    qtype: '',
    options: null,
    examYear: null,
    examNo: null,
    tag: quiz.tag || quiz.chapter,
    chapter: quiz.chapter || '',
    pattern: quiz.pattern || '',
    cardTitle: quiz.cardTitle || '',
    difficulty: quiz.difficulty || '基础',
  };
}
/* problem statement: plain paragraphs (one per line), KaTeX inline;
   the solution reuses the example block layout (step tags, self-check
   row, gold hint callouts) via exampleBodyHTML */
function quizProblemHTML(problem) {
  /* normalize before the per-line split so a \[...\] pair spanning
     lines still pairs up; lines inside an unclosed $$...$$ are then
     rejoined into one paragraph */
  const lines = normalizeMathDelims(problem).split('\n')
    .map(s => s.trim()).filter(Boolean);
  const paras = [];
  for (const line of lines) {
    const prev = paras[paras.length - 1];
    if (prev != null && (prev.match(/\$\$/g) || []).length % 2 === 1) {
      paras[paras.length - 1] = prev + '\n' + line;
    } else paras.push(line);
  }
  return paras.map(line => '<p class="ex-block">' + fmt(line) + '</p>').join('');
}
/* ---- 手写草稿区 (V4.5 方案 C; V4.7 放大 + 可折叠; V5.0 笔色 +
   撤销/恢复; V6.3 按正常绘图软件全面升级，junhao 触控笔到货后
   要求补齐基本功能 + 防误触加强，工具栏选定方案 A 顶部一行):
   the practice question card stretches to fill the pane and the
   space under the problem is a scratch canvas instead of an empty
   void. Strokes live in a small per-question store keyed by the
   question's timerKey, so full re-renders redraw the ink instead
   of wiping it, a new question starts blank, and the 解析 can be
   read against the scratch work. Points are normalized to the
   canvas box, so resize or folding the sidebar just rescales.

   V6.3 data model — pad.strokes is an op stack replayed in order:
     {kind:'ink', tool, color, alpha, pts:[[x,y,w],...]}  freehand
       (legacy {pts,color} strokes replay as pen ink)
     {kind:'shape', shape:'line'|'rect'|'ellipse', color, alpha,
       width, x0,y0,x1,y1}                               图形
     {kind:'erase', pts:[[x,y,w],...]}  pixel eraser, replayed
       with destination-out so undo/redo just pops/pushes the op
     {kind:'remove', items:[{index, stroke}]}  whole-stroke erase:
       items are already spliced out of the stack; undo reinserts
       them at their recorded indices (LIFO, so indices are exact)
     {kind:'clear', items:[...]}  清空 as one undoable op
   Palm rejection is three layers (junhao: 笔基本接管，但手掌偶尔
   碰到留痕): (1) 只认笔开关默认开 — touch never inks, only pen
   and mouse write; (2) with it off, touch is still ignored while
   the pen is near/recently used, oversized (palm-like) contacts
   never ink, a second finger never inks, and a palm-first touch
   stroke is dropped the moment the pen lands; (3) a touch stroke
   whose contact suddenly balloons mid-stroke is cancelled. */
const scratchStore = new Map(); /* key -> {strokes, redo} */
/* V4.7: one remembered fold state for every scratch pad — junhao
   sometimes does not need it, so a folded pad stays folded across
   questions and visits until he opens it again. */
const SCRATCH_COLLAPSED_KEY = 'zhaozhao.scratchCollapsed.v1';
let scratchCollapsed = false;
try { scratchCollapsed = localStorage.getItem(SCRATCH_COLLAPSED_KEY) === '1'; }
catch (e) { /* start expanded */ }
/* pen colours that read on the dark card; the choice is remembered,
   each stroke keeps the colour it was drawn with. V6.3 widens the
   row to ten presets plus a custom colour picker (any #rrggbb is
   accepted into the same remembered key, old values still valid). */
const SCRATCH_COLORS = [
  { name: '白色', value: '#e9e9ee' },
  { name: '黄色', value: '#f5c542' },
  { name: '红色', value: '#ff7070' },
  { name: '橙色', value: '#ff9f43' },
  { name: '粉色', value: '#ff7eb6' },
  { name: '蓝色', value: '#5aa9ff' },
  { name: '青色', value: '#4dd0e1' },
  { name: '绿色', value: '#3ddc97' },
  { name: '紫色', value: '#b388ff' },
  { name: '灰色', value: '#9a9aa5' },
];
const SCRATCH_COLOR_KEY = 'zhaozhao.scratchColor.v1';
let scratchColor = SCRATCH_COLORS[0].value;
try {
  const saved = localStorage.getItem(SCRATCH_COLOR_KEY);
  if (saved && /^#[0-9a-f]{6}$/i.test(saved)) scratchColor = saved;
} catch (e) { /* start with white */ }
/* V6.3 tool state, remembered across questions and visits. penOnly
   defaults ON (junhao writes with the stylus; a palm then cannot
   ink at all) and can be switched off for finger writing. */
const SCRATCH_TOOLS_KEY = 'zhaozhao.scratchTools.v1';
const scratchTools = {
  tool: 'pen',        /* pen|pencil|marker|eraser|line|rect|ellipse */
  eraserMode: 'stroke', /* stroke 整笔 | pixel 像素 */
  size: 2.5,          /* pen base width px, pressure modulates */
  eraserSize: 26,     /* eraser diameter px */
  bg: 'blank',        /* blank|lines|grid */
  penOnly: true,
};
try {
  const saved = JSON.parse(localStorage.getItem(SCRATCH_TOOLS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    if (['pen', 'pencil', 'marker', 'eraser', 'line', 'rect', 'ellipse']
      .includes(saved.tool)) scratchTools.tool = saved.tool;
    if (saved.eraserMode === 'pixel' || saved.eraserMode === 'stroke') {
      scratchTools.eraserMode = saved.eraserMode;
    }
    if (+saved.size >= 1 && +saved.size <= 12) scratchTools.size = +saved.size;
    if (+saved.eraserSize >= 8 && +saved.eraserSize <= 80) {
      scratchTools.eraserSize = +saved.eraserSize;
    }
    if (['blank', 'lines', 'grid'].includes(saved.bg)) scratchTools.bg = saved.bg;
    if (typeof saved.penOnly === 'boolean') scratchTools.penOnly = saved.penOnly;
  }
} catch (e) { /* defaults */ }
function saveScratchTools() {
  try { localStorage.setItem(SCRATCH_TOOLS_KEY, JSON.stringify(scratchTools)); }
  catch (e) { /* won't persist */ }
}
/* inline SVG tool icons (stroke style, currentColor) */
const SCRATCH_ICONS = {
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  pencil: '<path d="m14.5 5.5 4 4L8 20H4v-4Z"/><path d="m12.5 7.5 4 4"/>',
  marker: '<path d="m9 11-4.5 4.5a2.1 2.1 0 0 0 3 3L12 14"/><path d="m13 5 6 6-4 4-6-6Z"/><path d="M5 21h14"/>',
  eraser: '<path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  line: '<path d="M5 19 19 5"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="6.5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  clear: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="m6.5 7 1 13h9l1-13"/>',
  export: '<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  bgBlank: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  bgLines: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14.5h16"/>',
  bgGrid: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M9.3 5v14M14.7 5v14M4 10h16M4 14.5h16"/>',
  penOnly: '<path d="m17 3 4 4L9.5 18.5a2.1 2.1 0 0 1-3-3Z"/><path d="m14.5 5.5 4 4"/>',
  fullscreen: '<path d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4"/>',
  compress: '<path d="M4 8h4V4M20 8h-4V4M4 16h4v4M20 16h-4v4"/>',
  zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6M8 11h6"/>',
  zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>',
};
function scratchIcon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true">' + SCRATCH_ICONS[name] + '</svg>';
}
const SCRATCH_TOOL_DEFS = [
  { tool: 'pen', label: '钢笔' },
  { tool: 'pencil', label: '铅笔' },
  { tool: 'marker', label: '荧光笔' },
  { tool: 'eraser', label: '橡皮擦' },
  { tool: 'line', label: '直线' },
  { tool: 'rect', label: '矩形' },
  { tool: 'ellipse', label: '椭圆' },
];
function setScratchColor(value) {
  if (!/^#[0-9a-f]{6}$/i.test(value || '')) return;
  scratchColor = value;
  try { localStorage.setItem(SCRATCH_COLOR_KEY, value); }
  catch (e) { /* won't persist */ }
  /* picking a colour while erasing means "back to drawing" */
  if (scratchTools.tool === 'eraser') setScratchTool('pen');
  syncScratchToolbars();
}
/* reflect the shared tool state into every pad toolbar on screen */
function syncScratchToolbars() {
  document.querySelectorAll('.scratch').forEach(wrap => {
    wrap.querySelectorAll('[data-scratch-tool]').forEach(btn => {
      const on = btn.dataset.scratchTool === scratchTools.tool;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const mode = wrap.querySelector('[data-scratch-eraser-mode]');
    if (mode) {
      mode.hidden = scratchTools.tool !== 'eraser';
      mode.textContent = scratchTools.eraserMode === 'stroke' ? '整笔' : '像素';
      mode.title = scratchTools.eraserMode === 'stroke'
        ? '橡皮模式：整笔擦除（点按切换像素）'
        : '橡皮模式：像素擦除（点按切换整笔）';
    }
    const slider = wrap.querySelector('[data-scratch-size]');
    if (slider) {
      const erasing = scratchTools.tool === 'eraser';
      slider.min = erasing ? '8' : '1';
      slider.max = erasing ? '80' : '12';
      slider.step = erasing ? '2' : '0.5';
      slider.value = String(erasing ? scratchTools.eraserSize : scratchTools.size);
      slider.title = erasing ? '橡皮大小' : '笔粗细';
    }
    wrap.querySelectorAll('[data-scratch-color]').forEach(dot => {
      const on = dot.dataset.scratchColor === scratchColor;
      dot.classList.toggle('on', on);
      dot.setAttribute('aria-pressed', String(on));
    });
    const custom = wrap.querySelector('[data-scratch-custom-color]');
    if (custom) {
      const isCustom = !SCRATCH_COLORS.some(c => c.value === scratchColor);
      custom.classList.toggle('on', isCustom);
      custom.style.background = isCustom
        ? scratchColor
        : 'conic-gradient(#ff7070,#f5c542,#3ddc97,#5aa9ff,#b388ff,#ff7070)';
      const input = custom.querySelector('input[type="color"]');
      if (input && isCustom) input.value = scratchColor;
    }
    const bg = wrap.querySelector('[data-scratch-bg]');
    if (bg) {
      bg.innerHTML = scratchIcon(
        scratchTools.bg === 'lines' ? 'bgLines'
          : scratchTools.bg === 'grid' ? 'bgGrid' : 'bgBlank');
      bg.title = '背景：' + (scratchTools.bg === 'lines' ? '横线'
        : scratchTools.bg === 'grid' ? '方格' : '空白') + '（点按切换）';
      bg.setAttribute('aria-label', bg.title);
    }
    const stage = wrap.querySelector('.scratch-stage');
    if (stage) {
      stage.classList.toggle('bg-lines', scratchTools.bg === 'lines');
      stage.classList.toggle('bg-grid', scratchTools.bg === 'grid');
    }
    const penOnly = wrap.querySelector('[data-scratch-pen-only]');
    if (penOnly) {
      penOnly.classList.toggle('on', scratchTools.penOnly);
      penOnly.setAttribute('aria-pressed', String(scratchTools.penOnly));
      penOnly.title = scratchTools.penOnly
        ? '只认笔已开：手指/手掌不落笔（点按关闭，手指可写）'
        : '只认笔已关：手指可写（点按开启防误触）';
    }
  });
}
function setScratchTool(tool) {
  if (!SCRATCH_TOOL_DEFS.some(d => d.tool === tool)) return;
  scratchTools.tool = tool;
  saveScratchTools();
  syncScratchToolbars();
}
function setScratchCollapsed(collapsed) {
  scratchCollapsed = !!collapsed;
  try {
    localStorage.setItem(SCRATCH_COLLAPSED_KEY, scratchCollapsed ? '1' : '0');
  } catch (e) { /* won't persist */ }
  document.querySelectorAll('.scratch').forEach(wrap => {
    wrap.classList.toggle('collapsed', scratchCollapsed);
    const toggle = wrap.querySelector('[data-scratch-toggle]');
    if (toggle) toggle.setAttribute('aria-expanded', String(!scratchCollapsed));
    const cv = wrap.querySelector('canvas[data-scratch]');
    /* the ResizeObserver redraws through the height animation; one
       forced pass after expanding also covers same-size restores */
    if (cv && cv._scratchResize && !scratchCollapsed) {
      requestAnimationFrame(() => cv._scratchResize(true));
    }
  });
}
function scratchPad(key) {
  let pad = scratchStore.get(key);
  if (!pad) {
    pad = { strokes: [], redo: [] };
    scratchStore.set(key, pad);
    while (scratchStore.size > 12) {
      scratchStore.delete(scratchStore.keys().next().value);
    }
  }
  return pad;
}
function scratchHasInk(pad) {
  return !!(pad && pad.strokes.some(s =>
    !s.kind || s.kind === 'ink' || s.kind === 'shape'));
}
/* static option list for the fullscreen question area — no buttons
   or data attrs, so it can never trigger the real answer handlers */
function scratchOptionsHTML(options) {
  if (!options || !options.length) return '';
  return '<div class="exam-options scratch-qoptions">' + options.map((o, i) =>
    '<div class="exam-opt"><span class="exam-letter">' + 'ABCD'[i] +
    '</span><span class="exam-opt-body">' + fmt(o) + '</span></div>').join('') +
    '</div>';
}
function scratchHTML(key, problemHTML) {
  const pad = scratchStore.get(key);
  const canUndo = !!(pad && pad.strokes.length);
  const canRedo = !!(pad && pad.redo.length);
  const hasInk = scratchHasInk(pad);
  const toolBtns = SCRATCH_TOOL_DEFS.map(d =>
    '<button type="button" class="scratch-tool' +
    (d.tool === scratchTools.tool ? ' on' : '') +
    '" data-scratch-tool="' + d.tool + '" aria-pressed="' +
    String(d.tool === scratchTools.tool) + '" aria-label="' + d.label +
    '" title="' + d.label + '">' + scratchIcon(d.tool) + '</button>').join('');
  const dots = SCRATCH_COLORS.map(c =>
    '<button type="button" class="scratch-color' +
    (c.value === scratchColor ? ' on' : '') + '" data-scratch-color="' +
    c.value + '" style="background:' + c.value + '" aria-pressed="' +
    String(c.value === scratchColor) + '" aria-label="笔色' + c.name +
    '" title="' + c.name + '"></button>').join('');
  const erasing = scratchTools.tool === 'eraser';
  return '<div class="scratch' + (scratchCollapsed ? ' collapsed' : '') + '">' +
    '<div class="scratch-head">' +
    '<button type="button" class="scratch-toggle" data-scratch-toggle ' +
    'aria-expanded="' + String(!scratchCollapsed) + '" aria-label="折叠或展开草稿区">' +
    '<span class="scratch-title">草稿</span>' +
    '<span class="scratch-chev" aria-hidden="true">›</span></button>' +
    '<span class="scratch-tools">' +
    toolBtns +
    '<button type="button" class="scratch-chip" data-scratch-eraser-mode' +
    (erasing ? '' : ' hidden') + '>' +
    (scratchTools.eraserMode === 'stroke' ? '整笔' : '像素') + '</button>' +
    '<span class="scratch-sep"></span>' +
    '<input type="range" class="scratch-size" data-scratch-size min="' +
    (erasing ? '8' : '1') + '" max="' + (erasing ? '80' : '12') +
    '" step="' + (erasing ? '2' : '0.5') + '" value="' +
    (erasing ? scratchTools.eraserSize : scratchTools.size) +
    '" aria-label="笔粗细" title="' + (erasing ? '橡皮大小' : '笔粗细') + '">' +
    '<span class="scratch-sep"></span>' +
    '<span class="scratch-colors">' + dots +
    '<label class="scratch-color scratch-custom" data-scratch-custom-color ' +
    'title="自定义颜色" aria-label="自定义颜色">' +
    '<input type="color" value="' +
    (/^#[0-9a-f]{6}$/i.test(scratchColor) ? scratchColor : '#e9e9ee') +
    '" aria-label="自定义颜色"></label></span>' +
    '<span class="scratch-sep"></span>' +
    '<button type="button" class="scratch-tool" data-scratch-bg ' +
    'aria-label="切换背景" title="切换背景">' +
    scratchIcon(scratchTools.bg === 'lines' ? 'bgLines'
      : scratchTools.bg === 'grid' ? 'bgGrid' : 'bgBlank') + '</button>' +
    '<button type="button" class="scratch-tool scratch-pen-only' +
    (scratchTools.penOnly ? ' on' : '') + '" data-scratch-pen-only ' +
    'aria-pressed="' + String(scratchTools.penOnly) + '" ' +
    'aria-label="只认笔防误触" title="只认笔防误触">' +
    scratchIcon('penOnly') + '<span>只认笔</span></button>' +
    '<span class="scratch-sep"></span>' +
    '<button type="button" class="scratch-tool" data-scratch-undo' +
    (canUndo ? '' : ' disabled') + ' aria-label="撤销" title="撤销">' +
    scratchIcon('undo') + '</button>' +
    '<button type="button" class="scratch-tool" data-scratch-redo' +
    (canRedo ? '' : ' disabled') + ' aria-label="恢复" title="恢复">' +
    scratchIcon('redo') + '</button>' +
    '<button type="button" class="scratch-tool" data-scratch-clear' +
    (hasInk ? '' : ' disabled') + ' aria-label="清空" title="清空">' +
    scratchIcon('clear') + '</button>' +
    '<button type="button" class="scratch-tool" data-scratch-export' +
    (hasInk ? '' : ' disabled') + ' aria-label="导出图片" title="导出图片">' +
    scratchIcon('export') + '</button>' +
    '<span class="scratch-sep"></span>' +
    '<button type="button" class="scratch-tool" data-scratch-zoom-out' +
    ' aria-label="缩小画布" title="缩小画布">' +
    scratchIcon('zoomOut') + '</button>' +
    '<button type="button" class="scratch-tool scratch-zoom-pct"' +
    ' data-scratch-zoom-reset aria-label="缩放比例，点按复位"' +
    ' title="缩放比例（点按复位 100%）">' +
    Math.round(((pad && pad.view && pad.view.s) || 1) * 100) + '%</button>' +
    '<button type="button" class="scratch-tool" data-scratch-zoom-in' +
    ' aria-label="放大画布" title="放大画布">' +
    scratchIcon('zoomIn') + '</button>' +
    '<button type="button" class="scratch-tool" data-scratch-fullscreen ' +
    'aria-label="全屏书写" title="全屏书写（题目在上方，可批注）">' +
    scratchIcon('fullscreen') + '</button>' +
    '</span></div>' +
    /* fullscreen question area: hidden in the card, shown on top in
       fullscreen with a transparent annotation canvas over the stem
       (annotation ink lives in its own pad, key + '::anno') */
    (problemHTML
      ? '<div class="scratch-question"><div class="scratch-qstage">' +
        '<div class="scratch-qtext quiz-problem">' + problemHTML + '</div>' +
        '<canvas class="scratch-anno" data-scratch-anno="' + esc(key) +
        '"></canvas>' +
        '<div class="scratch-ring" hidden></div>' +
        '<div class="scratch-hint" aria-live="polite"></div>' +
        '<div class="scratch-diag" hidden></div>' +
        '</div></div>'
      : '') +
    '<div class="scratch-body"><div class="scratch-stage' +
    (scratchTools.bg === 'lines' ? ' bg-lines'
      : scratchTools.bg === 'grid' ? ' bg-grid' : '') + '">' +
    '<canvas class="scratch-canvas" data-scratch="' + esc(key) + '"></canvas>' +
    '<div class="scratch-ring" hidden></div>' +
    '<div class="scratch-hint" aria-live="polite"></div>' +
    '<div class="scratch-diag" hidden></div>' +
    '</div></div></div>';
}
function initScratchPads() {
  document.querySelectorAll('canvas[data-scratch],canvas[data-scratch-anno]')
    .forEach(setupScratchCanvas);
}
/* ---- op stack undo/redo (shared by every pad surface) ---- */
function scratchUndo(pad) {
  const op = pad.strokes.pop();
  if (!op) return;
  if (op.kind === 'remove') {
    /* reinsert ascending: the stack is exactly the post-erase state
       (undo is LIFO), so recorded indices restore the old order */
    const items = op.items.slice().sort((a, b) => a.index - b.index);
    for (const it of items) {
      pad.strokes.splice(Math.min(it.index, pad.strokes.length), 0, it.stroke);
    }
  } else if (op.kind === 'clear') {
    pad.strokes.length = 0;
    for (const st of op.items) pad.strokes.push(st);
  }
  pad.redo.push(op);
}
function scratchRedo(pad) {
  const op = pad.redo.pop();
  if (!op) return;
  if (op.kind === 'remove') {
    for (const it of op.items) {
      const i = pad.strokes.indexOf(it.stroke);
      if (i >= 0) pad.strokes.splice(i, 1);
    }
  } else if (op.kind === 'clear') {
    pad.strokes.length = 0;
  }
  pad.strokes.push(op);
}
/* draw one op onto ctx sized W×H (CSS px, transform pre-scaled) */
function scratchDrawOp(ctx, st, W, H) {
  if (!st.kind || st.kind === 'ink') {
    const pts = st.pts;
    if (!pts.length) return;
    ctx.save();
    ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
    ctx.strokeStyle = st.color || SCRATCH_COLORS[0].value;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (st.tool === 'pencil' || st.tool === 'marker') {
      /* uniform width: one path, so alpha never double-darkens
         at segment joints (荧光笔叠加不遮字靠这个) */
      ctx.lineWidth = pts[0][2];
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
      if (pts.length === 1) ctx.lineTo(pts[0][0] * W + 0.01, pts[0][1] * H);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * W, pts[i][1] * H);
      ctx.stroke();
    } else {
      /* V7.0: batch consecutive segments of (near-)equal width into
         one path — a long writing session replays thousands of
         segments on every resize/undo, and one stroke() call per
         segment made redraws jank hard enough to feel frozen */
      let i = 0;
      while (i < pts.length) {
        const wKey = Math.round(pts[i][2] * 10);
        ctx.lineWidth = pts[i][2];
        ctx.beginPath();
        const a0 = pts[Math.max(0, i - 1)];
        ctx.moveTo(a0[0] * W, a0[1] * H);
        while (i < pts.length && Math.round(pts[i][2] * 10) === wKey) {
          const a = pts[Math.max(0, i - 1)], b = pts[i];
          if (a !== a0 && i > 0) ctx.moveTo(a[0] * W, a[1] * H);
          ctx.lineTo(b[0] * W + (a === b ? 0.01 : 0), b[1] * H);
          i++;
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (st.kind === 'erase') {
    const pts = st.pts;
    if (!pts.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i];
      ctx.lineWidth = b[2];
      ctx.beginPath();
      ctx.moveTo(a[0] * W, a[1] * H);
      ctx.lineTo(b[0] * W + (a === b ? 0.01 : 0), b[1] * H);
      ctx.stroke();
    }
    ctx.restore();
  } else if (st.kind === 'shape') {
    ctx.save();
    ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
    ctx.strokeStyle = st.color || SCRATCH_COLORS[0].value;
    ctx.lineWidth = st.width || 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const x0 = st.x0 * W, y0 = st.y0 * H, x1 = st.x1 * W, y1 = st.y1 * H;
    ctx.beginPath();
    if (st.shape === 'line') {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    } else if (st.shape === 'rect') {
      ctx.rect(Math.min(x0, x1), Math.min(y0, y1),
        Math.abs(x1 - x0), Math.abs(y1 - y0));
    } else {
      ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2,
        Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }
  /* remove / clear ops draw nothing — their effect is already
     reflected in which strokes remain on the stack */
}
/* distance from px point (px,py) to segment, all in CSS px */
function scratchSegDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}
/* does the eraser disc (px,py,r) touch this stroke? */
function scratchStrokeHit(st, px, py, r, W, H) {
  if (!st.kind || st.kind === 'ink') {
    const pts = st.pts;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i];
      if (scratchSegDist(px, py, a[0] * W, a[1] * H, b[0] * W, b[1] * H) <=
          r + b[2] / 2) return true;
    }
    return false;
  }
  if (st.kind === 'shape') {
    const x0 = st.x0 * W, y0 = st.y0 * H, x1 = st.x1 * W, y1 = st.y1 * H;
    const tol = r + (st.width || 2.5) / 2;
    if (st.shape === 'line') {
      return scratchSegDist(px, py, x0, y0, x1, y1) <= tol;
    }
    if (st.shape === 'rect') {
      const lx = Math.min(x0, x1), rx = Math.max(x0, x1);
      const ty = Math.min(y0, y1), by = Math.max(y0, y1);
      return scratchSegDist(px, py, lx, ty, rx, ty) <= tol ||
        scratchSegDist(px, py, rx, ty, rx, by) <= tol ||
        scratchSegDist(px, py, rx, by, lx, by) <= tol ||
        scratchSegDist(px, py, lx, by, lx, ty) <= tol;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
    for (let i = 0; i < 36; i++) {
      const t = i / 36 * Math.PI * 2;
      if (Math.hypot(px - (cx + rx * Math.cos(t)),
          py - (cy + ry * Math.sin(t))) <= tol) return true;
    }
    return false;
  }
  return false; /* erase/remove/clear ops are not erasable ink */
}
/* ---- V6.5 canvas zoom/pan view; V6.8 full-area writing ----
   view = {s, ux, uy}: scale 0.5–4 plus translation as a fraction
   of the layout size (tx = ux*W, ty = uy*H), stored on the pad so
   each surface （草稿 / 题目批注） and each question keeps its own
   view, a new question starts at 100%, and fold/fullscreen resizes
   rescale the translation instead of losing it.
   V6.8 coordinate model (junhao: 缩到 51% 只有中间一小块能写，
   要全部区域都可以写）: the canvas itself NEVER shrinks — it
   always fills the whole scratch container, so every point of the
   container takes ink at any zoom. The view transform lives in
   the 2D drawing layer instead of a DOM transform on the stage:
   ink point (nx,ny) lands on screen at ((ux+s*nx)*W, (uy+s*ny)*H),
   exactly where the old stage transform put it, so existing ink
   does not move. Zoomed out, the container edges map to norm
   coordinates outside [0,1] and ink written there is stored,
   replayed and exported like any other ink (export grows past
   the original box only to include such ink). The ruled/grid
   background scales via background-size/position, the fullscreen
   question text via its own transform with the same math, so
   background, text and ink zoom together. Stroke widths are
   canvas units and scale with the view (drawing-app convention). */
const SCRATCH_ZOOM_MIN = 0.5;
const SCRATCH_ZOOM_MAX = 4;
function scratchViewOf(pad) {
  if (!pad.view || !(pad.view.s > 0)) pad.view = { s: 1, ux: 0, uy: 0 };
  return pad.view;
}
function clampScratchView(view) {
  /* a non-finite view (NaN from a bad zoom step / stale pad) would
     poison every coordinate and silently kill the pen — reset it */
  if (!isFinite(view.s) || view.s <= 0) view.s = 1;
  if (!isFinite(view.ux)) view.ux = 0;
  if (!isFinite(view.uy)) view.uy = 0;
  view.s = Math.max(SCRATCH_ZOOM_MIN, Math.min(SCRATCH_ZOOM_MAX, view.s));
  /* keep the original [0,1] ink box covering the viewport when
     zoomed in, and inside it when zoomed out — the margins around
     it stay writable either way (V6.8), ink is never lost */
  const lo = Math.min(0, 1 - view.s), hi = Math.max(0, 1 - view.s);
  view.ux = Math.max(lo, Math.min(hi, view.ux));
  view.uy = Math.max(lo, Math.min(hi, view.uy));
  return view;
}
/* zoom by factor keeping the canvas point at (normX, normY)
   under the same screen spot (toolbar button centre / wheel) */
function zoomScratchViewAt(view, factor, normX, normY) {
  const s0 = view.s;
  const s1 = Math.max(SCRATCH_ZOOM_MIN,
    Math.min(SCRATCH_ZOOM_MAX, s0 * factor));
  view.ux += normX * (s0 - s1);
  view.uy += normY * (s0 - s1);
  view.s = s1;
  return clampScratchView(view);
}
/* client point -> normalized canvas point: the exact inverse of
   the view transform. rect is the canvas box, which always fills
   the whole container (V6.8), so container corners/edges map to
   valid norm points at any zoom — outside [0,1] when zoomed out. */
function scratchClientToNorm(clientX, clientY, rect, view) {
  const s = view && view.s > 0 ? view.s : 1;
  const ux = view ? view.ux : 0, uy = view ? view.uy : 0;
  return [
    rect.width ? ((clientX - rect.left) / rect.width - ux) / s : 0,
    rect.height ? ((clientY - rect.top) / rect.height - uy) / s : 0,
  ];
}
/* ---- V7.0 diagnostic mode + global pointer-reset registry ----
   junhao's pen kept dying mid-writing through two fixes, so this
   build can show its work: long-press the 草稿 title to toggle a
   small overlay in the pad corner listing the latest pointer
   events (type/id/pressure/buttons/size and whether the event
   inked or why it was discarded). If the pen dies again, one
   screenshot separates the suspects: no down lines at all = the
   pen/WebView never delivered the event (pen side); down lines
   with a discard reason or tool=eraser = app side. Off by
   default; when off, logging is a single boolean check. */
let scratchDiagOn = false;
const scratchDiagLog = [];
let scratchDiagLastAt = 0;
/* V7.1: counters that separate the three suspects (pairing state /
   pen battery / WebView path) from one screenshot: if 最近落笔
   keeps growing while he taps, no down ever reached the page
   (pen/pairing/system side); downs arriving with discard reasons
   or zero pressure point at the app / low-pressure reporting. */
const scratchDiagStats = {
  down: 0, move: 0, up: 0, cancel: 0, zeroPressureDown: 0,
  lastDownAt: 0, lastEventAt: 0, lastIntervalMs: 0,
  pressureMin: null, pressureMax: null, tabletBattery: null,
  lastTypes: [], /* V7.2: last pen event types, failure summary */
};
function scratchDiagNote(e) {
  if (!scratchDiagOn || e.pointerType !== 'pen') return;
  const now = performance.now();
  if (scratchDiagStats.lastEventAt) {
    scratchDiagStats.lastIntervalMs =
      Math.round(now - scratchDiagStats.lastEventAt);
  }
  scratchDiagStats.lastEventAt = now;
  scratchDiagStats.lastTypes.push(e.type.replace('pointer', ''));
  if (scratchDiagStats.lastTypes.length > 8) {
    scratchDiagStats.lastTypes.shift();
  }
  const pr = e.pressure || 0;
  if (e.type === 'pointerdown') {
    scratchDiagStats.down++;
    scratchDiagStats.lastDownAt = now;
    if (!pr) scratchDiagStats.zeroPressureDown++;
  } else if (e.type === 'pointermove') scratchDiagStats.move++;
  else if (e.type === 'pointerup') scratchDiagStats.up++;
  else if (e.type === 'pointercancel') scratchDiagStats.cancel++;
  if (pr > 0) {
    scratchDiagStats.pressureMin = scratchDiagStats.pressureMin == null
      ? pr : Math.min(scratchDiagStats.pressureMin, pr);
    scratchDiagStats.pressureMax = scratchDiagStats.pressureMax == null
      ? pr : Math.max(scratchDiagStats.pressureMax, pr);
  }
}
function scratchDiag(msg) {
  if (!scratchDiagOn) return;
  scratchDiagLastAt = performance.now();
  const d = new Date();
  const pad2 = n => String(n).padStart(2, '0');
  scratchDiagLog.push(pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) +
    ' ' + msg);
  while (scratchDiagLog.length > 80) scratchDiagLog.shift();
  renderScratchDiag();
}
function renderScratchDiag() {
  document.querySelectorAll('.scratch-diag').forEach(el => {
    el.hidden = !scratchDiagOn;
    if (!scratchDiagOn) return;
    const age = scratchDiagLastAt
      ? Math.round((performance.now() - scratchDiagLastAt) / 100) / 10
      : '-';
    const st = scratchDiagStats;
    const downAge = st.lastDownAt
      ? Math.round((performance.now() - st.lastDownAt) / 100) / 10 : '-';
    const escHtml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    el.innerHTML =
      '<div style="font-size:19px;font-weight:700">最近落笔 ' +
      downAge + 's 前</div>' +
      escHtml('诊断开（长按草稿关）工具=' + scratchTools.tool +
      ' 只认笔=' + (scratchTools.penOnly ? '开' : '关') +
      ' 最近事件 ' + age + 's 前\n' +
      'down/move/up/cancel=' + st.down + '/' + st.move + '/' +
      st.up + '/' + st.cancel + ' 间隔=' + st.lastIntervalMs + 'ms' +
      ' 零压落笔=' + st.zeroPressureDown + '\n' +
      '压力范围=' + (st.pressureMin == null ? '-'
        : st.pressureMin.toFixed(2) + '~' + st.pressureMax.toFixed(2)) +
      ' 平板电量=' + (st.tabletBattery == null ? '读不到'
        : Math.round(st.tabletBattery * 100) + '%') +
      '（笔电量网页读不到）\n' +
      '最后事件=' + (st.lastTypes.join('>') || '-') + '\n' +
      scratchDiagLog.slice(-12).join('\n'));
  });
}
let scratchDiagTimer = 0;
function setScratchDiag(on) {
  scratchDiagOn = !!on;
  clearInterval(scratchDiagTimer);
  if (scratchDiagOn) {
    /* tablet battery only — the pen's own charge is not exposed
       to web pages; labelled as such in the overlay */
    if (navigator.getBattery) {
      navigator.getBattery().then(b => {
        scratchDiagStats.tabletBattery = b.level;
        b.addEventListener('levelchange', () => {
          scratchDiagStats.tabletBattery = b.level;
        });
      }).catch(() => {});
    }
    scratchDiag('诊断开启');
    /* keep the "last event age" honest while he taps a dead pen */
    scratchDiagTimer = setInterval(renderScratchDiag, 1000);
  }
  renderScratchDiag();
}
/* one global set of window/document reset listeners for every pad.
   Before V7.0 each canvas setup added its own blur/visibility/
   fullscreen listeners and never removed them, so a long session
   of re-renders accumulated hundreds of closures (each retaining
   a detached canvas+ctx) that all fired on every blur/hide. */
const scratchLiveResets = new Set();
function scratchResetAllLive() {
  for (const rec of [...scratchLiveResets]) {
    if (!rec.cv.isConnected) { scratchLiveResets.delete(rec); continue; }
    try { rec.reset(); } catch (e) { /* one pad must not block others */ }
  }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  setInterval(() => {
    for (const rec of [...scratchLiveResets]) {
      if (!rec.cv.isConnected) { scratchLiveResets.delete(rec); continue; }
      try { if (rec.check) rec.check(); } catch (e) { /* keep ticking */ }
    }
  }, 2000);
  window.addEventListener('blur', scratchResetAllLive);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) scratchResetAllLive();
  });
  document.addEventListener('fullscreenchange', scratchResetAllLive);
}
function setupScratchCanvas(cv) {
  if (cv.dataset.scratchReady) return;
  cv.dataset.scratchReady = '1';
  const isAnno = !!cv.dataset.scratchAnno;
  const surfaceName = isAnno ? 'anno' : 'main';
  const pad = scratchPad(isAnno
    ? cv.dataset.scratchAnno + '::anno' : cv.dataset.scratch);
  const strokes = pad.strokes;
  const ctx = cv.getContext('2d');
  const wrapEl = cv.closest('.scratch');
  const stageEl = cv.parentElement;
  const ring = stageEl ? stageEl.querySelector('.scratch-ring') : null;
  const hint = stageEl ? stageEl.querySelector('.scratch-hint') : null;
  const view = scratchViewOf(pad);
  let W = 0, H = 0, dpr = 1, rect = null, active = null, activeAt = 0;
  let lastPenAt = -1e9; /* performance.now() of last pen sighting */
  const ignoredTouch = new Set(); /* V7.2 palm/finger ids swallowed */
  let lastContactAt = -1e9; /* last pen move/down with pressure/buttons */
  let hintTimer = 0, lastHintAt = -1e9;
  const qtextEl = isAnno && stageEl
    ? stageEl.querySelector('.scratch-qtext') : null;
  /* V7.0 diagnostic line for one pointer event + its outcome */
  function dlog(e, result) {
    scratchDiagNote(e);
    if (!scratchDiagOn) return;
    scratchDiag((isAnno ? '批注 ' : '') + e.type.replace('pointer', '') +
      ' ' + e.pointerType + ' id' + e.pointerId +
      ' p=' + (Math.round((e.pressure || 0) * 100) / 100) +
      ' btns=' + e.buttons + ' btn=' + e.button +
      ' wh=' + Math.round(e.width || 0) + 'x' + Math.round(e.height || 0) +
      ' → ' + result);
  }
  /* non-essential side effects must never kill a stroke */
  function safe(fn) { try { fn(); } catch (e) { /* keep writing */ } }
  /* V6.8: ink is redrawn vectorially under the view transform, so
     backing resolution is just the device pixel ratio at any zoom
     (no more growing the backing store to stay crisp) */
  function backingScale() {
    return dpr;
  }
  /* norm point (nx,ny) -> backing px: ((ux+s*nx)*W, (uy+s*ny)*H)
     in CSS px, times the backing scale */
  function inkTransform() {
    const bs = backingScale();
    ctx.setTransform(bs * view.s, 0, 0, bs * view.s,
      bs * view.ux * W, bs * view.uy * H);
  }
  function ensureBacking() {
    if (!W || !H) return;
    const bs = backingScale();
    const bw = Math.round(W * bs), bh = Math.round(H * bs);
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw;
      cv.height = bh;
    }
  }
  function redraw() {
    if (!W || !H) return;
    /* clear the whole (full-container) canvas, then replay ink
       under the view transform */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    inkTransform();
    for (const st of strokes) scratchDrawOp(ctx, st, W, H);
    if (active && active.preview) scratchDrawOp(ctx, active.preview, W, H);
  }
  /* V7.1: full-replay redraws (marker alpha, shape preview,
     whole-stroke erase) coalesced to one per frame — replaying
     every stroke on every pointermove made long sessions feel
     frozen, which reads like the pen died */
  let redrawQueued = false;
  function scheduleRedraw() {
    if (redrawQueued) return;
    redrawQueued = true;
    requestAnimationFrame(() => { redrawQueued = false; redraw(); });
  }
  /* V6.8: push the view into the drawing layer, the background
     pattern and (annotation) the question text — never into a
     stage transform, so the canvas keeps filling the container
     and the whole area stays writable at any zoom */
  function applyView(reback) {
    clampScratchView(view);
    if (stageEl && W && H) {
      stageEl.style.transform = '';
      stageEl.style.setProperty('--scratch-zoom', String(view.s));
      stageEl.style.setProperty('--scratch-bg-x', (view.ux * W) + 'px');
      stageEl.style.setProperty('--scratch-bg-y', (view.uy * H) + 'px');
    }
    if (qtextEl && W && H) {
      /* question text zooms with the same math as the ink, so
         annotations stay glued to the stem at any zoom */
      qtextEl.style.transform = 'translate(' + (view.ux * W) + 'px,' +
        (view.uy * H) + 'px) scale(' + view.s + ')';
    }
    if (isAnno && stageEl && stageEl.parentElement) {
      /* zoomed annotation: the question box stops scrolling so the
         ink stays aligned with the text (reset zoom to scroll) */
      stageEl.parentElement.classList.toggle('zoomed',
        view.s !== 1 || view.ux !== 0 || view.uy !== 0);
    }
    document.querySelectorAll('.scratch').forEach(w =>
      syncScratchButtons(w));
    if (reback) ensureBacking();
    redraw();
  }
  function markActiveSurface() {
    if (wrapEl) {
      wrapEl._scratchActive = surfaceName;
      syncScratchButtons(wrapEl);
    }
  }
  /* toolbar zoom buttons act on the last-touched surface, around
     the centre of what is currently visible */
  function zoomBy(factor) {
    if (!W || !H) resize(true);
    if (!W || !H) return;
    markActiveSurface();
    const box = stageEl && stageEl.parentElement;
    const cr = box ? box.getBoundingClientRect() : cv.getBoundingClientRect();
    const [nx, ny] = scratchClientToNorm(
      cr.left + cr.width / 2, cr.top + cr.height / 2,
      cv.getBoundingClientRect(), view);
    /* no [0,1] clamp: zoomed out the visible centre can sit on
       norm coordinates outside the original box (V6.8) */
    zoomScratchViewAt(view, factor, nx, ny);
    applyView(true);
  }
  function resetZoom() {
    markActiveSurface();
    view.s = 1;
    view.ux = 0;
    view.uy = 0;
    applyView(true);
  }
  function resize(force) {
    /* layout size of the full-container canvas (V6.8: the canvas
       never shrinks with zoom, so this is the writable area) */
    const ow = cv.offsetWidth, oh = cv.offsetHeight;
    if (!ow || !oh) return;
    if (!force && Math.abs(ow - W) < 0.5 && Math.abs(oh - H) < 0.5) return;
    W = ow;
    H = oh;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    ensureBacking();
    applyView(false);
    redraw();
  }
  cv._scratchResize = resize;
  function syncTools() { syncScratchButtons(wrapEl); }
  function flashHint(text) {
    if (!hint) return;
    const now = performance.now();
    if (now - lastHintAt < 2500) return; /* don't nag every palm touch */
    lastHintAt = now;
    hint.textContent = text;
    hint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove('show'), 1600);
  }
  function normPoint(e) {
    if (!rect || !rect.width || !rect.height) {
      rect = cv.getBoundingClientRect();
    }
    const [nx, ny] = scratchClientToNorm(e.clientX, e.clientY, rect, view);
    /* V6.8: zoomed out, container edges are norm points outside
       [0,1] (down to -1, up to 2 at 50%) and must ink there; the
       wide clamp only stops a captured pointer dragged far away
       from storing runaway coordinates */
    return [
      Math.max(-2, Math.min(3, isFinite(nx) ? nx : 0)),
      Math.max(-2, Math.min(3, isFinite(ny) ? ny : 0)),
    ];
  }
  /* width for one captured point, by tool; pen pressure modulates
     the base size, pencil/marker/eraser stay uniform */
  function pointWidth(e, tool) {
    if (tool === 'eraser') return scratchTools.eraserSize;
    if (tool === 'marker') return scratchTools.size * 4;
    if (tool === 'pencil') return Math.max(1, scratchTools.size * 0.8);
    if (e.pointerType === 'pen' && e.pressure > 0) {
      /* quantize to 0.25px: pressure jitter otherwise splits the
         batched redraw into a stroke() call per point (V7.1) */
      return Math.round(scratchTools.size * (0.5 + e.pressure) * 4) / 4;
    }
    return scratchTools.size;
  }
  function inkAlpha(tool) {
    return tool === 'marker' ? 0.35 : tool === 'pencil' ? 0.6 : 1;
  }
  function moveRing(e) {
    if (!ring) return;
    const show = scratchTools.tool === 'eraser' ||
      (active && active.tool === 'eraser');
    if (!show) { ring.hidden = true; return; }
    const r = stageEl ? stageEl.getBoundingClientRect()
      : cv.getBoundingClientRect();
    /* V6.8: ring sits in the untransformed stage at screen coords;
       its diameter is the eraser size in canvas units, scaled by
       the view like the ink it is about to erase */
    const d = scratchTools.eraserSize * view.s;
    ring.hidden = false;
    ring.style.width = d + 'px';
    ring.style.height = d + 'px';
    ring.style.left = (e.clientX - r.left) + 'px';
    ring.style.top = (e.clientY - r.top) + 'px';
  }
  /* whole-stroke erase: remove hits live, record one remove op */
  function eraseStrokeAt(e) {
    /* hit-test in canvas-local px: inverse-map the pointer through
       the view transform, eraser radius is canvas units too */
    if (!rect || !rect.width || !rect.height) {
      rect = cv.getBoundingClientRect();
    }
    const [nx, ny] = scratchClientToNorm(e.clientX, e.clientY, rect, view);
    const px = nx * W, py = ny * H;
    const r = scratchTools.eraserSize / 2;
    let changed = false;
    for (let i = strokes.length - 1; i >= 0; i--) {
      const st = strokes[i];
      if (scratchStrokeHit(st, px, py, r, W, H)) {
        strokes.splice(i, 1);
        active.removed.push({ index: active.order.get(st), stroke: st });
        changed = true;
      }
    }
    if (changed) { scheduleRedraw(); syncTools(); }
  }
  function snapLine(x0, y0, x1, y1) {
    /* snap near-horizontal/vertical/diagonal lines (in px space) */
    const dx = (x1 - x0) * W, dy = (y1 - y0) * H;
    const ang = Math.atan2(dy, dx);
    const step = Math.PI / 4;
    const snapped = Math.round(ang / step) * step;
    if (Math.abs(ang - snapped) > 4 * Math.PI / 180) return [x1, y1];
    const len = Math.hypot(dx, dy);
    return [x0 + Math.cos(snapped) * len / W, y0 + Math.sin(snapped) * len / H];
  }
  function isPalmTouch(e) {
    /* contact geometry: a palm reports a much larger patch than a
       fingertip (browsers that report 0/1 simply never trip this) */
    return e.pointerType === 'touch' &&
      ((e.width || 0) > 50 || (e.height || 0) > 50);
  }
  /* ---- touch handling (V6.7: no two-finger gesture) ----
     Finger contacts are never tracked into a zoom/pan gesture:
     with 只认笔 on a touch does nothing at all; with it off one
     finger writes and any extra finger/palm landing mid-stroke
     is ignored, never cancelling or stealing the stroke. Zoom
     is toolbar buttons only (放大/百分比复位/缩小). The pen
     always wins: landing while a palm rests writes immediately. */
  function cancelActiveStroke() {
    if (!active) return;
    if (active.stroke) {
      const i = strokes.indexOf(active.stroke);
      if (i >= 0) strokes.splice(i, 1);
    }
    if (active.removed && active.removed.length) {
      const items = active.removed.slice()
        .sort((a, b) => a.index - b.index);
      for (const it of items) {
        strokes.splice(Math.min(it.index, strokes.length), 0, it.stroke);
      }
    }
    active = null;
    redraw();
    syncTools();
  }
  /* V6.6 self-healing: finalize (keep the ink) whatever stroke is
     open, and reset every pointer flag. A lost pointerup/cancel —
     pen button press, pen sleep/reconnect, the pad node moving
     in/out of fullscreen, capture dropped by the WebView — must
     never leave `active` stuck, because the next pen tip down
     would be discarded as a "second pointer" and the pen stays
     dead until the page reloads. */
  function releaseCapture(id) {
    try {
      if (cv.hasPointerCapture && cv.hasPointerCapture(id)) {
        cv.releasePointerCapture(id);
      }
    } catch (err) { /* already released */ }
  }
  function finalizeActive() {
    if (!active) return;
    const doneId = active.id;
    let needRedraw = false;
    try {
      /* V7.0: thin out monster strokes so replay stays cheap in a
         long session (visual difference is nil at these counts) */
      if (active.stroke && active.stroke.pts &&
          active.stroke.pts.length > 6000) {
        active.stroke.pts = active.stroke.pts.filter((_, i) => i % 2 === 0);
      }
      if (active.preview) {
        const pv = active.preview;
        if (Math.hypot((pv.x1 - pv.x0) * W, (pv.y1 - pv.y0) * H) >= 3) {
          strokes.push(pv);
        } else needRedraw = true; /* clear the discarded preview */
      } else if (active.tool === 'eraser' && !active.stroke &&
          active.removed && active.removed.length) {
        strokes.push({ kind: 'remove', items: active.removed });
      }
    } finally {
      active = null; /* never let an exception wedge the pen */
    }
    releaseCapture(doneId);
    /* V7.2: ink/erase strokes are already drawn incrementally;
       replaying every stroke on every pen-up made each stroke end
       costlier the longer he wrote (O(n^2) over ~2.5 minutes of
       writing) until the pad felt frozen. Only a discarded shape
       preview needs a repaint here. */
    if (needRedraw) redraw();
    syncTools();
  }
  function resetPointerState() {
    finalizeActive();
    for (const id of ignoredTouch) releaseCapture(id);
    ignoredTouch.clear();
    if (ring) ring.hidden = true;
  }
  /* V7.2: an ignored palm/finger must be preventDefault-ed and
     captured, not just returned from. Before, a resting palm's
     touch stream stayed live in the WebView, whose gesture /
     palm-rejection layer could take over after a while and
     pointercancel the pen mid-writing — after which pen downs
     stopped arriving while the palm stayed down (native WPS has
     no such layer, matching junhao's ~2.5-minute failure). */
  function swallowTouch(e) {
    e.preventDefault();
    ignoredTouch.add(e.pointerId);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  }
  const onPointerDown = (e, fromMove) => {
    const now = performance.now();
    if (e.pointerType === 'pen') { lastPenAt = now; lastContactAt = now; }
    /* pen barrel/eraser button pressed while hovering (no tip
       contact) must not open a stroke — its matching up may never
       reach the canvas, and the stuck `active` then swallows every
       real tip down that follows. V7.0 narrows this to the actual
       barrel/eraser buttons (2/5): the old `button > 0` also
       swallowed a genuine tip down on pens/WebViews that report
       button=1 or pressure=0 at first light contact. */
    /* V7.1: pen down ALWAYS inks, pressure=0 and button 2/5
       included. V7.0 still swallowed a pressure=0 button 2/5 down
       as a hover press; with a low pen battery or a half-broken
       pairing the pressure channel reports intermittently, so a
       real tip down can arrive exactly like that and the pen
       looked dead. A genuine hover button press now leaves one
       dot/erase-dot and finalizes on up — harmless next to a
       dead pen. */
    if (e.pointerType === 'touch') {
      /* any finger/palm landing while a stroke is open is ignored
         outright — it never cancels, steals or blocks the stroke
         (a stale pen stroke whose up was lost is finalized first) */
      if (active) {
        if (active.type === 'pen' && now - activeAt > 4000) {
          finalizeActive();
        } else { swallowTouch(e); return '已有笔迹进行中，手指忽略'; }
      }
      /* ---- palm rejection layers ---- */
      if (isPalmTouch(e)) {
        if (scratchTools.penOnly) flashHint('只认笔已开，手指不落笔');
        swallowTouch(e);
        return '手掌大小接触，不落笔';
      }
      if (scratchTools.penOnly) {
        flashHint('只认笔已开，手指不落笔');
        swallowTouch(e);
        return '只认笔开，手指不落笔';
      }
      if (now - lastPenAt < 800) {
        swallowTouch(e);
        return '笔在附近，手指忽略';
      }
      /* single finger, 只认笔 off: fall through and write */
    }
    if (active) {
      if (e.pointerType === 'pen') {
        /* pen tip always wins: a leftover active at pen-down means
           its up/cancel was lost (or a palm/finger stroke is open):
           keep a pen stroke's ink, drop a palm's, then write */
        if (active.type === 'pen') finalizeActive();
        else cancelActiveStroke();
      } else if (now - activeAt > 4000) {
        finalizeActive(); /* stale stroke never blocks a new one */
      } else return '已有笔迹进行中';
    }
    e.preventDefault();
    rect = cv.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      resize(true);
      rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return '画布尺寸为0';
    }
    if (!W || !H) resize(true);
    /* toolbar undo/clear/export follow the last-touched surface
       （草稿 vs 题目批注 each keep their own undo stack) */
    safe(markActiveSurface);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    /* pen eraser end, when the browser reports it: buttons bit 32
       = eraser tip (button 5). V7.0 deliberately drops the barrel
       button (bit 2) from this: a normal writing grip presses the
       side button all the time, and every such stroke silently
       became a pixel eraser — ink erased as fast as it was drawn,
       which reads exactly like "the pen died mid-writing", survives
       leaving fullscreen/the page (same grip), and "recovers"
       after re-docking (new grip). The toolbar eraser remains. */
    let tool = scratchTools.tool;
    let tempEraser = false;
    if (e.pointerType === 'pen' && ((e.buttons & 32) || e.button === 5)) {
      tool = 'eraser';
      tempEraser = true;
    }
    const [nx, ny] = normPoint(e);
    pad.redo.length = 0; /* a new op invalidates redo */
    if (tool === 'eraser' &&
        (tempEraser || scratchTools.eraserMode === 'pixel')) {
      const stroke = { kind: 'erase', pts: [[nx, ny, pointWidth(e, 'eraser')]] };
      strokes.push(stroke);
      active = { id: e.pointerId, type: e.pointerType, tool, stroke };
      inkTransform();
      scratchDrawOp(ctx, stroke, W, H);
    } else if (tool === 'eraser') {
      const order = new Map(strokes.map((st, i) => [st, i]));
      active = { id: e.pointerId, type: e.pointerType, tool, removed: [], order };
      eraseStrokeAt(e);
    } else if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
      const preview = {
        kind: 'shape', shape: tool, color: scratchColor, alpha: 1,
        width: scratchTools.size, x0: nx, y0: ny, x1: nx, y1: ny,
      };
      active = { id: e.pointerId, type: e.pointerType, tool, preview };
    } else {
      const stroke = {
        kind: 'ink', tool, color: scratchColor, alpha: inkAlpha(tool),
        pts: [[nx, ny, pointWidth(e, tool)]],
      };
      strokes.push(stroke);
      active = { id: e.pointerId, type: e.pointerType, tool, stroke };
      inkTransform();
      scratchDrawOp(ctx, stroke, W, H);
    }
    activeAt = now;
    safe(() => moveRing(e));
    safe(syncTools);
    return '落笔 tool=' + tool + (tempEraser ? '(笔尾橡皮)' : '');
  };
  /* V7.0: a lost 2D context that never restores swallows ink
     silently (strokes record, nothing shows). Swap in a fresh
     canvas node with identical wiring; the contact move that
     follows self-heals the stroke onto the new node. */
  let ctxRecovering = false;
  function recoverCanvas(why) {
    if (ctxRecovering || !cv.parentNode) return;
    ctxRecovering = true;
    scratchDiag('画布上下文丢失，换新 canvas（' + why + '）');
    const fresh = document.createElement('canvas');
    fresh.className = cv.className;
    for (const k of Object.keys(cv.dataset)) fresh.dataset[k] = cv.dataset[k];
    delete fresh.dataset.scratchReady;
    cv.parentNode.replaceChild(fresh, cv);
    scratchLiveResets.delete(resetRec);
    setupScratchCanvas(fresh);
  }
  cv.addEventListener('pointerdown', (e) => {
    /* V6.9: the whole pen-down path is exception-proof. Before,
       any throw inside onPointerDown (bad view/coordinate, ctx
       hiccup) skipped the watchdog below entirely and the pen
       stayed dead with no recovery short of leaving the app. */
    if (ctx.isContextLost && ctx.isContextLost()) {
      dlog(e, 'ctx已丢失，换画布');
      recoverCanvas('down时发现');
      return;
    }
    let result;
    try { result = onPointerDown(e); } catch (err) {
      result = '异常:' + (err && err.message);
      resetPointerState();
    }
    /* watchdog: a pen tip down that did not open a stroke means
       some state is wedged — force-reset and retry once, so the
       pen can never stay dead inside the app. V7.0: unconditional
       for tip downs (only a pure barrel/eraser hover press, which
       legitimately opens nothing, is exempt). */
    if (e.pointerType === 'pen' &&
        (!active || active.id !== e.pointerId)) {
      scratchDiag('看门狗触发：落笔未建笔迹（' + result + '），重置重试');
      resetPointerState();
      try { result = onPointerDown(e, true); } catch (err) {
        result = '重试异常:' + (err && err.message);
        resetPointerState();
      }
    }
    dlog(e, result || '落笔');
  });
  const onPointerMove = (e) => {
    if (ignoredTouch.has(e.pointerId)) { e.preventDefault(); return; }
    const now = performance.now();
    if (e.pointerType === 'pen') {
      lastPenAt = now;
      scratchDiagNote(e);
      if (e.pressure > 0 || e.buttons) lastContactAt = now;
    }
    /* pen contact moving with no open stroke (its down was lost or
       swallowed): open the stroke here instead of staying dead.
       V7.0 also heals on pressure alone — some WebViews report
       buttons=0 during pen contact, which used to block healing. */
    if (e.pointerType === 'pen' && (e.pressure > 0 || (e.buttons & 33) ||
        (e.width || 0) > 1 || (e.height || 0) > 1) &&
        (!active || active.id !== e.pointerId)) {
      const r = onPointerDown(e, true);
      dlog(e, '接触move自愈补建 → ' + r);
    }
    /* V7.1: pressure AND buttons both dropping to 0 mid-stroke
       used to finalize the stroke here, and the move self-heal
       above needed pressure>0 or a buttons bit — so a low-battery
       / half-broken-pairing pressure dropout lost the whole rest
       of the stroke and looked like a dead pen. Now a zeroed
       move within 1.5s of last real contact keeps adding points
       (base width); only a long zeroed stretch means the lift
       was truly lost, and then we finalize. */
    if (e.pointerType === 'pen' && active && active.type === 'pen' &&
        e.pointerId === active.id && !e.buttons && !e.pressure &&
        now - lastContactAt > 1500) {
      finalizeActive();
      moveRing(e);
      return;
    }
    if (active && e.pointerId === active.id) activeAt = now;
    if (!active || e.pointerId !== active.id) {
      moveRing(e); /* eraser ring follows pen/mouse hover */
      return;
    }
    e.preventDefault();
    /* a finger stroke whose contact balloons is a palm rolling on:
       cancel it and take the ink back */
    if (active.type === 'touch' &&
        ((e.width || 0) > 64 || (e.height || 0) > 64)) {
      dlog(e, '手指接触变大判手掌，取消笔迹');
      cancelActiveStroke();
      return;
    }
    /* some WebViews return an empty coalesced list — writing with
       it would add zero points per move (dots only, looks dead) */
    let evs = [e];
    try {
      if (e.getCoalescedEvents) evs = e.getCoalescedEvents();
    } catch (err) { evs = [e]; }
    if (!evs || !evs.length) evs = [e];
    if (active.tool === 'eraser' && !active.stroke) {
      for (const ev of evs) eraseStrokeAt(ev);
    } else if (active.preview) {
      const [nx, ny] = normPoint(e);
      let x1 = nx, y1 = ny;
      if (active.tool === 'line') {
        [x1, y1] = snapLine(active.preview.x0, active.preview.y0, nx, ny);
      }
      active.preview.x1 = x1;
      active.preview.y1 = y1;
      scheduleRedraw();
    } else if (active.stroke) {
      const pts = active.stroke.pts;
      const from = pts.length - 1;
      for (const ev of evs) {
        const [nx, ny] = normPoint(ev);
        const prev = pts[pts.length - 1];
        const dx = (nx - prev[0]) * W, dy = (ny - prev[1]) * H;
        if (dx * dx + dy * dy < 0.8) continue;
        pts.push([nx, ny, pointWidth(ev, active.tool)]);
      }
      /* V7.1: thin a monster stroke while it is still being
         drawn, not only at finalize — replay cost stays bounded
         through a 10-minute writing session */
      if (pts.length > 8000) {
        active.stroke.pts = pts.filter((_, i) =>
          i % 2 === 0 || i === pts.length - 1);
      }
      if (active.tool === 'marker') {
        scheduleRedraw(); /* single-path alpha, no joint darkening */
      } else {
        inkTransform();
        scratchDrawOp(ctx,
          { ...active.stroke, pts: pts.slice(from) }, W, H);
      }
    }
    moveRing(e);
  };
  cv.addEventListener('pointermove', (e) => {
    /* a throw mid-stroke must not wedge the pen: reset and let the
       next contact move self-heal a fresh stroke (V6.9) */
    try { onPointerMove(e); } catch (err) { resetPointerState(); }
  });
  const endPointer = (e) => {
    if (ignoredTouch.delete(e.pointerId)) {
      e.preventDefault();
      releaseCapture(e.pointerId);
      return;
    }
    dlog(e, active && e.pointerId === active.id ? '收尾' : '无对应笔迹');
    if (active && e.pointerId === active.id) finalizeActive();
    else releaseCapture(e.pointerId);
  };
  cv.addEventListener('pointerup', endPointer);
  cv.addEventListener('pointercancel', endPointer);
  /* every abnormal path clears pointer state: capture dropped
     (pad node moved for fullscreen, WebView hiccup), window blur,
     page hidden, fullscreen toggled — none may wedge the pen.
     V7.0: blur/hide/fullscreen go through the one global registry
     instead of per-canvas listeners that leaked on every render. */
  cv.addEventListener('lostpointercapture', (e) => {
    if (ignoredTouch.delete(e.pointerId)) return;
    dlog(e, 'capture丢失');
    if (active && e.pointerId === active.id) finalizeActive();
  });
  const resetRec = {
    cv, reset: resetPointerState,
    /* V7.2 watchdog tick: a stroke open >10s with no move means
       its up/cancel was lost; finalize so nothing stays wedged */
    check() {
      if (active && performance.now() - activeAt > 10000) {
        scratchDiag('看门狗：陈旧笔迹收尾');
        finalizeActive();
      }
      if (ignoredTouch.size > 8) {
        for (const id of ignoredTouch) releaseCapture(id);
        ignoredTouch.clear();
      }
    },
  };
  scratchLiveResets.add(resetRec);
  /* trackpad pinch arrives as ctrl+wheel; plain wheel keeps
     scrolling the page, only the modified gesture zooms */
  let wheelReback = 0;
  cv.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (!W || !H) resize(true);
    if (!W || !H) return;
    markActiveSurface();
    const [nx, ny] = scratchClientToNorm(
      e.clientX, e.clientY, cv.getBoundingClientRect(), view);
    zoomScratchViewAt(view, Math.exp(-e.deltaY * 0.002), nx, ny);
    applyView(false);
    clearTimeout(wheelReback);
    wheelReback = setTimeout(() => applyView(true), 160);
  }, { passive: false });
  cv.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'pen') dlog(e, '笔离开画布');
    if (ring) ring.hidden = true;
  });
  cv.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'pen') return;
    dlog(e, '笔进入画布');
    /* V7.2: pen re-entering already in contact (down lost while
       the palm was down) heals here too, not only on move */
    if ((e.pressure > 0 || (e.buttons & 33)) &&
        (!active || active.id !== e.pointerId)) {
      try { onPointerDown(e, true); } catch (err) { resetPointerState(); }
    }
  }, { passive: true });
  /* GPU/context loss (WebView pressure) blanks the canvas and
     swallows ink until restored — opt into restore and repaint */
  let ctxLostTimer = 0;
  cv.addEventListener('contextlost', (e) => {
    e.preventDefault();
    scratchDiag('contextlost 事件');
    resetPointerState();
    /* if the WebView never restores it, swap the node (V7.0) */
    clearTimeout(ctxLostTimer);
    ctxLostTimer = setTimeout(() => {
      if (ctx.isContextLost && ctx.isContextLost()) {
        recoverCanvas('丢失未恢复');
      }
    }, 800);
  });
  cv.addEventListener('contextrestored', () => {
    clearTimeout(ctxLostTimer);
    scratchDiag('contextrestored，已重绘');
    ensureBacking();
    redraw();
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  /* writing must not toggle the card open/closed on the phone list */
  cv.addEventListener('click', (e) => e.stopPropagation());
  function exportPNG() {
    if (!W || !H) resize(true);
    if (!W || !H) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2.5);
    /* V6.8: ink written in the zoomed-out margins lives outside
       the original [0,1] box; export at the original scale but
       grow the sheet to include every stroke instead of clipping
       it (ink inside the box exports at exactly W×H as before) */
    let minX = 0, minY = 0, maxX = 1, maxY = 1;
    for (const st of strokes) {
      if (st.kind === 'shape') {
        minX = Math.min(minX, st.x0, st.x1);
        maxX = Math.max(maxX, st.x0, st.x1);
        minY = Math.min(minY, st.y0, st.y1);
        maxY = Math.max(maxY, st.y0, st.y1);
      } else if (!st.kind || st.kind === 'ink') {
        for (const p of st.pts) {
          if (p[0] < minX) minX = p[0];
          if (p[0] > maxX) maxX = p[0];
          if (p[1] < minY) minY = p[1];
          if (p[1] > maxY) maxY = p[1];
        }
      }
    }
    const outW = (maxX - minX) * W, outH = (maxY - minY) * H;
    const out = document.createElement('canvas');
    out.width = Math.round(outW * scale);
    out.height = Math.round(outH * scale);
    const octx = out.getContext('2d');
    /* what you see is what you get: dark card background, the
       current ruled/grid pattern, then the ink replayed on top */
    octx.fillStyle = '#17171a';
    octx.fillRect(0, 0, out.width, out.height);
    octx.setTransform(scale, 0, 0, scale,
      -minX * W * scale, -minY * H * scale);
    if (scratchTools.bg !== 'blank') {
      octx.strokeStyle = 'rgba(255,255,255,.07)';
      octx.lineWidth = 1;
      octx.beginPath();
      for (let y = Math.ceil(minY * H / 32) * 32; y < maxY * H; y += 32) {
        octx.moveTo(minX * W, y); octx.lineTo(maxX * W, y);
      }
      if (scratchTools.bg === 'grid') {
        for (let x = Math.ceil(minX * W / 32) * 32; x < maxX * W; x += 32) {
          octx.moveTo(x, minY * H); octx.lineTo(x, maxY * H);
        }
      }
      octx.stroke();
    }
    for (const st of strokes) scratchDrawOp(octx, st, W, H);
    const done = (url) => {
      const a = document.createElement('a');
      const d = new Date();
      const pad2 = n => String(n).padStart(2, '0');
      a.href = url;
      a.download = (isAnno ? '批注-' : '草稿-') + d.getFullYear() + pad2(d.getMonth() + 1) +
        pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    if (out.toBlob) {
      out.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        done(url);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, 'image/png');
    } else {
      done(out.toDataURL('image/png'));
    }
  }
  if (wrapEl) {
    wrapEl._scratchSurfaces = wrapEl._scratchSurfaces || {};
    wrapEl._scratchSurfaces[surfaceName] =
      { pad, redraw, exportPNG, flashHint, cv, view, zoomBy, resetZoom };
    if (!wrapEl._scratchActive) wrapEl._scratchActive = 'main';
  }
  if (wrapEl && !wrapEl.dataset.scratchToolsReady) {
    wrapEl.dataset.scratchToolsReady = '1';
    const surf = () => scratchActiveSurface(wrapEl);
    const head = wrapEl.querySelector('.scratch-head');
    /* V7.0: long-press the 草稿 title toggles diagnostic mode
       (pointer-event overlay); the fold click that follows a
       long-press is suppressed so it doesn't also fold the pad */
    let diagLongPressAt = 0;
    const toggleBtn = wrapEl.querySelector('[data-scratch-toggle]');
    if (toggleBtn) {
      let pressTimer = 0;
      const cancelPress = () => clearTimeout(pressTimer);
      toggleBtn.addEventListener('pointerdown', () => {
        cancelPress();
        pressTimer = setTimeout(() => {
          diagLongPressAt = performance.now();
          setScratchDiag(!scratchDiagOn);
          const sf = surf();
          if (sf) sf.flashHint(scratchDiagOn
            ? '诊断已开：角落显示指针事件' : '诊断已关');
        }, 650);
      });
      toggleBtn.addEventListener('pointerup', cancelPress);
      toggleBtn.addEventListener('pointerleave', cancelPress);
      toggleBtn.addEventListener('pointercancel', cancelPress);
    }
    if (head) head.addEventListener('click', (e) => {
      if (performance.now() - diagLongPressAt < 400) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      /* title area toggles the fold; the toolbar keeps its actions;
         in fullscreen the title does nothing (fold is for the card) */
      if (wrapEl.classList.contains('fs')) return;
      if (e.target.closest('.scratch-tools')) return;
      e.preventDefault();
      e.stopPropagation();
      setScratchCollapsed(!scratchCollapsed);
    });
    const on = (sel, fn) => wrapEl.querySelectorAll(sel).forEach(el =>
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn(el);
      }));
    on('[data-scratch-tool]', btn => setScratchTool(btn.dataset.scratchTool));
    on('[data-scratch-eraser-mode]', () => {
      scratchTools.eraserMode =
        scratchTools.eraserMode === 'stroke' ? 'pixel' : 'stroke';
      saveScratchTools();
      syncScratchToolbars();
    });
    on('[data-scratch-color]', dot => setScratchColor(dot.dataset.scratchColor));
    on('[data-scratch-bg]', () => {
      scratchTools.bg = scratchTools.bg === 'blank' ? 'lines'
        : scratchTools.bg === 'lines' ? 'grid' : 'blank';
      saveScratchTools();
      syncScratchToolbars();
    });
    on('[data-scratch-pen-only]', () => {
      scratchTools.penOnly = !scratchTools.penOnly;
      saveScratchTools();
      syncScratchToolbars();
      const sf = surf();
      if (sf) sf.flashHint(scratchTools.penOnly
        ? '只认笔已开，手指不落笔' : '只认笔已关，手指可写');
    });
    on('[data-scratch-undo]', () => {
      const sf = surf();
      if (sf) { scratchUndo(sf.pad); sf.redraw(); }
      syncScratchButtons(wrapEl);
    });
    on('[data-scratch-redo]', () => {
      const sf = surf();
      if (sf) { scratchRedo(sf.pad); sf.redraw(); }
      syncScratchButtons(wrapEl);
    });
    on('[data-scratch-clear]', () => {
      const sf = surf();
      if (!sf || !sf.pad.strokes.length) return;
      const items = sf.pad.strokes.slice();
      sf.pad.strokes.length = 0;
      sf.pad.strokes.push({ kind: 'clear', items });
      sf.pad.redo.length = 0;
      sf.redraw();
      syncScratchButtons(wrapEl);
    });
    on('[data-scratch-export]', () => {
      const sf = surf();
      if (sf) sf.exportPNG();
    });
    on('[data-scratch-zoom-in]', () => {
      const sf = surf();
      if (sf) sf.zoomBy(1.25);
    });
    on('[data-scratch-zoom-out]', () => {
      const sf = surf();
      if (sf) sf.zoomBy(0.8);
    });
    on('[data-scratch-zoom-reset]', () => {
      const sf = surf();
      if (sf) sf.resetZoom();
    });
    on('[data-scratch-fullscreen]', () => toggleScratchFs(wrapEl));
    const slider = wrapEl.querySelector('[data-scratch-size]');
    if (slider) {
      slider.addEventListener('input', (e) => {
        e.stopPropagation();
        const v = parseFloat(slider.value);
        if (scratchTools.tool === 'eraser') scratchTools.eraserSize = v;
        else scratchTools.size = v;
        saveScratchTools();
        /* keep sibling pads' sliders in step without stealing focus */
        document.querySelectorAll('[data-scratch-size]').forEach(other => {
          if (other !== slider) other.value = slider.value;
        });
      });
      slider.addEventListener('click', e => e.stopPropagation());
      slider.addEventListener('pointerdown', e => e.stopPropagation());
    }
    const custom = wrapEl.querySelector('[data-scratch-custom-color] input');
    if (custom) {
      custom.addEventListener('input', () => setScratchColor(custom.value));
      custom.addEventListener('click', e => e.stopPropagation());
    }
    syncScratchButtons(wrapEl);
  }
  syncScratchToolbars();
  resize();
  if (window.ResizeObserver) {
    const ro = new window.ResizeObserver(() => {
      if (!cv.isConnected) {
        /* re-render replaced this canvas: stop observing and drop
           the registry entry instead of leaking both (V7.0) */
        ro.disconnect();
        scratchLiveResets.delete(resetRec);
        return;
      }
      resize();
    });
    ro.observe(cv);
  }
  if (scratchDiagOn) renderScratchDiag();
}
/* toolbar buttons reflect the last-touched surface's stack */
function scratchActiveSurface(wrap) {
  if (!wrap) return null;
  const surfaces = wrap._scratchSurfaces || {};
  return surfaces[wrap._scratchActive || 'main'] ||
    surfaces.main || surfaces.anno || null;
}
function syncScratchButtons(wrap) {
  if (!wrap) return;
  const surf = scratchActiveSurface(wrap);
  if (!surf) return;
  const set = (sel, dis) => {
    const el = wrap.querySelector(sel);
    if (el) el.disabled = dis;
  };
  set('[data-scratch-undo]', !surf.pad.strokes.length);
  set('[data-scratch-redo]', !surf.pad.redo.length);
  set('[data-scratch-clear]', !scratchHasInk(surf.pad));
  set('[data-scratch-export]', !scratchHasInk(surf.pad));
  /* zoom readout follows the active surface's own view */
  const view = scratchViewOf(surf.pad);
  const pct = wrap.querySelector('[data-scratch-zoom-reset]');
  if (pct) pct.textContent = Math.round(view.s * 100) + '%';
  set('[data-scratch-zoom-in]', view.s >= SCRATCH_ZOOM_MAX);
  set('[data-scratch-zoom-out]', view.s <= SCRATCH_ZOOM_MIN);
}
/* ---- fullscreen writing (V6.3 junhao 追加）: the whole pad node
   moves into a fixed overlay — toolbar on top, the question stem
   under it with its annotation canvas, the big writing area below.
   Fullscreen API when the shell allows it, the overlay alone as
   fallback. Ink lives in the store, so moving the node (and any
   re-render that replaces the card) never loses strokes; fold
   state is untouched and returns as it was on exit. ---- */
let scratchFs = null; /* {wrap, overlay, placeholder, native} */
function scratchFsResize(wrap) {
  requestAnimationFrame(() => {
    wrap.querySelectorAll('canvas[data-scratch],canvas[data-scratch-anno]')
      .forEach(cv => { if (cv._scratchResize) cv._scratchResize(true); });
  });
}
function syncScratchFsButton(wrap) {
  const btn = wrap.querySelector('[data-scratch-fullscreen]');
  if (!btn) return;
  const inFs = !!(scratchFs && scratchFs.wrap === wrap);
  btn.innerHTML = scratchIcon(inFs ? 'compress' : 'fullscreen');
  btn.title = inFs ? '退出全屏' : '全屏书写（题目在上方，可批注）';
  btn.setAttribute('aria-label', btn.title);
}
function enterScratchFs(wrap) {
  if (scratchFs || !wrap || !wrap.parentNode) return;
  const placeholder = document.createComment('scratch-fs');
  wrap.parentNode.insertBefore(placeholder, wrap);
  const overlay = document.createElement('div');
  overlay.className = 'scratch-fs-overlay';
  document.body.appendChild(overlay);
  overlay.appendChild(wrap);
  wrap.classList.add('fs');
  document.body.classList.add('scratch-fs-open');
  scratchFs = { wrap, overlay, placeholder, native: false };
  syncScratchFsButton(wrap);
  scratchFsResize(wrap);
  /* V6.9: overlay only, NO native Fullscreen API. Native
     fullscreen hides the system bars and swallows the bottom
     swipe-up-to-home gesture (first swipe just reveals bars /
     exits fullscreen), which junhao felt as 上滑不灵敏. The fixed
     overlay already covers the app; leaving the system bars and
     gesture zone alone keeps swipe-home working. */
}
function exitScratchFs() {
  if (!scratchFs) return;
  const { wrap, overlay, placeholder } = scratchFs;
  scratchFs = null;
  wrap.classList.remove('fs');
  document.body.classList.remove('scratch-fs-open');
  if (placeholder.parentNode) {
    placeholder.parentNode.insertBefore(wrap, placeholder);
    placeholder.remove();
  }
  /* if the card re-rendered while fullscreen, the placeholder is
     gone and the fresh card already carries a pad for this key —
     dropping the moved node loses nothing (ink is in the store) */
  overlay.remove();
  syncScratchFsButton(wrap);
  if (document.fullscreenElement && document.exitFullscreen) {
    try {
      const p = document.exitFullscreen();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* already out */ }
  }
  scratchFsResize(wrap);
}
function toggleScratchFs(wrap) {
  if (scratchFs && scratchFs.wrap === wrap) exitScratchFs();
  else enterScratchFs(wrap);
}
if (document.addEventListener) {
  document.addEventListener('fullscreenchange', () => {
    if (!scratchFs) return;
    if (document.fullscreenElement === scratchFs.overlay) {
      scratchFs.native = true;
    } else if (scratchFs.native && !document.fullscreenElement) {
      exitScratchFs(); /* Esc / system gesture left native fullscreen */
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && scratchFs && !document.fullscreenElement) {
      exitScratchFs();
    }
  });
}
function quizBlockHTML(quiz, ctx) {
  if (quiz.status === 'idle') {
    /* V6.4: the 练一练 board waits on a placeholder naming the
       current selection; card 同类题 keeps its own note */
    if (ctx !== 'practice') return '';
    return '<div class="quiz-box fill"><div class="quiz-loading">' +
      esc(practiceIdleLabel()) + '</div></div>';
  }
  const fill = ctx === 'practice' ? ' fill' : '';
  if (quiz.status === 'loading') {
    return '<div class="quiz-box' + fill + '"><div class="quiz-loading">出题中<span class="quiz-dots">…</span></div></div>';
  }
  if (quiz.status === 'error') {
    return '<div class="quiz-box' + fill + '"><div class="quiz-error">' + esc(quiz.error) + '</div>' +
      '<div class="quiz-actions"><button class="btn btn-ghost" data-ai-act="retry">重试</button></div></div>';
  }
  let h = '<div class="quiz-box' + fill + '">';
  h += '<div class="quiz-head"><span class="quiz-tag">' + esc(quiz.tag) + '</span>' +
    '<span class="quiz-head-right">' +
    favStarHTML(quizFavEntry(quiz), 'data-ai-act="fav"') +
    timerSpanHTML(quiz.timerKey, quiz.elapsedSec, quiz.status === 'problem') +
    '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(quiz.problem) + '</div>';
  h += hintsHTML(quiz);
  let actions = '';
  if (quiz.status === 'problem') {
    actions = '<div class="quiz-actions">' + hintButtonHTML(quiz, 'data-ai-act="hint"') +
      '<button class="btn btn-accent" data-ai-act="reveal">看解析</button></div>';
  } else {
    h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
      '<div class="example-body">' + exampleBodyHTML(quiz.solution) + '</div></div>';
    if (quiz.status === 'revealed') {
      actions = '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-ai-act="ok">会了</button>' +
        '<button class="btn btn-ghost" data-ai-act="no">没会</button></div>';
    } else if (quiz.status === 'graded') {
      actions = '<div class="quiz-actions"><span class="quiz-graded">' +
        (quiz.graded === 'ok' ? '记下了：会了 ✓' : '记下了：没会，已加入错题本') + '</span>';
      if (ctx === 'practice') actions += '<button class="btn btn-accent" data-ai-act="next">下一题</button>';
      actions += '</div>';
    }
  }
  /* scratch sits between the 解析 and the buttons: while solving it
     is right under the problem, after reveal it stays for 对照 */
  h += scratchHTML(quiz.timerKey || 'quiz', quizProblemHTML(quiz.problem));
  return h + actions + '</div>';
}

/* ---- 整卷模拟考： 3 小时整卷，答题卡 + 存疑，交卷后解答题自评 ----
   State machine: taking → self （解答题逐道自评） → done （成绩单）.
   选择/填空 auto-grade on submit （填空用与专练相同的归一化比对，
   比对不上计 0 分、不做自判兜底，考试口径从严）; 解答题 reference
   answer shown only in the self phase, scored by slider (0..满分，
   0.5 步进）. Wrong-book filing: 选择/填空判错（含未答）入本，
   解答自评低于满分 60% 入本； already-filed 真题 refresh in place
   (addWrongEntry). Mock results do NOT feed the daily practice
   stats — they keep their own history (zhaozhao.examHistory.v1).
   Leaving mid-exam needs a second confirm and records nothing.
   V3.3: the live session auto-saves to localStorage (mockSave, on
   every timer tick and phase change) and mockRestoreSaved rebuilds
   it after a refresh/restart; the deadline is wall-clock, so time
   away still counts and an expired exam auto-submits on restore. */
const EXAM_HISTORY_KEY = 'zhaozhao.examHistory.v1';
const MOCK_SESSION_KEY = 'zhaozhao.mockSession.v1';
const MOCK_DURATION_SEC = 3 * 3600;
const MOCK_URGENT_SEC = 15 * 60;
let examHistory = [];   // [{date, year, total, full, seconds, parts}]
function loadExamHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_HISTORY_KEY) || 'null');
    if (Array.isArray(raw)) {
      examHistory = raw.filter(h => h && typeof h === 'object' &&
        typeof h.total === 'number' && h.year);
    }
  } catch (e) { /* start clean */ }
}
function saveExamHistory() {
  try {
    localStorage.setItem(EXAM_HISTORY_KEY,
      JSON.stringify(examHistory.slice(-50)));
  } catch (e) { /* won't persist */ }
}
loadExamHistory();
function mockSave() {
  const m = practice.mock;
  try {
    if (!m || m.phase === 'done') {
      localStorage.removeItem(MOCK_SESSION_KEY);
      return;
    }
    localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify({
      savedAt: Date.now(), phase: m.phase, year: m.year, idx: m.idx,
      ans: m.ans, flagged: m.flagged, startedAt: m.startedAt,
      durationSec: m.durationSec, deadline: m.deadline,
      elapsedSec: m.elapsedSec, autoSubmitted: m.autoSubmitted,
      cardOpen: m.cardOpen, selfList: m.selfList, selfPos: m.selfPos,
      selfScores: m.selfScores,
    }));
  } catch (e) { /* won't persist */ }
}
function mockClearSaved() {
  try { localStorage.removeItem(MOCK_SESSION_KEY); } catch (e) { /* ignore */ }
}
/* Rebuild a saved session once exams.json is in. Stale saves are
   dropped: taking-phase more than 12h past its deadline, or any
   save older than 7 days, counts as abandoned. */
function mockRestoreSaved() {
  if (practice.mock || !exam.data) return false;
  let sv = null;
  try { sv = JSON.parse(localStorage.getItem(MOCK_SESSION_KEY) || 'null'); }
  catch (e) { /* start clean */ }
  if (!sv || typeof sv !== 'object') return false;
  const now = Date.now();
  const stale = !sv.savedAt || now - sv.savedAt > 7 * 24 * 3600 * 1000 ||
    (sv.phase === 'taking' && sv.deadline &&
      now > sv.deadline + 12 * 3600 * 1000);
  const y = exam.data.years.find(v => String(v.year) === String(sv.year));
  if (stale || !y || !Array.isArray(sv.ans) ||
      sv.ans.length !== y.questions.length ||
      (sv.phase !== 'taking' && sv.phase !== 'self')) {
    mockClearSaved();
    return false;
  }
  practice.mock = {
    phase: sv.phase, year: y.year, questions: y.questions.slice(),
    idx: Math.max(0, Math.min(y.questions.length - 1, sv.idx || 0)),
    ans: sv.ans.map(a => ({
      picked: (a && a.picked) || null, fill: (a && a.fill) || '',
      draft: (a && a.draft) || '', done: !!(a && a.done),
    })),
    flagged: y.questions.map((q, i) => !!(sv.flagged && sv.flagged[i])),
    startedAt: sv.startedAt || now,
    durationSec: sv.durationSec || MOCK_DURATION_SEC,
    deadline: sv.deadline || now + MOCK_DURATION_SEC * 1000,
    elapsedSec: sv.elapsedSec || 0,
    autoSubmitted: !!sv.autoSubmitted, confirm: null,
    cardOpen: sv.cardOpen !== false,
    selfList: Array.isArray(sv.selfList) ? sv.selfList : [],
    selfPos: sv.selfPos || 0,
    selfScores: (sv.selfScores && typeof sv.selfScores === 'object')
      ? sv.selfScores : {},
    results: null, historySaved: false,
    detailOpen: new Set(), sol: {},
  };
  practice.scope = 'exam';
  practice.examWay = 'mock';
  practice.examYear = String(y.year);
  if (practice.mock.phase === 'taking') {
    if (mockTimerIv) clearInterval(mockTimerIv);
    mockTimerIv = setInterval(mockTick, 500);
    mockTick();   // auto-submits at once if the deadline passed away
  }
  return true;
}
let mockTimerIv = null;
/* A saved exam waiting from before a refresh: pull exams.json in
   right away so the session is back before he opens 练一练. */
try {
  if (localStorage.getItem(MOCK_SESSION_KEY)) loadExams();
} catch (e) { /* ignore */ }
function fmtHMS(sec) {
  sec = Math.max(0, Math.ceil(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor(sec % 3600 / 60);
  const s = sec % 60;
  const pad = (n) => (n < 10 ? '0' : '') + n;
  return h + ':' + pad(m) + ':' + pad(s);
}
function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.round(sec % 3600 / 60);
  if (h && m) return h + ' 小时 ' + m + ' 分';
  if (h) return h + ' 小时';
  return Math.max(1, m) + ' 分';
}
function mockStart(year, opts) {
  if (!exam.data) return false;
  const years = exam.data.years;
  const y = years.find(v => String(v.year) === String(year)) ||
    years.slice().sort((a, b) => b.year - a.year)[0];
  if (!y || !y.questions.length) return false;
  const durationSec = (opts && opts.durationSec) || MOCK_DURATION_SEC;
  const now = (opts && opts.now) || Date.now();
  practice.mock = {
    phase: 'taking',          // taking | self | done
    year: y.year,
    questions: y.questions.slice(),
    idx: 0,
    ans: y.questions.map(() => ({ picked: null, fill: '', draft: '', done: false })),
    flagged: y.questions.map(() => false),
    startedAt: now,
    durationSec,
    deadline: now + durationSec * 1000,
    elapsedSec: 0,
    autoSubmitted: false,
    confirm: null,            // 'submit' | 'exit' | null
    cardOpen: isTablet(),
    selfList: [],             // question indices of 解答题
    selfPos: 0,
    selfScores: {},           // question index -> score (null until rated)
    results: null,
    historySaved: false,
    detailOpen: new Set(),    // 成绩单 expanded question indices
    sol: {},                  // question index -> {status, text, error}
  };
  if (mockTimerIv) clearInterval(mockTimerIv);
  mockTimerIv = setInterval(mockTick, 500);
  mockSave();
  return true;
}
function mockRemainingSec(now) {
  const m = practice.mock;
  if (!m) return 0;
  return Math.max(0, (m.deadline - (now || Date.now())) / 1000);
}
function mockTick() {
  const m = practice.mock;
  if (!m || m.phase !== 'taking') return;
  mockSave();
  const left = mockRemainingSec();
  if (left <= 0) {
    mockSubmit(true);
    if (state.mode === 'practice') render();
    return;
  }
  document.querySelectorAll('[data-mock-clock]').forEach(el => {
    el.textContent = fmtHMS(left);
    el.classList.toggle('urgent', left <= MOCK_URGENT_SEC);
  });
}
function mockAnswered(i) {
  const m = practice.mock;
  if (!m) return false;
  const q = m.questions[i];
  const a = m.ans[i];
  if (q.type === '选择') return !!a.picked;
  if (q.type === '填空') return !!a.fill.trim();
  return a.done || !!a.draft.trim();
}
function mockAnsweredCount() {
  const m = practice.mock;
  return m ? m.questions.filter((q, i) => mockAnswered(i)).length : 0;
}
function mockGo(i) {
  const m = practice.mock;
  if (!m || m.phase !== 'taking') return;
  m.idx = Math.max(0, Math.min(m.questions.length - 1, i));
  m.confirm = null;
  mockSave();
}
function mockSubmit(auto) {
  const m = practice.mock;
  if (!m || m.phase !== 'taking') return;
  m.elapsedSec = Math.min(m.durationSec,
    Math.max(0, Math.round((Date.now() - m.startedAt) / 1000)));
  m.autoSubmitted = !!auto;
  m.confirm = null;
  m.selfList = m.questions
    .map((q, i) => q.type === '解答' ? i : -1).filter(i => i >= 0);
  m.selfPos = 0;
  m.phase = 'self';
  if (mockTimerIv) { clearInterval(mockTimerIv); mockTimerIv = null; }
  mockSave();
  if (!m.selfList.length) mockFinish();
}
function mockExit() {
  if (mockTimerIv) { clearInterval(mockTimerIv); mockTimerIv = null; }
  practice.mock = null;
  mockClearSaved();
}
function mockSetSelf(i, score) {
  const m = practice.mock;
  if (!m) return;
  const full = m.questions[i].score || 0;
  const v = Math.round(Number(score) * 2) / 2;
  m.selfScores[i] = Math.max(0, Math.min(full, isFinite(v) ? v : 0));
  mockSave();
}
function mockSelfNext() {
  const m = practice.mock;
  if (!m || m.phase !== 'self') return false;
  const i = m.selfList[m.selfPos];
  if (m.selfScores[i] == null) return false;   // must rate before moving on
  if (m.selfPos >= m.selfList.length - 1) mockFinish();
  else { m.selfPos += 1; mockSave(); }
  return true;
}
function mockComputeResults() {
  const m = practice.mock;
  const parts = {
    '选择': { got: 0, full: 0 },
    '填空': { got: 0, full: 0 },
    '解答': { got: 0, full: 0 },
  };
  let total = 0, full = 0;
  const rows = m.questions.map((q, i) => {
    const a = m.ans[i];
    let got = 0, correct = false;
    if (q.type === '选择') {
      correct = !!a.picked && a.picked === q.answer;
      got = correct ? q.score : 0;
    } else if (q.type === '填空') {
      correct = !!a.fill.trim() && answersMatch(a.fill, q.answer);
      got = correct ? q.score : 0;
    } else {
      got = m.selfScores[i] == null ? 0 : m.selfScores[i];
      correct = got >= q.score;
    }
    const part = parts[q.type] || (parts[q.type] = { got: 0, full: 0 });
    part.got += got;
    part.full += q.score;
    total += got;
    full += q.score;
    return { i, q, got, full: q.score, correct, partial: got > 0 && got < q.score };
  });
  return { rows, parts, total, full };
}
/* 错题入本口径： 选择/填空判错（含未答）入本；解答自评 < 满分 60% 入本 */
function mockShouldFile(row) {
  if (row.q.type === '解答') return row.got < row.full * 0.6;
  return !row.correct;
}
function mockFinish() {
  const m = practice.mock;
  if (!m || m.phase === 'done') return;
  m.results = mockComputeResults();
  m.phase = 'done';
  mockClearSaved();
  for (const row of m.results.rows) {
    if (!mockShouldFile(row)) continue;
    const q = row.q;
    addWrongEntry({
      problem: q.stem,
      solution: examSolGet(m.year, q.no),
      answer: q.answer,
      qtype: q.type,
      options: q.options || null,
      examYear: m.year,
      examNo: q.no,
      tag: m.year + ' 真题第 ' + q.no + ' 题 · ' + q.chapter +
        (patternOf(q) !== '其他' ? ' · ' + patternOf(q) : ''),
      chapter: q.chapter,
      pattern: patternOf(q),
      cardTitle: '',
      difficulty: '基础',
    });
  }
  if (!m.historySaved) {
    m.historySaved = true;
    examHistory.push({
      date: todayKey(),
      year: m.year,
      total: m.results.total,
      full: m.results.full,
      seconds: m.elapsedSec,
      parts: m.results.parts,
    });
    saveExamHistory();
  }
}
/* AI 解析 on the 成绩单： same prompt + cache as 专练 */
async function mockExplain(i) {
  const m = practice.mock;
  if (!m) return;
  const q = m.questions[i];
  const cached = examSolGet(m.year, q.no);
  if (cached) { m.sol[i] = { status: 'done', text: cached, error: '' }; render(); return; }
  if (!aiCurrent().key) { m.sol[i] = { status: 'none', text: '', error: '' }; render(); return; }
  m.sol[i] = { status: 'loading', text: '', error: '' };
  render();
  try {
    const text = (await aiChat(buildExamSolPrompt(m.year, q), 0.3)).trim();
    if (!text) throw new Error('empty');
    examSolPut(m.year, q.no, text);
    if (practice.mock === m) m.sol[i] = { status: 'done', text, error: '' };
  } catch (e) {
    if (practice.mock === m) {
      m.sol[i] = { status: 'error', text: '',
        error: (e && e.message) || '解析生成失败，请重试。' };
    }
  }
  if (state.mode === 'practice') render();
}
/* ---- mock HTML ---- */
function mockAnswerCardHTML(m) {
  let h = '<div class="mock-card-wrap' + (m.cardOpen ? ' open' : '') + '">' +
    '<button class="mock-card-head" data-mock-act="card-toggle" aria-expanded="' +
    (m.cardOpen ? 'true' : 'false') + '">' +
    '<span>答题卡 · 已答 ' + mockAnsweredCount() + '/' + m.questions.length + '</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="mock-card-body"><div class="mock-card-grid">';
  m.questions.forEach((q, i) => {
    let cls = 'mock-cell';
    if (mockAnswered(i)) cls += ' answered';
    if (m.flagged[i]) cls += ' flagged';
    if (i === m.idx) cls += ' current';
    h += '<button class="' + cls + '" data-mock-jump="' + i + '">' + q.no + '</button>';
  });
  h += '</div><div class="mock-legend">' +
    '<span><i class="lg answered"></i>已答</span>' +
    '<span><i class="lg"></i>未答</span>' +
    '<span><i class="lg flagged"></i>存疑</span></div></div></div>';
  return h;
}
function mockConfirmHTML(m) {
  if (m.confirm === 'submit') {
    const left = m.questions.length - mockAnsweredCount();
    return '<div class="judge-banner pending mock-confirm">' +
      (left ? '还有 ' + left + ' 题未答，确定交卷？' : '全部答完，确定交卷？') +
      '<span class="mock-confirm-btns">' +
      '<button class="btn btn-accent" data-mock-act="submit-confirm">确定交卷</button>' +
      '<button class="btn btn-ghost" data-mock-act="confirm-cancel">继续做</button>' +
      '</span></div>';
  }
  if (m.confirm === 'exit') {
    return '<div class="judge-banner pending mock-confirm">' +
      '退出后这次模拟考不记成绩，确定退出？' +
      '<span class="mock-confirm-btns">' +
      '<button class="btn btn-accent" data-mock-act="exit-confirm">确定退出</button>' +
      '<button class="btn btn-ghost" data-mock-act="confirm-cancel">继续做</button>' +
      '</span></div>';
  }
  return '';
}
function mockTakingHTML(m) {
  const q = m.questions[m.idx];
  const a = m.ans[m.idx];
  const left = mockRemainingSec();
  let h = '<div class="quiz-box mock-box">';
  h += '<div class="mock-head">' +
    '<span class="quiz-tag">' + m.year + ' 真题 · 模拟考</span>' +
    '<span class="mock-clock' + (left <= MOCK_URGENT_SEC ? ' urgent' : '') +
    '" data-mock-clock>' + fmtHMS(left) + '</span>' +
    '<button class="link-btn mock-exit" data-mock-act="exit-req">退出</button></div>';
  h += mockAnswerCardHTML(m);
  h += mockConfirmHTML(m);
  /* chapter / pattern tags are hints — hidden until the 成绩单 */
  h += '<div class="quiz-head"><span class="quiz-tag">第 ' + q.no + ' 题 · ' +
    esc(q.type) + '题（' + q.score + ' 分）</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(q.stem) + '</div>';
  if (q.type === '选择' && q.options && q.options.length) {
    h += optionsHTML(q.options, a.picked, false, q.answer, 'data-mock-pick');
  } else if (q.type === '填空') {
    h += fillInputHTML(a.fill, false, 'mock');
  } else if (q.type === '解答') {
    h += '<textarea class="mock-draft" data-mock-draft rows="5" ' +
      'placeholder="在这里写解答（纸上做也可以，写完点下面「做完了」）">' +
      esc(a.draft) + '</textarea>';
    h += '<div class="quiz-actions mock-done-row">' +
      '<button class="btn ' + (a.done ? 'btn-accent' : 'btn-ghost') +
      '" data-mock-act="done-toggle">' +
      (a.done ? '已做完 ✓' : '做完了') + '</button></div>';
  }
  h += '<div class="exam-nav mock-nav">' +
    '<button class="btn btn-ghost" data-mock-act="prev"' +
    (m.idx <= 0 ? ' disabled' : '') + '>上一题</button>' +
    '<button class="btn btn-ghost mock-flag' + (m.flagged[m.idx] ? ' on' : '') +
    '" data-mock-act="flag">' + (m.flagged[m.idx] ? '已存疑' : '存疑') + '</button>' +
    (m.idx >= m.questions.length - 1
      ? '<button class="btn btn-accent" data-mock-act="submit-req">交卷</button>'
      : '<button class="btn btn-ghost" data-mock-act="next">下一题</button>') +
    '</div>';
  if (m.idx < m.questions.length - 1) {
    h += '<div class="mock-submit-row">' +
      '<button class="link-btn" data-mock-act="submit-req">交卷</button></div>';
  }
  return h + '</div>';
}
function mockSelfHTML(m) {
  const i = m.selfList[m.selfPos];
  const q = m.questions[i];
  const a = m.ans[i];
  const score = m.selfScores[i];
  let h = '<div class="quiz-box mock-box">';
  h += '<div class="mock-head"><span class="quiz-tag">' + m.year +
    ' 真题 · 解答题自评（' + (m.selfPos + 1) + '/' + m.selfList.length + '）</span>' +
    '<span class="mock-used">用时 ' + fmtDuration(m.elapsedSec) + '</span>' +
    '<button class="link-btn mock-exit" data-mock-act="exit-req">退出</button></div>';
  h += mockConfirmHTML(m);
  if (m.autoSubmitted && m.selfPos === 0) {
    h += '<div class="judge-banner pending">时间到，已自动交卷。</div>';
  }
  h += '<div class="quiz-head"><span class="quiz-tag">第 ' + q.no + ' 题 · 解答题（' +
    q.score + ' 分）· ' + esc(q.chapter) + '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(q.stem) + '</div>';
  if (a.draft.trim()) {
    h += '<div class="mock-your"><div class="quiz-sol-head">你的解答</div>' +
      '<div class="mock-your-body">' + quizProblemHTML(a.draft) + '</div></div>';
  }
  h += '<div class="exam-answer">参考答案：<strong>' + fmt(q.answer) + '</strong></div>';
  h += '<div class="mock-self">' +
    '<div class="mock-self-score"><span data-mock-selfval-display>' +
    (score == null ? '未评' : score) + '</span>' +
    '<span class="mock-self-full"> / ' + q.score + ' 分</span></div>' +
    '<input class="mock-slider" type="range" min="0" max="' + q.score +
    '" step="0.5" value="' + (score == null ? 0 : score) +
    '" data-mock-self aria-label="自评得分">' +
    '<div class="mock-self-quick">' +
    '<button class="btn btn-ghost" data-mock-selfquick="0">0 分</button>' +
    '<button class="btn btn-ghost" data-mock-selfquick="' + (q.score / 2) + '">半分</button>' +
    '<button class="btn btn-ghost" data-mock-selfquick="' + q.score + '">满分</button>' +
    '</div></div>';
  h += '<div class="exam-nav mock-nav">' +
    '<button class="btn btn-ghost" data-mock-act="self-prev"' +
    (m.selfPos <= 0 ? ' disabled' : '') + '>上一题</button>' +
    '<button class="btn btn-accent" data-mock-act="self-next"' +
    (score == null ? ' disabled' : '') + '>' +
    (m.selfPos >= m.selfList.length - 1 ? '完成自评，看成绩' : '下一题') +
    '</button></div>';
  return h + '</div>';
}
function mockYourAnswerText(m, row) {
  const a = m.ans[row.i];
  const q = row.q;
  if (q.type === '选择') return a.picked || '未答';
  if (q.type === '填空') return a.fill.trim() || '未答';
  return a.draft.trim() ? '' : (a.done ? '（纸上作答）' : '未答');
}
function mockDoneHTML(m) {
  const r = m.results;
  let h = '<div class="quiz-box mock-box">';
  h += '<div class="mock-head"><span class="quiz-tag">' + m.year +
    ' 真题 · 成绩单</span><span class="mock-used">用时 ' +
    fmtDuration(m.elapsedSec) + (m.autoSubmitted ? ' · 时间到自动交卷' : '') +
    '</span></div>';
  h += '<div class="mock-total">' + r.total +
    '<span class="mock-total-full"> / ' + r.full + '</span></div>';
  h += '<div class="mock-parts">' + ['选择', '填空', '解答'].map(t => {
    const p = r.parts[t];
    if (!p || !p.full) return '';
    return '<div class="mock-part"><span>' + t + '</span><b>' + p.got +
      ' / ' + p.full + '</b></div>';
  }).join('') + '</div>';
  h += '<div class="mock-rows">';
  for (const row of r.rows) {
    const q = row.q;
    const mark = row.correct ? '<span class="mock-mark ok">✓</span>'
      : row.partial ? '<span class="mock-mark part">△</span>'
      : '<span class="mock-mark no">✗</span>';
    const open = m.detailOpen.has(row.i);
    h += '<div class="mock-row-wrap">' +
      '<button class="mock-row" data-mock-detail="' + row.i + '">' +
      '<span class="mock-row-no">' + q.no + '</span>' + mark +
      '<span class="mock-row-type">' + esc(q.type) + ' · ' + esc(q.chapter) +
      (patternOf(q) !== '其他' ? ' · ' + esc(patternOf(q)) : '') + '</span>' +
      '<span class="mock-row-score">' + row.got + ' / ' + row.full + '</span>' +
      '<span class="ch-picker-chev">' + (open ? '▴' : '▾') + '</span></button>';
    if (open) {
      h += '<div class="mock-row-detail">';
      h += '<div class="quiz-problem">' + quizProblemHTML(q.stem) + '</div>';
      if (q.options && q.options.length) {
        h += optionsHTML(q.options, m.ans[row.i].picked, true, q.answer,
          'data-mock-pick');
      }
      const yours = mockYourAnswerText(m, row);
      if (yours) h += '<div class="fill-yours">你的答案：<strong>' + esc(yours) + '</strong></div>';
      if (q.type === '解答' && m.ans[row.i].draft.trim()) {
        h += '<div class="mock-your"><div class="quiz-sol-head">你的解答</div>' +
          '<div class="mock-your-body">' + quizProblemHTML(m.ans[row.i].draft) +
          '</div></div>';
      }
      h += '<div class="exam-answer">参考答案：<strong>' + fmt(q.answer) + '</strong></div>';
      const sol = m.sol[row.i];
      const cached = examSolGet(m.year, q.no);
      if (sol && sol.status === 'done') {
        h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
          '<div class="example-body">' + exampleBodyHTML(sol.text) + '</div></div>';
      } else if (cached) {
        h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
          '<div class="example-body">' + exampleBodyHTML(cached) + '</div></div>';
      } else if (sol && sol.status === 'loading') {
        h += '<div class="quiz-solution"><div class="quiz-loading">AI 解析生成中<span class="quiz-dots">…</span></div></div>';
      } else if (sol && sol.status === 'error') {
        h += '<div class="quiz-solution"><div class="quiz-error">' + esc(sol.error) + '</div>' +
          '<div class="quiz-actions"><button class="btn btn-ghost" data-mock-explain="' +
          row.i + '">重试生成解析</button></div></div>';
      } else if (sol && sol.status === 'none') {
        h += '<div class="quiz-solution"><div class="exam-sol-hint">' +
          '填了 AI 的 API Key 后，这里会按固定套路生成分步解析（点右上角齿轮设置）。</div></div>';
      } else {
        h += '<div class="quiz-actions"><button class="btn btn-ghost" data-mock-explain="' +
          row.i + '">看解析</button></div>';
      }
      h += '</div>';
    }
    h += '</div>';
  }
  h += '</div>';
  h += '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-mock-act="done-back">返回</button></div>';
  return h + '</div>';
}
function mockHTML() {
  const m = practice.mock;
  if (!m) return '';
  if (m.phase === 'taking') return mockTakingHTML(m);
  if (m.phase === 'self') return mockSelfHTML(m);
  return mockDoneHTML(m);
}
/* history at the mock entry: last scores as quiet bars + recent list */
function mockHistoryHTML() {
  if (!examHistory.length) return '';
  const recent = examHistory.slice(-10);
  let h = '<div class="mock-history"><div class="mock-history-title">模拟考成绩</div>';
  h += '<div class="mock-bars">' + recent.map(rec => {
    const pct = rec.full ? Math.max(4, Math.round(rec.total / rec.full * 100)) : 4;
    return '<div class="mock-bar-wrap" title="' + rec.year + ' 卷 · ' +
      rec.total + '/' + rec.full + '">' +
      '<div class="mock-bar" style="height:' + pct + '%"></div>' +
      '<div class="mock-bar-score">' + rec.total + '</div></div>';
  }).join('') + '</div>';
  h += examHistory.slice(-5).reverse().map(rec =>
    '<div class="mock-history-row"><span>' + esc(String(rec.date).slice(0, 10)) +
    ' · ' + rec.year + ' 卷</span><b>' + rec.total + ' / ' + rec.full +
    '</b><span class="mock-history-time">' + fmtDuration(rec.seconds) +
    '</span></div>').join('');
  return h + '</div>';
}

/* ---- 练一练 board ---- */
const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>';
function practiceGenerateOpts() {
  if (practice.scope === 'chapter') {
    const ch = practice.chapter || (fChapters[0] && fChapters[0].name) || '';
    return { chapter: ch, difficulty: practice.difficulty, tag: ch };
  }
  let card = null;
  if (practice.scope === 'card') {
    card = cards.find(c => c.title === practice.cardTitle) || cards[0];
  } else {
    card = cards[Math.floor(Math.random() * cards.length)];
  }
  return {
    card,
    difficulty: practice.difficulty,
    tag: card ? card.chapter + ' · ' + card.title : '',
  };
}
/* V5.9 audit twin of enPSwitchRefresh: switching 数学练一练 scope /
   difficulty / chapter-or-card picker used to leave the previous AI
   problem under the new selection. V6.4 revises the fix (junhao:
   有时候只想看一下，不想练题）: a switch clears to the idle
   placeholder naming the new selection instead of auto-generating —
   开始出题 is his tap to make. 真题 scope clears the current
   question to the 抽一道 placeholder (its way/picker switches
   already did). Discarding an ungraded problem records nothing. */
function practiceSwitchRefresh() {
  if (practice.scope === 'exam') {
    exam.cur = null;
    loadExams();
    render();
    return;
  }
  const gen = (practice.quiz.gen || 0) + 1;
  practice.quiz = newQuiz();
  practice.quiz.gen = gen; /* a slow in-flight reply must not land */
  render();
}
function practiceIdleLabel() {
  const sel = practice.scope === 'chapter'
    ? '按章节 · ' + (practice.chapter || '')
    : practice.scope === 'card'
      ? '按题型 · ' + (practice.cardTitle || '')
      : '随机';
  return sel + ' · ' + practice.difficulty + '，点「开始出题」。';
}
/* Custom dark dropdown for the practice scope pickers, in the same style
   as the collapsible chapter picker (native <select> expands to a white
   system sheet that clashes with the dark theme). Collapsed: one row,
   current value + chevron. Expanding animates the dark list open in
   place (class toggle on the live node, no re-render); picking a value
   updates the head label, moves the highlight and collapses again.
   groups: [{label|null, items:[value,...]}] */
function practicePickerHTML(current, groups) {
  /* items are plain values, or {v, l} when the label carries a count
     （按题型/按章节专练）; the head shows the current item's label */
  const norm = (it) => typeof it === 'string' ? { v: it, l: it } : it;
  let headLabel = current;
  for (const g of groups) {
    for (const it of g.items) {
      const n = norm(it);
      if (n.v === current) headLabel = n.l;
    }
  }
  let h = '<div class="ch-picker practice-picker" id="practicePicker">' +
    '<button class="ch-picker-head" data-picker-head aria-expanded="false">' +
    '<span class="ch-picker-name">' + esc(headLabel) + '</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="ch-picker-listwrap"><div class="ch-picker-list">';
  for (const g of groups) {
    if (g.label) h += '<div class="ch-picker-group">' + esc(g.label) + '</div>';
    for (const it of g.items) {
      const n = norm(it);
      h += '<button class="ch-picker-item' + (n.v === current ? ' on' : '') +
        '" data-picker-value="' + escAttr(n.v) + '">' +
        '<span class="ch-picker-iname">' + esc(n.l) + '</span></button>';
    }
  }
  return h + '</div></div></div>';
}
/* ---- 错题本 + 统计 (practice sidebar on tablet, collapsible on phone) ---- */
/* One-line plain-text preview of a problem stem for the 错题本/收藏题
   lists (tablet sidebar + phone fold blocks). LaTeX is flattened to
   readable text — √, unicode super/subscripts, Greek letters, (a)/(b)
   fractions — instead of leaking raw TeX like \dfrac{\sqrt... into
   the row. KaTeX inside a nowrap ellipsis row would break the ellipsis
   and blow up the line height (fractions), so previews stay text; the
   detail view renders the real math. */
const TEX_SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε',
  varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
  iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ',
  Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ',
  Psi: 'Ψ', Omega: 'Ω', infty: '∞', partial: '∂', nabla: '∇',
  int: '∫', iint: '∬', oint: '∮', sum: 'Σ', prod: 'Π', sqrt: '√',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒',
  Leftarrow: '⇐', Leftrightarrow: '⇔', uparrow: '↑', downarrow: '↓',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
  approx: '≈', sim: '~', simeq: '≃', cong: '≅', propto: '∝',
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', circ: '∘',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃',
  cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
  perp: '⊥', parallel: '∥', angle: '∠', triangle: '△', ell: 'ℓ',
  prime: '′', ll: '≪', gg: '≫', ldots: '…', cdots: '⋯', vdots: '⋮',
  ddots: '⋱', mid: '|', vert: '|', Vert: '‖', langle: '⟨',
  rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
};
const TEX_FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'lim', 'ln',
  'log', 'lg', 'exp', 'max', 'min', 'sup', 'inf', 'det', 'rank', 'tr',
  'dim', 'ker', 'gcd', 'lcm', 'mod', 'deg', 'arg', 'sgn']);
const TEX_SUPER = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻',
  '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', m: 'ᵐ', o: 'ᵒ', p: 'ᵖ',
  r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', y: 'ʸ',
  /* already-superscript chars pass through, so nested scripts flatten
     (e^{-x^2} → e⁻ˣ² instead of e^(-x²)) */
  '⁰': '⁰', '¹': '¹', '²': '²', '³': '³', '⁴': '⁴', '⁵': '⁵', '⁶': '⁶',
  '⁷': '⁷', '⁸': '⁸', '⁹': '⁹', '⁺': '⁺', '⁻': '⁻', 'ⁿ': 'ⁿ', 'ˣ': 'ˣ' };
const TEX_SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋',
  '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ',
  j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ',
  s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  '₀': '₀', '₁': '₁', '₂': '₂', '₃': '₃', '₄': '₄', '₅': '₅', '₆': '₆',
  '₇': '₇', '₈': '₈', '₉': '₉', '₊': '₊', '₋': '₋', 'ₙ': 'ₙ' };
function texScriptText(s, map) {
  if (!s || s.length > 5) return null;
  let out = '';
  for (const ch of s) {
    if (!(ch in map)) return null;
    out += map[ch];
  }
  return out;
}
/* s[i] === '{' → [inner, index just past the matching '}'] */
function texGroup(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') {
      depth--;
      if (!depth) return [s.slice(i + 1, j), j + 1];
    }
  }
  return [s.slice(i + 1), s.length];
}
function texToText(s) {
  let out = '';
  let i = 0;
  /* read one TeX argument: a {group}, a \command, or a single char */
  const readArg = () => {
    while (s[i] === ' ') i++;
    if (s[i] === '{') {
      const g = texGroup(s, i);
      i = g[1];
      return g[0];
    }
    if (s[i] === '\\') {
      const m = /^\\[a-zA-Z]+/.exec(s.slice(i));
      if (m) { i += m[0].length; return m[0]; }
      const t = s.slice(i, i + 2);
      i += 2;
      return t;
    }
    const t = s[i] || '';
    i++;
    return t;
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '$') { i++; continue; }
    if (c === '&' || c === '~') { out += ' '; i++; continue; }
    if (c === '{') {
      const g = texGroup(s, i);
      out += texToText(g[0]);
      i = g[1];
      continue;
    }
    if (c === '}') { i++; continue; }
    if (c === '^' || c === '_') {
      /* a run of ____ is a fill-in blank, not nested subscripts; a
         script marker before punctuation/space/end is literal too */
      const nx = s[i + 1];
      if (nx == null || /[\s_^，。；：、）】」]/.test(nx)) {
        out += c;
        i++;
        continue;
      }
      i++;
      const t = texToText(readArg()).trim();
      const uni = texScriptText(t, c === '^' ? TEX_SUPER : TEX_SUB);
      out += uni != null ? uni : c + '(' + t + ')';
      continue;
    }
    if (c === '\\') {
      const m = /^\\([a-zA-Z]+)/.exec(s.slice(i));
      if (!m) { /* escaped char (\{ \% \& …) or spacing (\, \; \\ …) */
        const n = s[i + 1] || '';
        if (n === '\\') out += '；';
        else if (',;:! '.includes(n)) out += ' ';
        else out += n;
        i += 2;
        continue;
      }
      const cmd = m[1];
      i += m[0].length;
      if (cmd === 'dfrac' || cmd === 'frac' || cmd === 'tfrac' ||
          cmd === 'cfrac') {
        const a = texToText(readArg()).trim();
        const b = texToText(readArg()).trim();
        out += '(' + a + ')/(' + b + ')';
        continue;
      }
      if (cmd === 'binom') {
        const a = texToText(readArg()).trim();
        const b = texToText(readArg()).trim();
        out += 'C(' + a + ', ' + b + ')';
        continue;
      }
      if (cmd === 'sqrt') {
        let idx = '';
        const save = i;
        while (s[i] === ' ') i++;
        if (s[i] === '[') {
          const e = s.indexOf(']', i);
          if (e > 0) { idx = texToText(s.slice(i + 1, e)).trim(); i = e + 1; }
          else i = save;
        }
        const a = texToText(readArg()).trim();
        out += (idx ? texScriptText(idx, TEX_SUPER) || idx : '') +
          '√(' + a + ')';
        continue;
      }
      if (cmd === 'begin' || cmd === 'end') { readArg(); continue; }
      if (cmd === 'left' || cmd === 'right' || cmd === 'big' ||
          cmd === 'Big' || cmd === 'bigg' || cmd === 'Bigg' ||
          cmd === 'bigl' || cmd === 'bigr' || cmd === 'Bigl' ||
          cmd === 'Bigr' || cmd === 'bigm' || cmd === 'Bigm') {
        if (s[i] === '.') i++; /* \left. is an invisible delimiter */
        continue;
      }
      if (TEX_SYMBOLS[cmd]) { out += TEX_SYMBOLS[cmd]; continue; }
      if (TEX_FUNCS.has(cmd)) { out += cmd; continue; }
      if (['text', 'mathrm', 'mathbf', 'mathit', 'mathbb', 'mathcal',
           'mathfrak', 'operatorname', 'textbf', 'textit', 'hat', 'bar',
           'vec', 'tilde', 'overline', 'underline', 'boxed'].includes(cmd)) {
        out += texToText(readArg());
        continue;
      }
      if (cmd === 'quad' || cmd === 'qquad') { out += ' '; continue; }
      if (cmd === 'hspace' || cmd === 'vspace' || cmd === 'color') {
        readArg();
        continue;
      }
      if (cmd === 'displaystyle' || cmd === 'limits' ||
          cmd === 'nolimits') continue;
      /* unknown command: drop it, keep a following group's contents */
      const save = i;
      while (s[i] === ' ') i++;
      if (s[i] === '{') {
        const g = texGroup(s, i);
        out += texToText(g[0]);
        i = g[1];
      } else i = save;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}
function problemPreviewText(problem) {
  const t = texToText(normalizeMathDelims(problem))
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*→\s*/g, '→')
    .replace(/；\s*；/g, '；')
    .trim();
  return t.length > 160 ? t.slice(0, 160) : t;
}
function wrongActionsHTML(w) {
  return '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-wrong-act="redo" data-wrong-id="' + esc(w.id) + '">重练这道题</button>' +
    '<button class="btn btn-ghost" data-wrong-act="remove" data-wrong-id="' + esc(w.id) + '">懂了，移出错题本</button>' +
    '<button class="btn btn-ghost" data-wrong-act="again" data-wrong-id="' + esc(w.id) + '">再来一道同类题</button></div>';
}
function dueBadgeHTML(w) {
  return wrongDue(w) ? '<span class="due-badge">该复习了</span>' : '';
}
/* shared detail body for 错题 / 收藏题： problem, options (answer
   highlighted), reference answer, solution (falling back to the
   cached 真题解析 when the entry itself carries none) */
function savedDetailHTML(w) {
  let h = '<div class="quiz-problem">' + quizProblemHTML(w.problem) + '</div>';
  if (w.options && w.options.length) {
    h += '<div class="exam-options">' + w.options.map((o, i) => {
      const letter = 'ABCD'[i];
      return '<div class="exam-opt' + (w.answer === letter ? ' right' : '') + '">' +
        '<span class="exam-letter">' + letter + '</span>' +
        '<span class="exam-opt-body">' + fmt(o) + '</span></div>';
    }).join('') + '</div>';
  }
  if (w.answer) {
    h += '<div class="exam-answer">参考答案：<strong>' + fmt(w.answer) + '</strong></div>';
  }
  const sol = w.solution ||
    (w.examYear && w.examNo ? examSolGet(w.examYear, w.examNo) : '');
  if (sol) {
    h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
      '<div class="example-body">' + exampleBodyHTML(sol) + '</div></div>';
  }
  return h;
}
function wrongDetailHTML(w) {
  return savedDetailHTML(w) + wrongActionsHTML(w);
}
function favDetailHTML(f) {
  return savedDetailHTML(f) +
    '<div class="quiz-actions">' +
    '<button class="btn btn-ghost" data-fav-act="remove" data-fav-id="' + esc(f.id) + '">取消收藏</button></div>';
}
/* tablet: review view replaces the controls + quiz area in the right
   pane; the back link at the top always leads back to 出题 */
function reviewHTML(w) {
  return '<div class="quiz-box review-box fill">' +
    '<div class="review-head">' +
    '<button class="link-btn review-back" data-wrong-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">' + esc(w.tag || w.chapter) +
    (w.date ? ' · ' + esc(w.date) : '') + '</span>' + dueBadgeHTML(w) + '</div>' +
    wrongDetailHTML(w) + '</div>';
}
function favReviewHTML(f) {
  return '<div class="quiz-box review-box fill">' +
    '<div class="review-head">' +
    '<button class="link-btn review-back" data-fav-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">★ ' + esc(f.tag || f.chapter) +
    (f.date ? ' · ' + esc(f.date) : '') + '</span></div>' +
    favDetailHTML(f) + '</div>';
}
/* phone: collapsible 错题本 under the quiz area, items expand in place
   (hidden on tablet, where the sidebar carries the list instead) */
function phoneWrongHTML() {
  const wrong = practiceStats.wrong;
  let h = '<div class="wrong-book" id="wrongBook">' +
    '<div class="wrong-book-headwrap">' +
    '<button class="wrong-book-head" data-wrong-book-head aria-expanded="false">' +
    '<span>错题本（' + wrong.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    (wrong.length
      ? '<button class="link-btn wrong-export" data-wrong-export>导出打印</button>' : '') +
    '</div>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of wrong.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-wrong-toggle="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || w.chapter) + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(problemPreviewText(w.problem)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + wrongDetailHTML(w) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}
function phoneFavHTML() {
  const favs = practiceStats.favorites;
  let h = '<div class="wrong-book" id="favBook">' +
    '<button class="wrong-book-head" data-fav-book-head aria-expanded="false">' +
    '<span>收藏题（' + favs.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!favs.length) {
    h += '<div class="side-wrong-empty">还没有收藏题，题目区的星标可以收藏</div>';
  } else {
    for (const f of favs.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-fav-expand="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || f.chapter) + '</span>' +
        '<span class="wrong-first">' + esc(problemPreviewText(f.problem)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + favDetailHTML(f) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}
/* ---- V3.1 分析视图：薄弱点排行 / 近 14 天趋势 / 章节掌握度 ----
   Hand-drawn CSS bars + one inline SVG, no chart library. Shared by
   the tablet sidebar and the phone fold block. */
function rateBarHTML(name, rate, rightText, dim) {
  const pct = rate == null ? 0 : Math.round(rate * 100);
  const cls = dim ? ' dim' : rate < 0.5 ? ' low' : rate < 0.75 ? ' mid' : ' high';
  return '<div class="rate-row' + (dim ? ' dim' : '') + '">' +
    '<span class="rate-name">' + esc(name) + '</span>' +
    '<span class="rate-track"><span class="rate-fill' + cls +
    '" style="width:' + pct + '%"></span></span>' +
    '<span class="rate-num">' + esc(rightText) + '</span></div>';
}
function weakBlockHTML() {
  const chWeak = weakRows(practiceStats.byChapter, 3);
  const tyWeak = weakRows(practiceStats.byType, 3);
  let h = '<div class="analysis-title">薄弱点</div>';
  if (!chWeak.length && !tyWeak.length) {
    return h + '<div class="side-wrong-empty">多练几道就能看出薄弱点了</div>';
  }
  const row = (r) => rateBarHTML(r.name, r.rate,
    Math.round(r.rate * 100) + '% · 练' + r.total, false);
  if (chWeak.length) {
    h += '<div class="analysis-sub">章节</div>' + chWeak.map(row).join('');
  }
  if (tyWeak.length) {
    h += '<div class="analysis-sub">题型</div>' + tyWeak.map(row).join('');
  }
  return h;
}
function trendBlockHTML(daily) {
  const data = trendData(14, daily || practiceStats.daily, todayKey());
  let h = '<div class="analysis-title">近 14 天</div>';
  if (!data.some(d => d.total)) {
    return h + '<div class="side-wrong-empty">每日记录从今天开始，练几道就有趋势了</div>';
  }
  const W = 228, base = 70, top = 10, plotH = base - top;
  const slot = (W - 8) / 14;
  const maxTotal = Math.max(1, ...data.map(d => d.total));
  let bars = '', dots = '', segs = [], cur = [];
  data.forEach((d, i) => {
    const cx = 4 + slot * i + slot / 2;
    if (d.total) {
      const bh = Math.max(2, d.total / maxTotal * plotH);
      bars += '<rect x="' + (cx - 4.5).toFixed(1) + '" y="' +
        (base - bh).toFixed(1) + '" width="9" height="' + bh.toFixed(1) +
        '" rx="2" class="trend-bar"><title>' + d.key + ' 练 ' + d.total +
        ' · 会 ' + d.ok + '</title></rect>';
      const ry = base - d.rate * plotH;
      cur.push(cx.toFixed(1) + ',' + ry.toFixed(1));
      dots += '<circle cx="' + cx.toFixed(1) + '" cy="' + ry.toFixed(1) +
        '" r="2.2" class="trend-dot"><title>' + d.key + ' 正确率 ' +
        Math.round(d.rate * 100) + '%</title></circle>';
    } else if (cur.length) { segs.push(cur); cur = []; }
  });
  if (cur.length) segs.push(cur);
  const lines = segs.filter(g => g.length > 1).map(g =>
    '<polyline points="' + g.join(' ') + '" class="trend-line"/>').join('');
  const first = data[0].key.slice(5).replace('-', '/');
  h += '<svg class="trend-svg" viewBox="0 0 ' + W + ' 92" role="img" ' +
    'aria-label="近 14 天练习量与正确率">' +
    '<line x1="4" y1="' + base + '" x2="' + (W - 4) + '" y2="' + base +
    '" class="trend-axis"/>' + bars + lines + dots +
    '<text x="4" y="86" class="trend-lab">' + first + '</text>' +
    '<text x="' + (W - 4) + '" y="86" text-anchor="end" ' +
    'class="trend-lab">今天</text></svg>' +
    '<div class="trend-cap">柱 = 每日题量 · 线 = 正确率</div>';
  return h;
}
function masteryBlockHTML() {
  const st = practiceStats;
  const order = fChapters.map(ch => ch.name).concat(['线性代数'])
    .concat(Object.keys(st.byChapter).filter(ch =>
      ch !== '线性代数' && !fChapters.some(f => f.name === ch)));
  let h = '<div class="analysis-title">章节掌握度</div>';
  for (const ch of order) {
    const s = st.byChapter[ch];
    if (!s || !s.total) {
      h += rateBarHTML(ch, null, '未练', true);
    } else {
      h += rateBarHTML(ch, s.ok / s.total,
        Math.round(s.ok / s.total * 100) + '% · 练' + s.total, false);
    }
  }
  return h;
}
function analysisBlocksHTML() {
  return weakBlockHTML() + trendBlockHTML() + masteryBlockHTML();
}
/* phone: analysis in a fold block like 错题本 (hidden on tablet,
   where the sidebar carries it) */
function phoneAnalysisHTML() {
  return '<div class="wrong-book" id="analysisBook">' +
    '<button class="wrong-book-head" data-analysis-head aria-expanded="false">' +
    '<span>薄弱点 · 进度</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list analysis-list">' +
    analysisBlocksHTML() + '</div></div></div>';
}

/* ---- 智能组卷 / 今日推荐 session ----
   A set of 真题 drawn weighted toward weak chapters/types (or the
   current-progress chapters while data is thin), answered through
   the normal 真题 question area so 判分/计时/提示/错题本 all apply. */
async function startSmartSet(label, n) {
  practice.scope = 'exam';
  practice.reviewId = null;
  practice.favId = null;
  practice.redo = null;
  if (!exam.data) { render(); await loadExams(); }
  if (!exam.data) { render(); return; }
  const list = buildSmartSet(n);
  if (!list.length) { render(); return; }
  practice.smart = { label, list, idx: 0, results: [], phase: 'doing' };
  examSetCur(list[0]);
  render();
}
function smartNext() {
  const sm = practice.smart;
  if (!sm || sm.phase !== 'doing' || !exam.cur) return;
  if (exam.selfJudgePending) return; /* resolve 我对了/我错了 first */
  if (!exam.graded) examFinishGrade(false); /* skip / peek = 没会 */
  if (sm.results.length === sm.idx) {
    const { year, q } = exam.cur;
    sm.results.push({
      year, no: q.no, chapter: q.chapter, pattern: patternOf(q),
      ok: exam.graded === 'ok',
    });
  }
  sm.idx += 1;
  if (sm.idx >= sm.list.length) sm.phase = 'done';
  else examSetCur(sm.list[sm.idx]);
  render();
}
function smartExit() {
  practice.smart = null;
  exam.cur = null;
  render();
}
function smartHeadHTML() {
  const sm = practice.smart;
  const okCount = sm.results.filter(r => r.ok).length;
  return '<div class="practice-controls smart-head">' +
    '<div class="smart-head-row"><span class="smart-title">' + esc(sm.label) +
    '</span><span class="smart-pos">第 ' + (sm.idx + 1) + ' / ' +
    sm.list.length + ' 题 · 已对 ' + okCount + '</span>' +
    '<button class="link-btn" data-smart-act="exit">退出</button></div>' +
    '<div class="smart-progress"><span style="width:' +
    Math.round(sm.idx / sm.list.length * 100) + '%"></span></div></div>';
}
function smartDoneHTML() {
  const sm = practice.smart;
  const okCount = sm.results.filter(r => r.ok).length;
  const byCh = {};
  for (const r of sm.results) {
    const s = byCh[r.chapter] || (byCh[r.chapter] = { total: 0, ok: 0 });
    s.total += 1;
    if (r.ok) s.ok += 1;
  }
  const missCh = Object.keys(byCh)
    .filter(ch => byCh[ch].ok < byCh[ch].total)
    .sort((a, b) => (byCh[b].total - byCh[b].ok) - (byCh[a].total - byCh[a].ok));
  let h = '<div class="quiz-box smart-done fill">' +
    '<div class="smart-done-score">' + esc(sm.label) + '完成：对 ' + okCount +
    ' / ' + sm.results.length + ' 题</div>';
  h += Object.keys(byCh).map(ch =>
    rateBarHTML(ch, byCh[ch].ok / byCh[ch].total,
      '对 ' + byCh[ch].ok + '/' + byCh[ch].total, false)).join('');
  h += '<div class="smart-done-note">' +
    (missCh.length
      ? '还要补：' + missCh.map(ch => esc(ch) +
          '（错 ' + (byCh[ch].total - byCh[ch].ok) + '）').join('、') +
        '，错题已进错题本'
      : '全对，状态很好') + '</div>';
  h += '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-smart-act="again">再来一套</button>' +
    '<button class="btn btn-ghost" data-smart-act="exit">返回</button></div></div>';
  return h;
}
/* 每日目标 line under the practice title (both layouts) */
function goalLineHTML() {
  const target = practiceStats.goalTarget;
  const done = goalTodayCount();
  const streak = goalStreak(practiceStats.goalDone, todayKey());
  const streakText = streak ? ' · 连续达标 ' + streak + ' 天' : '';
  if (done >= target) {
    return '<div class="goal-line"><span>今日目标已完成 ✓（' + done + '/' +
      target + '）' + streakText + '</span></div>';
  }
  return '<div class="goal-line"><span>今日目标 <b>' + done + '/' + target +
    '</b>' + streakText + '</span>' +
    '<button class="btn btn-outline goal-go" data-smart-act="daily">' +
    '做今日推荐（' + (target - done) + ' 题）</button></div>';
}

/* tablet sidebar in practice mode: stats on top （总数 / 会了 / 正确率，
   then 薄弱点 / 趋势 / 章节掌握度）, 错题本 list below */
function buildPracticeSide() {
  const side = $('#practiceSide');
  if (!side) return;
  const st = practiceStats;
  const rate = st.total ? Math.round(st.ok / st.total * 100) + '%' : '—';
  let h = '<div class="side-stats"><div class="side-sec-title">统计</div>' +
    '<div class="side-stats-main">已练 ' + st.total + ' 题 · 会了 ' + st.ok + ' 题</div>' +
    '<div class="side-stats-rate">正确率 ' + rate +
    (st.timeCount ? ' · 平均用时 ' + fmtClock(st.timeTotal / st.timeCount) : '') +
    '</div>';
  h += analysisBlocksHTML();
  /* during a live mock the 错题本/收藏题 lists stay hidden: they carry
     answers, and the exam must not leak them */
  if (practice.mock && practice.mock.phase !== 'done') {
    side.innerHTML = h + '</div>';
    side.onclick = null;
    return;
  }
  h += '</div><div class="side-wrong"><div class="side-sec-head">' +
    '<div class="side-sec-title">错题本（' + st.wrong.length + '）</div>' +
    (st.wrong.length
      ? '<button class="link-btn side-export" data-wrong-export>导出打印</button>' : '') +
    '</div>';
  if (!st.wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of st.wrong.slice().reverse()) {
      h += '<button class="wrong-row' + (w.id === practice.reviewId ? ' on' : '') +
        '" data-wrong-open="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || w.chapter) + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(problemPreviewText(w.problem)) + '</span></button>';
    }
  }
  h += '</div><div class="side-wrong"><div class="side-sec-title">收藏题（' +
    st.favorites.length + '）</div>';
  if (!st.favorites.length) {
    h += '<div class="side-wrong-empty">还没有收藏题</div>';
  } else {
    for (const f of st.favorites.slice().reverse()) {
      h += '<button class="wrong-row' + (f.id === practice.favId ? ' on' : '') +
        '" data-fav-open="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || f.chapter) + '</span>' +
        '<span class="wrong-first">' + esc(problemPreviewText(f.problem)) + '</span></button>';
    }
  }
  side.innerHTML = h + '</div>';
  side.onclick = (ev) => {
    if (ev.target.closest('[data-wrong-export]')) { enterWrongPrint(); return; }
    const wb = ev.target.closest('[data-wrong-open]');
    if (wb) {
      practice.reviewId = wb.dataset.wrongOpen;
      practice.favId = null;
      practice.redo = null;
      render();
      return;
    }
    const fb = ev.target.closest('[data-fav-open]');
    if (fb) {
      practice.favId = fb.dataset.favOpen;
      practice.reviewId = null;
      practice.redo = null;
      render();
    }
  };
}
/* 再来一道同类题 from a wrong entry: same card type when it came from
   one, else same chapter; same difficulty; normal generate flow */
function regenerateFromWrong(w) {
  practice.reviewId = null;
  practice.difficulty = w.difficulty === '中档' ? '中档' : '基础';
  if (w.cardTitle && cards.some(c => c.title === w.cardTitle)) {
    practice.scope = 'card';
    practice.cardTitle = w.cardTitle;
  } else {
    practice.scope = 'chapter';
    if (w.chapter) practice.chapter = w.chapter;
  }
  runQuiz(practice.quiz, practiceGenerateOpts());
}

/* ---- 错题重练： re-answer a wrong entry with the answer hidden;
   选择/填空 auto-grade like 真题， everything else self-grades after
   reveal. 做对 removes the entry, 做错 keeps it with today's date. ---- */
async function startRedo(w) {
  let qtype = w.qtype || '';
  let options = w.options || null;
  let answer = w.answer || '';
  let problem = w.problem;
  let pattern = w.pattern || '';
  if (w.examYear && w.examNo) {
    if (!exam.data) await loadExams();
    const y = exam.data && exam.data.years.find(v => v.year === w.examYear);
    const q = y && y.questions.find(x => x.no === w.examNo);
    if (q) {
      qtype = q.type; options = q.options || null; answer = q.answer;
      problem = q.stem; pattern = patternOf(q);
    }
  }
  practice.redo = {
    wrongId: w.id,
    problem,
    solution: w.solution ||
      (w.examYear && w.examNo ? examSolGet(w.examYear, w.examNo) : ''),
    answer, qtype, options,
    examYear: w.examYear || null, examNo: w.examNo || null,
    tag: w.tag || w.chapter, chapter: w.chapter || '', pattern,
    cardTitle: w.cardTitle || '', difficulty: w.difficulty || '基础',
    picked: null, fill: '', submitted: false, revealed: false,
    correct: null, selfJudgePending: false, graded: null,
    hints: [], hintLoading: false, hintError: '',
    elapsedSec: 0,
    timerKey: 'redo-' + w.id + '-' + Date.now(),
  };
  practice.reviewId = null;
  practice.favId = null;
  timerStartNew(practice.redo.timerKey);
  render();
}
function redoFinishGrade(ok) {
  const r = practice.redo;
  r.graded = ok ? 'ok' : 'no';
  recordGrade(r, ok, r.elapsedSec, { wrongId: r.wrongId });
}
function redoSubmit() {
  const r = practice.redo;
  if (!r || r.submitted || r.revealed) return;
  if (r.qtype === '选择' && !r.picked) return;
  if (r.qtype === '填空' && !r.fill.trim()) return;
  r.elapsedSec = timerStop();
  r.submitted = true;
  r.revealed = true;
  if (r.qtype === '选择') {
    r.correct = r.picked === r.answer;
    redoFinishGrade(r.correct);
  } else if (answersMatch(r.fill, r.answer)) {
    r.correct = true;
    redoFinishGrade(true);
  } else {
    r.correct = null;
    r.selfJudgePending = true;
  }
  render();
}
function redoSelfJudge(ok) {
  const r = practice.redo;
  if (!r || !r.selfJudgePending) return;
  r.selfJudgePending = false;
  r.correct = ok;
  redoFinishGrade(ok);
  render();
}
function redoReveal() {
  const r = practice.redo;
  if (!r || r.revealed) return;
  r.elapsedSec = timerStop();
  r.revealed = true;
  render();
}
function redoGrade(ok) {
  const r = practice.redo;
  if (!r || !r.revealed || r.graded) return;
  redoFinishGrade(ok);
  render();
}
/* options as pickable buttons before submit, static with the right
   one highlighted (and a wrong pick marked red) after */
function optionsHTML(options, picked, revealed, answer, pickAttr) {
  return '<div class="exam-options">' + options.map((o, i) => {
    const letter = 'ABCD'[i];
    let cls = 'exam-opt';
    if (revealed && answer === letter) cls += ' right';
    else if (revealed && picked === letter) cls += ' wrongpick';
    else if (!revealed && picked === letter) cls += ' picked';
    return '<button type="button" class="' + cls + '" ' + pickAttr + '="' + letter + '"' +
      (revealed ? ' disabled' : '') + '>' +
      '<span class="exam-letter">' + letter + '</span>' +
      '<span class="exam-opt-body">' + fmt(o) + '</span></button>';
  }).join('') + '</div>';
}
function fillInputHTML(value, submitted, ctx) {
  if (submitted) {
    return '<div class="fill-yours">你的答案：<strong>' + esc(value) + '</strong></div>';
  }
  return '<div class="fill-row"><input class="fill-input" data-fill="' + ctx +
    '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
    'placeholder="填你的答案，如 1/2、sqrt(3)、pi/12、e^(1/2)" value="' +
    esc(value).replace(/"/g, '&quot;') + '"></div>';
}
function judgeBannerHTML(correct, selfJudgePending) {
  if (selfJudgePending) {
    return '<div class="judge-banner pending">和参考答案写法不一致，对照一下再自判：</div>';
  }
  if (correct === true) return '<div class="judge-banner ok">答对了 ✓</div>';
  if (correct === false) return '<div class="judge-banner no">答错了</div>';
  return '';
}
function redoHTML(r) {
  let h = '<div class="quiz-box review-box fill">';
  h += '<div class="review-head">' +
    '<button class="link-btn review-back" data-redo-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">错题重练 · ' + esc(r.tag) + '</span>' +
    '<span class="quiz-head-right">' +
    timerSpanHTML(r.timerKey, r.elapsedSec, !r.revealed) + '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(r.problem) + '</div>';
  if (r.options && r.options.length) {
    h += optionsHTML(r.options, r.picked, r.revealed, r.answer, 'data-redo-pick');
  }
  if (r.qtype === '填空') h += fillInputHTML(r.fill, r.submitted, 'redo');
  h += hintsHTML(r);
  let actions = '';
  if (!r.revealed) {
    actions = '<div class="quiz-actions">';
    if (r.qtype === '选择' || r.qtype === '填空') {
      actions += '<button class="btn btn-accent" data-redo-act="submit">提交判分</button>';
    }
    actions += hintButtonHTML(r, 'data-redo-act="hint"');
    actions += '<button class="btn ' +
      (r.qtype === '选择' || r.qtype === '填空' ? 'btn-ghost' : 'btn-accent') +
      '" data-redo-act="reveal">看答案与解析</button></div>';
  } else {
    h += judgeBannerHTML(r.correct, r.selfJudgePending);
    if (r.answer) {
      h += '<div class="exam-answer">参考答案：<strong>' + fmt(r.answer) + '</strong></div>';
    }
    if (r.solution) {
      h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
        '<div class="example-body">' + exampleBodyHTML(r.solution) + '</div></div>';
    }
    if (r.selfJudgePending) {
      actions = '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-redo-act="self-ok">我对了（等价写法）</button>' +
        '<button class="btn btn-ghost" data-redo-act="self-no">我错了</button></div>';
    } else if (r.graded) {
      actions = '<div class="quiz-actions"><span class="quiz-graded">' +
        (r.graded === 'ok' ? '做对了，已移出错题本 ✓' : '还不对，留在错题本里，下次再练') +
        '</span><button class="btn btn-accent" data-redo-act="back">返回</button></div>';
    } else {
      actions = '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-redo-act="ok">会了，移出错题本</button>' +
        '<button class="btn btn-ghost" data-redo-act="no">没会，保留</button></div>';
    }
  }
  h += scratchHTML(r.timerKey,
    quizProblemHTML(r.problem) + scratchOptionsHTML(r.options));
  return h + actions + '</div>';
}
/* ---- 真题 question area ---- */
function examBlockHTML() {
  if (exam.loading) {
    return '<div class="quiz-box fill"><div class="quiz-loading">真题加载中<span class="quiz-dots">…</span></div></div>';
  }
  if (exam.error) {
    return '<div class="quiz-box fill"><div class="quiz-error">' + esc(exam.error) + '</div>' +
      '<div class="quiz-actions"><button class="btn btn-ghost" data-exam-act="reload">重试</button></div></div>';
  }
  if (practice.examWay === 'mock') {
    return '<div class="quiz-box"><div class="quiz-loading">' +
      '选好年份，点「开始考试」：3 小时整卷，交卷后解答题自评</div></div>' +
      mockHistoryHTML();
  }
  if (!exam.cur) {
    const tip = practice.examWay === 'seq' ? '选好年份，点「从第 1 题开始」整卷做'
      : practice.examWay === 'pattern' ? '选好题型，点「抽一道」开始'
      : practice.examWay === 'chapter' ? '选好章节，点「抽一道」开始'
      : '选好年份，点「抽一道」开始';
    return '<div class="quiz-box fill"><div class="quiz-loading">' + tip + '</div></div>';
  }
  const { year, q } = exam.cur;
  const total = (exam.data.years.find(y => y.year === year) || { questions: [] }).questions.length;
  let h = '<div class="quiz-box fill">';
  const pat = patternOf(q);
  const tagExtra = practice.smart
    ? esc(q.chapter) + (pat !== '其他' ? ' · ' + esc(pat) : '')
    : practice.examWay === 'pattern' ? esc(pat)
    : esc(q.chapter) + (practice.examWay === 'chapter' && pat !== '其他'
      ? ' · ' + esc(pat) : '');
  h += '<div class="quiz-head"><span class="quiz-tag">' + year + ' 真题 · 第 ' + q.no + '/' + total + ' 题 · ' +
    esc(q.type) + '题（' + q.score + ' 分）· ' + tagExtra + '</span>' +
    '<span class="quiz-head-right">' +
    favStarHTML(examEntry(), 'data-exam-act="fav"') +
    timerSpanHTML(exam.timerKey, exam.elapsedSec, !exam.revealed) +
    '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(q.stem) + '</div>';
  if (q.options && q.options.length) {
    h += optionsHTML(q.options, exam.picked, exam.revealed, q.answer, 'data-exam-pick');
  }
  if (q.type === '填空') h += fillInputHTML(exam.fill, exam.submitted, 'exam');
  h += hintsHTML(exam);
  let actions = '';
  if (!exam.revealed) {
    actions = '<div class="quiz-actions">';
    if (q.type === '选择' || q.type === '填空') {
      actions += '<button class="btn btn-accent" data-exam-act="submit">提交判分</button>';
    }
    actions += hintButtonHTML(exam, 'data-exam-act="hint"');
    actions += '<button class="btn ' +
      (q.type === '选择' || q.type === '填空' ? 'btn-ghost' : 'btn-accent') +
      '" data-exam-act="reveal">看答案与解析</button></div>';
  } else {
    h += judgeBannerHTML(exam.correct, exam.selfJudgePending);
    h += '<div class="exam-answer">参考答案：<strong>' + fmt(q.answer) + '</strong></div>';
    if (exam.solStatus === 'done') {
      h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
        '<div class="example-body">' + exampleBodyHTML(exam.solution) + '</div></div>';
    } else if (exam.solStatus === 'loading') {
      h += '<div class="quiz-solution"><div class="quiz-loading">AI 解析生成中<span class="quiz-dots">…</span></div></div>';
    } else if (exam.solStatus === 'error') {
      h += '<div class="quiz-solution"><div class="quiz-error">' + esc(exam.solError) + '</div>' +
        '<div class="quiz-actions"><button class="btn btn-ghost" data-exam-act="explain">重试生成解析</button></div></div>';
    } else {
      h += '<div class="quiz-solution"><div class="exam-sol-hint">' +
        '填了 AI 的 API Key 后，这里会按固定套路生成分步解析（点右上角齿轮设置）。</div></div>';
    }
    if (exam.selfJudgePending) {
      actions = '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-exam-act="self-ok">我对了（等价写法）</button>' +
        '<button class="btn btn-ghost" data-exam-act="self-no">我错了</button></div>';
    } else if (exam.graded) {
      actions = '<div class="quiz-actions"><span class="quiz-graded">' +
        (exam.wasGraded ? '这道刚才记过了'
          : exam.graded === 'ok' ? '记下了：会了 ✓' : '记下了：没会，已加入错题本') +
        '</span></div>';
    } else if (exam.gradedKeys.has(year + '-' + q.no)) {
      actions = '<div class="quiz-actions"><span class="quiz-graded">这道刚才记过了</span></div>';
    } else {
      actions = '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-exam-act="ok">会了</button>' +
        '<button class="btn btn-ghost" data-exam-act="no">没会</button></div>';
    }
  }
  h += scratchHTML(exam.timerKey,
    quizProblemHTML(q.stem) + scratchOptionsHTML(q.options));
  h += actions;
  if (practice.examWay === 'seq' && !practice.smart) {
    h += '<div class="exam-nav">' +
      '<button class="btn btn-ghost" data-exam-act="prev"' + (q.no <= 1 ? ' disabled' : '') + '>上一题</button>' +
      '<span class="exam-pos">第 ' + q.no + ' / ' + total + ' 题</span>' +
      '<button class="btn btn-ghost" data-exam-act="next"' + (q.no >= total ? ' disabled' : '') + '>下一题</button></div>';
  }
  return h + '</div>';
}
function renderPractice() {
  if (!practice.chapter && fChapters.length) practice.chapter = fChapters[0].name;
  if (!practice.cardTitle && cards.length) practice.cardTitle = cards[0].title;
  /* one-shot switch feedback: only the render right after a control
     tap carries it; cleared here whatever branch renders (V3.6) */
  const justSwitched = practice.justSwitched;
  practice.justSwitched = null;
  const justOn = (kind, value) =>
    justSwitched && justSwitched.kind === kind && justSwitched.value === value
      ? ' just-on' : '';
  const content = $('#content');
  content.innerHTML = '';
  $('#emptyState').hidden = true;
  const el = document.createElement('div');
  /* fill-board: tablet question card stretches to the pane bottom
     (V4.5); the mock exam keeps its own layout untouched */
  el.className = 'practice' + (practice.mock ? '' : ' fill-board');
  let h = '<div class="practice-head"><div class="practice-title">练一练</div>' +
    '<button class="gear-btn" data-ai-act="settings" aria-label="AI 出题设置" title="AI 出题设置">' +
    GEAR_SVG + '</button></div>';
  h += '<div class="practice-stats">' +
    (practice.mock ? ''
      : practiceStats.total
      ? '已练 ' + practiceStats.total + ' 题 · 会了 ' + practiceStats.ok + ' 题' +
        (practiceStats.timeCount
          ? ' · 平均用时 ' + fmtClock(practiceStats.timeTotal / practiceStats.timeCount) : '')
      : '还没练过，抽一道试试') + '</div>';
  if (!practice.mock) h += goalLineHTML();
  const review = practice.reviewId
    ? practiceStats.wrong.find(w => w.id === practice.reviewId) : null;
  if (practice.reviewId && !review) practice.reviewId = null;
  const favReview = practice.favId
    ? practiceStats.favorites.find(f => f.id === practice.favId) : null;
  if (practice.favId && !favReview) practice.favId = null;
  if (practice.mock) {
    h += mockHTML();
  } else if (practice.redo) {
    h += redoHTML(practice.redo);
  } else if (review) {
    h += reviewHTML(review);
  } else if (favReview) {
    h += favReviewHTML(favReview);
  } else if (practice.smart) {
    const sm = practice.smart;
    if (sm.phase === 'done') {
      h += smartDoneHTML();
    } else {
      h += smartHeadHTML();
      h += examBlockHTML();
      const last = sm.idx >= sm.list.length - 1;
      const nextLabel = exam.selfJudgePending ? '先自判这道题'
        : exam.graded ? (last ? '完成' : '下一题')
        : (last ? '没会，完成' : '没会，下一题');
      h += '<div class="exam-nav"><button class="btn btn-accent" ' +
        'data-smart-act="next"' +
        (exam.selfJudgePending ? ' disabled' : '') + '>' + nextLabel +
        '</button></div>';
    }
  } else {
  h += '<div class="practice-controls">';
  h += '<div class="seg">' + [['random', '随机'], ['chapter', '按章节'], ['card', '按题型'], ['exam', '真题']]
    .map(([v, l]) => '<button class="seg-btn' + (practice.scope === v ? ' on' : '') +
      justOn('scope', v) +
      '" data-scope="' + v + '">' + l + '</button>').join('') + '</div>';
  if (practice.scope === 'exam') {
    h += '<div class="seg seg-sm seg-ways">' +
      [['seq', '整卷顺序'], ['rand', '随机抽题'], ['pattern', '按题型'],
       ['chapter', '按章节'], ['mock', '模拟考']].map(([v, l]) =>
        '<button class="seg-btn' + (practice.examWay === v ? ' on' : '') +
        justOn('way', v) +
        '" data-exam-way="' + v + '">' + l + '</button>').join('') + '</div>';
  }
  if (practice.scope === 'chapter') {
    h += practicePickerHTML(practice.chapter,
      [{ label: null, items: fChapters.map(ch => ch.name) }]);
  } else if (practice.scope === 'card') {
    h += practicePickerHTML(practice.cardTitle,
      chapters.map(ch => ({ label: ch.name, items: ch.cards.map(c => c.title) })));
  } else if (practice.scope === 'exam' && practice.examWay === 'pattern') {
    const counts = examPatternCounts();
    if (counts.length && !counts.some(c => c.name === practice.examPattern)) {
      practice.examPattern = counts[0].name;
    }
    h += practicePickerHTML(practice.examPattern || '真题加载中…',
      [{ label: null, items: counts.map(c =>
        ({ v: c.name, l: c.name + '（' + c.count + ' 题）' })) }]);
  } else if (practice.scope === 'exam' && practice.examWay === 'chapter') {
    const counts = examChapterCounts();
    if (counts.length && !counts.some(c => c.name === practice.examDrillChapter)) {
      practice.examDrillChapter = counts[0].name;
    }
    h += practicePickerHTML(practice.examDrillChapter || '真题加载中…',
      [{ label: null, items: counts.map(c =>
        ({ v: c.name, l: c.name + '（' + c.count + ' 题）' })) }]);
  } else if (practice.scope === 'exam') {
    const years = examYears().slice().sort((a, b) => b - a).map(String);
    const fallback = ['2026', '2025', '2024', '2023', '2022', '2021'];
    if (practice.examWay === 'mock') {
      /* a mock is one whole paper: no 全部年份 */
      if (!years.includes(practice.examYear)) {
        practice.examYear = years[0] || fallback[0];
      }
      h += practicePickerHTML(practice.examYear,
        [{ label: null, items: years.length ? years : fallback }]);
    } else {
      h += practicePickerHTML(practice.examYear,
        [{ label: null, items: ['全部年份'].concat(years.length ? years : fallback) }]);
    }
  }
  if (practice.scope === 'exam') {
    h += '<button class="btn btn-accent practice-go" data-exam-act="draw"' +
      (exam.loading ? ' disabled' : '') + '>' +
      (practice.examWay === 'seq' ? '从第 1 题开始'
        : practice.examWay === 'mock' ? '开始考试'
        : (exam.cur ? '换一道' : '抽一道')) +
      '</button>';
  } else {
    h += '<div class="practice-row"><div class="seg seg-sm">' +
      ['基础', '中档'].map(d => '<button class="seg-btn' + (practice.difficulty === d ? ' on' : '') +
        justOn('diff', d) +
        '" data-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
      adaptiveToggleHTML(justSwitched && justSwitched.kind === 'adaptive'
        ? (practiceStats.adaptive.on ? 'just-on' : 'just-off') : '') +
      '<button class="btn btn-accent practice-go" data-ai-act="generate"' +
      (practice.quiz.status === 'loading' ? ' disabled' : '') + '>' +
      (practice.quiz.status === 'idle' ? '开始出题'
        : practice.quiz.status === 'error' ? '出题' : '换一道') +
      '</button></div>';
    if (practice.diffMsg) {
      h += '<div class="diff-msg">' + esc(practice.diffMsg) + '</div>';
    }
  }
  /* 智能组卷 is a 真题 set — its entry lives in 真题 mode only, under
     the draw button; showing it in the AI scopes read as a stray
     button that jumped away to the exam flow (junhao, V3.2) */
  if (practice.scope === 'exam') {
    h += '<button class="btn btn-outline smart-go" data-smart-act="smart">' +
      '智能组卷（10 题 · 按薄弱点）</button>';
  }
  h += '</div>';
  h += practice.scope === 'exam' ? examBlockHTML() : quizBlockHTML(practice.quiz, 'practice');
  }
  /* phone books hidden during a live mock (answers must not leak) */
  if (!practice.mock || practice.mock.phase === 'done') {
    h += phoneAnalysisHTML();
    h += phoneWrongHTML();
    h += phoneFavHTML();
  }
  el.innerHTML = h;
  el.addEventListener('click', onPracticeClick);
  el.addEventListener('input', onPracticeInput);
  el.addEventListener('keydown', onPracticeKey);
  content.appendChild(el);
  buildPracticeSide();
  updateChrome();
  typeset(content);
}
function onPracticeClick(ev) {
  /* custom scope dropdown: toggle / pick in place so the open-close
     animation runs on the live node instead of a re-render */
  const pickerHead = ev.target.closest('[data-picker-head]');
  if (pickerHead) {
    const picker = pickerHead.closest('.practice-picker');
    const open = picker.classList.toggle('open');
    pickerHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const pickerItem = ev.target.closest('[data-picker-value]');
  if (pickerItem) {
    const v = pickerItem.dataset.pickerValue;
    if (practice.scope === 'exam') {
      if (practice.examWay === 'pattern') practice.examPattern = v;
      else if (practice.examWay === 'chapter') practice.examDrillChapter = v;
      else {
        practice.examYear = v;
        if (practice.examWay === 'seq' && v === '全部年份') practice.examWay = 'rand';
      }
      exam.cur = null;
      render();
      return;
    }
    const pickerChanged = practice.scope === 'chapter'
      ? practice.chapter !== v : practice.cardTitle !== v;
    if (practice.scope === 'chapter') practice.chapter = v;
    else if (practice.scope === 'card') practice.cardTitle = v;
    /* V5.9/V6.4: a new chapter/card pick clears the previous
       pick's problem to the placeholder; same-value pick closes */
    if (pickerChanged) { practiceSwitchRefresh(); return; }
    const picker = pickerItem.closest('.practice-picker');
    picker.querySelector('.ch-picker-name').textContent = v;
    picker.querySelectorAll('.ch-picker-item').forEach(b =>
      b.classList.toggle('on', b === pickerItem));
    picker.classList.remove('open');
    picker.querySelector('[data-picker-head]').setAttribute('aria-expanded', 'false');
    return;
  }
  /* 收藏题： review back / remove, phone collapsible */
  const favAct = ev.target.closest('[data-fav-act]');
  if (favAct) {
    const a = favAct.dataset.favAct;
    if (a === 'back') { practice.favId = null; render(); }
    else if (a === 'remove') {
      removeFav(favAct.dataset.favId);
      if (practice.favId === favAct.dataset.favId) practice.favId = null;
      render();
    }
    return;
  }
  const favBookHead = ev.target.closest('[data-fav-book-head]');
  if (favBookHead) {
    const book = favBookHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    favBookHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const favExpand = ev.target.closest('[data-fav-expand]');
  if (favExpand) {
    const item = favExpand.closest('.wrong-item');
    const detail = item.querySelector('.wrong-detail');
    detail.hidden = !detail.hidden;
    item.classList.toggle('open', !detail.hidden);
    return;
  }
  /* 错题本导出打印 (phone head button; sidebar has its own handler) */
  if (ev.target.closest('[data-wrong-export]')) { enterWrongPrint(); return; }
  /* 整卷模拟考 */
  const m = practice.mock;
  if (m) {
    const jump = ev.target.closest('[data-mock-jump]');
    if (jump) { mockGo(parseInt(jump.dataset.mockJump, 10)); render(); return; }
    const pick = ev.target.closest('[data-mock-pick]');
    if (pick && m.phase === 'taking' && !pick.disabled) {
      m.ans[m.idx].picked = pick.dataset.mockPick;
      m.confirm = null;
      render();
      return;
    }
    const quick = ev.target.closest('[data-mock-selfquick]');
    if (quick && m.phase === 'self') {
      mockSetSelf(m.selfList[m.selfPos], parseFloat(quick.dataset.mockSelfquick));
      render();
      return;
    }
    const detail = ev.target.closest('[data-mock-detail]');
    if (detail) {
      const i = parseInt(detail.dataset.mockDetail, 10);
      m.detailOpen.has(i) ? m.detailOpen.delete(i) : m.detailOpen.add(i);
      render();
      return;
    }
    const explain = ev.target.closest('[data-mock-explain]');
    if (explain) { mockExplain(parseInt(explain.dataset.mockExplain, 10)); return; }
    const mAct = ev.target.closest('[data-mock-act]');
    if (mAct) {
      const a = mAct.dataset.mockAct;
      if (a === 'prev') mockGo(m.idx - 1);
      else if (a === 'next') mockGo(m.idx + 1);
      else if (a === 'flag') m.flagged[m.idx] = !m.flagged[m.idx];
      else if (a === 'card-toggle') m.cardOpen = !m.cardOpen;
      else if (a === 'done-toggle') m.ans[m.idx].done = !m.ans[m.idx].done;
      else if (a === 'submit-req') m.confirm = 'submit';
      else if (a === 'exit-req') m.confirm = 'exit';
      else if (a === 'confirm-cancel') m.confirm = null;
      else if (a === 'submit-confirm') mockSubmit(false);
      else if (a === 'exit-confirm') mockExit();
      else if (a === 'self-prev') m.selfPos = Math.max(0, m.selfPos - 1);
      else if (a === 'self-next') mockSelfNext();
      else if (a === 'done-back') mockExit();
      render();
      return;
    }
  }
  /* 错题重练 */
  const redoPick = ev.target.closest('[data-redo-pick]');
  if (redoPick && practice.redo && !practice.redo.revealed) {
    practice.redo.picked = redoPick.dataset.redoPick;
    render();
    return;
  }
  const redoAct = ev.target.closest('[data-redo-act]');
  if (redoAct && practice.redo) {
    const a = redoAct.dataset.redoAct;
    const r = practice.redo;
    if (a === 'back') { practice.redo = null; render(); }
    else if (a === 'submit') redoSubmit();
    else if (a === 'reveal') redoReveal();
    else if (a === 'self-ok') redoSelfJudge(true);
    else if (a === 'self-no') redoSelfJudge(false);
    else if (a === 'ok') redoGrade(true);
    else if (a === 'no') redoGrade(false);
    else if (a === 'hint') {
      const opts = (r.options && r.options.length)
        ? '\n选项：\n' + r.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
      fetchHint(r, {
        problem: r.problem + opts, answer: r.answer, solution: r.solution,
        isCurrent: () => practice.redo === r,
      });
    }
    return;
  }
  /* 错题本： review back / remove / regenerate / redo, phone collapsible */
  const wrongAct = ev.target.closest('[data-wrong-act]');
  if (wrongAct) {
    const a = wrongAct.dataset.wrongAct;
    if (a === 'back') { practice.reviewId = null; render(); }
    else if (a === 'remove') {
      removeWrong(wrongAct.dataset.wrongId);
      if (practice.reviewId === wrongAct.dataset.wrongId) practice.reviewId = null;
      render();
    } else if (a === 'again') {
      const w = practiceStats.wrong.find(x => x.id === wrongAct.dataset.wrongId);
      if (w) regenerateFromWrong(w);
    } else if (a === 'redo') {
      const w = practiceStats.wrong.find(x => x.id === wrongAct.dataset.wrongId);
      if (w) startRedo(w);
    }
    return;
  }
  const wrongBookHead = ev.target.closest('[data-wrong-book-head]');
  if (wrongBookHead) {
    const book = wrongBookHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    wrongBookHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const wrongToggle = ev.target.closest('[data-wrong-toggle]');
  if (wrongToggle) {
    const item = wrongToggle.closest('.wrong-item');
    const detail = item.querySelector('.wrong-detail');
    detail.hidden = !detail.hidden;
    item.classList.toggle('open', !detail.hidden);
    return;
  }
  const smartAct = ev.target.closest('[data-smart-act]');
  if (smartAct) {
    const a = smartAct.dataset.smartAct;
    if (a === 'smart') startSmartSet('智能组卷', 10);
    else if (a === 'daily') {
      const left = Math.max(1, practiceStats.goalTarget - goalTodayCount());
      startSmartSet('今日推荐', left);
    } else if (a === 'again' && practice.smart) {
      startSmartSet(practice.smart.label, practice.smart.list.length);
    } else if (a === 'next') smartNext();
    else if (a === 'exit') smartExit();
    return;
  }
  if (ev.target.closest('[data-adaptive-toggle]')) {
    practiceStats.adaptive.on = !practiceStats.adaptive.on;
    practice.diffMsg = '';
    practice.justSwitched = { kind: 'adaptive', value: practiceStats.adaptive.on };
    savePracticeStats();
    render();
    return;
  }
  const analysisHead = ev.target.closest('[data-analysis-head]');
  if (analysisHead) {
    const book = analysisHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    analysisHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const scopeBtn = ev.target.closest('[data-scope]');
  if (scopeBtn) {
    if (scopeBtn.dataset.scope !== practice.scope) {
      practice.justSwitched = { kind: 'scope', value: scopeBtn.dataset.scope };
      practice.scope = scopeBtn.dataset.scope;
      practiceSwitchRefresh();
    }
    return;
  }
  const wayBtn = ev.target.closest('[data-exam-way]');
  if (wayBtn) {
    if (wayBtn.dataset.examWay !== practice.examWay) {
      practice.justSwitched = { kind: 'way', value: wayBtn.dataset.examWay };
      practice.examWay = wayBtn.dataset.examWay;
      if ((practice.examWay === 'seq' || practice.examWay === 'mock') &&
          practice.examYear === '全部年份') {
        const years = examYears();
        practice.examYear = years.length ? String(Math.max(...years)) : '2026';
      }
      exam.cur = null;
      render();
    }
    return;
  }
  const examPick = ev.target.closest('[data-exam-pick]');
  if (examPick && exam.cur && !exam.revealed) {
    exam.picked = examPick.dataset.examPick;
    render();
    return;
  }
  const examAct = ev.target.closest('[data-exam-act]');
  if (examAct) {
    const a = examAct.dataset.examAct;
    if (a === 'reload') { exam.error = ''; loadExams(); render(); }
    else if (a === 'draw') {
      if (!exam.data) { loadExams(); render(); }
      else if (practice.examWay === 'mock') { mockStart(practice.examYear); render(); }
      else if (practice.examWay === 'seq') { examSeqGo(0); render(); }
      else { examDrawRandom(); render(); }
    } else if (a === 'prev' && exam.cur) { examSeqGo(exam.cur.q.no - 2); render(); }
    else if (a === 'next' && exam.cur) { examSeqGo(exam.cur.q.no); render(); }
    else if (a === 'submit') { examSubmit(); }
    else if (a === 'self-ok') { examSelfJudge(true); }
    else if (a === 'self-no') { examSelfJudge(false); }
    else if (a === 'fav' && exam.cur) { toggleFavQuestion(examEntry()); render(); }
    else if (a === 'hint' && exam.cur) {
      const { year, q } = exam.cur;
      const opts = (q.options && q.options.length)
        ? '\n选项：\n' + q.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
      fetchHint(exam, {
        problem: q.stem + opts, answer: q.answer,
        cacheKey: { year, no: q.no },
        isCurrent: () => exam.cur && exam.cur.year === year && exam.cur.q.no === q.no,
      });
    } else if (a === 'reveal') {
      exam.elapsedSec = timerStop();
      exam.revealed = true;
      render();
      examExplain().then(() => render());
    } else if (a === 'explain') {
      exam.solStatus = 'idle';
      examExplain().then(() => render());
    } else if (a === 'ok' || a === 'no') { examGrade(a === 'ok'); render(); }
    return;
  }
  const diffBtn = ev.target.closest('[data-diff]');
  if (diffBtn) {
    const changed = diffBtn.dataset.diff !== practice.difficulty;
    if (changed) {
      practice.justSwitched = { kind: 'diff', value: diffBtn.dataset.diff };
    }
    practice.difficulty = diffBtn.dataset.diff;
    practice.diffManual = true; /* manual pick wins until next grade */
    practice.diffMsg = '';
    if (changed) practiceSwitchRefresh();
    else render();
    return;
  }
  const act = ev.target.closest('[data-ai-act]');
  if (!act) return;
  const a = act.dataset.aiAct;
  if (a === 'settings') openAISettings(false);
  else if (a === 'generate' || a === 'next' || a === 'retry') runQuiz(practice.quiz, practiceGenerateOpts());
  else if (a === 'reveal') {
    practice.quiz.elapsedSec = timerStop();
    practice.quiz.status = 'revealed';
    render();
  } else if (a === 'hint') {
    const q = practice.quiz;
    fetchHint(q, {
      problem: q.problem, solution: q.solution,
      isCurrent: () => practice.quiz === q && q.status === 'problem',
    });
  } else if (a === 'fav') { toggleFavQuestion(quizFavEntry(practice.quiz)); render(); }
  else if (a === 'ok' || a === 'no') {
    gradeQuiz(practice.quiz, a === 'ok', practice);
    render();
  }
}
/* 填空输入： keep the typed answer in state across re-renders
   (hint clicks etc. must not wipe it); Enter submits */
function onPracticeInput(ev) {
  const m = practice.mock;
  const slider = ev.target.closest('[data-mock-self]');
  if (slider && m && m.phase === 'self') {
    const i = m.selfList[m.selfPos];
    mockSetSelf(i, parseFloat(slider.value));
    const disp = document.querySelector('[data-mock-selfval-display]');
    if (disp) disp.textContent = m.selfScores[i];
    const next = document.querySelector('[data-mock-act="self-next"]');
    if (next) next.disabled = false;
    return;
  }
  const draft = ev.target.closest('[data-mock-draft]');
  if (draft && m && m.phase === 'taking') {
    m.ans[m.idx].draft = draft.value;
    mockSyncCardCell(m);
    return;
  }
  const inp = ev.target.closest('[data-fill]');
  if (!inp) return;
  if (inp.dataset.fill === 'exam') exam.fill = inp.value;
  else if (inp.dataset.fill === 'redo' && practice.redo) practice.redo.fill = inp.value;
  else if (inp.dataset.fill === 'mock' && m && m.phase === 'taking') {
    m.ans[m.idx].fill = inp.value;
    mockSyncCardCell(m);
  }
}
/* live-update the current 答题卡 cell while typing (no full render,
   so the input keeps focus) */
function mockSyncCardCell(m) {
  const cell = document.querySelector('[data-mock-jump="' + m.idx + '"]');
  if (cell) cell.classList.toggle('answered', mockAnswered(m.idx));
  const head = document.querySelector('.mock-card-head span');
  if (head) {
    head.textContent = '答题卡 · 已答 ' + mockAnsweredCount() + '/' + m.questions.length;
  }
}
function onPracticeKey(ev) {
  const inp = ev.target.closest('[data-fill]');
  if (!inp || ev.key !== 'Enter') return;
  ev.preventDefault();
  if (inp.dataset.fill === 'exam') examSubmit();
  else if (inp.dataset.fill === 'redo') redoSubmit();
  else if (inp.dataset.fill === 'mock' && practice.mock) {
    mockGo(practice.mock.idx + 1);
    render();
  }
}

/* ---- card detail: AI 出一道同类题 ---- */
function aiCardSectionHTML(c) {
  const st = cardAIState(c);
  let h = '<div class="ai-box">';
  h += '<div class="ai-box-head"><span class="ai-box-title">AI 同类题</span>' +
    '<div class="seg seg-sm">' +
    ['基础', '中档'].map(d => '<button class="seg-btn' + (st.difficulty === d ? ' on' : '') +
      '" data-ai-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
    adaptiveToggleHTML() +
    '<button class="btn btn-outline ai-gen-btn" data-ai-act="generate"' +
    (st.quiz.status === 'loading' ? ' disabled' : '') + '>' +
    (st.quiz.status === 'idle' ? 'AI 出一道同类题' : '再来一道') + '</button></div>';
  if (st.diffMsg) h += '<div class="diff-msg">' + esc(st.diffMsg) + '</div>';
  h += quizBlockHTML(st.quiz, 'card');
  return h + '</div>';
}
/* returns true when the click belonged to the AI box (so card open/close
   toggling and pager handling must not also fire) */
function onCardAIClick(ev, c) {
  const diffBtn = ev.target.closest('[data-ai-diff]');
  if (diffBtn) {
    const st0 = cardAIState(c);
    st0.difficulty = diffBtn.dataset.aiDiff;
    st0.diffManual = true;
    st0.diffMsg = '';
    render();
    return true;
  }
  if (ev.target.closest('[data-adaptive-toggle]')) {
    practiceStats.adaptive.on = !practiceStats.adaptive.on;
    cardAIState(c).diffMsg = '';
    savePracticeStats();
    render();
    return true;
  }
  const act = ev.target.closest('[data-ai-act]');
  if (!act) return false;
  const st = cardAIState(c);
  const a = act.dataset.aiAct;
  if (a === 'generate' || a === 'retry') {
    runQuiz(st.quiz, { card: c, difficulty: st.difficulty, tag: c.chapter + ' · ' + c.title });
  } else if (a === 'reveal') {
    st.quiz.elapsedSec = timerStop();
    st.quiz.status = 'revealed';
    render();
  } else if (a === 'hint') {
    const q = st.quiz;
    fetchHint(q, {
      problem: q.problem, solution: q.solution,
      isCurrent: () => st.quiz === q && q.status === 'problem',
    });
  } else if (a === 'fav') { toggleFavQuestion(quizFavEntry(st.quiz)); render(); }
  else if (a === 'ok' || a === 'no') { gradeQuiz(st.quiz, a === 'ok', st); render(); }
  return true;
}

/* ---- settings panel ---- */
let aiSettingsProvider = aiSettings.provider; /* provider being edited */
function fillAISettingsForm() {
  document.querySelectorAll('#aiProviderSeg .seg-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.provider === aiSettingsProvider);
  });
  const s = aiSettings.providers[aiSettingsProvider];
  $('#aiKeyInput').value = s.key || '';
  $('#aiBaseInput').value = s.base || '';
  $('#aiModelInput').value = s.model || '';
  $('#aiGlmHint').hidden = aiSettingsProvider !== 'glm';
  document.querySelectorAll('#goalTargetSeg .seg-btn').forEach(b => {
    b.classList.toggle('on',
      parseInt(b.dataset.goalTarget, 10) === practiceStats.goalTarget);
  });
  document.querySelectorAll('#enGoalTargetSeg .seg-btn').forEach(b => {
    b.classList.toggle('on',
      parseInt(b.dataset.enGoalTarget, 10) === enPStats.goalTarget);
  });
}
function stashAISettingsForm() {
  const s = aiSettings.providers[aiSettingsProvider];
  s.key = $('#aiKeyInput').value.trim();
  s.base = $('#aiBaseInput').value.trim() || AI_PROVIDERS[aiSettingsProvider].base;
  s.model = $('#aiModelInput').value.trim() || AI_PROVIDERS[aiSettingsProvider].model;
  saveAISettings();
}
function openAISettings(needKey) {
  aiSettingsProvider = aiSettings.provider;
  fillAISettingsForm();
  $('#aiSetHint').hidden = !needKey;
  $('#aiSettings').hidden = false;
}
function closeAISettings() { $('#aiSettings').hidden = true; }
function wireAISettings() {
  document.querySelectorAll('#aiProviderSeg .seg-btn').forEach(b => {
    b.addEventListener('click', () => {
      stashAISettingsForm();
      aiSettingsProvider = b.dataset.provider;
      fillAISettingsForm();
    });
  });
  $('#aiSetSave').addEventListener('click', () => {
    stashAISettingsForm();
    aiSettings.provider = aiSettingsProvider;
    saveAISettings();
    closeAISettings();
  });
  document.querySelectorAll('#goalTargetSeg .seg-btn').forEach(b => {
    b.addEventListener('click', () => {
      practiceStats.goalTarget = parseInt(b.dataset.goalTarget, 10);
      savePracticeStats();
      fillAISettingsForm();
      if (state.subject === 'math' && state.mode === 'practice') render();
    });
  });
  document.querySelectorAll('#enGoalTargetSeg .seg-btn').forEach(b => {
    b.addEventListener('click', () => {
      enPStats.goalTarget = parseInt(b.dataset.enGoalTarget, 10);
      saveEnPStats();
      fillAISettingsForm();
      if (state.subject === 'english' && state.eMode === 'practice') render();
    });
  });
  $('#aiSetClose').addEventListener('click', closeAISettings);
  $('#aiSettings').addEventListener('click', (e) => {
    if (e.target.id === 'aiSettings') closeAISettings();
  });
}

/* ============ wire up ============ */
function togglePanel(panel) {
  panel.hidden = !panel.hidden;
}
document.addEventListener('DOMContentLoaded', () => {
  bindSearch($('#searchInput'), $('#searchClear'), $('#searchInputM'), $('#searchClearM'));
  bindSearch($('#searchInputM'), $('#searchClearM'), $('#searchInput'), $('#searchClear'));
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.addEventListener('click', () => setMode(b.dataset.mode));
  });
  document.querySelectorAll('.subj-btn').forEach(b => {
    b.addEventListener('click', () => setSubject(b.dataset.subject));
  });
  const pb = $('#btnPhoneBack');
  if (pb) pb.onclick = phoneCloseDetail;
  const more = $('#btnMoreM');
  if (more) more.onclick = () => document.body.classList.toggle('show-more');
  syncSubjectSwitch();
  if (state.subject === 'english') loadEnglish();
  const printAll = () => { state.selected = new Set(cards.map(c => c.sortOrder)); enterPrint(); };
  $('#btnPrintAll').onclick = printAll;
  $('#btnPrintAllM').onclick = printAll;
  $('#btnSkill').onclick = () => togglePanel($('#skillPanel'));
  $('#btnSkillM').onclick = () => togglePanel($('#skillPanelM'));
  $('#btnSelectMode').onclick = enterSelect;
  $('#btnSelectDone').onclick = exitSelect;
  $('#btnBottomDone').onclick = exitSelect;
  $('#btnSelectAll').onclick = () => { cards.forEach(c => state.selected.add(c.sortOrder)); render(); };
  $('#btnSelectNone').onclick = () => { state.selected.clear(); render(); };
  const goPrintFromBar = () => { if (state.selected.size) enterPrint(); };
  $('#btnBottomPrint').onclick = goPrintFromBar;
  $('#btnBack').onclick = exitPrint;
  $('#btnPrintClear').onclick = () => { state.selected.clear(); buildPrint(); };
  $('#chipsToggle').onclick = () => { state.chipsOpen = !state.chipsOpen; buildPrint(); };
  $('#btnDoPrint').onclick = () => {
    if (state.printKind === 'wrong') {
      if (practiceStats.wrong.length) window.print();
    } else if (state.selected.size) window.print();
  };
  const dlBtn = $('#btnDownloadPrint');
  if (dlBtn) dlBtn.onclick = downloadWrongPrint;
  const ansCheck = $('#wrongAnsCheck');
  if (ansCheck) ansCheck.onchange = () => {
    state.wrongPrintAns = ansCheck.checked;
    buildPrint();
  };
  $('#sideVersion').textContent = APP_VERSION;
  document.querySelectorAll('.title-version').forEach(function(el){ el.textContent = APP_VERSION; });
  $('#footVersion').textContent = APP_VERSION;
  const sideToggle = $('#sideToggle');
  if (sideToggle) {
    sideToggle.onclick = () => {
      const collapsed = document.body.classList.toggle('side-collapsed');
      try { localStorage.setItem('zhaozhao.sideCollapsed.v1', collapsed ? '1' : '0'); } catch (e) { /* won't persist */ }
    };
  }
  wireAISettings();
  load();
});


/* phone sticky header: collapse to subject+mode rows after scrolling
   (hysteresis so it does not flicker at the threshold) */
(function(){
  var bar=document.getElementById('topbar'); if(!bar) return;
  var ticking=false;
  function upd(){
    ticking=false;
    if(window.innerWidth>=768){ bar.classList.remove('compact'); return; }
    var y=window.scrollY||0;
    if(y>170) bar.classList.add('compact');
    else if(y<40) bar.classList.remove('compact');
  }
  window.addEventListener('scroll',function(){
    if(!ticking){ ticking=true; requestAnimationFrame(upd); }
  },{passive:true});
  window.addEventListener('resize',upd,{passive:true});
})();


/* ============ daily splash （启动页名言， V7.7) ============
   Once per calendar day on first open (phone + tablet): one rotating
   quote + kaoyan countdown. Tap anywhere / button to enter; later
   opens the same day go straight in so lookups are never blocked. */
(function(){
  var QUOTES = [
    ['路漫漫其修远兮，吾将上下而求索。','屈原'],
    ['不积跬步，无以至千里。','荀子'],
    ['千里之行，始于足下。','老子'],
    ['业精于勤，荒于嬉。','韩愈'],
    ['书山有路勤为径，学海无涯苦作舟。','韩愈'],
    ['宝剑锋从磨砺出，梅花香自苦寒来。','《警世贤文》'],
    ['山重水复疑无路，柳暗花明又一村。','陆游'],
    ['长风破浪会有时，直挂云帆济沧海。','李白'],
    ['天生我材必有用，千金散尽还复来。','李白'],
    ['沉舟侧畔千帆过，病树前头万木春。','刘禹锡'],
    ['不畏浮云遮望眼，自缘身在最高层。','王安石'],
    ['纸上得来终觉浅，绝知此事要躬行。','陆游'],
    ['问渠那得清如许？为有源头活水来。','朱熹'],
    ['少年易老学难成，一寸光阴不可轻。','朱熹'],
    ['黑发不知勤学早，白首方悔读书迟。','颜真卿'],
    ['莫等闲，白了少年头，空悲切。','岳飞'],
    ['会当凌绝顶，一览众山小。','杜甫'],
    ['欲穷千里目，更上一层楼。','王之涣'],
    ['不经一番寒彻骨，怎得梅花扑鼻香。','黄檗禅师'],
    ['千磨万击还坚劲，任尔东西南北风。','郑燮'],
    ['咬定青山不放松，立根原在破岩中。','郑燮'],
    ['雄关漫道真如铁，而今迈步从头越。','毛泽东'],
    ['星星之火，可以燎原。','毛泽东'],
    ['为中华之崛起而读书。','周恩来'],
    ['锲而不舍，金石可镂。','荀子'],
    ['驽马十驾，功在不舍。','荀子'],
    ['学不可以已。','荀子'],
    ['志不立，天下无可成之事。','王阳明'],
    ['临渊羡鱼，不如退而结网。','《汉书》'],
    ['工欲善其事，必先利其器。','《论语》'],
    ['学而不思则罔，思而不学则殆。','《论语》'],
    ['知之者不如好之者，好之者不如乐之者。','《论语》'],
    ['岁寒，然后知松柏之后凋也。','《论语》'],
    ['天行健，君子以自强不息。','《周易》'],
    ['穷则变，变则通，通则久。','《周易》'],
    ['生于忧患，死于安乐。','《孟子》'],
    ['天将降大任于斯人也，必先苦其心志。','《孟子》'],
    ['富贵不能淫，贫贱不能移，威武不能屈。','《孟子》'],
    ['仰天大笑出门去，我辈岂是蓬蒿人。','李白'],
    ['大鹏一日同风起，扶摇直上九万里。','李白'],
    ['莫愁前路无知己，天下谁人不识君。','高适'],
    ['潮平两岸阔，风正一帆悬。','王湾'],
    ['海日生残夜，江春入旧年。','王湾'],
    ['竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。','苏轼'],
    ['回首向来萧瑟处，归去，也无风雨也无晴。','苏轼'],
    ['人生如逆旅，我亦是行人。','苏轼'],
    ['老夫聊发少年狂。','苏轼'],
    ['会挽雕弓如满月，西北望，射天狼。','苏轼'],
    ['青山遮不住，毕竟东流去。','辛弃疾'],
    ['众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。','辛弃疾'],
    ['黄沙百战穿金甲，不破楼兰终不还。','王昌龄'],
    ['两岸猿声啼不住，轻舟已过万重山。','李白'],
    ['俱往矣，数风流人物，还看今朝。','毛泽东'],
    ['安能摧眉折腰事权贵，使我不得开心颜。','李白'],
    ['只要功夫深，铁杵磨成针。','谚语'],
    ['失败乃成功之母。','谚语'],
    ['天才就是百分之一的灵感加百分之九十九的汗水。','爱迪生'],
    ['不以规矩，不能成方圆。','《孟子》'],
    ['三人行，必有我师焉。','《论语》'],
    ['地势坤，君子以厚德载物。','《周易》']
  ];
  try {
    if (sessionStorage.getItem('zhaozhao.skipSplash') === '1') {
      sessionStorage.removeItem('zhaozhao.skipSplash');
      return;
    }
  } catch(e) {}
  var el = document.getElementById('splash');
  if (!el) return;
  var last = -1;
  try { last = parseInt(localStorage.getItem('zhaozhao.splashLast.v1') || '-1', 10); } catch(e) {}
  var idx = Math.floor(Math.random() * QUOTES.length);
  if (idx === last) idx = (idx + 1) % QUOTES.length;
  try { localStorage.setItem('zhaozhao.splashLast.v1', String(idx)); } catch(e) {}
  var q = QUOTES[idx];
  document.getElementById('splashQuote').textContent = q[0];
  document.getElementById('splashAuthor').textContent = '—— ' + q[1];
  el.hidden = false;
  function enter(){
    el.classList.add('splash-out');
    setTimeout(function(){ el.hidden = true; el.classList.remove('splash-out'); }, 460);
  }
  el.addEventListener('click', enter);
})();

/* V8.2 speed: register offline cache; re-typeset when deferred KaTeX lands */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(function(){});
}
window.__katexReady = function(){ typeset(document.body); };

/* V8.7 edge swipe-right to exit: rAF-throttled translate3d, early
   direction lock, animation classes cleared so nothing fights the finger */
(function(){
  var startX = 0, startY = 0, dx = 0, tracking = false, decided = false, raf = 0, pendingX = 0;
  function content(){ return $('#content'); }
  function apply(){
    raf = 0;
    var c = content();
    if (c) c.style.transform = 'translate3d(' + pendingX + 'px,0,0)';
  }
  document.addEventListener('touchstart', function(e){
    if (window.innerWidth >= 768 || !state.phoneDetail) return;
    if (document.body.classList.contains('scratch-full')) return;
    var t = e.touches[0];
    if (t.clientX > 40) return;
    startX = t.clientX; startY = t.clientY; dx = 0; pendingX = 0;
    tracking = true; decided = false;
    var c = content();
    if (c) {
      c.classList.remove('view-anim', 'view-anim-detail', 'view-anim-back');
      c.style.willChange = 'transform';
      c.style.transition = 'none';
    }
  }, { passive: true });
  document.addEventListener('touchmove', function(e){
    if (!tracking) return;
    var t = e.touches[0];
    var mx = t.clientX - startX, my = t.clientY - startY;
    if (!decided) {
      if (Math.abs(mx) < 4 && Math.abs(my) < 4) return;
      decided = true;
      if (Math.abs(my) > Math.abs(mx) * 1.4) { tracking = false; cleanup(); return; }
    }
    dx = Math.max(0, mx);
    pendingX = dx;
    if (!raf) raf = requestAnimationFrame(apply);
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  function cleanup(){
    var c = content();
    if (c) { c.style.willChange = ''; c.style.transition = ''; }
  }
  function end(e){
    if (!tracking) return;
    tracking = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    var c = content();
    var velocity = 0;
    if (e && e.changedTouches && e.changedTouches[0]) {
      velocity = dx; /* distance-based release, simple and predictable */
    }
    if (dx > 72) {
      if (c) {
        c.style.transition = 'transform .18s cubic-bezier(.3,.7,.4,1), opacity .18s ease-out';
        c.style.transform = 'translate3d(64px,0,0)';
        c.style.opacity = '0';
      }
      setTimeout(function(){ cleanup(); phoneCloseDetail(); }, 150);
      dx = 0;
      return;
    }
    if (c) {
      c.style.transition = 'transform .28s cubic-bezier(.22,1.2,.36,1)';
      c.style.transform = 'translate3d(0,0,0)';
      setTimeout(function(){ c.style.transform = ''; cleanup(); }, 300);
    }
    dx = 0;
  }
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
})();
/* V8.3 subject switch sliding pill (数学|英语) */
(function(){
  document.querySelectorAll('.subject-switch').forEach(function(sw){
    if (sw.querySelector('.subj-pill')) return;
    var pill = document.createElement('div');
    pill.className = 'subj-pill';
    sw.insertBefore(pill, sw.firstChild);
  });
  window.__syncSubjPill = function(){
    document.querySelectorAll('.subject-switch').forEach(function(sw){
      var pill = sw.querySelector('.subj-pill');
      if (pill) pill.style.transform = state.subject === 'english' ? 'translateX(100%)' : 'translateX(0)';
    });
  };
  window.__syncSubjPill();
})();

/* V8.6 auto-update: iOS home-screen (PWA) caches harder than Safari and
   can sit on an old page. On open and on returning to foreground, check
   the server's data stamp; if newer, refresh caches and reload once. */
(function(){
  var checking = false;
  function checkUpdate(){
    if (checking || !DATA || !DATA.generatedAt) return;
    checking = true;
    fetch('data.json?fresh=' + Date.now(), { cache: 'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(d){
        checking = false;
        if (d && d.generatedAt && d.generatedAt !== DATA.generatedAt) {
          if (sessionStorage.getItem('zhaozhao.updatedTo') === d.generatedAt) return;
          sessionStorage.setItem('zhaozhao.updatedTo', d.generatedAt);
          sessionStorage.setItem('zhaozhao.skipSplash', '1');
          var done = function(){ location.reload(); };
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration()
              .then(function(reg){ return reg ? reg.update() : null; })
              .then(function(){ setTimeout(done, 600); })
              .catch(done);
          } else done();
        }
      })
      .catch(function(){ checking = false; });
  }
  setTimeout(checkUpdate, 2500);
  document.addEventListener('visibilitychange', function(){
    if (!document.hidden) checkUpdate();
  });
  if ('serviceWorker' in navigator) {
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function(){
      if (reloaded) return; reloaded = true;
      /* new worker took over: next open uses new files; no forced reload mid-study */
    });
  }
})();
