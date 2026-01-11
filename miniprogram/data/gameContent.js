
// --- Layer 1: Static Location Database (Predefined) ---
export const LOCATION_DB = {
    'country_cn': {
        name: '中国',
        flag: '🇨🇳',
        cities: {
            'city_beijing': {
                name: '北京',
                coverImage: '/images/footprints/china-beijing.png',
                spots: {
                    'spot_cn_bj_palace': {
                        name: '故宫',
                        texts: {
                            explore: ["红墙的金瓦在夕阳下发光...", "遇见了一只宫猫..."],
                            writing: ["正在描绘角楼的轮廓..."]
                        }
                    },
                    'spot_cn_bj_hutong': { name: '胡同' },
                    'spot_cn_bj_greatwall': { name: '长城' }
                }
            },
            'city_shanghai': {
                name: '上海',
                coverImage: '/images/footprints/china-shanghai.png',
                spots: {
                    'spot_cn_sh_bund': { name: '外滩' },
                    'spot_cn_sh_wukang': { name: '武康路' },
                    'spot_cn_sh_yuyuan': { name: '豫园' }
                }
            },
            'city_chengdu': {
                name: '成都',
                coverImage: '/images/footprints/china-chengdu.png',
                spots: {
                    'spot_cn_cd_panda': { name: '大熊猫基地' },
                    'spot_cn_cd_park': { name: '人民公园' },
                    'spot_cn_cd_taikooli': { name: '太古里' }
                }
            },
            'city_xian': {
                name: '西安',
                coverImage: '/images/footprints/china-xian.png',
                spots: {
                    'spot_cn_xa_wall': { name: '古城墙' },
                    'spot_cn_xa_terracotta': { name: '兵马俑' },
                    'spot_cn_xa_nightcity': { name: '大唐不夜城' }
                }
            }
        }
    },
    'country_jp': {
        name: '日本',
        flag: '🇯🇵',
        cities: {
            'city_kyoto': {
                name: '京都',
                coverImage: '/images/footprints/japan-kyoto.jpg',
                spots: {
                    'spot_jp_kyo_kiyomizu': { name: '清水寺' },
                    'spot_jp_kyo_inari': { name: '伏见稻荷' },
                    'spot_jp_kyo_kamogawa': { name: '鸭川' }
                }
            },
            'city_tokyo': {
                name: '东京',
                coverImage: '/images/footprints/japan-tokyo.jpg',
                spots: {
                    'spot_jp_tyo_tower': { name: '东京塔' },
                    'spot_jp_tyo_shibuya': { name: '涩谷' },
                    'spot_jp_tyo_sensoji': { name: '浅草寺' }
                }
            },
            'city_hokkaido': {
                name: '北海道',
                coverImage: '/images/footprints/japan-hokkaido.png',
                spots: {
                    'spot_jp_hkd_otaru': { name: '小樽' },
                    'spot_jp_hkd_biei': { name: '美瑛' },
                    'spot_jp_hkd_hakodate': { name: '函馆' }
                }
            },
            'city_osaka': {
                name: '大阪',
                coverImage: '/images/footprints/japan-osaka.png',
                spots: {
                    'spot_jp_osa_dotonbori': { name: '道顿堀' },
                    'spot_jp_osa_castle': { name: '大阪城' },
                    'spot_jp_osa_usj': { name: '环球影城' }
                }
            }
        }
    },
    'country_fr': {
        name: '法国',
        flag: '🇫🇷',
        cities: {
            'city_paris': {
                name: '巴黎',
                coverImage: '/images/footprints/france-paris.jpg',
                spots: {
                    'spot_fr_par_tower': { name: '埃菲尔铁塔' },
                    'spot_fr_par_seine': { name: '塞纳河' },
                    'spot_fr_par_louvre': { name: '卢浮宫' }
                }
            },
            'city_provence': {
                name: '普罗旺斯',
                coverImage: '/images/footprints/france-provence.png',
                spots: {
                    'spot_fr_pro_valensole': { name: '瓦朗索尔' },
                    'spot_fr_pro_ajing': { name: '阿京' },
                    'spot_fr_pro_roussillon': { name: '红土城' }
                }
            },
            'city_msm': {
                name: '圣米歇尔山',
                coverImage: '/images/footprints/france-montstmichel.png',
                spots: {
                    'spot_fr_msm_abbey': { name: '修道院' },
                    'spot_fr_msm_bridge': { name: '古廊桥' },
                    'spot_fr_msm_cloister': { name: '修道院回廊' }
                }
            },
            'city_nice': {
                name: '尼斯',
                coverImage: '/images/footprints/france-nice.png',
                spots: {
                    'spot_fr_nic_bay': { name: '天使湾' },
                    'spot_fr_nic_oldtown': { name: '老城' },
                    'spot_fr_nic_promenade': { name: '英国人漫步' }
                }
            }
        }
    },
    'country_ch': {
        name: '瑞士',
        flag: '🇨🇭',
        cities: {
            'city_interlaken': {
                name: '因特拉肯',
                coverImage: '/images/footprints/switzerland-interlaken.png',
                spots: {
                    'spot_ch_int_jungfrau': { name: '少女峰' },
                    'spot_ch_int_grindelwald': { name: '格林德瓦' },
                    'spot_ch_int_lauterbrunnen': { name: '劳特布龙嫩' }
                }
            },
            'city_lucerne': {
                name: '卢塞恩',
                coverImage: '/images/footprints/switzerland-lucerne.png',
                spots: {
                    'spot_ch_luc_chapel': { name: '卡佩尔桥' },
                    'spot_ch_luc_lion': { name: '狮子纪念碑' },
                    'spot_ch_luc_pilatus': { name: '皮拉图斯山' }
                }
            },
            'city_zermatt': {
                name: '采尔马特',
                coverImage: '/images/footprints/switzerland-zermatt.png',
                spots: {
                    'spot_ch_zer_matterhorn': { name: '马特洪峰' },
                    'spot_ch_zer_lake': { name: '高山湖' },
                    'spot_ch_zer_glacier': { name: '冰川天堂' }
                }
            },
            'city_zurich': {
                name: '苏黎世',
                coverImage: '/images/footprints/switzerland-zurich.png',
                spots: {
                    'spot_ch_zur_bahnhof': { name: '班霍夫大街' },
                    'spot_ch_zur_lindenhof': { name: '林登霍夫山' },
                    'spot_ch_zur_lake': { name: '苏黎世湖' }
                }
            }
        }
    }
};

