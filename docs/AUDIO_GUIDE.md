# 音频资源管理指南

> **版本**: 1.0  
> **创建日期**: 2026-03-08  
> **适用范围**: 动态漫小说项目 / AI 视频生成项目  
> **关联文档**: [爆款 AI 动态漫小说创作规范.md](../../爆款 AI 动态漫小说创作规范.md) | [动态漫音频方案建议书.md](../../动态漫音频方案建议书.md)

---

## 📁 资源目录结构

### 本地素材库 (~/sfx_assets 和 ~/bgm_assets)

```
~/sfx_assets/          # 音效素材库 (110 个音效)
├── 01_action/         # 动作音效 (拳脚/刀剑/爆炸/撞击) - 20 个
├── 02_ambience/       # 环境音效 (风雨/城市/室内背景) - 10 个
├── 03_emotion/        # 情绪音效 (心跳/紧张/惊讶) - 10 个
├── 04_transition/     # 转场音效 (唰声/闪光/切换) - 10 个
├── 05_special/        # 特殊音效 (魔法/异能/科幻) - 10 个
├── 06_scifi/          # 科幻机械 (激光/全息/警报) - 10 个
├── 07_fantasy/        # 奇幻魔法 (施法/水晶/龙吼) - 10 个
├── 08_horror/         # 恐怖惊悚 (吱呀声/低语/惊吓) - 10 个
├── 09_comedy/         # 喜剧搞笑 (卡通/滑倒/笑声) - 10 个
└── 10_foley/          # 拟音细节 (脚步/翻纸/倒水) - 10 个

~/bgm_assets/          # 背景音乐库 (53 首 BGM)
├── 01_daily/          # 日常轻松 (学校/公司/对话) - 5 首
├── 02_battle/         # 紧张战斗 (打斗/追逐/对决) - 8 首
├── 03_sad/            # 悲伤抒情 (回忆/离别/感动) - 5 首
├── 04_suspense/       # 悬疑氛围 (恐怖/mystery/紧张) - 5 首
├── 05_epic/           # 史诗宏大 (BOSS 战/觉醒/高潮) - 5 首
├── 06_romantic/       # 浪漫爱情 (告白/约会/婚礼) - 5 首
├── 07_motivational/   # 励志向上 (奋斗/胜利/成长) - 5 首
├── 08_dark/           # 黑暗压抑 (绝望/悲剧/低谷) - 5 首
├── 09_traditional/    # 传统古风 (中国风/和风/武侠) - 5 首
└── 10_electronic/     # 电子科幻 (赛博朋克/未来科技) - 5 首
```

### 项目内音频资源 (assets/audio)

```
ai-video/assets/audio/
├── templates/         # 音频模板 (5 套标准配置)
├── presets/           # 预配置 (BGM+SFX 组合预设)
└── exports/           # 导出成品 (按项目分类)
```

---

## 🎯 音频使用流程

### 步骤 1: 确定题材和场景

| 题材类型 | 推荐 BGM 分类 | 推荐 SFX 分类 |
|---------|-------------|-------------|
| **复仇逆袭** | 02_battle + 04_suspense + 05_epic | 01_action + 04_transition |
| **霸总甜宠** | 01_daily + 06_romantic + 03_sad | 03_emotion + 10_foley |
| **玄幻修仙** | 05_epic + 07_fantasy + 02_battle | 05_special + 07_fantasy + 01_action |
| **都市职场** | 01_daily + 07_motivational | 10_foley + 03_emotion |
| **悬疑推理** | 04_suspense + 08_dark + 03_sad | 08_horror + 04_transition |
| **科幻未来** | 10_electronic + 05_epic | 06_scifi + 01_action |

### 步骤 2: 选择音频模板

