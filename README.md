# 今天你提肛了吗？ · Project Kegel

人类已经登上了月球，却依然不知道自己有没有正确提肛。

[开始计时](https://sirintrasaelim78-gif.github.io/project-kegel/)　·　[三维实验室](https://sirintrasaelim78-gif.github.io/project-kegel/#lab)　·　[读论文](https://sirintrasaelim78-gif.github.io/project-kegel/paper/)　·　[看 45 秒短片](https://sirintrasaelim78-gif.github.io/project-kegel/video/)　·　[English abstract](paper/paper-en.md)

[![短片封面。透明骨盆示意图标出膀胱和盆底肌](video/cover.jpg)](https://sirintrasaelim78-gif.github.io/project-kegel/video/)

Project Kegel 用 Codex 做了四组计算实验，另用文献讨论男性盆底功能。我们想知道，当一个人说自己做了 100 次提肛，能不能仅凭计时记录，确认是哪一块肌肉在打卡？

**计时器无法验证动作。** 网站无需登录，不使用摄像头、麦克风或肌电传感器。这里没有新招募的受试者、个人测量或医疗建议。论文未经同行评审。

## 先看三个结果

- **人体研究。** 在[一项超声研究](https://www.mdpi.com/1660-4601/19/19/12031)中，35 名男性物理治疗专业学生听了六种口令。只有 12 人最喜欢的口令也让自己的膀胱底向上移动最多。其余人仍可能完成了收缩。另有[肌电与影像研究](https://pubmed.ncbi.nlm.nih.gov/22692630/)观察到提肛肌和臀大肌可同时活动。
- **几何假设。** 站立时把双腿开角从 0° 改为 90°，模型中的初始抬升量可能不变、减少或增加。方向取决于写进方程的耦合规则，不能给人体选出一个最佳角度。
- **计时假设。** 同样收缩 50 秒、放松 50 秒，取哪一刻的读数会改变疲劳排名。下表来自基准模型，强度输入 50，数值无量纲。仅供计算比较，不供照做。

|收缩 / 放松 × 次数|末次收缩刚结束|末次放松后，第 100 秒|
|---|---:|---:|
|1 秒 / 1 秒 × 50|0.139|0.132|
|5 秒 / 5 秒 × 10|0.153|0.119|
|10 秒 / 10 秒 × 5|0.171|0.104|

## 数据怎么读

|资料|内容|入口|
|---|---|---|
|文献实测|8 篇人体研究中摘录的 33 条组级资料，保留原研究口径与分母|[文献 CSV](data/literature/studies.csv) · [15 项来源和限制](references/README.md)|
|计算模拟|4,844 个模块内设计点 × 3 套假设。合计 14,532 行，按全部输入去重得 14,520 种情景。另有 164,808 个衍生轨迹点|[数据字典](data/simulated/README.md) · [参数](data/parameters/model.json) · [方程](simulation/README.md)|
|示意动画|程序构建的人体曲面、关节、器官和动作。颜色、移动幅度均无生理标定|[动画参数](visualization/README.md) · [可读源码](visualization/anatomy-src.js)|

[一次下载实验数据和复现代码（ZIP）](https://github.com/sirintrasaelim78-gif/project-kegel/releases/download/v1.0.0/kegel-data-v1.0.0.zip)。也可分别下载 [动作与呼吸](data/simulated/actions.csv)、[姿势](data/simulated/posture.csv)、[强度](data/simulated/effort.csv)、[疲劳](data/simulated/fatigue.csv) 和 [逐阶段轨迹](data/simulated/trace.csv)。第五组为文献综述，未计算性功能改善率。轨迹和主表不能合并计作独立样本。

## 如何使用网站

默认体验每次轻收 3 秒、放松 6 秒，共 5 次。还可切换基础、慢速、仅放松或自定义计时。支持可选声音、设备支持时的振动提醒、暂停和重置。切到后台会暂停。可通过手机浏览器菜单添加到主屏幕。首次联网缓存成功后，本地可以打开计时、实验室和网页版论文，视频、PDF 和原始数据请另行下载。

仅完成的计时组会写入当前浏览器的 localStorage。记录页提供本月日历、历史、统计、PNG 证书和清除记录。证书包含训练日期和模式，分享前请自行确认。没有分析脚本或记录上传接口。浏览器存储与同源网页共享，建议在个人设备上使用。清理站点数据可能导致历史丢失。浏览网站本身仍会向静态托管服务发出普通资源请求。

**练习须知**　预设只用于体验计时。自然呼吸，每次充分放松，不要反复中断排尿来练习。留置导尿管期间请勿练习。若疼痛、持续紧绷或排尿困难，请停止并咨询医疗专业人员。详见 [NIDDK](https://www.niddk.nih.gov/health-information/urologic-diseases/kegel-exercises) 和 [MSK](https://www.mskcc.org/cancer-care/patient-education/pelvic-floor-muscle-kegel-exercises-males) 的指导。

## 复现实验

在仓库根目录使用 Node.js 22。生成器不需要额外依赖。校验命令只读，生成命令会更新同名 CSV 和清单。

```sh
npm test
node simulation/generate.mjs
node simulation/generate.mjs --check
```

七项测试检查几何投影、假设切换、边界、表格完整性、百秒对照和全部 2,268 组疲劳递推的解析结果。校验还会比较预生成文件和 [SHA-256 清单](data/simulated/manifest.json)。这些检查只验证程序实现。

## 本地预览和重建

静态站可直接从仓库根目录提供 HTTP 服务，例如 `python3 -m http.server 8000 --bind 127.0.0.1`。不要直接双击 HTML，本地文件协议会限制模块加载。

开发脚本使用锁定的 npm 依赖和本机 Google Chrome，三维效果需要 WebGL 2。重建中文 PDF 和视频需要可用的中文字体。视频还使用 Python 3、NumPy 和支持 H.264 的 FFmpeg。基准环境使用 Node 22、Python 3.12 和 NumPy 2.5.5。不同平台排字、渲染与编码可能有差异。

```sh
npm ci
npm run atlas
npm run test:ui
npm run paper
python3 -m venv .venv
.venv/bin/python -m pip install numpy==2.5.5
.venv/bin/python video/soundtrack.py
npm run film
```

运行 `npm start` 后在浏览器打开 http://127.0.0.1:8731/ 。Chrome 回归测试使用独立浏览器上下文和模拟时钟，无需输入个人资料。

## 论文和传播材料

- [中文短论文](paper/paper-zh.md) · [六页 PDF](paper/paper.pdf) · [英文摘要](paper/paper-en.md)
- [1080p 视频](video/project-kegel.mp4) · [封面](video/cover.jpg) · [英文字幕](video/en.vtt) · [原创配乐生成器](video/soundtrack.py)
- [适用于 X 的中英文短帖及串帖](social-media/posts.md)
- 视觉叙事参考了三条公开实验帖的形式，分别关于[小便池选位](https://x.com/0xDeliriumm/status/2134608461002326078)、[洗碗机喷淋](https://x.com/ivanainai/status/2134764723430113469)和[微波炉加热](https://x.com/MarioNawfal/status/2134652540902064337)。本项目未使用原帖素材或把帖中数据当作科学依据。

项目原创代码、模拟表与配套文档使用 [MIT 许可](LICENSE)。第三方库遵循各自许可证。文献链接指向原出版物，摘录表不含个人级数据，原著权利归各自权利人。