// --- Layer 2: Static Event Database (Collection Items) ---
// eventName: Scenic/Object description (e.g. "The Red Tower").
export const EVENT_DB = [
    // China - Beijing
    { id: 'CN_BJ_01', spotId: 'spot_cn_bj_palace', eventName: '红墙一角' },
    { id: 'CN_BJ_02', spotId: 'spot_cn_bj_hutong', eventName: '老树与灰瓦' },
    { id: 'CN_BJ_03', spotId: 'spot_cn_bj_greatwall', eventName: '远山的轮廓' },

    // China - Shanghai
    { id: 'CN_SH_01', spotId: 'spot_cn_sh_bund', eventName: '江边的钟声' },
    { id: 'CN_SH_02', spotId: 'spot_cn_sh_wukang', eventName: '梧桐下的光斑' },
    { id: 'CN_SH_03', spotId: 'spot_cn_sh_yuyuan', eventName: '曲折的回廊' },

    // China - Chengdu
    { id: 'CN_CD_01', spotId: 'spot_cn_cd_panda', eventName: '竹叶沙沙' },
    { id: 'CN_CD_02', spotId: 'spot_cn_cd_park', eventName: '盖碗茶的雾气' },
    { id: 'CN_CD_03', spotId: 'spot_cn_cd_taikooli', eventName: '熙攘的古街' },

    // China - Xi'an
    { id: 'CN_XA_01', spotId: 'spot_cn_xa_wall', eventName: '古老的城砖' },
    { id: 'CN_XA_02', spotId: 'spot_cn_xa_terracotta', eventName: '沉默的兵俑' },
    { id: 'CN_XA_03', spotId: 'spot_cn_xa_nightcity', eventName: '不夜城的灯火' },

    // Japan - Kyoto
    { id: 'JP_KYO_01', spotId: 'spot_jp_kyo_kiyomizu', eventName: '偶遇古老寺庙' },
    { id: 'JP_KYO_02', spotId: 'spot_jp_kyo_inari', eventName: '橙色的隧道' },
    { id: 'JP_KYO_03', spotId: 'spot_jp_kyo_kamogawa', eventName: '鸭川的午后' },

    // Japan - Tokyo
    { id: 'JP_TYO_01', spotId: 'spot_jp_tyo_tower', eventName: '红色的塔' },
    { id: 'JP_TYO_02', spotId: 'spot_jp_tyo_shibuya', eventName: '繁忙的十字路口' },
    { id: 'JP_TYO_03', spotId: 'spot_jp_tyo_sensoji', eventName: '雷门的灯笼' },

    // Japan - Hokkaido
    { id: 'JP_HKD_01', spotId: 'spot_jp_hkd_otaru', eventName: '运河边的雪' },
    { id: 'JP_HKD_02', spotId: 'spot_jp_hkd_biei', eventName: '孤独的树' },
    { id: 'JP_HKD_03', spotId: 'spot_jp_hkd_hakodate', eventName: '函馆的夜' },

    // Japan - Osaka
    { id: 'JP_OSA_01', spotId: 'spot_jp_osa_dotonbori', eventName: '霓虹倒影' },
    { id: 'JP_OSA_02', spotId: 'spot_jp_osa_castle', eventName: '巍峨的天守' },
    { id: 'JP_OSA_03', spotId: 'spot_jp_osa_usj', eventName: '飞翔的扫帚' },

    // France - Paris
    { id: 'FR_PAR_01', spotId: 'spot_fr_par_tower', eventName: '铁塔的轮廓' },
    { id: 'FR_PAR_02', spotId: 'spot_fr_par_seine', eventName: '塞纳河的波光' },
    { id: 'FR_PAR_03', spotId: 'spot_fr_par_louvre', eventName: '透明的金字塔' },

    // France - Provence
    { id: 'FR_PRO_01', spotId: 'spot_fr_pro_valensole', eventName: '紫色的海' },
    { id: 'FR_PRO_02', spotId: 'spot_fr_pro_ajing', eventName: '向日葵的微笑' },
    { id: 'FR_PRO_03', spotId: 'spot_fr_pro_roussillon', eventName: '红土的颜色' },

    // France - Mont Saint-Michel
    { id: 'FR_MSM_01', spotId: 'spot_fr_msm_abbey', eventName: '海上的孤岛' },
    { id: 'FR_MSM_02', spotId: 'spot_fr_msm_bridge', eventName: '通往天空的路' },
    { id: 'FR_MSM_03', spotId: 'spot_fr_msm_cloister', eventName: '静谧的回廊' },

    // France - Nice
    { id: 'FR_NIC_01', spotId: 'spot_fr_nic_bay', eventName: '蔚蓝海岸' },
    { id: 'FR_NIC_02', spotId: 'spot_fr_nic_oldtown', eventName: '彩色的集市' },
    { id: 'FR_NIC_03', spotId: 'spot_fr_nic_promenade', eventName: '棕榈树的影子' },

    // Switzerland - Interlaken
    { id: 'CH_INT_01', spotId: 'spot_ch_int_jungfrau', eventName: '云端的雪' },
    { id: 'CH_INT_02', spotId: 'spot_ch_int_grindelwald', eventName: '童话的小屋' },
    { id: 'CH_INT_03', spotId: 'spot_ch_int_lauterbrunnen', eventName: '飞流的瀑布' },

    // Switzerland - Lucerne
    { id: 'CH_LUC_01', spotId: 'spot_ch_luc_chapel', eventName: '湖上的廊桥' },
    { id: 'CH_LUC_02', spotId: 'spot_ch_luc_lion', eventName: '沉睡的狮子' },
    { id: 'CH_LUC_03', spotId: 'spot_ch_luc_pilatus', eventName: '陡峭的山色' },

    // Switzerland - Zermatt
    { id: 'CH_ZER_01', spotId: 'spot_ch_zer_matterhorn', eventName: '金色的山峰' },
    { id: 'CH_ZER_02', spotId: 'spot_ch_zer_lake', eventName: '倒影里的山' },
    { id: 'CH_ZER_03', spotId: 'spot_ch_zer_glacier', eventName: '冰川的呼吸' },

    // Switzerland - Zurich
    { id: 'CH_ZUR_01', spotId: 'spot_ch_zur_bahnhof', eventName: '车站的时钟' },
    { id: 'CH_ZUR_02', spotId: 'spot_ch_zur_lindenhof', eventName: '老城的俯瞰' },
    { id: 'CH_ZUR_03', spotId: 'spot_ch_zur_lake', eventName: '白帆点点' }
];

