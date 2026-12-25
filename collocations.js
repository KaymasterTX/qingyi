/* Original, curated examples of common English collocations. */
(() => {
  "use strict";
  const data = `
research|carry out research|开展研究|research findings|研究结果|further research|进一步研究
learn|learn from experience|从经验中学习|learn a lesson|吸取教训|learn by doing|在实践中学习
learning|deep learning|深度学习|machine learning|机器学习|learning rate|学习率
deep|deep learning|深度学习|a deep understanding|深入的理解|deep neural network|深度神经网络
machine|machine learning|机器学习|machine translation|机器翻译|a virtual machine|虚拟机
mathematical|mathematical model|数学模型|mathematical analysis|数学分析|mathematical proof|数学证明
mathematics|applied mathematics|应用数学|pure mathematics|纯数学|a branch of mathematics|数学的一个分支
aspect|a key aspect|一个关键方面|in all aspects|在各个方面|a practical aspect|实际的一个方面
algorithm|regression algorithm|回归算法|an efficient algorithm|高效算法|a search algorithm|搜索算法
classification|image classification|图像分类|binary classification|二分类|a classification task|分类任务
regression|linear regression|线性回归|regression analysis|回归分析|a regression model|回归模型
development|the development of technology|技术的发展|sustainable development|可持续发展|research and development|研究与开发
develop|develop a theory|发展一种理论|develop a skill|培养一项技能|develop a method|开发一种方法
theoretical|theoretical foundation|理论基础|theoretical framework|理论框架|theoretical analysis|理论分析
foundation|lay the foundation|奠定基础|a solid foundation|坚实的基础|theoretical foundations|理论基础
theory|in theory|在理论上|a scientific theory|一种科学理论|the theory of probability|概率论
guarantee|guarantee success|保证成功|a performance guarantee|性能保证|provide a guarantee|提供保证
success|achieve success|取得成功|the key to success|成功的关键|a great success|巨大的成功
active|an active role|积极的作用|an active area of research|活跃的研究领域|active learning|主动学习
exciting|an exciting opportunity|令人兴奋的机会|an exciting development|令人振奋的新进展|an exciting discovery|令人兴奋的发现
applied|applied mathematics|应用数学|applied science|应用科学|applied research|应用研究
understanding|a deep understanding|深入的理解|a basic understanding|基本的理解|mutual understanding|相互理解
method|a research method|研究方法|a numerical method|数值方法|a method of analysis|分析方法
view|a point of view|观点|in view of|鉴于|take the view that|认为
expert|an expert in the field|该领域的专家|expert advice|专家意见|a leading expert|知名专家
field|a field of study|研究领域|in the field of|在……领域|field research|实地研究
serve|serve as a reference|作为参考|serve a purpose|起作用|serve as a basis|作为基础
starting|a starting point|起点|a starting position|起始位置|the starting point for research|研究的出发点
point|a starting point|起点|a point of view|观点|make a point|提出一个观点
reference|a reference book|参考书|for future reference|供日后参考|a frame of reference|参照系
future|in the near future|在不久的将来|future research|未来的研究|future prospects|未来前景
data|data analysis|数据分析|collect data|收集数据|training data|训练数据
analysis|data analysis|数据分析|a detailed analysis|详细分析|numerical analysis|数值分析
model|a mathematical model|数学模型|a language model|语言模型|model training|模型训练
network|neural network|神经网络|network architecture|网络架构|a computer network|计算机网络
neural|neural network|神经网络|a neural pathway|神经通路|neural activity|神经活动
training|training data|训练数据|a training set|训练集|training process|训练过程
function|a loss function|损失函数|an objective function|目标函数|a continuous function|连续函数
loss|a loss function|损失函数|minimize the loss|最小化损失|a loss of accuracy|精度损失
gradient|gradient descent|梯度下降|a gradient vector|梯度向量|vanishing gradients|梯度消失
descent|gradient descent|梯度下降|steepest descent|最速下降|a descent direction|下降方向
optimization|an optimization problem|优化问题|convex optimization|凸优化|an optimization algorithm|优化算法
parameter|a model parameter|模型参数|parameter estimation|参数估计|adjust the parameters|调整参数
dimension|the dimension of a space|空间的维数|a spatial dimension|空间维度|a dimension of the problem|问题的一个方面
space|a vector space|向量空间|a feature space|特征空间|a search space|搜索空间
vector|a vector space|向量空间|a feature vector|特征向量|a unit vector|单位向量
matrix|a matrix product|矩阵乘积|an identity matrix|单位矩阵|matrix multiplication|矩阵乘法
probability|probability distribution|概率分布|conditional probability|条件概率|probability theory|概率论
distribution|a probability distribution|概率分布|normal distribution|正态分布|data distribution|数据分布
sample|a random sample|随机样本|sample size|样本量|a training sample|训练样本
random|a random variable|随机变量|a random sample|随机样本|random initialization|随机初始化
variable|a random variable|随机变量|an independent variable|自变量|a dependent variable|因变量
feature|feature extraction|特征提取|a feature vector|特征向量|a key feature|主要特征
error|an error bound|误差界|measurement error|测量误差|an error message|错误信息
bound|an upper bound|上界|a lower bound|下界|an error bound|误差界
result|as a result|因此|experimental results|实验结果|a significant result|显著的结果
problem|solve a problem|解决问题|an optimization problem|优化问题|a practical problem|实际问题
solution|an exact solution|精确解|an approximate solution|近似解|a practical solution|切实可行的解决方案
approach|a new approach|新方法|a systematic approach|系统的方法|an approach to learning|学习方法
process|a learning process|学习过程|a decision-making process|决策过程|a stochastic process|随机过程
performance|model performance|模型性能|improve performance|提高性能|performance evaluation|性能评估
accuracy|prediction accuracy|预测准确率|high accuracy|高准确率|improve accuracy|提高准确率
significant|a significant difference|显著差异|a significant improvement|显著改进|statistically significant|在统计上显著的
efficient|an efficient algorithm|高效算法|energy efficient|节能的|computationally efficient|计算效率高的
effective|an effective method|有效的方法|effective communication|有效的沟通|cost effective|具有成本效益的
general|in general|一般来说|a general principle|一般原理|general knowledge|常识
specific|a specific example|一个具体例子|a specific task|特定任务|be specific about|具体说明
particular|in particular|尤其|a particular case|一个特定情况|pay particular attention to|特别关注
important|an important role|重要作用|an important factor|重要因素|an important contribution|重要贡献
potential|potential applications|潜在应用|a potential risk|潜在风险|reach full potential|充分发挥潜力
complex|a complex system|复杂系统|complex analysis|复分析|a complex number|复数
simple|a simple example|简单的例子|a simple solution|简单的解决办法|keep it simple|使其保持简单
fundamental|a fundamental principle|基本原理|a fundamental problem|根本问题|a fundamental change|根本性变化
basic|basic knowledge|基础知识|a basic concept|基本概念|basic research|基础研究
principle|in principle|原则上|a basic principle|基本原则|the principle of least squares|最小二乘原理
concept|a key concept|关键概念|a basic concept|基本概念|a mathematical concept|数学概念
structure|data structure|数据结构|a mathematical structure|数学结构|network structure|网络结构
system|a complex system|复杂系统|an operating system|操作系统|a system of equations|方程组
equation|a differential equation|微分方程|a linear equation|线性方程|solve an equation|解方程
linear|linear algebra|线性代数|linear regression|线性回归|a linear combination|线性组合
nonlinear|a nonlinear function|非线性函数|a nonlinear system|非线性系统|nonlinear optimization|非线性优化
continuous|a continuous function|连续函数|continuous improvement|持续改进|a continuous random variable|连续随机变量
discrete|a discrete variable|离散变量|discrete mathematics|离散数学|a discrete distribution|离散分布
finite|a finite set|有限集|a finite number of|有限数量的|the finite element method|有限元法
infinite|an infinite series|无穷级数|an infinite set|无限集|an infinite-dimensional space|无穷维空间
convergence|the rate of convergence|收敛速度|uniform convergence|一致收敛|convergence analysis|收敛性分析
rate|learning rate|学习率|growth rate|增长率|the rate of convergence|收敛速度
change|a significant change|显著变化|a rate of change|变化率|climate change|气候变化
increase|a significant increase|显著增加|increase in value|价值增加|increase efficiency|提高效率
reduce|reduce the risk|降低风险|reduce costs|降低成本|reduce the error|减小误差
improve|improve performance|提高性能|improve accuracy|提高准确率|improve understanding|增进理解
provide|provide evidence|提供证据|provide an example|举例|provide a solution|提供解决方案
consider|consider the following example|考虑以下例子|consider the possibility|考虑这种可能性|carefully consider|仔细考虑
assume|assume that|假设|assume responsibility|承担责任|it is reasonable to assume|有理由认为
assumption|a basic assumption|基本假设|make an assumption|作出假设|under the assumption that|在……的假设下
define|define a function|定义函数|clearly define|清楚地界定|define the scope|界定范围
definition|by definition|根据定义|a formal definition|形式化定义|a precise definition|精确定义
derive|derive an equation|推导方程|derive from|源于|derive a formula|推导公式
prove|prove a theorem|证明定理|prove that|证明|prove to be useful|证明是有用的
proof|a mathematical proof|数学证明|proof by contradiction|反证法|a rigorous proof|严格的证明
theorem|the central limit theorem|中心极限定理|the fundamental theorem|基本定理|prove a theorem|证明定理
evidence|empirical evidence|实证证据|provide evidence|提供证据|strong evidence|有力的证据
experiment|conduct an experiment|开展实验|a controlled experiment|对照实验|experimental results|实验结果
application|a practical application|实际应用|a wide range of applications|广泛的应用|an application form|申请表
knowledge|prior knowledge|先验知识|basic knowledge|基础知识|knowledge representation|知识表示
information|information theory|信息论|additional information|补充信息|a source of information|信息来源
intelligence|artificial intelligence|人工智能|human intelligence|人类智能|emotional intelligence|情商
artificial|artificial intelligence|人工智能|an artificial neural network|人工神经网络|artificial light|人造光
natural|natural language|自然语言|natural resources|自然资源|a natural number|自然数
language|natural language processing|自然语言处理|a language model|语言模型|language learning|语言学习
attention|pay attention to|注意|an attention mechanism|注意力机制|draw attention to|引起对……的关注
reason|for this reason|因此|the main reason|主要原因|reason about a problem|对一个问题进行推理
relationship|a causal relationship|因果关系|a close relationship|密切关系|the relationship between|……之间的关系
effect|have an effect on|对……有影响|a side effect|副作用|take effect|生效
factor|a key factor|关键因素|a risk factor|风险因素|a determining factor|决定性因素
role|play a role in|在……中发挥作用|a key role|关键作用|the role of technology|技术的作用
range|a wide range of|广泛的|within the range|在范围内|the range of a function|函数的值域
set|a training set|训练集|a finite set|有限集|set a goal|设定目标
make|make a decision|作出决定|make progress|取得进展|make a difference|产生影响
take|take into account|考虑到|take advantage of|利用|take part in|参加
carry|carry out research|开展研究|carry out an experiment|进行实验|carry on with|继续
lead|lead to|导致|take the lead|带头|lead by example|以身作则
depend|depend on|依赖于|depend on the context|取决于上下文|depend heavily on|严重依赖
focus|focus on|专注于|the main focus|主要关注点|come into focus|变得清晰
look|look up a word|查单词|look into a problem|调查问题|look forward to|期待
work|work out a solution|想出解决办法|work on a problem|研究一个问题|work together|合作
get|get into the field|进入这个领域|get access to|获得访问权限|get the idea|理解这个想法
turn|in turn|进而；依次|turn out to be|结果是|turn to|转向；求助于
account|take into account|考虑到|account for|解释；占……比例|on account of|因为
interest|of particular interest|特别值得关注|in the interest of|为了|a research interest|研究兴趣
form|in the form of|以……的形式|a closed-form solution|闭式解|form a basis|构成基础
case|in this case|在这种情况下|a special case|特例|in any case|无论如何
order|in order to|为了|a higher-order derivative|高阶导数|in ascending order|按升序
term|in terms of|就……而言|a technical term|技术术语|in the long term|从长远来看
value|an eigenvalue|特征值|an expected value|期望值|a numerical value|数值
mean|the arithmetic mean|算术平均数|mean squared error|均方误差|by means of|通过
standard|standard deviation|标准差|a standard method|标准方法|a standard basis|标准基
current|current research|当前研究|the current state|当前状态|electric current|电流
recent|in recent years|近年来|recent developments|最新进展|a recent study|最近的一项研究
graduate|a graduate student|研究生|graduate from university|大学毕业|graduate studies|研究生阶段的学习
invaluable|an invaluable resource|极有价值的资源|invaluable experience|宝贵的经验|an invaluable contribution|极其宝贵的贡献
constitute|constitute a basis|构成基础|constitute a threat|构成威胁|constitute evidence|构成证据
present|present a theory|提出一种理论|at present|目前|the present study|本研究
revolution|the industrial revolution|工业革命|a technological revolution|技术革命|bring about a revolution|引发一场革命
limit|a limiting case|极限情况|an upper limit|上限|the central limit theorem|中心极限定理
estimate|parameter estimation|参数估计|estimate the error|估计误差|a rough estimate|粗略估计
measure|measure performance|衡量性能|a probability measure|概率测度|a measure of accuracy|准确度的衡量指标
represent|represent a function|表示函数|represent a significant change|代表着显著变化|represent data|表示数据
representation|a vector representation|向量表示|knowledge representation|知识表示|a graphical representation|图形表示
transform|a linear transform|线性变换|the Fourier transform|傅里叶变换|transform data|变换数据
support|support vector machine|支持向量机|provide support|提供支持|empirical support|实证支持
decision|a decision boundary|决策边界|make a decision|作出决定|a decision tree|决策树
recognition|pattern recognition|模式识别|image recognition|图像识别|speech recognition|语音识别
pattern|pattern recognition|模式识别|a recurring pattern|反复出现的模式|a pattern of behavior|行为模式
prediction|make a prediction|作出预测|prediction accuracy|预测准确率|a prediction model|预测模型
input|input data|输入数据|an input variable|输入变量|user input|用户输入
output|model output|模型输出|an output layer|输出层|output data|输出数据
layer|a hidden layer|隐藏层|an input layer|输入层|an output layer|输出层
weight|a weight matrix|权重矩阵|weighted average|加权平均|assign a weight|分配权重
bias|bias and variance|偏差与方差|selection bias|选择偏差|an inductive bias|归纳偏置
variance|bias and variance|偏差与方差|sample variance|样本方差|analysis of variance|方差分析
regularization|a regularization term|正则化项|L2 regularization|L2 正则化|regularization strength|正则化强度
generalization|generalization error|泛化误差|generalization ability|泛化能力|a generalization bound|泛化界
inference|statistical inference|统计推断|causal inference|因果推断|inference time|推理耗时
evaluation|model evaluation|模型评估|performance evaluation|性能评估|an evaluation metric|评估指标
metric|an evaluation metric|评估指标|a distance metric|距离度量|a metric space|度量空间
objective|an objective function|目标函数|a learning objective|学习目标|an objective assessment|客观评价
minimum|a local minimum|局部极小值|a global minimum|全局最小值|the minimum value|最小值
maximum|a local maximum|局部极大值|maximum likelihood|最大似然|the maximum value|最大值
convex|a convex function|凸函数|a convex set|凸集|convex optimization|凸优化
smooth|a smooth function|光滑函数|a smooth transition|平稳过渡|a smooth surface|光滑曲面
robust|a robust method|稳健的方法|robust optimization|鲁棒优化|robust performance|稳健的性能
stable|a stable solution|稳定解|a stable system|稳定系统|numerically stable|数值稳定的
reliable|a reliable source|可靠的来源|reliable results|可靠的结果|a reliable method|可靠的方法
`.trim();
  const entries = new Map(data.split("\n").map(line => {
    const [word, ...pairs] = line.split("|");
    const phrases = [];
    for (let i = 0; i < pairs.length; i += 2) phrases.push({ text: pairs[i], translation: pairs[i + 1] });
    return [word, phrases];
  }));
  const irregular = { learned: "learn", learnt: "learn", learning: "learning", made: "make", took: "take", taken: "take", led: "lead", got: "get", gotten: "get", began: "begin", dimensions: "dimension", matrices: "matrix", analyses: "analysis", theories: "theory", hypotheses: "hypothesis", studies: "study" };
  function get(text, targetLang = "zh-CN") {
    if (targetLang !== "zh-CN") return [];
    const word = String(text).trim().toLowerCase();
    const candidates = [word, irregular[word]];
    if (word.endsWith("ies")) candidates.push(word.slice(0, -3) + "y");
    if (word.endsWith("es")) candidates.push(word.slice(0, -2));
    if (word.endsWith("s")) candidates.push(word.slice(0, -1));
    if (word.endsWith("ed")) candidates.push(word.slice(0, -2), word.slice(0, -1));
    if (word.endsWith("ing")) candidates.push(word.slice(0, -3), word.slice(0, -3) + "e");
    for (const candidate of candidates) if (entries.has(candidate)) return entries.get(candidate).map(item => ({ ...item }));
    return [];
  }
  globalThis.QTCollocations = Object.freeze({ get, size: entries.size });
  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.QTCollocations;
})();
