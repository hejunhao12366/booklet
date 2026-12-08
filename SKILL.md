# Math Fixed-Routine Explainer （数学固定套路讲解）

**Version: v1.12.0 (2026-12-08)** — 命名：`math_fixed_routine_explainer-v1.12.0`。后续修改讲解结构或扩充套路库时递增版本号：结构大改升主版本（如 v2.0.0），新增题型章节升次版本（如 v1.1.0），只改措辞/错字升修订号（如 v1.0.1）。

更新日志：
- v1.12.0 (2026-12-08)：新增题型卡三张——每日数学二小技巧第 11 期「泰勒公式求极限（麦克劳林展开）」、第 12 期「递推数列求极限（单调有界准则）」、第 13 期「分段函数在衔接点处的可导性判定」（2026-12-08）；均已收录进「招招致题」空间（卡 id 23、21、22，sortOrder 17、18、22），其中第 11、12 期是第一章的第十七、十八张卡，第 13 期是第二章第四张卡。
- v1.11.0 (2026-12-07)：两处老题型新分支（junhao 拍题严选题第 4、5、6 题）。同题后续（2026-12-08）：junhao 反馈第 4 题讲解不清楚，已换更白话的分步讲法重讲（嫌疑点 = 分母为零的点 + 分段交界点，逐点讲清为什么这样判），无新增套路，不升版本。——「间断点分类」补**嫌疑点三来源**分支：两段各自带无定义点（一侧分母零点、另一侧 $\sin \pi x$ 的零点是全体正整数）再加衔接点，每个嫌疑点必须用管辖它邻域的那一段算，"非零常数 / 0"型直接判 $\infty$；「极限定义的函数」补**伪嫌疑点**易错点：第 5 题 $f(x)=\lim_{n\to\infty} x\cdot\dfrac{1-x^{2n+1}}{1+x^{2n}}$ 求出分段式后 $x=-1$ 处左极限、右极限、函数值三相等、其实是连续点，只有 $x=1$ 是跳跃间断点——衔接点必须逐个验，不能想当然全判间断。第 6 题（证明 $\sin x - x\cos x = 0$ 在 $(\pi, \frac{3\pi}{2})$ 内有根）为「零点定理」已覆盖的标准例题，无新增。同轮 junhao 指出册子卡片没按章节分类、按收录顺序堆放很乱——空间与 app 库已按章节重新分组排序（第一章在前、第二章在后，章名统一），并把此整理规则记入每日收集任务与偏好。
- 2026-12-08：按 junhao 要求，空间里的独立『例题：高次根式差有理化』卡已撤销，方法与例题并入『∞−∞ 型』卡；立规矩：例题不单独成卡。
- v1.10.0 (2026-12-07)：新增题型卡「极限定义的函数：先按符号分类求分段式」——junhao 拍题（严选题第 18 题：$f(x)=\lim_{t\to\infty}\dfrac{x+e^{tx}}{1+e^{tx}}$ 判 $x=0$ 的间断点类型，他说自己已经会、只要求收录）：函数由含参极限定义、$e^{tx}$ 的命运由 $x$ 的符号决定，先按 $x>0$、$x=0$、$x<0$ 分类求出分段表达式，再回间断点分类老套路。新卡同步收录进「招招致题」空间并同步到平板 app 库。
- v1.9.0 (2026-12-07)：新增题型卡「连续性讨论：极限值与函数值的比较（参数未定型）」——junhao 拍题（严选题第 15 题：$\lim_{x\to\infty} f(x)=a$，$g(x)=f(1/x)$ 在 $x=0$ 处的连续性）暴露的新题型：连续性只看极限值与函数值是否相等，两者都是现成的数、带未知参数 $a$ 时只能分类讨论（$a=g(0)$ 连续、$a\ne g(0)$ 可去间断点），答案选「与 $a$ 的取值有关」；同题并入「连续性判定与求连续参数」的分式变式（第 16 题：分母在衔接点为 $0$ 时，连续 ⇒ 分子在该点也为 $0$，这是第一个方程，约去零因子后再算极限 = 函数值列第二个方程）。新卡同步收录进「招招致题」空间并同步到平板 app 库。
- v1.8.0 (2026-12-07)：新增题型卡三张——每日数学二小技巧第 8 期「洛必达法则求极限」、第 9 期「复合函数求导（链式法则）」、第 10 期「导数的几何意义——求切线方程」（2026-12-07）；均已收录进「招招致题」空间（卡 id 16、17、18，sortOrder 16、17、18），其中第 9、10 期是第二章导数与微分的第二、三张卡。
- v1.6.2 (2026-12-06)：1^∞ 型公式改用 junhao 老师的习惯写法——$\lim (1+a(x))^{b(x)} = e^{\lim a(x)b(x)}$（他先口误、打断后亲自确认此式为准）；打印册空间里 1^∞ 卡的口诀、本质、套路与三道例题已同步改成 a(x)、b(x) 写法（底数先减 1 拆小量）。
- v1.6.1 (2026-12-06)：例题升级为「例题组」——junhao 要求每张卡在原例题区里再叠加几道不同套路的例题，左右滑动切换看；故每张卡的例题区应含 2–3 道例题（原例题保留，新增例题要换套路/换角度，不能只是换数字），每道仍是完整过程 + 自检。打印时例题组全部展开打印。
- v1.6.0 (2026-12-05)：新增题型卡两张——每日数学二小技巧第 3 期「夹逼准则（数列求和放缩）」与第 4 期「连续性判定与求连续参数」（2026-12-05 补收，junhao 要求当天补齐 3 个）；均已收录进「固定套路打印册」空间（卡 id 11、12）。
- v1.5.0 (2026-12-05)：新增题型卡「无穷小的比较（阶的比较）」——每日数学二小技巧第 2 期（2026-12-05），第一章极限选择题高频；比值极限对照表 + 泰勒读阶，例题 $x-\sin x$ 与 $x^3$ 的比较（同阶、3 阶）。
- v1.4.1 (2026-12-05)：题型总结卡新增必填项「例题」——junhao 反馈没有例题的卡“有点看不懂”，故每张卡在套路步骤后必须配一道数字简单的完整例题（全过程 + 自检），打印册空间里每张卡下方同步显示例题区；缺例题的卡视为不合格。
- v1.4.0 (2026-12-04)：新增题型卡「间断点分类」——作为每日数学二小技巧收集的第一期样本（同日 junhao 要求每天收集一个固定套路型稳拿分小技巧，已设每日任务 `kaoyan-math2-daily-trick`，归 2027 考研目标，每天约 17:30–18:30 送达，内容同步沉淀进本 skill 并记防重复日志）。
- 2026-12-04 验证记录（无版本变化）：v1.3.0 的 LaTeX 排版重发同一道题后，junhao 回复“清楚了”——公式排版规则在他端渲染正常、已被接受为固定格式，后续讲解直接沿用，不必每题再问。
- v1.3.0 (2026-12-04)：新增「公式排版规则」专节——junhao 看完 v1.2.0 的试讲后直接批评“为什么你生成的这么烂”：内容对，但公式全是 x^(8/5) 这种纯文本写法，指数被渲染成挤在一起的小括号、还丢了 ^，和参考截图里正规排版的公式没法比。规则：公式一律 LaTeX、关键步骤用独立行展示公式、发前逐个公式检查符号完整（见下方专节）。
- v1.2.0 (2026-12-04)：试讲他截图里那道五次根式题时补的新分支——∞−∞ 的「高次根式差有理化」：n 次根式相减不能乘普通共轭，要用 aⁿ−bⁿ 因式分解，A−B = (Aⁿ−Bⁿ)/(Aⁿ⁻¹ + Aⁿ⁻²B + … + Bⁿ⁻¹)，分母共 n 项、每项同阶，分母阶数直接读出答案系数；并记易错点：分母项数 = 根指数 n，数错项数系数就错。
- v1.1.0 (2026-12-04)：新增「每次拍图必完善 skill」规则（见下方专节）——junhao 明确要求每次给他拍照讲题后都要同步完善这个 skill。
- v1.0.0 (2026-12-04)：初版——固定五段讲解结构、题型总结卡格式、极限套路库（7 类未定式 + 求参数 a, b 通法）。