// --- Layer 3: Mock Content Generator (Healing Style) ---
export const MOCK_VARIANT_TEMPLATES = [
    '发了一会儿呆',
    '在路边看云',
    '和朋友慢慢走',
    '听到了风声',
    '晒了个懒腰',
    '收集一片阳光',
    '在这个角落停下',
    '心情是暖色的',
    '等到了一场日落'
];

export const MOCK_SUMMARY_TEMPLATES = [
    '今天没有赶路，只是在{spot}坐了很久。',
    '阳光很好，{spot}的空气是甜的。',
    '路过{spot}，觉得时间变慢了。',
    '把{spot}的风装进信封寄给你。',
    '在这里，好像烦恼都消失了。',
    '希望你也刚好看到这片天空。'
];

export const MOCK_CONTENT_TEMPLATES = [
    '我在{spot}发了很久的呆。\n\n什么都不做，只是看着人来人往，感觉也很好。\n\n{city}的风很温柔，希望也吹到了你那里。',
    '今天在{city}没有具体的目的地，\n\n走着走着就到了{spot}。\n\n阳光洒在身上暖洋洋的，\n\n突然很想把这份温暖寄给你。',
    '这里安静得能听到心跳的声音。\n\n在{spot}的角落里，\n\n我藏了一个小愿望，\n\n愿你每天都能睡个好觉。',
    '路过{spot}的时候，\n\n看到了一朵很好看的云。\n\n日子慢慢悠悠的，\n\n真好呀。'
];

