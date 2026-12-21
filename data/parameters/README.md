# 参数表

[model.json](model.json) 为 [model.mjs](../../simulation/model.mjs) 的自动导出快照。修改输入后运行 `node simulation/generate.mjs` 同步所有表。模型中的数值与开关均为教学假设。论文实测信息与动画美术参数分开存放，不参与求解。

- `defaults` 列出未扫描字段的取值。每个模块按 `designs` 内各轴的笛卡尔积展开，再分别应用 `scenarios` 里的三套假设。
- `actions` 依次给出目标、臀部、腹部开关及有效休息倍数。键为定向、夹臀、收腹、忍住排气的意象、控尿意象、共同收缩、放松不全。
- `breath` 的 natural、inhale、exhale、hold 对应自然、吸气、呼气、屏气。此处 hold 表示呼吸情景，独立数值列 hold 表示收缩时长。
- `postures` 的 standing、seated、supine、side、squat 分别为站立、正坐、仰卧、侧卧、半蹲。unsupported 与 thighAngle 是支撑力矩项的系数与示意角。
- `scenarios` 控制几何耦合方向、响应曲率、压力项与负荷和恢复时间常数。`constants` 固定半宽变化系数、躯干耦合系数、压力项权重与标记传递系数。含义及方程见[计算方法](../../simulation/README.md)。