Use this skill whenever junhao sends a maths problem (photo, screenshot or text), asks why a solution starts the way it does, asks what feature / type a problem has, or asks to summarise the method for a class of problems （总结这类题的方法）. It is written for his 2027 kaoyan Maths II study （武忠祥 高数 + 李永乐 线代， 红开 route), but the format applies to any maths problem he sends.

His verdict on this style (2026-12-04, on screenshots from another AI): “这个方法和思路、套路对我做题很有用” and “你给我的东西就像图片那样解释说明，还可以更详细一些”. So: always explain in the screenshot style below, and err on the side of MORE detail, not less. Never give only a bare calculation or a final answer.

## Fixed answer structure for a single problem

Give these sections in this order. Keep the ✅ / ⚠️ markers and bold headings of the screenshots — he recognises and likes that layout.

### 1. ✅ 题型特征 (name the type first, before any calculation)

- Write the form first: e.g. `形式：lim f(x)·g(x)`, then `x → x₀ 时：其中一项趋向 0，另一项趋向 ∞`, with the two tendencies listed separately like the screenshots do.
- Say in one line why the opening of the standard solution is written that way （为什么开头要这样写）: what the first transformation is trying to achieve (e.g. 把根式差变成可约分的形式、把乘积化成分式才能用洛必达）, not just that it is done.
- If the problem belongs to a named family, state the family template here too, e.g. `题型总述：lim_{x→∞} (ᵏ√P(x) − ax − b) = C，求参数 a, b`.

### 2. ✅ 核心属性 / 本质

- State what the type really is underneath: e.g. 未定式 = 结果不固定，可以是 0、常数、无穷，绝对不能直接当成某个值； 求 a, b 题的本质 = 求函数斜渐近线 y = ax + b 的参数.
- State the 题干特征 that let him recognise the type next time in the exam: what the problem looks like on the surface (e.g. k 次根式包裹多项式，减去一次式 ax + b，x → ∞，极限为有限常数）.

### 3. ⚠️ 极易混淆的区分 (always include one, even if he did not ask)

- Contrast the type with the nearest look-alike that is NOT the same type, in the screenshots' style: e.g. `0 × 有界函数 不是 0·∞！这是确定式，结果一定等于 0；0·∞ 要求另一项是趋向无穷大，不只是单纯无界。`
- Pick the confusion that actually costs marks for this type: 等价无穷小用在加减里、洛必达用之前没验条件、1^∞ 公式用在底数不趋向 1 的题上、根号提取时 x < 0 的符号， etc.

### 4. ✅ 固定套路 (the fixed routine, as numbered steps)

- Give the routine as an ordered decision list, not a paragraph: first step is always the same for this type, then the branch points （看到…就…）.
- Order methods by exam practicality and say which is 首选 / 推荐 and why, like the screenshots: e.g. 泰勒展开首选，有理化备选.
- Include the 前提 / 适用条件 inside the routine where they bite: e.g. 二项式泰勒展开前必须满足 m/k = 1（开方后主项才是一次 x，才有解，否则极限一定无穷）; 洛必达前先确认还是 0/0 或 ∞/∞ 且导数比的极限存在.
- Expand Taylor / 等价无穷小 to the right order and say how to know the order: 一直展开到第一项不被消掉为止；加减里要用泰勒而不能直接换等价.

### 5. ✅ 完整过程 (full worked solution)

- Show every step, each step headed by what it does （第一步，提取 x³：… 第二步，二项式泰勒展开… 代入：…), exactly like the screenshots.
- Annotate why each manipulation is legal / what it buys, in a short clause, instead of a silent chain of equal signs.
- Finish by explicitly comparing coefficients / terms when the problem asks for parameters, and state the final values plainly (e.g. a = −1, b = 0), then do a one-line self-check （代回去：一次项系数为 0、常数项为 0，所以极限为 0 ✓) when a check is cheap.

## Fixed structure when he asks “总结这类题的方法”