// --- Layer 4: Generic Status Texts (Fallback) ---
export const GENERIC_TEXTS = {
    // 基础作息
    explore: [
        '这里的天气真不错...',
        '发现了一家很有趣的小店...',
        '路边的花开得很安静...',
        '阳光晒在背上暖洋洋的...',
        '走过这这个转角会是什么呢...'
    ],
    sleep: [
        '呼噜呼噜...Zzz...',
        '梦到了好吃的...',
        '今天的枕头很软...',
        '晚安，世界...',
        '星星也在睡觉...'
    ],
    rest: [
        '茶凉了...',
        '发呆中...',
        '看着夕阳慢慢落下...',
        '什么都不想做...',
        '整理一下背包...'
    ],
    solitude: [
        '翻看之前的照片...',
        '给明天做个计划...',
        '独处的时间很珍贵...'
    ],
    // 特殊状态
    writing: [
        '笔尖沙沙作响...',
        '在想该怎么跟你描述...',
        '这张邮票很好看...',
        '希望这封信不要寄丢了...'
    ],
    transit: [
        '窗外的风景一直在后退...',
        '晃晃悠悠...',
        '下一站会是哪里呢...',
        '云朵飘得好快...',
        '耳机里的歌很好听...'
    ],
    nap: [
        '闭目养神...',
        '小憩一下...',
        '嘘...稍微休息会...',
        '不要吵醒我...'
    ],
    // 切换状态
    farewell: [
        '打包好了行李...',
        '再见啦，这个城市...',
        '会怀念这里的味道的...'
    ],
    void: [
        '正在前往下一个国度...', // "漫游中"
        '跨越时区的飞行...',
        '地面上的灯火像星星...'
    ],
    arrival: [
        '刚落地，空气都不一样了...',
        '这里的人说话听不懂...',
        '你好，新世界...'
    ]
};
