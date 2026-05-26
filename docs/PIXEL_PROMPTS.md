# 古卷疑案像素图 Prompt

适用场景：
- 每部典籍 1 张封面图
- 每部典籍 1 张人物 sprite sheet（20 人）

建议统一参数：
- 尺寸：封面 `768x1024`，人物整版 `1024x1024`
- 风格：`true pixel art`, `hard edges`, `no anti-aliasing`, `limited palette`, `retro Chinese fantasy game UI`
- 输出要求：`plain white background` 或 `transparent background if supported`
- 负面词统一附加：

```text
negative prompt: realistic, semi-realistic, painterly, blurry, low detail, smooth shading, anti-aliased edges, 3d render, cinematic lighting, photorealistic, watercolor, oil painting, text, watermark, logo, cropped, duplicate character, broken limbs
```

通用前缀：

```text
true pixel art, 16-bit RPG sprite style, Chinese classical fantasy aesthetic, hard pixel edges, clean silhouette, readable facial features, limited color palette, high contrast clusters, crisp outline, no anti-aliasing, game-ready asset
```

## Batch 1
### 水浒疑案
封面：

```text
true pixel art cover art for a mobile detective puzzle game chapter pack, Liangshan marsh stronghold at night, torchlight, war banners, wooden hall, heroic outlaw atmosphere, bronze title plaque area at the top, mysterious crime dossier mood, ancient Chinese martial world, deep indigo sky, ember red accents, 16-bit RPG cover, vertical composition, ornate but readable, game cover layout, empty safe area for logo and buttons
```

人物整版：

```text
true pixel art character sprite sheet, 20 Chinese classical outlaw heroes from Water Margin, front-facing bust portraits, distinct identities, expressive faces, readable costumes, white background, 4 columns x 5 rows, evenly spaced, game-ready portrait icons, include: Song Jiang scholar-outlaw in dark robe, Lu Junyi noble warrior in pale armor, Wu Yong strategist with feather fan, Lin Chong spear master in dark armor, Lu Zhishen bald monk warrior, Wu Song fierce traveler, Li Kui black-bearded brute, Yang Zhi blue-faced warrior, Hua Rong archer, Chai Jin noble host, Dai Zong courier, Zhang Shun river fighter, Yan Qing handsome young rogue, Shi Xiu sharp-eyed swordsman, Sun Erniang tough tavern woman, Hu Sanniang female lancer, Shi Qian sneaky thief, Gongsun Sheng daoist mage, Li Jun river leader, Xie Zhen hunter hero, consistent scale, each portrait clearly different
```

### 三国疑云
封面：

```text
true pixel art cover art for a Chinese classical strategy mystery chapter pack, war map table in late Han Three Kingdoms era, candlelight, bamboo slips, command tokens, black lacquer desk, military intrigue, red and gold accents, stormy strategic atmosphere, vertical mobile game cover, premium retro RPG style, space reserved for title and UI
```

人物整版：

```text
true pixel art character sprite sheet, 20 famous Three Kingdoms figures, front-facing bust portraits, white background, 4 columns x 5 rows, game-ready icons, distinct age and costume differences, include: Cao Cao cunning warlord, Liu Bei benevolent ruler, Sun Quan young lord, Zhuge Liang with feather fan, Guan Yu long beard green robe, Zhang Fei fierce heavy beard, Zhao Yun white armor hero, Zhou Yu elegant commander, Lu Bu proud warrior with pheasant-feather helm, Diao Chan graceful court lady, Sima Yi calculating minister, Huang Zhong veteran general, Ma Chao western horse lord, Gan Ning river pirate general, Lu Xun young strategist, Xun Yu refined court advisor, Pang Tong disheveled genius, Xu Shu scholar strategist, Xiahou Dun one-eyed general, Zhang Liao stern commander
```

## Batch 2
### 红楼疑梦
封面：

```text
true pixel art cover art for an elegant Chinese mansion mystery chapter pack, Grand View Garden interior, moonlit corridor, silk screens, jade ornaments, scattered letters and perfume box suggesting a mystery, refined aristocratic Qing dynasty atmosphere, rosewood and muted gold palette, poetic but suspenseful, vertical mobile game cover, reserved title area
```

人物整版：

```text
true pixel art character sprite sheet, 20 Dream of the Red Chamber characters, front-facing bust portraits, white background, 4 columns x 5 rows, aristocratic Qing dynasty fashion, highly readable hairstyles and costume colors, include: Jia Baoyu delicate noble youth with jade, Lin Daiyu frail elegant girl, Xue Baochai dignified noble lady, Wang Xifeng sharp-eyed manager lady, Jia Yuanchun imperial consort, Shi Xiangyun cheerful noble girl, Jia Tanchun intelligent young lady, Jia Yingchun gentle quiet girl, Miaoyu aloof nun, Jia Xichun young artistic girl, Qin Keqing graceful beauty, Li Wan composed widow, Jia Qiaojie young girl, Grandmother Jia elderly matriarch, Liu Laolao rustic old woman, Qingwen proud maid, Xiren gentle maid, Zijuan caring maid, Ping'er capable maid, Yuanyang loyal maid
```

