/* Every word on the page, in both languages. A missing word falls back to English. */
(function () {
'use strict';
const WORDS = {
  en: {
    title: 'Beasts by number', first: 'Growing the first one…', nogl: 'This browser cannot draw 3D here (WebGL2 is off or missing).', facts: (n, t, ms) => `${n} · ${t} triangles, grown in ${ms} ms`,
    view: 'The beast in its meadow. Drag to turn, scroll or pinch to come closer.', side: 'The numbers', code: n => `The whole animal in ${n} characters`, copy: 'Copy', copied: 'Copied', press: 'Press Ctrl+C', keep: 'Keep', keptNow: 'Kept',
    numbers: 'Numbers', done: 'Done', undo: 'Undo', redo: 'Redo', cross: 'Cross with…', cancel: 'Cancel', again: 'Another litter', wild: 'Surprise me', back: 'Back to all',
    pace: 'Pace', paces: ['Sit', 'Stand', 'Walk', 'Trot', 'Gallop'], hour: 'Time of day', hours: ['Noon', 'Dusk', 'Night'], show: 'What to show', modes: ['Drawn', 'Bones', 'Mesh'],
    group: 'Which animals', packs: { beasts: 'Beasts', cats: 'Cats', dogs: 'Dogs', kept: 'Kept' }, tabs: { Body: 'Body', Legs: 'Legs', Head: 'Head', Crown: 'Crown', Tail: 'Tail', Coat: 'Coat' },
    partner: n => `Choose a partner for ${n}`, litter: (a, b) => `${a} and ${b} had four cubs`, four: 'A litter of four', growing: n => `${n} is growing up`, bad: 'That code is not a beast, so nothing changed', other: '中文', otherLabel: '切换到中文',
    season: 'Season', seasons: ['Spring', 'Autumn', 'Snow', 'Rain'], sound: 'Sound', photo: 'Photo', friend: 'Add a friend', many: (a, n) => `${a} and ${n} others`, some: (n, all) => `The nearest ${n} of ${all} relatives came`, gather: 'Bring the whole family', send: n => `Send ${n} home`, sendAll: n => `Send all ${n} home`, ask: n => `Choose friends for ${n}`, two: (a, b) => `${a} and ${b}`,
    tip: 'Stroke the head to pet', tipTwo: 'Tap a friend\u2019s head to swap places', happy: n => `${n} is happy`, swapped: n => `Now you are with ${n}`,
    family: 'Family', familyOf: n => `${n}\u2019s family`, close: 'Close', noFamily: 'No relatives yet. Cross two animals and raise a cub: parents, grandparents and children gather here.', rename: 'Name', visit: 'Take to the meadow', remove: 'Remove', everyone: n => `Everyone you raised, named or kept (${n})`, parents: 'Parents', grand: 'Grandparents', great: 'Great-grandparents', cubs: 'Children', grandcubs: 'Grandchildren',
    shape: 'Shape of the picture', shapes: ['Wide', 'Square', 'Phone'], shoot: 'Take photo', leave: 'Done', caption: 'Name on photo', saveIt: 'Save picture', saved: 'Saved', hold: 'To save it, right-click the picture, or press and hold it on a phone.', noPhoto: 'This device could not make the picture.',
  },
  zh: {
    title: '数字异兽', first: '第一只正在生长…', nogl: '当前浏览器无法绘制 3D 画面（WebGL2 未开启或不受支持）。', facts: (n, t, ms) => `${n} · ${t} 个三角形，生长用时 ${ms} 毫秒`,
    view: '草原上的异兽。拖动旋转视角，滚动或双指缩放。', side: '数值', code: n => `整只动物，只要 ${n} 个字符`, copy: '复制', copied: '已复制', press: '请按 Ctrl+C', keep: '收藏', keptNow: '已收藏',
    numbers: '数值', done: '完成', undo: '撤销', redo: '重做', cross: '配对…', cancel: '取消', again: '再来一窝', wild: '随机一只', back: '返回全部',
    pace: '步态', paces: ['坐下', '站立', '行走', '小跑', '飞奔'], hour: '时间', hours: ['正午', '黄昏', '夜晚'], show: '显示方式', modes: ['成画', '骨骼', '网格'],
    group: '动物分类', packs: { beasts: '异兽', cats: '猫咪', dogs: '狗狗', kept: '收藏' }, tabs: { Body: '身体', Legs: '腿脚', Head: '头部', Crown: '耳角', Tail: '尾翼', Coat: '毛色' },
    partner: n => `为${n}选一个伴侣`, litter: (a, b) => `${a}和${b}生了四只幼崽`, four: '一窝四只', growing: n => `${n}正在长大`, bad: '这段代码无效，动物没有变化', other: 'English', otherLabel: 'Switch to English',
    season: '季节', seasons: ['春', '秋', '雪', '雨'], sound: '声音', photo: '拍照', friend: '找个伙伴', many: (a, n) => `${a}和${n}个伙伴`, some: (n, all) => `${all}位亲人中，最近的${n}位来了`, gather: '全家一起来', send: n => `送${n}回家`, sendAll: n => `送${n}个伙伴回家`, ask: n => `为${n}选一个伙伴`, two: (a, b) => `${a}和${b}`,
    tip: '摸摸它的头', tipTwo: '点一下伙伴的头，交换主角', happy: n => `${n}很开心`, swapped: n => `现在的主角是${n}`,
    family: '家谱', familyOf: n => `${n}的家谱`, close: '关闭', noFamily: '还没有亲人。给两只动物配对，再养大一只幼崽，父母、祖父母和孩子就会出现在这里。', rename: '名字', visit: '带到草原', remove: '移除', everyone: n => `你养大、起名或收藏过的动物（${n}）`, parents: '父母', grand: '祖父母', great: '曾祖父母', cubs: '孩子', grandcubs: '孙辈',
    shape: '画面比例', shapes: ['横幅', '方形', '手机'], shoot: '拍照', leave: '完成', caption: '照片上写名字', saveIt: '保存图片', saved: '已保存', hold: '要保存的话，请在图片上点右键，手机上请长按图片。', noPhoto: '这台设备无法生成图片。',
  },
};
const GENES = {
  age: '年龄', size: '体型', length: '背长', chest: '胸深', waist: '腰围', width: '体宽', leg: '腿长', bone: '腿粗', paw: '脚掌大小', hoof: '爪变蹄', sock: '袜子高度',
  neck: '颈长', lift: '颈部角度', head: '头部大小', snout: '吻长', muzzle: '吻部厚度', eye: '眼睛大小', slant: '眼角倾斜', ear: '耳长', earw: '耳宽', earout: '双耳间距', horn: '角长', curl: '角的弯曲', tines: '鹿角分叉',
  mane: '鬃毛长度', ruff: '胸毛', tails: '尾巴数量', tail: '尾长', fluff: '尾巴蓬松度', tuft: '尾端毛簇', raise: '尾巴高低', wing: '翼展',
  hue: '主色色相', sat: '主色浓度', light: '主色明度', hue2: '腹色色相', sat2: '腹色浓度', light2: '腹色明度', hue3: '斑纹色相', sat3: '斑纹浓度', light3: '斑纹明度', iris: '眼睛颜色', stripe: '条纹', glow: '夜光',
  cat: '狐脸变猫脸', fold: '折耳', shag: '毛长', point: '重点色', spot: '玫瑰斑', patch: '花斑', white: '腹色范围', pupil: '瞳孔大小', clip: '左耳剪耳', locket: '胸前白斑', dog: '狐脸变狗脸', tongue: '吐舌头', flop: '垂耳', roll: '尾巴卷曲', saddle: '背部黑鞍', mask: '黑面罩', brow: '眉斑', dots: '圆环变圆点', talon: '兽爪变龙爪', claw: '亮出爪子', hind: '后脚长度',
};
const NAMES = {
  'Ninetail': '九尾狐', 'Kirin': '麒麟', 'Moonwolf': '月狼', 'Drake': '飞龙', 'Hartwood': '林鹿', 'Dune cat': '沙丘猫', 'Snow hare': '雪兔',
  'Momo': '墨墨', 'Siamese': '暹罗猫', 'Ragdoll': '布偶猫', 'Maine Coon': '缅因猫', 'Persian': '波斯猫', 'British Shorthair': '英国短毛猫', 'Scottish Fold': '苏格兰折耳猫', 'Bengal': '孟加拉猫', 'Sphynx': '斯芬克斯猫', 'Munchkin': '曼基康猫', 'Dragon Li': '中国狸花猫', 'Japanese Bobtail': '日本短尾猫', 'Abyssinian': '阿比西尼亚猫',
  'Shiba Inu': '柴犬', 'Corgi': '柯基', 'Husky': '哈士奇', 'Golden Retriever': '金毛寻回犬', 'Labrador': '拉布拉多', 'German Shepherd': '德国牧羊犬', 'Border Collie': '边境牧羊犬', 'Beagle': '比格犬', 'Dalmatian': '斑点狗', 'Dachshund': '腊肠犬', 'Samoyed': '萨摩耶', 'Chinese Village Dog': '中华田园犬',
};
window.LANG = { WORDS, gene: (k, label, l) => l === 'zh' && GENES[k] || label, title: (n, l) => l === 'zh' && NAMES[n] || n };
})();
