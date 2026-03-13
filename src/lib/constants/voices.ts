/**
 * 火山引擎 TTS 音色配置
 * 文档：https://www.volcengine.com/docs/6561/1257544
 *
 * 音色格式：
 * - 豆包语音合成模型 1.0：ICL_zh_xxx_tob / zh_xxx_moon_bigtts / zh_xxx_mars_bigtts (推荐，效果更好)
 * - 标准音色：BVxxx_streaming
 * - 火星音色：zh_xxx_mars_bigtts
 *
 * 注意：
 * - 部分音色需要单独购买权限，403 错误表示该音色未授权
 * - 当前可用音色已通过 API 测试验证
 */

export interface VoiceConfig {
  voiceType: string;
  name: string;
  description: string;
  speed: number;
  pitch: number;
  category: 'male' | 'female' | 'special' | 'narration';
  tags: string[];
  available?: boolean; // 标记是否可用（有权限），undefined 或 true 表示可用
  suitableFor?: ('dialogue' | 'narration' | 'both')[]; // 适用场景：对话/旁白/两者
}

export const VOICE_LIBRARY: Record<string, VoiceConfig> = {
  // ==================== 豆包语音合成模型 1.0 音色 ====================

  // ----- 旁白音色 -----
  narration_male_shenyeboke: {
    voiceType: 'zh_male_shenyeboke_moon_bigtts',
    name: '深夜播客',
    description: '深沉磁性的旁白男声，适合情感类内容、深夜电台',
    speed: 0.9,
    pitch: -2,
    category: 'narration',
    tags: ['旁白', '解说', '深沉', '磁性', '情感', '电台'],
    available: true,
    suitableFor: ['narration'],
  },
  narration_male_dongfanghaoran: {
    voiceType: 'zh_male_dongfanghaoran_moon_bigtts',
    name: '东方浩然',
    description: '正气凛然的旁白男声，适合纪录片、历史解说',
    speed: 0.9,
    pitch: -1,
    category: 'narration',
    tags: ['旁白', '解说', '正气', '大气', '纪录片', '历史'],
    available: true,
    suitableFor: ['narration'],
  },
  narration_female_zhixing: {
    voiceType: 'zh_female_zhixingnvsheng_mars_bigtts',
    name: '知性女声',
    description: '沉稳大气的旁白女声，适合纪录片、解说',
    speed: 0.9,
    pitch: 0,
    category: 'narration',
    tags: ['旁白', '解说', '知性', '大气', '纪录片'],
    available: true,
    suitableFor: ['narration'],
  },
  narration_male_yuanbo: {
    voiceType: 'zh_male_yuanboxiaoshu_moon_bigtts',
    name: '渊博书生',
    description: '沉稳大气的旁白男声，适合纪录片、解说',
    speed: 0.9,
    pitch: -2,
    category: 'narration',
    tags: ['旁白', '解说', '沉稳', '大气', '纪录片'],
    available: true,
    suitableFor: ['narration'],
  },

  // ----- 男声 - 少年/青年 -----
  male_youth_shuanglang: {
    voiceType: 'ICL_zh_male_shuanglangshaonian_tob',
    name: '爽朗少年',
    description: '阳光开朗的少年音，适合热血、正义的主角',
    speed: 1.05,
    pitch: 1,
    category: 'male',
    tags: ['少年', '青年', '阳光', '开朗', '主角', '热血', '正义'],
    available: true,
    suitableFor: ['dialogue', 'both'],
  },
  male_youth_rexue: {
    voiceType: 'ICL_zh_male_rexueshaonian_tob',
    name: '热血少年',
    description: '充满激情的热血少年音，适合战斗、励志场景',
    speed: 1.1,
    pitch: 2,
    category: 'male',
    tags: ['少年', '热血', '激情', '战斗', '励志', '主角'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_yiqi: {
    voiceType: 'ICL_zh_male_yiqishaonian_tob',
    name: '意气少年',
    description: '意气风发的少年音，适合自信、张扬的角色',
    speed: 1.05,
    pitch: 1,
    category: 'male',
    tags: ['少年', '意气', '自信', '张扬', '主角'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_wenrou: {
    voiceType: 'ICL_zh_male_wenrounanyou_tob',
    name: '温柔男友',
    description: '温柔体贴的青年男声，适合暖男、学长角色',
    speed: 0.95,
    pitch: 0,
    category: 'male',
    tags: ['青年', '温柔', '体贴', '暖男', '学长', '男友'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_tiexin: {
    voiceType: 'ICL_zh_male_tiexinnanyou_tob',
    name: '贴心男友',
    description: '贴心关怀的青年男声，适合温柔、细腻的角色',
    speed: 0.95,
    pitch: 0,
    category: 'male',
    tags: ['青年', '贴心', '关怀', '温柔', '细腻', '男友'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_chunzhen: {
    voiceType: 'ICL_zh_male_chunzhenxuedi_tob',
    name: '纯真学弟',
    description: '纯真青涩的学弟音，适合年轻、单纯的角色',
    speed: 1.0,
    pitch: 2,
    category: 'male',
    tags: ['青年', '学弟', '纯真', '青涩', '单纯', '年轻'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_ruya: {
    voiceType: 'ICL_zh_male_ruyajunzi_tob',
    name: '儒雅君子',
    description: '儒雅随和的君子音，适合文人、学者角色',
    speed: 0.9,
    pitch: -1,
    category: 'male',
    tags: ['青年', '儒雅', '君子', '文人', '学者', '随和'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_wenrun: {
    voiceType: 'ICL_zh_male_wenrunxuezhe_tob',
    name: '温润学者',
    description: '温润如玉的学者音，适合知识分子、老师角色',
    speed: 0.9,
    pitch: -1,
    category: 'male',
    tags: ['青年', '温润', '学者', '知识', '老师', '文雅'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_zhangjian: {
    voiceType: 'ICL_zh_male_zhangjianxiake_tob',
    name: '仗剑侠客',
    description: '豪迈仗义的侠客音，适合武侠、江湖角色',
    speed: 1.0,
    pitch: -1,
    category: 'male',
    tags: ['青年', '侠客', '仗义', '豪迈', '武侠', '江湖'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_shaonianjiangjun: {
    voiceType: 'ICL_zh_male_shaonianjiangjun_tob',
    name: '少年将军',
    description: '英姿勃发的少年将军音，适合将领、战士角色',
    speed: 1.0,
    pitch: 0,
    category: 'male',
    tags: ['少年', '将军', '将领', '战士', '英姿', '威武'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_huopo: {
    voiceType: 'ICL_zh_male_huoponanyou_tob',
    name: '活泼男友',
    description: '活泼开朗的青年男声，适合阳光、活力的角色',
    speed: 1.05,
    pitch: 1,
    category: 'male',
    tags: ['青年', '活泼', '开朗', '阳光', '活力', '男友'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_kailang: {
    voiceType: 'ICL_zh_male_kailangqingnian_tob',
    name: '开朗青年',
    description: '开朗乐观的青年音，适合阳光、积极的角色',
    speed: 1.0,
    pitch: 1,
    category: 'male',
    tags: ['青年', '开朗', '乐观', '阳光', '积极'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_zixinqingnian: {
    voiceType: 'ICL_zh_male_zixinqingnian_tob',
    name: '自信青年',
    description: '自信满满的青年音，适合领导、精英角色',
    speed: 1.0,
    pitch: 0,
    category: 'male',
    tags: ['青年', '自信', '领导', '精英', '果断'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_youth_jingying: {
    voiceType: 'ICL_zh_male_jingyingqingnian_tob',
    name: '精英青年',
    description: '干练精英的青年男声，适合职场、商务角色',
    speed: 1.0,
    pitch: -1,
    category: 'male',
    tags: ['青年', '精英', '干练', '职场', '商务', '专业'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 总裁/霸总 -----
  male_mature_badaozongcai: {
    voiceType: 'ICL_zh_male_badaozongcai_v1_tob',
    name: '霸道总裁',
    description: '霸道强势的总裁音，适合霸总、上位者角色',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['中年', '总裁', '霸道', '强势', '上位者', '老板'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_mature_gaolengzongcai: {
    voiceType: 'ICL_zh_male_gaolengzongcai_tob',
    name: '高冷总裁',
    description: '高冷疏离的总裁音，适合冷面、高不可攀的角色',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['中年', '总裁', '高冷', '疏离', '冷面', '老板'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_mature_shenchenzongcai: {
    voiceType: 'ICL_zh_male_shenchenzongcai_tob',
    name: '深沉总裁',
    description: '深沉内敛的总裁音，适合成熟、有城府的角色',
    speed: 0.85,
    pitch: -3,
    category: 'male',
    tags: ['中年', '总裁', '深沉', '内敛', '城府', '成熟'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_mature_aojiao: {
    voiceType: 'zh_male_aojiaobazong_moon_bigtts',
    name: '傲娇霸总',
    description: '傲娇口嫌体正的霸总音，适合傲娇、反差萌角色',
    speed: 0.95,
    pitch: -1,
    category: 'male',
    tags: ['中年', '霸总', '傲娇', '反差', '口嫌体正'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 公子/少爷 -----
  male_gongzi_guao: {
    voiceType: 'ICL_zh_male_guaogongzi_v1_tob',
    name: '孤傲公子',
    description: '孤傲清冷的公子音，适合高贵、疏离的角色',
    speed: 0.9,
    pitch: -1,
    category: 'male',
    tags: ['青年', '公子', '孤傲', '清冷', '高贵', '疏离'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_gongzi_bingruo: {
    voiceType: 'ICL_zh_male_bingruogongzi_tob',
    name: '病弱公子',
    description: '病弱温柔的公子音，适合体弱、温柔的角色',
    speed: 0.85,
    pitch: 0,
    category: 'male',
    tags: ['青年', '公子', '病弱', '温柔', '体弱', '文弱'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_gongzi_junyi: {
    voiceType: 'ICL_zh_male_junyigongzi_tob',
    name: '俊逸公子',
    description: '俊逸潇洒的公子音，适合风流、潇洒的角色',
    speed: 0.95,
    pitch: 0,
    category: 'male',
    tags: ['青年', '公子', '俊逸', '潇洒', '风流', '翩翩'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_gongzi_chanruo: {
    voiceType: 'ICL_zh_male_chanruoshaoye_tob',
    name: '孱弱少爷',
    description: '孱弱柔弱的少爷音，适合体弱、需要保护的角色',
    speed: 0.85,
    pitch: 1,
    category: 'male',
    tags: ['青年', '少爷', '孱弱', '柔弱', '体弱'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 病娇/特殊 -----
  male_special_bingjiao: {
    voiceType: 'ICL_zh_male_bingjiaoshaonian_tob',
    name: '病娇少年',
    description: '病娇偏执的少年音，适合病娇、占有欲强的角色',
    speed: 0.95,
    pitch: 1,
    category: 'male',
    tags: ['少年', '病娇', '偏执', '占有欲', '暗黑'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_special_bingjiaogege: {
    voiceType: 'ICL_zh_male_bingjiaogege_tob',
    name: '病娇哥哥',
    description: '病娇宠溺的哥哥音，适合病娇、宠妹狂魔角色',
    speed: 0.95,
    pitch: 0,
    category: 'male',
    tags: ['青年', '哥哥', '病娇', '宠溺', '占有欲'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_special_sajiao: {
    voiceType: 'ICL_zh_male_sajiaonanyou_tob',
    name: '撒娇男友',
    description: '撒娇可爱的男友音，适合撒娇、粘人角色',
    speed: 1.0,
    pitch: 2,
    category: 'male',
    tags: ['青年', '男友', '撒娇', '可爱', '粘人'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_special_cujing: {
    voiceType: 'ICL_zh_male_cujingnansheng_tob',
    name: '醋精男生',
    description: '爱吃醋的男生音，适合傲娇、占有欲强的角色',
    speed: 1.0,
    pitch: 1,
    category: 'male',
    tags: ['青年', '吃醋', '傲娇', '占有欲', '可爱'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 长辈/特殊职业 -----
  male_elder_youmo: {
    voiceType: 'ICL_zh_male_youmoshushu_tob',
    name: '幽默叔叔',
    description: '幽默风趣的叔叔音，适合长辈、喜剧角色',
    speed: 0.95,
    pitch: -1,
    category: 'male',
    tags: ['中年', '叔叔', '幽默', '风趣', '长辈', '喜剧'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_elder_youmodaye: {
    voiceType: 'ICL_zh_male_youmodaye_tob',
    name: '幽默大爷',
    description: '幽默豁达的大爷音，适合老年、喜剧角色',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['老年', '大爷', '幽默', '豁达', '喜剧', '长辈'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_special_shenmi: {
    voiceType: 'ICL_zh_male_shenmifashi_tob',
    name: '神秘法师',
    description: '神秘深邃的法师音，适合魔法、神秘角色',
    speed: 0.85,
    pitch: -2,
    category: 'male',
    tags: ['中年', '法师', '神秘', '深邃', '魔法', '玄幻'],
    available: true,
    suitableFor: ['dialogue'],
  },
  male_special_lengjun: {
    voiceType: 'ICL_zh_male_lengjunshangsi_tob',
    name: '冷峻上司',
    description: '冷峻严肃的上司音，适合领导、上司角色',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['中年', '上司', '冷峻', '严肃', '领导', '职场'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 少女 -----
  female_girl_chunzhen: {
    voiceType: 'ICL_zh_female_chunzhenshaonv_e588402fb8ad_tob',
    name: '纯真少女',
    description: '纯真可爱的少女音，适合年轻、单纯的角色',
    speed: 1.05,
    pitch: 3,
    category: 'female',
    tags: ['少女', '纯真', '可爱', '年轻', '单纯', '清新'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_girl_bingruo: {
    voiceType: 'ICL_zh_female_bingruoshaonv_tob',
    name: '病弱少女',
    description: '病弱柔弱的少女音，适合体弱、需要保护的角色',
    speed: 0.9,
    pitch: 2,
    category: 'female',
    tags: ['少女', '病弱', '柔弱', '体弱', '温柔'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_girl_huopo: {
    voiceType: 'ICL_zh_female_huoponvhai_tob',
    name: '活泼女孩',
    description: '活泼可爱的女孩音，适合元气、开朗的角色',
    speed: 1.1,
    pitch: 3,
    category: 'female',
    tags: ['少女', '活泼', '可爱', '元气', '开朗', '阳光'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_girl_tiaopi: {
    voiceType: 'ICL_zh_female_tiaopigongzhu_tob',
    name: '调皮公主',
    description: '调皮捣蛋的公主音，适合傲娇、任性的角色',
    speed: 1.05,
    pitch: 3,
    category: 'female',
    tags: ['少女', '调皮', '公主', '傲娇', '任性', '可爱'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_girl_jiaohan: {
    voiceType: 'ICL_zh_female_jiaohannvwang_tob',
    name: '娇憨女王',
    description: '娇憨可爱的女王音，适合反差萌、傲娇角色',
    speed: 1.0,
    pitch: 2,
    category: 'female',
    tags: ['少女', '女王', '娇憨', '反差', '傲娇', '可爱'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 青年/御姐 -----
  female_young_gaoleng: {
    voiceType: 'zh_female_gaolengyujie_moon_bigtts',
    name: '高冷御姐',
    description: '高冷疏离的御姐音，适合女王、强者角色',
    speed: 0.95,
    pitch: -1,
    category: 'female',
    tags: ['青年', '御姐', '高冷', '女王', '强者', '疏离'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_meili: {
    voiceType: 'zh_female_meilinvyou_moon_bigtts',
    name: '魅力女友',
    description: '魅力四射的女友音，适合成熟、有魅力的角色',
    speed: 0.95,
    pitch: 0,
    category: 'female',
    tags: ['青年', '女友', '魅力', '成熟', '性感', '迷人'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_roumei: {
    voiceType: 'zh_female_sajiaonvyou_moon_bigtts',
    name: '柔美女友',
    description: '温柔娇媚的女友音，适合温柔、撒娇角色',
    speed: 0.95,
    pitch: 2,
    category: 'female',
    tags: ['青年', '女友', '柔美', '温柔', '娇媚', '撒娇'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_sajiao: {
    voiceType: 'zh_female_yuanqinvyou_moon_bigtts',
    name: '撒娇学妹',
    description: '撒娇可爱的学妹音，适合年轻、撒娇角色',
    speed: 1.05,
    pitch: 3,
    category: 'female',
    tags: ['青年', '学妹', '撒娇', '可爱', '年轻', '元气'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_tianmei: {
    voiceType: 'ICL_zh_female_tianmei_v1_tob',
    name: '甜美活泼',
    description: '甜美活泼的青年女声，适合阳光、可爱的角色',
    speed: 1.05,
    pitch: 2,
    category: 'female',
    tags: ['青年', '甜美', '活泼', '可爱', '阳光', '元气'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_chengshu: {
    voiceType: 'ICL_zh_female_chengshu_v1_tob',
    name: '成熟温柔',
    description: '成熟温柔的女性声音，适合姐姐、长辈角色',
    speed: 0.9,
    pitch: 0,
    category: 'female',
    tags: ['青年', '成熟', '温柔', '姐姐', '长辈', '知性'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_tixin: {
    voiceType: 'ICL_zh_female_xnx_v1_tob',
    name: '贴心闺蜜',
    description: '贴心温暖的闺蜜音，适合朋友、知己角色',
    speed: 1.0,
    pitch: 1,
    category: 'female',
    tags: ['青年', '闺蜜', '贴心', '温暖', '朋友', '知己'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_wenrou: {
    voiceType: 'ICL_zh_female_yry_v1_tob',
    name: '温柔白月光',
    description: '温柔如白月光的女性声音，适合初恋、女神角色',
    speed: 0.95,
    pitch: 1,
    category: 'female',
    tags: ['青年', '温柔', '白月光', '初恋', '女神', '美好'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_young_jiaxiaozi: {
    voiceType: 'ICL_zh_female_jiaxiaozi_tob',
    name: '假小子',
    description: '爽朗直率的假小子音，适合中性、豪爽的角色',
    speed: 1.05,
    pitch: 0,
    category: 'female',
    tags: ['青年', '假小子', '爽朗', '直率', '中性', '豪爽'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 特殊/长辈 -----
  female_special_ganli: {
    voiceType: 'ICL_zh_female_ganli_v1_tob',
    name: '妩媚可人',
    description: '妩媚动人的女性声音，适合成熟、性感角色',
    speed: 0.9,
    pitch: 0,
    category: 'female',
    tags: ['青年', '妩媚', '动人', '成熟', '性感', '迷人'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_special_xiangliangya: {
    voiceType: 'ICL_zh_female_xiangliangya_v1_tob',
    name: '邪魅御姐',
    description: '邪魅神秘的御姐音，适合反派、神秘角色',
    speed: 0.9,
    pitch: -1,
    category: 'female',
    tags: ['青年', '御姐', '邪魅', '神秘', '反派', '危险'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_special_bingjiao: {
    voiceType: 'ICL_zh_female_bingjiaomengmei_tob',
    name: '病娇萌妹',
    description: '病娇可爱的萌妹音，适合病娇、反差角色',
    speed: 1.0,
    pitch: 3,
    category: 'female',
    tags: ['少女', '病娇', '萌妹', '可爱', '反差', '占有欲'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_special_huopodiaoman: {
    voiceType: 'ICL_zh_female_huopodiaoman_tob',
    name: '活泼刁蛮',
    description: '活泼刁蛮的大小姐音，适合傲娇、任性角色',
    speed: 1.05,
    pitch: 2,
    category: 'female',
    tags: ['少女', '活泼', '刁蛮', '大小姐', '傲娇', '任性'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_special_aoman: {
    voiceType: 'ICL_zh_female_aomanjiaosheng_tob',
    name: '傲慢娇声',
    description: '傲慢娇气的声音，适合大小姐、傲娇角色',
    speed: 1.0,
    pitch: 2,
    category: 'female',
    tags: ['少女', '傲慢', '娇气', '大小姐', '傲娇', '高贵'],
    available: true,
    suitableFor: ['dialogue'],
  },
  female_elder_popo: {
    voiceType: 'zh_female_popo_mars_bigtts',
    name: '婆婆',
    description: '年长的婆婆音，适合奶奶、外婆等老年女性角色',
    speed: 0.85,
    pitch: -2,
    category: 'female',
    tags: ['老年', '婆婆', '奶奶', '外婆', '长辈', '慈祥'],
    available: true,
    suitableFor: ['dialogue'],
  },

  // ==================== 原有音色（保留兼容）====================

  // ----- 男声 - 少年/青年（原有）-----
  male_youth_sunny: {
    voiceType: 'zh_male_shaonianzixin_moon_bigtts',
    name: '少年梓辛',
    description: '年轻清澈的少年音，适合热血、正义的主角，动态慢配音效果好',
    speed: 1.0,
    pitch: 0,
    category: 'male',
    tags: ['少年', '青年', '学生', '主角', '热血', '正义', '开朗'],
    available: true,
    suitableFor: ['dialogue', 'both'],
  },

  // ----- 旁白音色（原有）-----
  narration_female_gentle: {
    voiceType: 'zh_female_wenrou_moon_bigtts',
    name: '温柔女声',
    description: '温柔知性的旁白音，适合情感类内容',
    speed: 0.95,
    pitch: 1,
    category: 'narration',
    tags: ['旁白', '解说', '温柔', '情感'],
    available: false,
    suitableFor: ['narration'],
  },
  narration_male_story: {
    voiceType: 'BV026_streaming',
    name: '故事讲述',
    description: '有感染力的故事讲述音，适合评书、历史',
    speed: 0.85,
    pitch: -1,
    category: 'narration',
    tags: ['故事', '讲述', '评书', '历史'],
    available: false,
    suitableFor: ['narration'],
  },
  narration_female_standard: {
    voiceType: 'BV001_streaming',
    name: '标准女声',
    description: '标准旁白女声',
    speed: 1.0,
    pitch: 0,
    category: 'narration',
    tags: ['旁白', '标准', '解说'],
    available: false,
    suitableFor: ['narration'],
  },

  // ----- 男声 - 青年（原有）-----
  male_youth_heroic: {
    voiceType: 'zh_male_qingnianyuxin_moon_bigtts',
    name: '青年宇信',
    description: '阳光开朗的青年音，适合侠客、将军，动态慢配音效果好',
    speed: 1.0,
    pitch: -1,
    category: 'male',
    tags: ['青年', '阳光', '侠客', '将军', '战士', '英勇'],
    available: false,
    suitableFor: ['dialogue', 'both'],
  },
  male_youth_gentle: {
    voiceType: 'BV033_streaming',
    name: '温柔小哥',
    description: '温柔儒雅的青年男声',
    speed: 0.95,
    pitch: 0,
    category: 'male',
    tags: ['温柔', '儒雅', '书生', '文人', '学者'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 中年（原有）-----
  male_mature_calm: {
    voiceType: 'zh_male_chenshuwenhe_moon_bigtts',
    name: '沉稳男声',
    description: '成熟稳重的中年男声，适合师父、族长、长老',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['中年', '成熟', '稳重', '师父', '族长', '长老', '大人'],
    available: false,
    suitableFor: ['dialogue'],
  },
  male_mature_magnetic: {
    voiceType: 'BV006_streaming',
    name: '磁性男声',
    description: '深沉有磁性的成熟男声',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['磁性', '深沉', '性感', '成熟', '魅力'],
    available: false,
    suitableFor: ['dialogue'],
  },
  male_mature_strict: {
    voiceType: 'BV034_streaming',
    name: '严肃长辈',
    description: '严肃威严的中年男声，适合长辈、父亲、老师',
    speed: 0.85,
    pitch: -1,
    category: 'male',
    tags: ['严厉', '威严', '严肃', '长辈', '父亲', '老师'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 男声 - 老年（原有）-----
  male_elder_wise: {
    voiceType: 'zh_male_canglao_moon_bigtts',
    name: '苍老长者',
    description: '年老沧桑的长者音，适合前辈、祖父、老祖、宗师',
    speed: 0.85,
    pitch: -3,
    category: 'male',
    tags: ['老人', '长者', '前辈', '祖父', '老祖', '宗师'],
    available: false,
    suitableFor: ['dialogue'],
  },
  male_elder_storyteller: {
    voiceType: 'BV026_streaming',
    name: '说书先生',
    description: '有韵味的说书老者',
    speed: 0.8,
    pitch: -2,
    category: 'male',
    tags: ['说书', '评书', '故事', '历史', '传说'],
    available: false,
    suitableFor: ['dialogue', 'narration'],
  },

  // ----- 男声 - 反派（原有）-----
  male_villain_dark: {
    voiceType: 'zh_male_yinchen_moon_bigtts',
    name: '阴沉反派',
    description: '阴险深沉的反派音',
    speed: 0.85,
    pitch: -3,
    category: 'male',
    tags: ['反派', '恶人', '魔头', '阴谋', '阴险', '邪恶'],
    available: false,
    suitableFor: ['dialogue'],
  },
  male_villain_arrogant: {
    voiceType: 'BV408_streaming',
    name: '译制片男声',
    description: '傲慢强势的反派音',
    speed: 0.9,
    pitch: -2,
    category: 'male',
    tags: ['傲慢', '高傲', '霸主', '王者', '贵族'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 少女（原有）-----
  female_girl_sweet: {
    voiceType: 'zh_female_tianmei_moon_bigtts',
    name: '甜美少女',
    description: '甜美可爱的少女音',
    speed: 1.0,
    pitch: 2,
    category: 'female',
    tags: ['少女', '甜美', '可爱', '邻家', '妹妹', '萌'],
    available: false,
    suitableFor: ['dialogue'],
  },
  female_girl_energetic: {
    voiceType: 'BV005_streaming',
    name: '活泼女声',
    description: '活泼开朗的少女音',
    speed: 1.1,
    pitch: 1,
    category: 'female',
    tags: ['活泼', '开朗', '元气', '少女', '学生'],
    available: false,
    suitableFor: ['dialogue'],
  },
  female_girl_loli: {
    voiceType: 'BV064_streaming',
    name: '小萝莉',
    description: '稚嫩可爱的萝莉音',
    speed: 1.1,
    pitch: 4,
    category: 'female',
    tags: ['萝莉', '正太', '儿童', '小孩', '幼女', '天真'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 青年（原有）-----
  female_young_elegant: {
    voiceType: 'BV700_streaming',
    name: '灿灿',
    description: '优雅大方的青年女声',
    speed: 0.95,
    pitch: 0,
    category: 'female',
    tags: ['优雅', '大方', '知性', '端庄', '大家闺秀'],
    available: false,
    suitableFor: ['dialogue'],
  },
  female_young_cool: {
    voiceType: 'zh_female_yujie_moon_bigtts',
    name: '御姐女王',
    description: '成熟霸气的女王音，适合女强人、宫主、强者',
    speed: 0.95,
    pitch: -1,
    category: 'female',
    tags: ['御姐', '女王', '霸气', '高冷', '女强人', '宫主', '强者'],
    available: false,
    suitableFor: ['dialogue'],
  },
  female_young_warrior: {
    voiceType: 'zh_female_yingqi_moon_bigtts',
    name: '英气女将',
    description: '英姿飒爽的女将音，适合女侠、将军',
    speed: 1.0,
    pitch: -1,
    category: 'female',
    tags: ['女将', '英气', '侠女', '武者', '女侠', '将军'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 中年（原有）-----
  female_mature_elegant: {
    voiceType: 'zh_female_guafu_moon_bigtts',
    name: '优雅贵妇',
    description: '优雅端庄的贵妇音，适合夫人、贵族、母亲',
    speed: 0.9,
    pitch: 0,
    category: 'female',
    tags: ['贵妇', '优雅', '端庄', '夫人', '贵族', '母亲'],
    available: false,
    suitableFor: ['dialogue'],
  },
  female_mature_wise: {
    voiceType: 'BV409_streaming',
    name: 'TVB 女声',
    description: '成熟有韵味的女性声音，适合长辈、师傅、老师',
    speed: 0.9,
    pitch: -1,
    category: 'female',
    tags: ['成熟', '韵味', '长辈', '师傅', '老师'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 女声 - 老年（原有）-----
  female_elder_kind: {
    voiceType: 'BV051_streaming',
    name: '慈祥奶奶',
    description: '慈祥和蔼的老奶奶音',
    speed: 0.85,
    pitch: -1,
    category: 'female',
    tags: ['奶奶', '慈祥', '和蔼', '老人', '长辈'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 特色音色（原有）-----
  special_cute_baby: {
    voiceType: 'BV051_streaming',
    name: '奶气萌娃',
    description: '奶声奶气的萌娃音',
    speed: 1.2,
    pitch: 5,
    category: 'special',
    tags: ['萌娃', '婴儿', '奶气', '可爱', '小孩'],
    available: false,
    suitableFor: ['dialogue'],
  },
  special_anime_sponge: {
    voiceType: 'BV063_streaming',
    name: '动漫海绵',
    description: '搞怪有趣的动漫音',
    speed: 1.1,
    pitch: 2,
    category: 'special',
    tags: ['动漫', '搞怪', '有趣', '喜剧', '幽默'],
    available: false,
    suitableFor: ['dialogue'],
  },

  // ----- 方言（原有）-----
  dialect_northeast_male: {
    voiceType: 'BV021_streaming',
    name: '东北老铁',
    description: '东北口音男声',
    speed: 1.0,
    pitch: -1,
    category: 'male',
    tags: ['东北', '方言', '豪爽', '大哥', '老铁'],
    available: false,
    suitableFor: ['dialogue'],
  },
  dialect_northeast_female: {
    voiceType: 'BV020_streaming',
    name: '东北丫头',
    description: '东北口音女声',
    speed: 1.0,
    pitch: 1,
    category: 'female',
    tags: ['东北', '方言', '豪爽', '直率'],
    available: false,
    suitableFor: ['dialogue'],
  },
};

/**
 * 检查音色是否可用（在音色库中且标记为可用）
 */
export function isVoiceAvailable(voiceType: string): boolean {
  const config = Object.values(VOICE_LIBRARY).find(v => v.voiceType === voiceType);
  // 音色必须在库中且 available !== false 才可用
  return config !== undefined && config.available !== false;
}

/**
 * 获取 LLM 可用的音色列表文本（只返回可用的音色）
 */
export function getVoiceListForLLM(): string {
  return Object.entries(VOICE_LIBRARY)
    .filter(([_key, voice]) => voice.category !== 'narration' && voice.available !== false)
    .map(([_key, voice]) => {
      return `${voice.voiceType}|${voice.name}|${voice.description}|${voice.tags.join(',')}`;
    })
    .join('\n');
}

/**
 * 获取可用音色列表
 */
export function getAvailableVoices(): VoiceConfig[] {
  return Object.values(VOICE_LIBRARY).filter(v => v.available !== false);
}

/**
 * 获取适合特定场景的音色列表
 * @param suitableFor 适用场景：'dialogue' | 'narration' | 'both'
 * @param availableOnly 是否只返回可用的音色
 */
export function getVoicesBySuitability(
  suitableFor: 'dialogue' | 'narration' | 'both',
  availableOnly: boolean = true
): VoiceConfig[] {
  return Object.values(VOICE_LIBRARY).filter(v => {
    if (availableOnly && v.available === false) return false;
    return v.suitableFor?.includes(suitableFor) || v.suitableFor?.includes('both');
  });
}

/**
 * 获取音色配置
 */
export function getVoiceConfig(voiceType: string): VoiceConfig | undefined {
  return Object.values(VOICE_LIBRARY).find(v => v.voiceType === voiceType);
}

/**
 * 根据性别过滤音色（只返回可用的）
 */
export function getVoicesByGender(gender: 'male' | 'female'): VoiceConfig[] {
  return Object.values(VOICE_LIBRARY).filter(v => v.category === gender && v.available !== false);
}

/**
 * 获取默认旁白音色
 */
export function getDefaultNarrationVoice(): VoiceConfig {
  return VOICE_LIBRARY.narration_male_yuanbo;
}

/**
 * 获取默认角色音色（动态慢配音）
 */
export function getDefaultDialogueVoice(): VoiceConfig {
  return VOICE_LIBRARY.male_youth_sunny;
}