### 西游伏妖
封面：

```text
true pixel art cover art for a Chinese mythic fantasy mystery chapter pack, celestial court and demon clouds, scroll of evidence floating above, pagoda silhouette, fiery and mystical sky, monkey king mythic adventure mixed with detective mystery, gold cyan crimson palette, vertical retro RPG cover for mobile game, premium fantasy pixel art, safe title space
```

人物整版：

```text
true pixel art character sprite sheet, 20 Journey to the West gods and demons, front-facing bust portraits, white background, 4 columns x 5 rows, strong fantasy silhouettes, readable horns crowns halos and monster traits, include: Sun Wukong monkey king, Zhu Bajie pig warrior, Sha Wujing river monk, Tang Sanzang monk, White Bone Demon pale female demon, Bull Demon King horned king, Princess Iron Fan noble demon queen, Red Boy child fire demon, Guanyin bodhisattva, Nezha youthful deity, Erlang Shen with third eye, Taibai Jinxing old celestial envoy, Spider Demon alluring spider spirit, Golden-Winged Roc demon king, Black Bear Demon, Jade Rabbit spirit, Yellow Wind Demon, Silver Horn King, Gold Horn King, Zhenyuanzi immortal master
```

## Batch 3
### 封神迷局
封面：

```text
true pixel art cover art for a Chinese mythological war mystery chapter pack, divine altar, war banners, talismans, ancient battlefield clouds, celestial decree and sealed list glowing in the center, bronze jade palette, mythological strategy mystery mood, vertical mobile game cover, high-detail pixel art
```

人物整版：

```text
true pixel art character sprite sheet, 20 Investiture of the Gods characters, front-facing bust portraits, white background, 4 columns x 5 rows, rich mythic armor and daoist robes, readable divine artifacts, include: Jiang Ziya old strategist, Nezha lotus-born youth, Yang Jian handsome deity with third eye, Leizhenzi winged thunder being, Daji fox spirit beauty, King Zhou tyrant ruler, Shen Gongbao sly rival daoist, Wen Zhong stern grand preceptor, Huang Feihu armored general, Tu Xingsun short earth-diving warrior, Deng Chanyu female general, Su Hu noble lord, Zhao Gongming dark immortal, Yunzhongzi lofty immortal, Guangchengzi daoist master, Taiyi Zhenren immortal teacher, Puxian immortal, Wenshu immortal, Ju Liusun immortal, Randeng ancient lamp daoist
```

### 聊斋异闻
封面：

```text
true pixel art cover art for a Chinese supernatural literary mystery chapter pack, haunted study room at night, paper window, foxfire lanterns, ghostly calligraphy scroll, scholar desk with brush and case files, eerie but elegant Chinese supernatural atmosphere, teal gold moonlit palette, vertical mobile game cover, mysterious literary horror in retro pixel art
```

人物整版：

```text
true pixel art character sprite sheet, 20 Strange Tales from a Chinese Studio characters, front-facing bust portraits, white background, 4 columns x 5 rows, supernatural Chinese folklore style, readable ghost fox and scholar traits, include: Nie Xiaoqian ghost maiden, Ning Caichen scholar, Yan Chixia bearded swordsman, Black Mountain Demon king, Yingning fox girl, Xi Fangping wronged spirit, Painted Skin demon, Wang Liulang water ghost, Qingfeng fox immortal, Judge Lu underworld magistrate, Huaguzi flower spirit maiden, Xin Shisiniang fox heroine, Pianpian celestial lady, Liancheng tragic noblewoman, Bai Qiulian fish spirit, A Xiu fox sister, Xiao Cui fox girl, righteous mouse spirit, Cricket spirit, Tian Qilang righteous warrior
```

## 封面页补充指令
如果模型容易画成普通插画，封面 prompt 末尾再追加：

```text
pixel art only, visible pixel clusters, retro handheld game cover, no smooth gradient, no painterly brushwork, no modern graphic design, no realistic lighting, no letters, no typography, no text fragments, no calligraphy marks, do not generate any glyph-like shapes
```

## Sprite Sheet 补充指令
如果模型容易把 20 个人画乱，人物整版 prompt 末尾追加：

```text
strict sprite sheet layout, exactly 20 separate portraits, no overlap, consistent size, centered composition in each cell, each character isolated, white background, export-ready
```
