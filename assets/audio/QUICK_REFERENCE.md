# 动态漫音频快速参考卡

> 打印此页贴在制作台，或保存为桌面快捷参考

---

## 🎚️ 音频电平速查

```
┌─────────────────────────────────────┐
│  人声 (Voice)        -6dB   ████████│  ← 最突出
│  关键音效 (Key SFX)  -12dB  █████   │  ← 强调动作
│  BGM (正常)          -18dB  ████    │  ← 铺垫氛围
│  BGM (对话)          -20dB  ███     │  ← 让人声
│  BGM (战斗)          -16dB  ██████  │  ← 稍高
│  环境音              -25dB  ██      │  ← 背景
└─────────────────────────────────────┘
```

---

## ⚡ 3 秒开篇公式

```
[0.0s] boom 转场音     -10dB  █████
[0.3s] 环境音进入      -20dB  ███
[0.5s] BGM 前奏进入     -16dB  ██████
[1.0s] 关键台词        -6dB   ████████
[2.5s] whoosh 转场     -12dB  █████
```

---

## 🎭 题材→音频映射

| 题材 | BGM 分类 | SFX 分类 |
|------|---------|---------|
| 🔥 **复仇逆袭** | 战斗 + 悬疑 + 史诗 | 动作 + 转场 |
| 💕 **霸总甜宠** | 日常 + 浪漫 + 悲伤 | 情绪 + 拟音 |
| ⚔️ **玄幻修仙** | 史诗 + 奇幻 + 战斗 | 特殊 + 奇幻 + 动作 |
| 🏢 **都市职场** | 日常 + 励志 | 拟音 + 情绪 |
| 🔍 **悬疑推理** | 悬疑 + 黑暗 + 悲伤 | 恐怖 + 转场 |
| 🤖 **科幻未来** | 电子 + 史诗 | 科幻 + 动作 |

---

## 📦 5 套标准模板

### Template-开篇
- **BGM**: -16dB
- **SFX**: boom + whoosh
- **用途**: 所有章节开头

### Template-对话
- **BGM**: -20dB (退后)
- **SFX**: 环境音 + 轻微 foley
- **用途**: 日常对话

### Template-战斗
- **BGM**: -16dB (稍高)
- **SFX**: 动作音效×N (每 2-3 秒)
- **用途**: 打斗/对决

### Template-情感
- **BGM**: -18dB
- **SFX**: 心跳 (可选)
- **用途**: 悲伤/回忆

### Template-结尾
- **BGM**: -18dB 渐弱 3-5 秒
- **SFX**: blackscreen boom
- **用途**: 章节钩子

---

## 🔧 处理链速查

```
降噪 (-40dB) → EQ → 压缩 → 限制 (-1dB) → 响度标准化 (-14 LUFS)
```

### EQ 关键点
- **人声**: 提升 2-5kHz (+3dB), 削减 200Hz 以下 (-3dB)
- **BGM**: 削减 1-3kHz (-3dB), 给人声让位

### 压缩设置
- **人声**: 3:1, 阈值 -20dB, 启动 5ms, 释放 50ms
- **BGM**: 2:1, 阈值 -25dB

---

## 📤 输出规格

| 参数 | 值 |
|------|-----|
| **格式** | MP3 或 AAC |
| **采样率** | 44.1kHz |
| **比特率** | 192kbps (B 站/YouTube) / 128kbps (抖音/快手) |
| **响度** | -14 LUFS |
| **峰值** | ≤ -1dB True Peak |

---

## ✅ 发布前检查清单

- [ ] 音频峰值 ≤ -1dB
- [ ] 人声清晰 (BGM 不抢戏)
- [ ] 响度 -14 LUFS
- [ ] 素材来源已记录
- [ ] 需署名的已标注
- [ ] 全片试听无问题

---

## 🎵 素材位置

```
~/sfx_assets/     # 音效 (110 个)
~/bgm_assets/     # BGM (53 首)
```

### 快速下载
- **音效**: [pixabay.com/sound-effects](https://pixabay.com/sound-effects/search/combat/)
- **BGM**: [pixabay.com/music](https://pixabay.com/music/search/)
- **日系 BGM**: [MusMus](https://musmus.main.jp/) / [魔王魂](https://maoudamashii.jokersounds.com/)

---

## ⚖️ 版权速查

| 来源 | 商用 | 署名 |
|------|------|------|
| Pixabay | ✅ | ❌ |
| Mixkit | ✅ | ❌ |
| MusMus | ✅ | ✅ |
| 魔王魂 | ✅ | ✅ |

### 署名模板
```
音效素材：Pixabay / Mixkit
BGM: MusMus (https://musmus.main.jp/) / 魔王魂 (https://maoudamashii.jokersounds.com/)
```

---

## 🔗 完整文档

- [AUDIO_GUIDE.md](../docs/AUDIO_GUIDE.md) - 完整音频管理指南
- [audio-config.json](./audio-config.json) - 配置文件
- [SFX_INDEX.md](./SFX_INDEX.md) - 素材索引表

---

*版本：1.0 | 更新日期：2026-03-08*
