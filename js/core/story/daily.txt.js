// 季節・街・仲間・できごと
export default `
== tw_minato_1 who=minato
#library day
minato normal「この席、野球の棚がいちばんよく見えるんです。……偶然です。{名}さんの席も取ってあるのは」
? ありがたく座る | love.minato+6
minato shy「……三十分、だれも来ない確率を計算していました。外れてよかったです」
? おすすめの本を聞く | love.minato+7 tc+6
minato smile「『四割打者の孤独』。七回読みました。八回目は、感想を聞きながら読みたいです」
/

== tw_minato_2 who=minato
#library dusk
みなとが、背のびをして棚のいちばん上に手をのばしていた。
minato normal「あと四センチです。自力で届く予定です。……三年以内には」
? 取ってあげる | love.minato+6
minato shy「……ありがとうございます。四センチ、いただきました」
? 踏み台になる | love.minato+4 pw+8 mood+1
minato surprise「人間を踏み台にするのは、統計的にも道義的にもよくありません」
/

== tw_minato_3 who=minato
#library day
minato serious「問題です。私が今日、いつもとちがうところはどこでしょう」
? 眼鏡のふち | love.minato+7
minato surprise「……正解です。〇・五ミリ細くしました。気づかれる確率は四パーセントでした」
? 髪型 | love.minato+3
minato pout「不正解です。……でも、三センチ切ったのは先週なので、半分正解にします」
? 機嫌がいい | love.minato+6 mood+1
minato shy「……それは、問題の中にふくめていませんでした」
/

== tw_akari_1 who=akari
#river day
akari joy「おーい！　ちょうどよかった、伴走して！　三周勝負！」
? 本気で走る | love.akari+7 rn+8 hp-6
akari joy「はっや！　でも最後の直線、わたしのほうが声は大きかったよね？」
? 並んでゆっくり走る | love.akari+7
akari smile「……こういう速さも、いいね。景色が、ちゃんと見える」
/

== tw_akari_2 who=akari
#river day
あかりが、草むらに向かって応援のポーズをきめていた。
akari surprise「あっ。……えっと、野良猫が木から降りられなくて。応援してたの。降りられたよ！」
? 猫にも効くんだ | love.akari+6 mood+1
akari joy「効くよ！　猫にも、カエルにも、二日酔いのお父さんにも！」
? 自分にもお願い | love.akari+8
akari shy「……もう、いつもしてるってば」
/

== tw_akari_3 who=akari
#river dusk
akari normal「はい、おにぎり！　具は当たりとはずれがあります！」
? 大きいほうを選ぶ | love.akari+5 hp+12
シャケだった。
akari joy「当たり！　はずれは……わたしのほう。チョコレートでした……うう」
? 小さいほうを選ぶ | love.akari+8 hp+5
チョコレート味だった。だまって全部食べた。
akari surprise「え、食べたの！？　……ふふ。やっぱり、優しいんだ」
/

== tw_sumire_1 who=sumire
#hall day
sumire normal「この鍵盤、ここだけ少し重いのですわ。きっと、たくさんの子どもが『ド』を鳴らしたから」
? ドを鳴らしてみる | love.sumire+7
sumire smile「まあ、いい『ド』。迷いがありませんわ。……なんて、少し先生ぶってしまいました」
? 猫ふんじゃったをひく | love.sumire+6 mood+1
sumire joy「まあ、名曲！　伴奏をつけますわね。ウィーン風に！」
/

== tw_sumire_2 who=sumire
#hall dusk
sumire surprise「あなた！　たいへんです。わたくし、自動改札に、はさまれました」
? 切符の入れかたを教える | love.sumire+7
sumire normal「まあ、裏でも表でもいいのですか。……人生も、そうだと助かりますのに」
? 一緒にはさまる | love.sumire+6 mood+1
駅員さんに、二人そろっておこられた。すみれは一日じゅう楽しそうだった。
/

== tw_sumire_3 who=sumire
#hall day
sumire normal「ひとつ質問が。なぜ野球のみなさまは、あんなに土をさわるのですか？」
? 落ちつくから | love.sumire+7 mn+6
sumire smile「わたくしが、ひく前に鍵盤をなでるのと同じですわね。……急に、近くなりました」
? おいしいから | love.sumire+5 mood+1
sumire surprise「おいしい……！？」
翌日、すみれから「苦いですわ」と連絡が来た。あわてて訂正した。
/

== tw_rin_1 who=rin
#shop day
rin normal「ん。そこの木、持ってみな。どっちが重い？」
? 右 | love.rin+6
rin smile「……当たり。三グラム差だよ。いい手してる」
? 同じに感じる | love.rin+5 tc+6
rin side「正直でよろしい。わかるようになるまで、通いな」
? どっちも軽い | love.rin+4 pw+8
rin side「はいはい、力じまん。じゃあ、そこの丸太も運んどいて」
/

== tw_rin_2 who=rin
#street dusk
買い出しのりんと、商店街でばったり会った。
rin side「……なんだよ。職人だって、コロッケくらい食う」
? 一緒に食べる | love.rin+7 hp+8
rin smile「熱っ。……ふふ、あんたも舌、やけどしたろ。顔でわかる」
? 荷物を持つ | love.rin+7 pw+6
rin shy「……悪いね。その、片方だけでいいよ。……もう片方は、あいてるし」
/

== tw_rin_3 who=rin
#shop dusk
りんが、近所の子どもの小さなグラブを直していた。
rin smile「はい、できた。ボール、こわくなくなるおまじない、入れといたから」
? おまじないって？ | love.rin+7
rin side「……ひもを、少しゆるくしただけ。手がすべって痛くないように。……内緒だよ」
? 優しいんだな | love.rin+7
rin shy「は？　う、うるさい。次はあんたのひも、ぎちぎちに締めてやる」
/

== sh_1
#shrine day
長い石段を、一段ずつ数えながらのぼった。三百六十五段。
? おみくじを引く | %55 mood+2 mn+8
『大吉。待ち人、すでに隣にあり』
!! mood-1 mn+16
『凶。転ぶ』。帰り道、本当に転んだ。でも、気が引きしまった。
? 石段をもう一往復 | rn+18 hp-14
ひざが笑った。神様も、たぶん笑っていた。
/

== sh_2
#shrine day
sogen normal「……奇遇ですね。となりは寺ですが、こちらの落ち葉も、はくことにしています」
? 一緒にはく | bond.sogen+12 mn+8
はき終わるころには、頭の中の雑音もきれいになくなっていた。
? 悩みを聞いてもらう | bond.sogen+10 mood+1
sogen smile「悩みは、落ち葉と同じ。はいても、また落ちます。だから、毎日はくのです」
/

== sh_3
#shrine day
境内で、黒部理事が一人、手を合わせていた。
kurobe surprise「……見なかったことに。いえ、野球とは関係のない願いごとです」
絵馬の字が、ちらりと見えた。『潮ノ宮、一勝』。
+ mn+12 mood+1
見なかったことにした。

== ask_fes kind=season
#shrine dusk
七月の終わり。神社の夏祭りの日だ。だれと行こう？
?who fes 26

== ask_xmas kind=season
#xmas night
十二月。街に灯りがともった。クリスマスの夜を、だれとすごそう？
?who xm 34

== fes_mates kind=season | 全員集合の夏祭り
#fest night
daigo joy「焼きそば五つ！　いや十！　おれのぶんは別で！」
hayate joy「金魚すくい、足の速さで勝負っす！　……関係なかったっす！」
reiichi surprise「これが、綿あめ……！　雲を売っているのかい！？」
+ mood+1 hp+15 bond.daigo+7 bond.hayate+7 bond.reiichi+7 bond.sogen+7
sogen smile「……花火の音は、鐘に似ています」

== fes_minato kind=season who=minato | 花火の統計
#fest night yukata
minato shy「浴衣の着用率、会場の三十一パーセント。……私も、少数派ではありませんので」
? すごく似合ってる | love.minato+12
minato shy「……っ。いまの発言は、記録しました。日付と、時刻つきで」
? 赤い帯、試合でも見つけやすそう | love.minato+10
minato surprise「…………そこに気づく確率は、〇・三パーセントと見積もっていました」
/
花火が上がるたび、みなとは小さく数をかぞえていた。いつのまにか、数えるのをやめていた。

== fes_akari kind=season who=akari | りんごあめ半分こ
#fest night yukata
akari joy「見て見て、浴衣！　いつもより二割、おしとやかです！」
? 一割くらいかな | love.akari+9 mood+1
akari pout「もー！　……ふふ、じゃあ残りの一割は、来年までに準備しとくね」
? 見とれてた | love.akari+12
akari shy「へっ！？　……う、うわー、花火！　花火見よ、花火！」
まだ、上がっていなかった。
/
りんごあめを半分こ。あかりが「たーまやー！」とさけぶと、まわりの人がみんなつられた。

== fes_sumire kind=season who=sumire | 音のおくれる花火
#fest night yukata
sumire normal「光ってから、音まで二秒。……花火は、七百メートル先でひかれている打楽器ですのね」
? こっちの声はすぐ届く | love.sumire+12
sumire shy「……ええ。いちばん近くの音が、いちばん胸にひびきます」
? 迷子にならないように手を | love.sumire+11
sumire surprise「まあ。……では、右手をお貸ししますわ。大事な手なので、やさしくお願いしますね」
/
すみれは、金魚すくいの紙が破れる音まで気に入っていた。

== fes_rin kind=season who=rin | 射的の名人
#fest night yukata
rin side「……なに見てんの。母さんの浴衣だよ。笑ったら帰る」
? 笑うわけない。きれいだ | love.rin+12
rin shy「……っ、ばっ、ばか。……射的！　射的やるよ！」
? 射的で勝負しよう | love.rin+10 mood+1
rin smile「職人の目をなめんなよ。……あ、外した。いまのは、あんたが笑ったせい」
/
帰り道、りんの下駄の鼻緒が切れた。直しながら、二人でゆっくり歩いた。

== xm_mates kind=season | 野球部のクリスマス
#club night
daigo joy「ケーキは手作りだ！　直径五十センチだ！」
reiichi smile「シャンパンはだめかい？　では、特別に取り寄せた……サイダーだ」
+ hp+30 mood+1 bond.daigo+6 bond.reiichi+6 bond.sogen+6 bond.hayate+6
hayate joy「来年は彼女と過ごすっす！　……来年こそは！」
sogen smile「……メリー・クリスマス。寺ですが」

== xm_minato kind=season who=minato | 赤い糸のマフラー
#xmas night coat
minato shy「プレゼントです。手編みのマフラー、目の数は四千二百五十六。……一か所だけ、まちがえました」
? どこ？ | love.minato+10
minato shy「教えません。……探すあいだ、使ってもらえるので」
? お返しにスコアブックを | love.minato+12
新品のスコアブック。最初のページに『{名}と、みなと』と書いておいた。
minato surprise「…………これは、何の試合の記録に、使うものですか」
/
ツリーの灯りが、眼鏡に小さく映っていた。

== xm_akari kind=season who=akari | 白い息のコール
#xmas night coat
akari joy「メリークリスマース！　見て、息が白い！　声が見えるよ！」
? 見えた声、受けとった | love.akari+12
akari shy「……じゃあ、小さい声でも見えちゃうね。……だいじなことは、まだ言わないでおく」
? 手袋を片方貸す | love.akari+11
akari shy「片方ずつ……。じゃあ、あいてるほうの手は、どうしよっか」
/
二人で食べたケーキは、いちごが七つ。あかりは、三つと四つで真剣になやんでいた。

== xm_sumire kind=season who=sumire | 聖夜の即興曲
#xmas night coat
sumire smile「今夜は、街じゅうが少しずつちがう高さで鳴っていますわ。鈴も、足音も、あなたの息も」
? 一緒に歌う | love.sumire+11 mood+1
音がはずれた。すみれは、はずれた音のほうに伴奏を合わせてくれた。
? 指先が冷たそうだ | love.sumire+12
カイロを渡すと、すみれは両手でつつんで、目をとじた。
sumire shy「……これは、あたたかい長調ですわ」
/
雪の広場のピアノで、すみれは一曲だけひいた。今夜かぎりの、名前のない曲だった。

== xm_rin kind=season who=rin | 木彫りのお守り
#xmas night coat
rin side「……はい。クリスマスとかじゃなくて、端材が余ったから」
木彫りの小さなボールだった。縫い目が、一針ずつ彫ってある。
? 縫い目、百八つある | love.rin+12
rin surprise「……数えたの？　……ふうん。……彫るの、三週間かかった。端材だけど」
? 一生大事にする | love.rin+11
rin shy「一生って、簡単に言うな。……木は、長生きなんだからね」
/
りんの指には、新しいばんそうこうが三つあった。

== newyear kind=season | 初もうで
#shrine day coat
年が明けた。
[!lover]daigo joy「あけまして！　野球部恒例、石段ダッシュからのお汁粉だ！」
[lover.minato]minato smile「あけましておめでとうございます。今年の目標は、昨年比一二〇パーセントの……その、いろいろです」
[lover.akari]akari joy「あけましておめでとー！　神様にもコールしとく？　せーの！」
[lover.sumire]sumire smile「あけましておめでとうございます。お賽銭の音、今年はレから始まりましたわ」
[lover.rin]rin normal「あけましておめでと。……なに、その顔。着物くらい着るよ、正月は」
? 日本一を願う | pw+8 tc+8 mood+1
絵馬に大きく『日本一』と書いた。
? みんなの健康を願う | hp+30 mn+10
[lover]+ love.lover+4
となりの絵馬にも、同じことが書いてあった。
? おみくじを引く | %50 all+6
『大吉。長き道、星が照らす』
!! mn+20
『末吉。急がば走れ』……それは、急いでいるのでは？
/

== valentine kind=season | バレンタイン
#gate day coat
二月十四日。校門のあたりが、なんとなく落ちつかない。
*each val 20
hayate sad「……先輩。おれ、妹からの一個っす。毎年、同じやつっす」

== val_minato kind=val who=minato
minato shy「糖分は、試合前の集中力に有効です。……これは部の備品ではなく、私物です」
+ love.minato+5 tc+8 flag.ch_minato flag.choco

== val_akari kind=val who=akari
akari joy「はいっ、チョコ！　失敗したやつは全部わたしが食べたから、これは成功したやつ！」
+ love.akari+5 rn+8 flag.ch_akari flag.choco

== val_sumire kind=val who=sumire
sumire shy「チョコレートを鍵盤の形にしましたの。……『ソ』と『ス』と『キ』が……いえ、なんでもありませんわ」
+ love.sumire+5 mn+8 flag.ch_sumire flag.choco

== val_rin kind=val who=rin
rin side「ほら。型から削った。……チョコじゃなくて、型のほうが本気ってどういうことだって？　うるさい」
+ love.rin+5 pw+8 flag.ch_rin flag.choco

== white kind=season | ホワイトデー
#street day coat
三月十四日。もらったチョコのお返しをしなくては。
? 手作りクッキーを焼く | love.choco+9 hp-12
宗玄の寺の台所を借りて、夜中まで焼いた。形はともかく、気持ちは伝わったらしい。
? 評判の店でそろえる | love.choco+7 yen-2500
大吾おすすめの店に、開店前からならんだ。
? すっかり忘れていた | love.choco-8 mn+5
その日の夕方、はやてに「先輩、それはまずいっす」と真顔で言われた。
/

== bd_minato kind=bd who=minato | みなとの誕生日
#library dusk
十一月三日。みなとの誕生日だ。
?gift minato
minato shy「誕生日を覚えていた確率は、三十八パーセントと予想していました。……低く見積もって、ごめんなさい」

== bd_akari kind=bd who=akari | あかりの誕生日
#river dusk
六月六日。あかりの誕生日だ。
?gift akari
akari joy「今日は、わたしが応援される日！　ね、一回だけコールして！　……えへへ、もう一回！」

== bd_sumire kind=bd who=sumire | すみれの誕生日
#hall dusk coat
二月二十日。すみれの誕生日だ。
?gift sumire
sumire shy「年をひとつ重ねるたびに、音が少し低くなる気がしますの。……今年の音は、とてもあたたかいですわ」

== bd_rin kind=bd who=rin | りんの誕生日
#shop dusk
九月八日。りんの誕生日だ。
?gift rin
rin shy「……だれに聞いたの、誕生日。……べつに。工房の暦に、自分で丸つけてただけだし」

== lonely1 kind=lover
#room night
最近、恋人とゆっくり話していない。携帯に、短いメッセージが来ていた。
[lover.minato]minato sad「最後の会話から、九十日です。……数えていたわけではありません。数えていました」
[lover.akari]akari sad「……ねえ、元気？　わたしは元気だよ。……うそ。ちょっとだけ、元気ない」
[lover.sumire]sumire sad「お部屋の時計が、このごろ大きな音で鳴りますの。……お忙しいのは、わかっていますわ」
[lover.rin]rin side「……べつに用はない。……用がないと、連絡しちゃだめなわけ？」
? すぐ電話する | love.lover+8 mood+1
声を聞いたら、つかれが半分になった。もっと早く、こうすればよかった。
? 今度の休みに会おう | love.lover+4
約束した以上、ちゃんと守らないといけない。
? 練習でいそがしい、と返す | love.lover-12
画面の『既読』の文字だけが、いつまでも光っていた。
/

== lonely2 kind=lover
#gate dusk
校門の前に、恋人が立っていた。笑っていない。
[lover.minato]minato pout「連絡の間隔が、三回続けてのびています。これは、偶然ではなく傾向です」
[lover.akari]akari pout「応援って、一方通行でも平気だと思ってた。……彼女は、平気じゃないみたい」
[lover.sumire]sumire sad「休符が、少し長すぎますわ。……曲が終わったのかと、思ってしまいます」
[lover.rin]rin pout「手入れしない道具がどうなるか、教えたよね。……人も、同じだよ」
? 心から謝る | love.lover+6 mn+8
何も言い訳をしなかった。少しの沈黙のあと、手をつないで帰った。
? 言い訳をする | love.lover-14
言えば言うほど、相手の顔が遠くなっていった。
/

== jealous kind=lover
#street dusk
ほかの人と出かけていたことが、恋人の耳に入った。
[lover.minato]minato serious「目撃情報が三件。時刻も場所も一致しています。……説明の機会を、三分あげます」
[lover.akari]akari sad「……楽しかった？　あはは、わたし、こういうときの応援の言葉、持ってないや」
[lover.sumire]sumire sad「知らない方との、連弾のうわさを聞きましたの。……聞こえなければ、よかったのに」
[lover.rin]rin serious「商店街なめんなよ。全部、筒抜けだから。……で、だれ」
? 正直に謝る | love.lover-10 sus-1
長い話し合いになった。最後に、小指だけつないだ。もう、二度としない。
? ごまかす | %25 love.lover-2 sus-1
奇跡的に信じてもらえた。胸が、ちくりと痛んだ。
!! love.lover-26 mood-1 sus-1
うそは、五秒で見ぬかれた。
/

== breakup kind=lover
#river dusk
川のほとりで、恋人が静かに切りだした。
[lover.minato]minato sad「ずっと、計算をやり直していました。……何度やっても、同じ答えになるんです」
[lover.akari]akari sad「あのね。……笑って言おうと思ったのに、だめだ。今日は、うまく声が出ないや」
[lover.sumire]sumire sad「終わりの音を、わたくしがひきますわ。……あなたに、ひかせたくないので」
[lover.rin]rin sad「……もう、直せないかもね。これ。……割れる前に、置いていくよ」
? 引きとめる | %45 love.lover+20 mood+1
涙でぐちゃぐちゃになりながら、もう一度だけ、と言ってくれた。
!! part mood-2 mn+25
伸ばした手は、とどかなかった。川の音だけが残った。
? 「いままで、ありがとう」 | part mood-1 mn+30
相手は、最後に少しだけ笑った。友だちには、もどれるだろうか。
/

== m_daigo_1 who=daigo | 大吾スペシャル
#club night
daigo joy「食え！　大吾スペシャル！　からあげ、ハンバーグ、とんかつ、のせ放題丼！」
? 完食する | hp+30 pw+10 bond.daigo+8
daigo smile「いい食いっぷりだ。……お前、去年よりずっと顔色いいぞ」
? 半分こする | hp+18 bond.daigo+12
daigo joy「半分！？　おれのめしを分ける相手は、親友だけって決めてるんだ。……お前、親友な！」
/
+ mstep.daigo+1

== m_daigo_2 who=daigo | 定食屋のカウンター
#cafe night
大吾の実家の定食屋。客は、{名}ひとりだった。
daigo normal「親父が腰をやってな。卒業したら、おれが継ぐ。……だから、野球は大学までだ」
? 大吾の捕球が好きだ | bond.daigo+12 mn+10
daigo shy「……なんだよ急に。照れるだろ。……ありがとな。最後まで、いい音させてやるよ」
? 店の名前を全国区にしよう | bond.daigo+12 mood+1
daigo joy「おっ、いいな！　全国優勝記念定食！　お前の名前もつけるぞ！」
/
+ mstep.daigo+2 hint.arch/heavy+1

== m_daigo_3 who=daigo | 最高のミットの音
#ground dusk
二人だけのグラウンド。もう何千球目か、わからない。
daigo serious「一球だけ、本気で来い。……今日のは、一生覚えとくから」
ズバン、と海まで届くような音がした。
daigo sad「……ははっ。手が、しびれて。……目まで、しびれてきやがった」
+ mstep.daigo+3 hint.arch/heavy+2 pw+20 bond.daigo+10

== m_hayate_1 who=hayate | 朝四時の港
#sea dusk
hayate joy「先輩！　とれたてのアジ、いります？　野球部の人数ぶんあるっす！」
? 港まで競走しよう | rn+16 hp-10 bond.hayate+10
hayate joy「漁師の足腰、なめないでほしいっす！　……先輩、速っ！」
? みんなで朝めしにしよう | hp+25 bond.hayate+10 bond.daigo+4
大吾が三枚におろすのを、全員で拍手しながら見守った。
/
+ mstep.hayate+1

== m_hayate_2 who=hayate | 盗塁の秘密
#ground day
hayate serious「先輩だけに教えるっす。盗塁のこつは……相手の投手の、くしゃみのタイミングっす」
? まじめに教えて | rn+14 bond.hayate+8
hayate normal「……すいません。ほんとは左足のかかとっす。かかとが上がったら、もう投げるしかないんで」
? くしゃみ待ちで走ってみる | bond.hayate+12 mood+1
三回ともアウトだった。四回目、本当にくしゃみをしたので成功した。
/
+ mstep.hayate+2 hint.steal/iron+1

== m_hayate_3 who=hayate | 追い風になる
#ground dusk
hayate normal「おれ、来年からキャプテンに指名されたっす。……先輩のせいっすよ」
hayate smile「足が速いだけのやつを、引きとめてくれたから。今度はおれが、だれかの追い風になるっす」
+ mstep.hayate+3 hint.steal/iron+2 rn+20 bond.hayate+10
海からの風が、二人の背中を押していった。

== m_reiichi_1 who=reiichi | 泥んこ御曹司
#ground day
reiichi joy「見てくれ、この泥を！　三万円の靴下が、完全にだめになったよ！」
? 似合ってる | bond.reiichi+12 mood+1
reiichi shy「……ふっ。人生で、いちばんうれしいほめ言葉だ」
? 洗いかたを教える | bond.reiichi+10 df+10
部室の水道で、二時間かけて固形せっけんの使いかたを教えた。麗一は感動していた。
/
+ mstep.reiichi+1

== m_reiichi_2 who=reiichi | 練習マシン、到着
#ground day
トラックから、見たこともない大きさの練習マシンがおろされた。
reiichi normal「父の金じゃない。ぼくの車と、時計と、ヨットを売った。……ヨットは、少し惜しかったかな」
? 大事に使わせてもらう | bond.reiichi+10 flag.machine coach+3
reiichi smile「こわれるまで使ってくれ。道具は、使われてこそだろう？」
? お前も一緒に使うんだぞ | bond.reiichi+14 flag.machine
reiichi shy「……ああ。それが、いちばん欲しかったんだ」
/
打ちこみ・投げこみと、ノック・変化球の練習レベルが上がった。
+ mstep.reiichi+2 hint.glove/sharp+1

== m_reiichi_3 who=reiichi | 父への手紙
#club dusk
reiichi normal「父が、試合を見にきていたよ。三塁側の、いちばん安い席で」
reiichi sad「『下手だった。だが、一度も下を向かなかった』と。……二十一年で、初めてほめられた」
+ mstep.reiichi+3 hint.glove/sharp+2 df+20 bond.reiichi+10
reiichi smile「きみが、あの杭まで走らせてくれたおかげだ。……ありがとう、友よ」

== m_sogen_1 who=sogen | 座禅の時間
#shrine dusk
sogen normal「目をとじて。……何が聞こえますか」
? 波の音 | mn+16 bond.sogen+10
sogen smile「……よい耳です。波は、二度と同じ形では来ない。投手の球も、同じこと」
? 自分の腹の音 | mood+1 bond.sogen+12 hp+10
sogen smile「……お汁粉に、しましょう」
/
+ mstep.sogen+1

== m_sogen_2 who=sogen | 怒ったことのない男
#club dusk
相手チームのやじに、宗玄だけが静かだった。
sogen normal「怒っていないのではありません。……バットに、預けてあるのです」
? その預けかた、教えてほしい | mn+14 bond.sogen+10
sogen normal「息をはいて、三つ数える。四つ目に、球が来ます」
? 次の打席、見てる | bond.sogen+12 mood+1
次の打席で、宗玄はだまって柵の外まで運んだ。だまって一周して、だまって座った。
/
+ mstep.sogen+2 hint.clutch/pinch+1

== m_sogen_3 who=sogen | 鐘の音
#shrine dusk
sogen normal「わたしは寺を継ぎます。……ですが、ひとつだけ、煩悩が残りました」
sogen smile「あなたと、もう一試合。……それだけです」
ゴーン、と鐘が鳴った。胸の奥まで、まっすぐにひびいた。
+ mstep.sogen+3 hint.clutch/pinch+2 mn+20 bond.sogen+10

== m_yukimura_1 who=yukimura | 監督の素振り
#ground night
消灯後のグラウンドで、監督が一人、バットを振っていた。
yukimura surprise「……見たな。まあいい。お前の欠点を、自分の体で確かめていた」
? 教えてください | tc+16 bond.yukimura+10
yukimura normal「腰が、〇・一秒早い。それだけだ。それだけが、いちばんむずかしい」
? 監督、まだ現役でいけますよ | bond.yukimura+14
yukimura side「おだてても、明日のメニューはへらない。……二割だけ、へらす」
/
+ mstep.yukimura+1 coach+4

== m_yukimura_2 who=yukimura | 二十三番の弁当
#dugout day
yukimura normal「早起きして作りすぎた。食え。……文句は受けつけない」
ふたをあけると、いびつな玉子焼きで『必勝』と書いてあった。必の点が、ひとつ足りない。
? おいしいです | hp+30 bond.yukimura+10
yukimura shy「……そうか。娘には、不評なんだがな」
? 点がひとつ足りません | bond.yukimura+12 mood+1
yukimura surprise「なに。……最後の一点は、お前が取ってこい」
/
+ mstep.yukimura+2 hint.tough/finish+1

== m_yukimura_3 who=yukimura | 背番号のゆくえ
#club dusk
監督のロッカーから、色のあせた日の丸のユニフォームが出てきた。
yukimura smile「私の最後の一球は、だれにも話さなかった。だが、お前には見せておく」
ボールには、にじんだ文字で『まだ投げたい』と書いてあった。
yukimura serious「続きは、お前たちに任せた。……頼んだぞ」
+ mstep.yukimura+3 hint.tough/finish+2 all+6 bond.yukimura+10 coach+8

== e_rocket kind=random | 理論上は飛びます
#lab day
hakase joy「待っていたよ、被験者くん！　ロケット研究会の宙野だ！　この加圧マシン、理論上は筋力が三倍になる！」
hakase normal「理論上は、ね。成功率は……うん、まあ、半分くらい！」
? 乗ってみる | %50 pw+45 rn+25 mood+1 scout+5
ごう音とともに、体が三センチ浮いた。……おりると、信じられないくらい体が軽い！
hakase joy「成功だ！　論文に名前をのせておくよ！」
!! hurt+5 hp-40 mood-1 mn+20
ボン、と音がして、天井に穴があいた。
hakase surprise「あー……理論のほうを、直しておくね！」
? 全力で逃げる | rn+12
hakase side「おや、いい逃げ足だ。データをとっておこう」
/

== e_rocket2 kind=random if=t>30 | 二号機
#lab night
hakase joy「やあ！　改良したよ！　今度は変化と技の回路だ！　成功率は六割！」
? もう一度乗る | %60 tc+45 df+35 mood+1
指先の感覚が、一本ずつ数えられるほどするどくなった！
!! hurt+4 hp-40 mn+20
今度は壁に穴があいた。風通しは、よくなった。
? 見学だけする | mn+10 tc+6
ロケットの軌道の話は、変化球の話によく似ていた。
/

== e_rain kind=random
#club day
雨でグラウンドが使えない。
? ろうかを走る | rn+16 hp-8
学生課の人に、二回おこられた。
? 道具をみがく | mn+12 df+6 coach+2
雨の音を聞きながら、全員で道具をみがいた。悪くない時間だった。
? 昼寝する | hp+32
屋根を打つ雨の音は、世界一の子守歌だ。
/

== e_exam kind=random if=t>4
#library night
試験前夜。教科書が、まだ一ページもひらかれていない。
? 徹夜する | %70 mn+22 hp-22
ぎりぎり合格！　教授に「執念を感じる答案」と言われた。
!! mood-1 hp-26 coach-3
開始五分で眠った。追試の教室は、野球部だらけだった。
? 仲間に泣きつく | bond.reiichi+7 bond.sogen+7 mn+8 yen-600
麗一の山はりと宗玄の集中法で、なんとか乗りきった。お礼は学食のプリン。
/

== e_wallet kind=random
#street day
道ばたに、ふくらんだ財布が落ちていた。
? 交番にとどける | mood+1 mn+10 yen+2000
持ち主は魚屋のおばあさん。お礼に、大きなタイと、お小づかいをくれた。
? 持ち主をさがして走る | rn+14 hp-8 scout+3
三十分走りまわって見つけた。「足の速い子だねえ」と、商店街でうわさになった。
/

== e_kid kind=random
#ground day
フェンスのむこうから、男の子がじっと練習を見ている。
? 手招きして教える | mn+12 mood+1 scout+4
「ぼくも、潮ノ宮に入る！」。十年後の新入部員を、一人確保した。
? いいところを見せる | pw+10 scout+3 hp-6
男の子の口が、まんまるにあいた。
/

== e_scout kind=random if=t>14
#ground day
ネット裏に、ソフト帽の男が立っている。
scout normal「おっと、お気づかいなく。ただの散歩ですよ。……ひざの使いかた、変えました？」
? いつもどおり練習する | scout+14
scout smile「見られてると知っても、変わらない。……いちばん、書きにくい長所だ」
? 全力で見せつける | scout+8 pw+10 hp-10
scout normal「元気、元気。メモの字が追いつかないや」
? どこの球団ですか、と聞く | scout+6 mn+8
scout side「さて、どこでしょう。来年の秋に、答えあわせをしましょうか」
/

== e_scout2 kind=random if=t>38,scout>60
#cafe day
scout normal「コーヒー、おごりますよ。……ひとつだけ、いいですか。君は、何のためにプロへ？」
? もっと強い相手と戦いたい | scout+16 pw+12
scout smile「いい目だ。その言葉、会議でそのまま使わせてもらいます」
? 支えてくれた人に、恩返しがしたい | scout+16 mn+14
scout smile「……そういう選手は、長く残るんですよ。不思議とね」
? 野球が好きだから | scout+16 all+4
scout joy「ははは。それが、いちばん強い」
/

== e_fan kind=random if=t>20
#gate day
「あの、サインください！」　人生で初めて言われた。
? ていねいに書く | mood+1 mn+8 scout+3
練習しておけばよかった。字がふるえて、ミミズのようになった。
? 照れて逃げる | rn+10
「走るフォームも、かっこいい！」。背中に声がとんできた。
/

== e_ramen kind=random
#street night
商店街の屋台に『地獄の三倍ラーメン　完食でタダ』の旗。
? 挑戦する | %55 hp+35 mood+1 pw+8
完食！　店主と、かたい握手をかわした。
!! hp-18 mood-1 mn+12 yen-900
あと三口が、永遠に遠かった。
? ふつうのを食べる | hp+20 yen-600
ふつうが、いちばんうまい。
/

== e_slump kind=random if=t>10
#ground dusk
なぜか、いつもの感覚がもどらない。体が、自分のものではないみたいだ。
? とことん投げて打つ | %50 tc+28 hp-20 mood+1
百本をこえたあたりで、ふっと力が抜けた。……これだ！
!! hp-28 mood-1 tc+8
力むほど、どんどん遠くなった。
? 一日、野球をはなれる | hp+20 mn+14
海を見ながら、何も考えずにすごした。翌朝、ボールが少し大きく見えた。
? 監督に相談する | bond.yukimura+8 coach+2 tc+12
yukimura normal「不調は、体が模様がえをしている音だ。ほうっておけ」
/

== e_typhoon kind=random if=t>8
#club night
台風の夜。グラウンドのネットが、いまにも飛ばされそうだ。
? 全員で押さえる | pw+18 bond.daigo+6 bond.hayate+6 bond.sogen+6 hp-18 coach+4
ずぶぬれで、朝まで支えた。日の出を見ながら食べたカップめんは、一生忘れない。
? 土のうを積む | df+12 pw+8 hp-12 coach+3
翌朝のグラウンドは、水たまりひとつなかった。
/

== e_tv kind=random if=t>28
#ground day
地元のテレビ局が、取材にやってきた。
? まじめに答える | scout+10 mn+6
放送時間、四十秒。商店街が、総出で録画していた。
? 一発芸をする | %50 scout+16 mood+1
大ウケ！　全国ネットで三回も流された。
!! mood-1 bond.daigo+8 mn+8
スタジオが、しんとした。大吾だけが、腹をかかえて笑ってくれた。
/

== e_old kind=random if=t>12
#club dusk
物置の奥から、四十年前の部員日誌が出てきた。
『今日も補欠。だが、声はだれよりも出した。黒部』
? 最後まで読む | mn+22
最後のページには『いつか、このグラウンドで優勝を見たい』とあった。
? 技術のページをさがす | tc+14 df+10
古いのに、おどろくほど理にかなった練習法がのっていた。
/

== e_catch kind=random if=B,t>6
#ground dusk
yukimura normal「お前に、選ばせてやる。今日の居残りは、どっちだ」
? 逆方向へ百本 | tc+18 hint.wide/sharp+1 hp-14
流した打球が、だんだん白い線の内側に入りだした。
? 引っぱって百本 | pw+18 hint.pull/heavy+1 hp-14
最後の一本が、赤い杭をこえていった。
/

== e_bull kind=random if=P,t>6
#ground dusk
yukimura normal「お前に、選ばせてやる。今日の居残りは、どっちだ」
? 直球だけ五十球 | pw+18 hint.pull/fire+1 hp-14
最後の一球は、ミットがうしろに流れた。
? 変化球だけ五十球 | df+18 hint.wide/sharp+1 hp-14
指にかかる感覚が、やっと言葉になった。
/

== e_noodle kind=random
#cafe day
daigo joy「新メニューの試食、たのむ！　『ホームラン・プリン丼』だ！」
? 勇気を出して食べる | %50 hp+30 mood+1 bond.daigo+6
うそだろ、うまい！
!! hp-15 bond.daigo+10
……大吾の、まっすぐな目を見て、だまって完食した。
? 宗玄にすすめる | bond.sogen+6 mood+1
sogen normal「……これもまた、修行」
/

== e_dream kind=random if=t>18
#room night
夢を見た。高校最後の夏。肩をおさえて、しゃがみこむ自分がいる。
? 声をかける | mn+24
「大丈夫。遠まわりするけど、すごく楽しいことが待ってる」。夢の中の自分は、少しだけ笑った。
? だまって隣に座る | mn+14 hp+20
二人で、空を見ていた。一番星が出たところで、目がさめた。
/

== e_kujo kind=random if=t>34
#river night
走りこみの途中、前から同じように走ってくる影があった。
kujo surprise「……お前もか」
? 並んで走る | rn+18 mood+1
どちらも、先にはとまらなかった。結局、となりの駅まで走った。
? 投球のこつを聞く | tc+14 df+14
kujo side「敵に聞くか、ふつう。……指先じゃない。背中で投げろ」
/
`;