**5 套标准模板** (详见 [动态漫音频方案建议书.md](../../动态漫音频方案建议书.md#73-可复用的音频模板)):

| 模板名 | 适用场景 | BGM 音量 | SFX 组合 |
|-------|---------|---------|---------|
| **Template-开篇** | 所有章节开头 | -16dB | boom + whoosh |
| **Template-对话** | 日常对话场景 | -20dB | 环境音 + 轻微 foley |
| **Template-战斗** | 打斗/对决场景 | -16dB | 动作音效×N |
| **Template-情感** | 悲伤/回忆场景 | -18dB | 心跳 (可选) |
| **Template-结尾** | 章节钩子/悬念 | -18dB 渐弱 | blackscreen boom |

### 步骤 3: 应用音频配置

**开篇 3 秒高潮标准配置**:
```
[0.0s]  blackscreen_01.mp3 (低 boom 音，-10dB)
[0.3s]  环境音进入 (雨声/城市，-20dB)
[0.5s]  BGM 前奏进入 (紧张/史诗，-16dB)
[1.0s]  关键台词/旁白 (-6dB)
[2.5s]  whoosh_01.mp3 (场景切换，-12dB)
```

**对话场景标准配置**:
```
BGM: 01_daily 类，-20dB (比常规更低)
环境音：室内安静背景/城市远景，-25dB
动作音效：轻微 (翻纸/脚步)，-20dB，偶尔使用
```

**战斗场景标准配置**:
```
BGM: 02_battle 类，-16dB (可稍高)
动作音效：每 2-3 秒一个打击音，-12dB
环境音：风声/爆炸余波，-22dB
情绪音效：心跳/喘息，-18dB，关键时刻使用
```

### 步骤 4: 音频处理

**标准处理链** (使用 Audacity/剪映/Audition):
```
1. 降噪 (Noise Reduction) → 阈值 -40dB
2. 均衡 (EQ) → 人声提升 2-5kHz(+3dB)，BGM 削减 1-3kHz(-3dB)
3. 压缩 (Compression) → 人声 3:1 阈值 -20dB，BGM 2:1 阈值 -25dB
4. 限制 (Limiter) → 天花板 -1dB True Peak
5. 响度标准化 → 目标 -14 LUFS
```

### 步骤 5: 输出和发布

**输出格式**:
- 格式：MP3 44.1kHz 192kbps (或 AAC)
- 响度：-14 LUFS (主流平台标准)
- 峰值：不超过 -1dB True Peak

**发布前检查清单**:
- [ ] 音频峰值不超过 -1dB
- [ ] 人声清晰可懂 (无 BGM 掩盖)
- [ ] 所有素材来源已记录
- [ ] 需署名的已在简介中标注
- [ ] 输出格式符合平台要求
- [ ] 已试听全片 (无音频问题)

---

## 📋 素材索引表

### 音效索引 (SFX)

| 分类 | 文件名示例 | 数量 | 来源 | 授权 |
|------|-----------|------|------|------|
| 01_action | SFX_punch_pixabay_01.mp3 | 20 | Pixabay/Mixkit | CC0 |
| 02_ambience | SFX_rain_mixkit_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 03_emotion | SFX_heartbeat_pixabay_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 04_transition | SFX_whoosh_mixkit_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 05_special | SFX_magic_pixabay_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 06_scifi | SFX_laser_pixabay_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 07_fantasy | SFX_spell_pixabay_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 08_horror | SFX_scream_pixabay_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 09_comedy | SFX_boing_mixkit_01.mp3 | 10 | Pixabay/Mixkit | CC0 |
| 10_foley | SFX_footsteps_mixkit_01.mp3 | 10 | Pixabay/Mixkit | CC0 |

### BGM 索引

| 分类 | 文件名示例 | 数量 | 来源 | 授权 |
|------|-----------|------|------|------|
| 01_daily | BGM_daily_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |
| 02_battle | BGM_battle_maou_01.mp3 | 8 | Pixabay/Mixkit/魔王魂 | CC0/需署名 |
| 03_sad | BGM_sad_musmus_01.mp3 | 5 | Pixabay/Mixkit/MusMus | CC0/需署名 |
| 04_suspense | BGM_suspense_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |
| 05_epic | BGM_epic_maou_01.mp3 | 5 | Pixabay/Mixkit/魔王魂 | CC0/需署名 |
| 06_romantic | BGM_romantic_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |
| 07_motivational | BGM_motivational_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |
| 08_dark | BGM_dark_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |
| 09_traditional | BGM_chinese_pixabay_01.mp3 | 5 | Pixabay/Mixkit/MusMus | CC0/需署名 |
| 10_electronic | BGM_cyberpunk_pixabay_01.mp3 | 5 | Pixabay/Mixkit | CC0 |

---

## 🔧 工具和软件

### 推荐音频编辑软件

| 软件 | 平台 | 价格 | 适用场景 |
|------|------|------|---------|
| **剪映** | Win/Mac/手机 | 免费 | 入门快速编辑 |
| **Audacity** | Win/Mac/Linux | 免费开源 | 中级处理 |
| **DaVinci Resolve** | Win/Mac/Linux | 免费/付费 | 专业视频音频一体 |
| **Adobe Audition** | Win/Mac | ¥208/月 | 专业标准 |

### 批量处理脚本

**ffmpeg 批量转换**:
```bash
# 批量转为 MP3 192kbps
for f in *.wav; do
  ffmpeg -i "$f" -b:a 192k "${f%.wav}.mp3"
done

# 批量响度标准化到 -14 LUFS
for f in *.mp3; do
  ffmpeg -i "$f" -af loudnorm=I=-14:TP=-1:LRA=11 "${f%.mp3}_normalized.mp3"
done
```

---

## 📥 素材下载

### 快速下载链接

**音效 (CC0 免费)**:
- [Pixabay 音效库](https://pixabay.com/sound-effects/search/combat/)
- [Mixkit 音效库](https://mixkit.co/free-sound-effects/)

**BGM (CC0 免费)**:
- [Pixabay 音乐库](https://pixabay.com/music/search/)
- [Mixkit 音乐库](https://mixkit.co/free-sound-effects/)

**BGM (需署名，日系高质量)**:
- [MusMus](https://musmus.main.jp/) - 日系动画风
- [魔王魂](https://maoudamashii.jokersounds.com/) - 战斗/日常/悬疑全分类
- [H-MixGALLERY](https://hmix13.com/) - 抒情/悲伤/热血

### 下载清单

- [动态漫素材下载清单.md](../../动态漫素材下载清单.md) - 基础清单 (60 音效 +28BGM)
- [动态漫素材补充下载清单.md](../../动态漫素材补充下载清单.md) - 扩展清单 (50 音效 +25BGM)

---

## ⚖️ 版权合规

### 授权类型说明

| 授权类型 | 商用 | 署名 | 推荐度 |
|---------|------|------|-------|
| **CC0** | ✅ | ❌ | ⭐⭐⭐⭐⭐ (Pixabay/Mixkit) |
| **CC-BY** | ✅ | ✅ | ⭐⭐⭐⭐ (MusMus/魔王魂) |
| **YouTube Audio Library** | ✅ | 部分 | ⭐⭐⭐⭐ |

### 署名模板

**视频简介模板**:
```markdown
【音效素材】
- Pixabay (https://pixabay.com/)
- Mixkit (https://mixkit.co/)

【背景音乐】
- BGM: MusMus (https://musmus.main.jp/)
- 音楽：魔王魂 (https://maoudamashii.jokersounds.com/)
```

**固定评论模板** (抖音/B 站):
```
🎵 BGM 来源：MusMus / 魔王魂 (已获授权)
🔊 音效：Pixabay / Mixkit
```

---

## 📊 音频效果评估

### 关键指标

| 指标 | 目标值 | 测量方式 |
|------|-------|---------|
| **3 秒完播率** | >60% | 平台后台数据 |
| **整体完播率** | >40% | 平台后台数据 |
| **音频投诉率** | <1% | 评论/私信反馈 |
| **复播率** | >15% | 平台后台数据 |

### A/B 测试建议

**测试变量**:
- BGM 音量 (-16dB vs -18dB vs -20dB)
- 开篇音效 (有 boom vs 无 boom)
- 转场音效类型 (whoosh vs flash)

**测试方法**:
1. 同一内容制作 2-3 个音频版本
2. 分开发布 (间隔 2-3 天)
3. 对比 3 秒完播率和整体完播率
4. 保留最优版本作为模板

---

## 📝 更新日志

| 版本 | 日期 | 更新内容 |
|------|------|---------|
| v1.0 | 2026-03-08 | 初始版本，集成音频方案和素材清单 |

---

## 🔗 相关文档

- [爆款 AI 动态漫小说创作规范.md](../../爆款 AI 动态漫小说创作规范.md) - 创作规范和验收标准
- [动态漫音频方案建议书.md](../../动态漫音频方案建议书.md) - 详细音频技术方案
- [动态漫素材下载清单.md](../../动态漫素材下载清单.md) - 基础素材下载链接
- [动态漫素材补充下载清单.md](../../动态漫素材补充下载清单.md) - 扩展素材下载链接

---

*本指南由 AI 音频总监生成，基于行业标准和爆款动态漫案例分析*