Answer with a 题型总结 card, in this order — this card is also the unit that later goes into the printed “固定套路” booklet, so keep it self-contained and printable:

1. **题型总述**： the template formula and what is asked.
2. **本质**： what the problem is really asking underneath.
3. **题干特征**： how to recognise it on sight.
4. **方法 1（✅ 首选，推荐）**： numbered steps, with the formula each step uses.
5. **方法 2（备选）**： when it is better than method 1, if a real second method exists.
6. **前提条件**： the condition that must hold for the method / for a solution to exist at all.
7. **例题组（必填，2026-12-05 起，2026-12-06 升级）**： 2–3 simple worked examples with full process and a self-check, placed right under the routine — the added examples must exercise different routines/angles of the same type, not just change the numbers; in the booklet space they stack in the example area and are swiped left/right. junhao said cards without an example are hard to understand, so a card without an example group is incomplete and must not be delivered or collected into the booklet space.
8. **⚠️ 易错点**： the 1–3 mistakes that cost marks on this type.
9. **一句话口诀**： one short line he can recall in the exam hall.

## Seed routine library — limits （极限）, the chapter he is on

Keep this table as the reference when classifying; extend it chapter by chapter as new types come up, in the same format, instead of inventing a new style each time.

- **0/0**: 等价无穷小 / 因式分解消零因子 / 有理化 / 泰勒展开 / 洛必达. 等价无穷小只用于乘除，加减先通分、合并或改泰勒.
- **∞/∞**: 分子分母同除以最高次项（数列极限高频）/ 洛必达.
- **0·∞**: 挪一项到分母，转化为 0/0 或 ∞/∞；挪哪一项的原则是让分式可导、简单——通常把复杂的对数/反三角留在分子，把幂函数挪下去. 与 0 × 有界函数（确定式 = 0）严格区分.
- **∞ − ∞**: 根式相减 √A − √B → 分子有理化（乘共轭，平方差）; **高次根式相减 ⁿ√A − ⁿ√B → 用 aⁿ−bⁿ 因式分解做广义有理化**：A−B = (Aⁿ−Bⁿ)/(Aⁿ⁻¹ + Aⁿ⁻²B + … + Bⁿ⁻¹)，分母恰有 n 项且每项同阶，所以分母 ~ n ×（单项主阶），系数一眼可读；易错点是把分母项数数错（项数 = 根指数 n，不是 n−1）; 两个分式相减 → 通分合并分式，转为 0/0; 都不像 → 提取主项，转为 0·∞.
- **1^∞**（考研超级高频）: 用 junhao 老师的习惯写法 `lim (1+a(x))^{b(x)} = e^{lim a(x)·b(x)}`，前提 a(x) → 0（底数 → 1）、b(x) → ∞；底数没写成 1+小量时先把底数减 1 拆出小量 a(x)，只算指数部分 a(x)·b(x) 即可，不用硬凑第二个重要极限。旧写法 lim u^v = e^{lim v(u−1)} 与之等价，但卡片与讲解一律用 a(x)、b(x) 写法（2026-12-06 junhao 亲自确认）。
- **0^0、∞^0**: 先取对数，ln y = v·ln u，化成 0·∞ 算出 L，原极限 = e^L.
- **求极限参数 a, b** (`lim (ᵏ√P(x) − ax − b) = C`): 本质是斜渐近线；固定三步——① 根号内提取最高次项到根号外 ② 对 (1 + 小量） 做二项式泰勒展开 `(1+u)^α = 1 + αu + o(u)` ③ 按 x 的系数、常数项逐项对照解 a, b；前提 m/k = 1.
- **间断点分类**（第一章连续，选择/填空稳拿分）: 题干特征——给分段函数或无定义点，问间断点类型。固定三步——① 先圈嫌疑点：无定义点 + 分段衔接点，一个不漏 ② 对每个嫌疑点分别算左极限、右极限 ③ 对照分类：左右极限都存在且相等但函数值不存在/不等 → 可去间断点（第一类）; 左右极限都存在但不相等 → 跳跃间断点（第一类）; 左右极限至少一个不存在（趋无穷或振荡）→ 第二类（无穷间断点 / 振荡间断点）。易错点：只算了单侧极限就下结论；把「函数在该点没定义」直接当成第二类（可去间断点同样没定义）；振荡型如 sin(1/x) 在 0 点是第二类而不是无穷型。**嫌疑点三来源分支（2026-12-07 补）**：两段表达式各自带无定义点时，嫌疑点有三个来源——左段自己的无定义点、右段自己的无定义点、两段衔接点，一个都不能漏：如 $f(x)=\begin{cases}\dfrac{x+1}{x^2-1}, & x\le 0,\\ \dfrac{x}{\sin \pi x}, & x>0\end{cases}$，左段分母为 $0$ 得 $x=-1$（约分后极限 $-\dfrac{1}{2}$，可去）；右段 $\sin \pi x=0$ 得 $x=n\ (n=1,2,3,\cdots)$（分子 $\to n\ne 0$、分母 $\to 0$，是"非零 / 0"型，极限直接 $\infty$，无穷间断点，不用洛必达）；衔接点 $x=0$ 两段各算一侧（左极限 $-1$、右极限 $\dfrac{1}{\pi}$，跳跃）。每个嫌疑点必须用管辖它邻域的那一段算，拿错段必错。一句话口诀：先找点、算双侧、对表分类。
- **极限定义的函数：先按符号分类求分段式**（第一章极限与连续，选择题高频，2026-12-07 新增）: 题干特征——函数由一个含参极限定义，如 $f(x)=\lim_{t\to\infty}\dfrac{x+e^{tx}}{1+e^{tx}}$，极限变量是 $t$（或 $n$）、$x$ 只是参数，式子里有 $e^{tx}$、$x^{2n}$ 这类「指数里带参数」的结构，然后问某点（多半是 $x=0$ 或 $x=\pm 1$）的间断点类型或连续性。本质：$e^{tx}$ 当 $t\to\infty$ 时的命运完全由 $x$ 的符号决定（$x>0\to+\infty$、$x=0\to 1$、$x<0\to 0$），所以这个「函数」其实是分段函数，只是穿了一件极限的外衣；不先把外衣脱掉就没法判间断点。固定套路——① 先分类：按决定指数命运的量分段（$e^{tx}$ 看 $x$ 的符号分 $x>0$、$x=0$、$x<0$ 三段；$x^{2n}$ 看 $|x|$ 与 $1$ 的大小分段）② 逐段求极限写成分段表达式：主导项 $\to\infty$ 时分子分母同除以它，$\to 0$ 时直接代入，$=1$ 的段单独代 ③ 拿到分段式后回到间断点分类老套路：圈点、算左右极限、对表分类。例题：原题得 $f(x)=\begin{cases} x, & x<0,\\ \dfrac{1}{2}, & x=0,\\ 1, & x>0 \end{cases}$，$x\to 0^-$ 极限 $0$、$x\to 0^+$ 极限 $1$，左右极限都存在但不相等 → 跳跃间断点（B）；$f(x)=\lim_{n\to\infty}\dfrac{x^{2n}-1}{x^{2n}+1}$：$|x|>1$ 时 $=1$、$|x|<1$ 时 $=-1$、$x=\pm 1$ 时 $=0$，在 $x=1$ 处左极限 $-1$、右极限 $1$ → 跳跃间断点。易错点：对着极限式直接判类型、没先求分段式；$x=0$ 段忘了单独算（$e^{0}=1$ 不是 $\infty$ 也不是 $0$）；求极限时把 $x$ 当变量（$t$、$n$ 才是变量，$x$ 全程是常数）；**伪嫌疑点（2026-12-07 补）**：分段衔接点必须逐个验完三量再下结论——$f(x)=\lim_{n\to\infty} x\cdot\dfrac{1-x^{2n+1}}{1+x^{2n}}$ 按 $|x|$ 分类得 $|x|>1$ 时 $-x^2$、$|x|<1$ 时 $x$、$x=1$ 时 $0$、$x=-1$ 时 $-1$，在 $x=-1$ 处左极限、右极限、函数值都是 $-1$，三相等、其实是**连续点**，只有 $x=1$ 处左极限 $1$、右极限 $-1$、函数值 $0$ 互不相等才是跳跃间断点；想当然把两个衔接点都判成间断点就中招。一句话口诀：先按符号定生死，求出分段再分类。
- **无穷小的比较（阶的比较）**（第一章极限，选择题高频）: 题干特征——给出两个都趋向 $0$ 的量，问「$\alpha$ 是 $\beta$ 的什么阶」或「$\alpha$ 与 $\beta$ 是什么关系」，常在 $x \to 0$ 时带 $\sin x$、$1-\cos x$、$e^x-1$、$\ln(1+x)$、$x-\sin x$。本质是看比值极限 $\lim \dfrac{\alpha}{\beta}$：比值 $\to 1$ → 等价无穷小；$\to 0$ → $\alpha$ 是 $\beta$ 的高阶无穷小；$\to \infty$ → 低阶无穷小；$\to C \ne 0, 1$ 的常数 → 同阶无穷小。固定套路——① 先验两者都是无穷小 ② 首选算比值极限（等价无穷小只换乘除因子）③ 按上表对照结论 ④ 问 $k$ 阶时算 $\lim \dfrac{\alpha}{\beta^k}$ 找使极限为非零常数的 $k$，或泰勒展开到第一个非零项直接读阶。例题：$x \to 0$ 时 $x-\sin x = \dfrac{x^3}{6}+o(x^3)$，比值 $\dfrac{x-\sin x}{x^3} \to \dfrac{1}{6}$，故 $x-\sin x$ 是 $x^3$ 的同阶无穷小（$x$ 的 3 阶无穷小）。易错点：等价无穷小用在加减里（$x-\sin x$ 换成 $x-x=0$）；比值 $\to 0$ 误说成等价（等价只认比值 $\to 1$）。一句话口诀：比值极限看阶：1 等价、0 高阶、∞ 低阶、常数同阶。
- **夹逼准则（数列求和放缩）**（第一章极限，数列极限稳拿分）: 题干特征——$n$ 项求和、每项只有分母/下标在变、通项没有现成求和公式。固定套路——① 先数项数（最后一项下标是 $n$ 就是 $n$ 项，放缩后要乘它）② 找最大项与最小项（分母越小分数越大）③ 每项统一换成最小项得下界、换成最大项得上界，写成 $n\cdot\text{最小项} \le \text{原和} \le n\cdot\text{最大项}$ ④ 两边取极限，相等才定案。前提：放缩后两边极限必须相等，不相等是放缩太粗、要换更细的放缩。例题：$\lim_{n\to\infty}\left(\frac{n}{n^2+1}+\frac{n}{n^2+2}+\cdots+\frac{n}{n^2+n}\right)$，夹在 $\frac{n^2}{n^2+n}$ 与 $\frac{n^2}{n^2+1}$ 之间，两边都 $\to 1$，故极限为 $1$。易错点：项数数错、放缩方向反了、两边极限不相等还硬下结论。一句话口诀：数清项、找最大最小、两边夹、同极限就定。
- **连续性判定与求连续参数**（第一章连续，填空/小题稳拿分）: 题干特征——分段函数衔接点处有一段含参数 $a$，问「求 $a$ 使 $f$ 在 $x_0$ 处连续」。本质：连续 ⟺ 左极限 = 右极限 = 函数值，求参数就是把这条等式当方程解 $a$。固定套路——① 锁定衔接点（其余区间都是初等函数，自动连续）② 按左右段分别算左极限、右极限 ③ 写出 $f(x_0)$（认准定义里等号归在哪一段）④ 列方程 左极限 = 右极限 = $f(x_0)$ 解 $a$ ⑤ 若左右极限本身不相等，任何 $a$ 都不连续，直接下结论。例题：$f(x)=\begin{cases}\frac{\sin x}{x}, & x<0,\\ a, & x=0,\\ \frac{\ln(1+x)}{x}, & x>0\end{cases}$，左极限 $1$、右极限 $1$、$f(0)=a$，故 $a=1$。易错点：只算一侧极限、函数值认错段、左右极限不相等还硬解参数。一句话口诀：左极限、右极限、函数值，三相等才连续。**分式变式（2026-12-07 补）**：参数藏在分式分子里、衔接点处分母 $\to 0$ 时（如 $\lim$ 式 $\dfrac{x^4+ax+b}{(x-1)(x+2)}$ 在 $x=1$ 处连续、$f(1)=2$）——连续先要求极限存在且有限，而分母 $\to 0$ 时极限有限 ⇒ **分子在该点也必须为 $0$**，这就是第一个方程（$1+a+b=0$）；再把分子按零因子分解、约去 $(x-1)$ 后算极限 $=$ 函数值，列第二个方程（$\dfrac{a+4}{3}=2$），解得 $a=2$、$b=-3$。易错点：只列一个方程硬解两个参数；忘了「分母为 0 处连续 ⇒ 分子必为 0」这个隐藏条件。
- **连续性讨论：极限值与函数值的比较（参数未定型）**（第一章连续，选择题高频，2026-12-07 新增）: 题干特征——已知某函数在无穷远处的极限 $\lim_{x\to\infty} f(x)=a$（$a$ 是未知常数），再用 $f(1/x)$ 定义新函数 $g(x)$ 并单独规定 $g(0)$ 的值，问 $x=0$ 处是连续点还是哪类间断点，选项带「必是……」和「与 $a$ 的取值有关」。本质：连续 ⟺ 极限值 $=$ 函数值，这道题里两边都是现成的数——函数值 $g(0)$ 是题目写死的，极限值经换元算出来就是 $a$，整道题就是比较这两个数。固定套路——① 换元 $t=\dfrac{1}{x}$：$x\to 0$ 时 $|t|\to\infty$，$\lim_{x\to 0} g(x)=\lim_{x\to 0} f\left(\dfrac{1}{x}\right)=\lim_{t\to\infty} f(t)=a$（注意 $x\to 0^+$ 对应 $t\to+\infty$、$x\to 0^-$ 对应 $t\to-\infty$，已知极限是双侧 $\infty$ 故左右极限都是 $a$）② 读函数值 $g(0)$ ③ 比较：$a=g(0)$ → 连续点；$a\ne g(0)$ 但极限存在 → 可去间断点（第一类）④ $a$ 未知 → 按 $a$ 分类讨论，答案选「连续性与 $a$ 的取值有关」。例题：原题 $\lim_{x\to\infty} f(x)=a$，$g(x)=\begin{cases}f(1/x), & x\ne 0,\\ 0, & x=0\end{cases}$，$\lim_{x\to 0} g(x)=a$，$g(0)=0$：$a=0$ 时极限值 $=$ 函数值 $=0$，连续；$a\ne 0$ 时极限存在但 $\ne g(0)$，可去间断点；故选 D。易错点：把 $a$（$f$ 在无穷远的极限，绕一圈变成 $g$ 在 0 处的极限）和 $g(0)$（单独定义的函数值）混为一谈；选项带「必是」时参数未定就要警惕——$a\ne 0$ 时虽是第一类（可去），但 $a=0$ 时根本不是间断点，所以「必是第一类」也错。一句话口诀：连续只看一件事：极限值等不等于函数值；带参数就分类。
- **两个重要极限（及其推广）**（第一章极限，选择/填空高频）: 题干特征——出现 $\frac{\sin \square}{\square}$、$\frac{\tan \square}{\square}$ 或 $\left(1+\frac{1}{\square}\right)^{\square}$ 的结构，$\square$ 里常带系数（如 $\sin 3x$、$1+\frac{2}{x}$），分子分母不同步。本质是把陌生的极限式子配成已知的标准结构，而不是硬算。固定套路——① 先认标准型：$\lim_{x\to 0}\frac{\sin x}{x}=1$；$\lim_{x\to\infty}\left(1+\frac{1}{x}\right)^x=e$ ② 凑型：换元令 $t=\square$，把分子分母配成同一个量；系数不同步时把系数提到外面 ③ 推广：$\lim_{x\to 0}\frac{\sin ax}{bx}=\frac{a}{b}$；$\lim_{x\to\infty}\left(1+\frac{a}{x}\right)^{bx}=e^{ab}$ ④ 拆分：$\tan x$ 先拆成 $\frac{\sin x}{\cos x}$ 再凑；$1-\cos x$ 先用半角公式化成 $\sin^2$ 再凑。例题：$\lim_{x\to 0}\frac{\sin 3x}{x}=3$（换元凑型，$t=3x$，系数 $3$ 提到外面）；$\lim_{x\to 0}\frac{\tan x}{x}=1$（拆分凑型，$\frac{\tan x}{x}=\frac{\sin x}{x}\cdot\frac{1}{\cos x}$）；$\lim_{x\to\infty}\left(1+\frac{2}{x}\right)^{3x}=e^6$（第二个重要极限推广，指数系数 $3$ × 底数系数 $2=6$；也可用 1^∞ 公式 $a(x)b(x)\to 6$ 验证）。易错点：$\frac{\sin x}{x}$ 只在 $x\to 0$ 时等于 $1$，$x\to\infty$ 时 $\sin x$ 有界、比值趋向 $0$；凑型时系数提到外面最容易丢。一句话口诀：sin□/□ 凑同变，(1+1/□)^□ 看指数。
- **零点定理判定方程根的存在性**（第一章连续，证明题稳拿分）: 题干特征——「证明方程在 $(a,b)$ 内至少有一实根」「证明方程有根」，方程本身解不出来（高次、含 $e^x$、$\ln x$、$\sin x$ 的超越方程）。本质：连续函数在端点异号，图像必穿过 $x$ 轴，方程在区间内必有根。固定套路——① 构造函数：把方程移项成 $f(x)=0$ ② 验连续：确认 $f(x)$ 在 $[a,b]$ 上连续（多项式、指数、对数、三角等初等函数在其定义域内自动连续；分段函数要单独验衔接点）③ 算端点值，看是否异号 $f(a)\cdot f(b)<0$（一眼看不出就代入整数点试值）④ 由零点定理下结论；要证多个根就分段找多对异号端点，每对保证一个根。例题：$x^3-3x+1=0$ 在 $(0,1)$ 内至少一根（$f(0)=1$，$f(1)=-1$）；$e^x=3x$ 在 $(0,1)$ 内至少一根（$f(0)=1$，$f(1)=e-3<0$）；$x^5-5x+1=0$ 至少两根（$f(0)=1$，$f(1)=-3$，$f(2)=23$，$(0,1)$、$(1,2)$ 各一根）。易错点：忘了验连续性就直接用定理；只找到一个异号区间就说「恰好一个根」——定理只保证至少一个，个数要靠单调性再证。一句话口诀：构造函数、验连续、端点异号、必有零点。
- **泰勒公式求极限（麦克劳林展开）**（第一章极限，选择/填空/大题高频）: 题干特征——$x \to 0$、$0/0$ 型，分子是 $\sin x$、$e^x$、$\ln(1+x)$、$\cos x$、$(1+x)^\alpha$ 等函数的加减组合，洛必达要做好几轮、等价无穷小不能直接换。本质：泰勒公式把超越函数在 $x=0$ 处展开成多项式 + 高阶无穷小余项，加减抵消后剩下的最低次项直接决定极限。固定套路——① 判型：确认 $x \to 0$、$0/0$ 型、分子含加减结构 ② 背熟常用展开：$e^x = 1 + x + \dfrac{x^2}{2!} + \dfrac{x^3}{3!} + o(x^3)$；$\sin x = x - \dfrac{x^3}{3!} + o(x^3)$；$\cos x = 1 - \dfrac{x^2}{2!} + \dfrac{x^4}{4!} + o(x^4)$；$\ln(1+x) = x - \dfrac{x^2}{2} + \dfrac{x^3}{3} + o(x^3)$；$(1+x)^\alpha = 1 + \alpha x + \dfrac{\alpha(\alpha-1)}{2}x^2 + o(x^2)$ ③ 定阶数：一直展开到第一项不被消掉为止——分母是 $x^n$，分子至少展开到 $x^n$ 项 ④ 代入、约掉 $x^n$、取极限读系数。备选：洛必达连用（只在泰勒记不清时用）。前提：只能用于 $x \to 0$（$x \to x_0 \ne 0$ 时先换元 $t = x - x_0$）；展开阶数必须够。例题：$\lim_{x\to 0}\dfrac{e^x-1-x}{x^2}=\dfrac{1}{2}$（展开到二阶）；$\lim_{x\to 0}\dfrac{\sin x-x}{x^3}=-\dfrac{1}{6}$（展开到三阶）；$\lim_{x\to 0}\dfrac{\ln(1+x)-x+\frac{x^2}{2}}{x^3}=\dfrac{1}{3}$（展开到三阶）。易错点：展开阶数不够误判成 $0$；等价无穷小用在加减里；$x \to \infty$ 时硬套麦克劳林。一句话口诀：加减遇 0/0，泰勒展开到不被消掉为止。
- **递推数列求极限（单调有界准则）**（第一章数列极限，大题/证明题高频）: 题干特征——给出递推关系 $x_{n+1} = f(x_n)$ 与首项 $x_1$，问数列的极限；递推式常带根号、分数。本质：递推数列的极限不能直接设——极限存在是前提，单调有界准则先保证存在，存在后才能设极限为 $A$，在递推式两边取极限解不动点方程 $A = f(A)$。固定套路——① 先猜极限：解 $A = f(A)$ 得候选值 ② 证单调：数学归纳法证 $x_{n+1} - x_n$ 的符号不变 ③ 证有界：归纳法证上界（递增时）或下界（递减时），界常取不动点 $A$ 或首项 ④ 单调有界 ⟹ 极限存在，设为 $A$ ⑤ 递推式两边取极限 $A = f(A)$，结合范围舍去不合的根。备选：压缩映射——$|x_{n+1}-A| \le k|x_n-A|$（$0<k<1$）时直接得极限是 $A$。前提：必须先证存在性再设极限 $A$；单调有界是充分条件不是必要条件。例题：$x_1=1$、$x_{n+1}=\sqrt{2+x_n}$，递增有上界 $2$，极限 $2$；$x_1=2$、$x_{n+1}=\dfrac{1}{2}\left(x_n+\dfrac{2}{x_n}\right)$，递减有下界 $\sqrt{2}$，极限 $\sqrt{2}$（牛顿法）；$x_1=1$、$x_{n+1}=\dfrac{1}{2}x_n+1$，压缩因子 $\dfrac{1}{2}$，极限 $2$。易错点：没证存在性直接设极限（数列可能发散）；不动点方程多根时不舍根；单调性只验前两项；有界方向证反。一句话口诀：先证单调有界、极限才存在，设 A 解不动点方程。
- **洛必达法则求极限**（第一章极限，选择/填空/大题通用）: 题干特征——分式极限，代入后是 $\dfrac{0}{0}$ 或 $\dfrac{\infty}{\infty}$ 型（或能化成这两种的 $0\cdot\infty$、$\infty-\infty$、$1^\infty$、$0^0$、$\infty^0$ 型），分子分母都可导，且求导后比原来简单。本质是把「比值极限」换成「导数比的极限」：$\lim \dfrac{f(x)}{g(x)} = \lim \dfrac{f'(x)}{g'(x)}$。固定套路——① 先验型：确认是 $\dfrac{0}{0}$ 或 $\dfrac{\infty}{\infty}$，不是就先化型（$0\cdot\infty$ 挪项化分式；$\infty-\infty$ 通分；$1^\infty$、$0^0$、$\infty^0$ 先取对数）② 分子分母分别求导（不是商的求导公式）③ 再判型：还是未定式可继续洛必达，是确定式直接读答案 ④ 每轮洛必达后先化简（约分、等价无穷小换乘除因子），再决定要不要继续。例题：$\lim_{x\to 0}\dfrac{e^x-1}{x}=1$（洛必达一次）；$\lim_{x\to+\infty}\dfrac{(\ln x)^2}{x}=0$（连用两次）；$\lim_{x\to\infty}\dfrac{x+\sin x}{x-\sin x}=1$（导数比 $\dfrac{1+\cos x}{1-\cos x}$ 极限不存在，洛必达失效，改同除最高次）。易错点：没验未定式就求导；把分子分母当成商求导；导数比极限不存在就断言原极限不存在（法则只是充分条件）；一轮后不化简继续硬求。一句话口诀：先验型、再求导，导数比不存在就换招。

## Seed routine library — 导数与微分 （第二章，刚起步）

- **利用导数定义求极限**（第二章导数定义，选择/填空高频）: 题干特征——极限式子是分式，分子是同一个函数在两点取值之差 $f(x_0+\Delta)-f(x_0)$（或双侧 $f(x_0+h)-f(x_0-h)$），分母是自变量的增量；题干常先给 $f'(x_0)$ 的值。本质：导数定义本身就是一个极限，$f'(x_0)=\lim_{\Delta x\to 0}\frac{f(x_0+\Delta x)-f(x_0)}{\Delta x}$，认出结构答案就是 $f'(x_0)$，不用再算。固定套路——① 认结构：分子是函数两点取值之差、分母是自变量之差 ② 配平：分子增量与分母不一致时，把分母凑成分子增量的样子，系数提到外面（如 $\frac{f(x_0+2h)-f(x_0)}{h}=2\cdot\frac{f(x_0+2h)-f(x_0)}{2h}$）③ 对照定义写答案：$\lim_{h\to 0}\frac{f(x_0+h)-f(x_0)}{h}=f'(x_0)$；双侧形式 $\lim_{h\to 0}\frac{f(x_0+h)-f(x_0-h)}{2h}=f'(x_0)$（分母是 $2h$）。例题：已知 $f'(2)=3$，$\lim_{h\to 0}\frac{f(2+h)-f(2)}{h}=3$；已知 $f'(1)=4$，$\lim_{h\to 0}\frac{f(1+2h)-f(1)}{h}=2f'(1)=8$；已知 $f'(3)=5$，$\lim_{h\to 0}\frac{f(3+h)-f(3-h)}{2h}=f'(3)=5$。易错点：增量系数没配平（分子增量 $2h$、分母 $h$ 时答案要乘 $2$）；双侧增量分母是 $2h$ 不是 $h$，写成 $h$ 答案错一半。一句话口诀：分子两点差、分母自变量差，凑成定义读导数。
- **复合函数求导（链式法则）**（第二章导数，选择/填空/大题求导第一步高频）: 题干特征——函数「一层套一层」：$\sin(2x+1)$、$e^{x^2}$、$\ln(\sin x)$、$\sqrt{1+x^2}$、$(x^2+1)^3$；或明确写成 $y = f(u)$、$u = g(x)$ 的形式；求 $y'$ 或 $f'(x_0)$。本质：复合函数的导数 = 外层导数 × 内层导数，变化率一层一层往外传。固定套路——① 数清层数，从外到内拆（$\sin(2x+1)$ 两层；$e^{\sin x^2}$ 三层）② 外层求导、内层照抄 ③ 乘上内层导数，多层一路乘到底，直到最内层是 $x$ 本身 ④ 求 $f'(x_0)$ 时先求 $y'$ 再代值。例题：$(\sin(2x+1))' = 2\cos(2x+1)$；$(e^{\sin x^2})' = 2x e^{\sin x^2}\cos x^2$（三层）；$(x^2\ln(1+x))' = 2x\ln(1+x) + \dfrac{x^2}{1+x}$（乘积 + 链式）。易错点：漏乘内层导数；层数数错；把内层当常数（如 $\ln(\sin x)$ 的导数是 $\dfrac{\cos x}{\sin x}$，不是 $\dfrac{1}{\sin x}$）。一句话口诀：外层求导内层留，再乘内层导数，一层都不能少。
- **导数的几何意义——求切线方程**（第二章导数应用，选择/填空/大题高频）: 题干特征——出现「在点 $(x_0, y_0)$ 处的切线」「过点 $(x_0, y_0)$ 的切线」「切线方程」「法线」「与直线平行/垂直的切线」；常先给 $f(x)$ 的表达式，或给 $f'(x_0)$ 的值。本质：$f'(x_0)$ 就是曲线在 $x_0$ 处切线的斜率，切线方程是点斜式套上导数算出的斜率。固定套路——① 求导算 $f'(x)$ ② 代点得斜率 $k = f'(x_0)$（只给 $x_0$ 时先算 $y_0 = f(x_0)$）③ 点斜式 $y - y_0 = k(x - x_0)$；法线斜率 $k_{\text{法}} = -\dfrac{1}{k}$（$k \ne 0$）④ 过曲线外一点的切线：设切点 $(t, f(t))$，斜率 $k = f'(t)$，切线过已知点列方程解 $t$。例题：$y = x^2$ 在 $(1,1)$ 处切线 $y = 2x - 1$；$y = e^x$ 在 $x = 0$ 处法线 $x + y - 1 = 0$；直线 $y = 2x + 1$ 与 $y = x^2 + ax + 1$ 相切得 $a = 2$（设切点横坐标 $t$，$2t + a = 2$ 且 $t^2 + at + 1 = 2t + 1$，解得 $t = 0$、$a = 2$）。易错点：「在点处」与「过点」混淆（点在曲线外时切点未知，要设切点再解）；法线斜率写成 $\dfrac{1}{k}$；忘了先算 $y_0$。一句话口诀：求导得斜率，点斜式写切线，法线取负倒数。
- **分段函数在衔接点处的可导性判定**（第二章导数定义，选择/填空/大题高频）: 题干特征——分段函数 $f(x)=\begin{cases} g(x), & x < x_0 \\ h(x), & x \ge x_0 \end{cases}$，问 $f$ 在衔接点 $x_0$ 处是否可导、求 $f'(x_0)$，或求参数使 $f$ 在 $x_0$ 处可导；参数常藏在某一段里。本质：可导 ⟹ 连续，所以先验连续；可导 ⟺ 左导数 = 右导数；衔接点处没有现成的求导公式，左右导数要回到导数定义（或段导数在该点的极限）去算。固定套路——① 验连续：$\lim_{x\to x_0^-} f(x) = \lim_{x\to x_0^+} f(x) = f(x_0)$，不连续 ⟹ 一定不可导，直接下结论 ② 算左导数：$f'_-(x_0) = \lim_{h\to 0^-}\dfrac{f(x_0+h)-f(x_0)}{h}$，左段 $g(x)$ 在 $x_0$ 附近可导且 $g'(x)$ 在 $x_0$ 处连续时可直接用 $g'(x_0)$ 代替 ③ 算右导数同理 ④ 比较：左导数 = 右导数 ⟹ 可导，$f'(x_0)$ 就是这个公共值；不相等 ⟹ 不可导（尖点） ⑤ 求参数时：连续方程 + 左导数 = 右导数，联立解参数。备选：直接用导数定义硬算左右导数——段导数在衔接点处不连续、或函数含 $\sin\dfrac{1}{x}$ 这类振荡因子时只能回到定义算。例题：$f(x)=\begin{cases} x^2, & x<1 \\ 2x-1, & x\ge 1 \end{cases}$ 在 $x=1$ 处可导，$f'(1)=2$；$f(x)=|x|$ 在 $x=0$ 处左导数 $-1$、右导数 $1$，不可导（尖点）；$f(x)=\begin{cases} ax^2, & x<1 \\ x+b, & x\ge 1 \end{cases}$ 在 $x=1$ 处可导 ⟹ $a=\dfrac{1}{2}$、$b=-\dfrac{1}{2}$（连续 $a=1+b$，左右导数 $2a=1$）。易错点：不验连续直接算左右导数；直接拿求导公式算衔接点导数（段导数在衔接点处不连续时失效，如 $x^2\sin\dfrac{1}{x}$ 在 $0$ 处 $f'(0)=0$ 只能用定义算）；只算一侧导数。一句话口诀：先验连续，再算左右导数，两边相等才可导。

## 每次拍图必完善 skill (standing rule, set by junhao 2026-12-04)

junhao's exact instruction: “我每次拍图给你，一定要你都要完善这个 skill”. This is a standing rule, not a per-problem option. Every time he photographs / screenshots a maths problem and gets an explanation, update this skill in the same turn, after answering him:

1. **先查库**： check whether the problem's type already has an entry in the seed routine library (or the chapter section it belongs to).
2. **新题型 → 新增条目**： write it in the 题型总结 card format （题型总述 → 本质 → 题干特征 → 首选方法步骤 → 备选 → 前提条件 → 易错点 → 一句话口诀）, filed under its chapter. This is a minor version bump (e.g. v1.1.0 → v1.2.0).
3. **老题型但讲出了新东西 → 补进老条目**： if the worked problem exposed a new trap, a better first step, a precondition that was missing, or a look-alike distinction not yet recorded, merge it into the existing entry instead of duplicating it. Wording-only / trap additions are a patch bump (e.g. v1.1.0 → v1.1.1); a new branch of the routine is a minor bump.
4. **老题型且毫无新增 → 也要留痕**： add one line to the update log noting the date, the type practised and “无新增，已覆盖”, without a version bump — so the log honestly shows every photographed problem was processed, and never fake a content change that did not happen.
5. **同步版本号与日志**： every content change updates `version` in skill.yaml, the Version line at the top of this file, and the 更新日志 — all three, in the same edit.
6. **回复里交代一句**： end the problem's reply with one short line saying what was added / refined and the new version (e.g. “skill 已更新到 v1.2.0：新增『…』题型卡”), or that it was already covered. Keep it to one line; the explanation itself stays the main content.
7. The accumulated 题型总结 cards are the source material for the printed “固定套路” booklet he also asked for — write every new entry so it can be lifted into the booklet unchanged.

## 公式排版规则 (added 2026-12-04, after junhao called the plain-text output “这么烂”)

The screenshots he benchmarks against typeset every formula properly. Plain-text maths is a quality failure for him even when the maths is right, so:

- **All formulas in LaTeX.** Key steps and any formula with a fraction, root, exponent or limit go on their own line as a display equation `$$...$$`; only short symbols (a single $x$, $a=-1$) may stay inline as `$...$`.
- **Never use plain-text formula notation**: no `x^(8/5)`, no `x(8/5)`, no `⁵√(...)`, no mixing Unicode superscripts (A⁴) with text exponents in the same derivation. Exponents are `^{...}`, fractions `\frac{...}{...}`, roots `\sqrt[n]{...}`, limits `\lim_{x\to\infty}`, infinity `\infty`, little-o `o(...)`.
- **One equation per display line** in 完整过程. Do not bury a long denominator or a factorisation inside a Chinese sentence — give it its own line, then explain it in prose above or below.
- **Pre-send formula check**: re-read every formula in the draft for dropped `^`, missing braces, a fraction flattened into `(a/b)`, or a root index lost. His v1.2.0 screenshot literally showed `(x^2)(4/5)` with the carets gone — that class of slip is what this check exists to catch.
- Chinese explanation stays in prose, formulas stay in LaTeX; do not interleave half a formula into a sentence and finish it in text.

## Detail and tone rules

- Write in Chinese, in the screenshots' register: short headed sections, formulas inline, bold for the load-bearing terms, ✅ for the confirmed method / feature, ⚠️ for the trap.
- More detailed than the screenshots is explicitly what he asked for: do not compress away the “why” of a step, the recognition feature, or the look-alike distinction to save space.
- Do not turn this into a study plan, a check-in, or a lecture about his progress — he has his own plan; this skill is only about how each problem / problem type is explained.
- When the problem comes from a photo of an exercise book, keep the separate confirm-source rule: name the book / section the photo shows before solving, and do not mix two books in one answer.
- End a worked problem by naming the routine in one line （本题套路：判型 0·∞ → 根式差先有理化 → 再挪项化分式）, so he can file it under the right type for the booklet.
