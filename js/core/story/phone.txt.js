// 携帯に届くメッセージ
export default `
== q_minato_1 kind=msg who=minato
minato「今日の練習、スイング百八十二回。うち、いいスイングは百四十一回でした」
minato「参考までに、私がいいと思った回数です」
? ぜんぶ見てたの？ | love.minato+5
minato「業務です」「……途中から、業務ではなかったかもしれません」
? 残りの四十一回を教えて | love.minato+4 tc+8
minato「長文になります。覚悟してください」　本当に三千字とどいた。
/

== q_minato_2 kind=msg who=minato
minato「眠れません。円周率を三百桁まで数えましたが、効果がありません」
? 羊にしなよ | love.minato+5 mood+1
minato「羊が打席に立ちはじめました。三番羊、打率三割一分です」
? 電話する？ | love.minato+7
minato「……五分だけ。いえ、四十五分だけ」
/

== q_minato_3 kind=msg who=minato
minato「写真を送ります。商店街の猫です。顔が、大吾さんに似ています」
? 似てる！ | love.minato+5 mood+1
minato「一致率は九十一パーセントです。本人には送らないでください」
? みなとにも似てる | love.minato+5
minato「……どのあたりが、ですか。三時間考えましたが、わかりません」
/

== q_minato_4 kind=msg who=minato if=lover.minato
minato「確認です。私たちは、恋人です。まちがいありませんか」
? まちがいない | love.minato+7 mood+1
minato「ありがとうございます。毎朝、確認してもいいですか」
? 検算した？ | love.minato+6
minato「しました。何度やっても、うれしい答えになります」
/

== q_akari_1 kind=msg who=akari
akari「おはよー！　今日の空、チアの日の空！　応援、おくっとくね！　ふれー！　ふれー！」
? ふれー！ | love.akari+5 mood+1
akari「文字なのに声が聞こえた！　すごい、才能ある！」
? まだ朝の五時だよ | love.akari+4 rn+6
akari「早起きは三文のとく！　三文ぶんも応援できる！」
/

== q_akari_2 kind=msg who=akari
akari「もんだい！　わたしはいま、何を食べてるでしょう！」
? おにぎり | love.akari+5
akari「せいかい！　なんでわかるの！？　こわい！　うれしい！」
? からあげ | love.akari+4 mood+1
akari「おしい！　からあげのおにぎり！　半分せいかい！」
/

== q_akari_3 kind=msg who=akari
akari「ね、落ちこんだときって、どうしてる？　わたし、応援するのはとくいなんだけど、されるのは、ちょっとへたで」
? いまから、応援する | love.akari+8
akari「……電話のむこうで名前よばれるの、ずるい。元気、でた」
? 走る | love.akari+4 rn+8
akari「らしいなあ。じゃあ、わたしも走る！　川のとこで待ってる！」
/

== q_akari_4 kind=msg who=akari if=lover.akari
akari「今日ね、『彼氏とか彼女とかいるの』って聞かれて、『いる！』って言ったら、声が大きすぎて、図書館を出ることになった」
? 図書館で聞かれたんだ | love.akari+6 mood+1
akari「出禁は一日ですみました！」
? こっちも言っとく | love.akari+7
akari「わーっ！　声は、小さめでね！？　……ううん、ふつうでいい！」
/

== q_sumire_1 kind=msg who=sumire
sumire「はいけい　月城です　かんじの　だしかたを　わすれました」
? 変換キーを教える | love.sumire+5
sumire「拝啓　出ました。拝啓　便利ですわ。敬具　おやすみなさい」
? ひらがなもいいね | love.sumire+5 mood+1
sumire「まあ　では　しばらく　このままで」
/

== q_sumire_2 kind=msg who=sumire
sumire「いま、雨の音がソのフラットですの。そちらは、いかが？」
? こっちは、もう少し高い | love.sumire+6
sumire「まあ、すてき。二か所の雨で、和音になりましたわ」
? 晴れてる | love.sumire+4 mood+1
sumire「では、そちらの青空を一小節、送ってくださいませ」　写真を送ったら、とても喜ばれた。
/

== q_sumire_3 kind=msg who=sumire
sumire「『盗塁』について調べました。盗んだのに、おこられないのですか？」
? ほめられる | love.sumire+5 rn+6
sumire「なんという世界……。わたくしも今日、終わりの音を少し盗んでみますわ」
? 失敗するとおこられる | love.sumire+5
sumire「芸術と、おなじですわね」
/

== q_sumire_4 kind=msg who=sumire if=lover.sumire
sumire「いま、あなたのお名前を鍵盤にあてはめてみましたの。……とても、やさしい曲になりました」
? 聞かせて | love.sumire+7
電話のむこうから、小さなピアノの音がした。録音ボタンを押したのは、内緒にしている。
? すみれの曲も聞きたい | love.sumire+6 mood+1
sumire「わたくしの曲は、あなたの曲と同時にひくと、完成しますのよ」
/

== q_rin_1 kind=msg who=rin
rin「道具、陰干ししたか」
? いまやる | love.rin+5 df+6
rin「よし。直射日光はだめ。あんたも、日なたで寝るなよ」
? りんは、ちゃんと寝てる？ | love.rin+6
rin「……は？　寝てる。いま寝る。おやすみ。……ありがと」
/

== q_rin_2 kind=msg who=rin
rin「（木目の写真が十七枚送られてきた）」
? 三枚目がいい | love.rin+6
rin「！！　わかってんじゃん。それ、あんたに使おうと思ってたやつ」
? 全部同じに見える | love.rin+3 mood+1
rin「説教。明日、工房に集合」
/

== q_rin_3 kind=msg who=rin
rin「コロッケ、一個あまった」
? すぐ行く | love.rin+7 rn+8 hp+6
着いてみたら、コロッケは二個あった。
? 食べていいよ | love.rin+2
rin「……そういうことじゃない。まあいいけど」
/

== q_rin_4 kind=msg who=rin if=lover.rin
rin「まちがえて弁当ふたつ作った」
? 毎日まちがえていいよ | love.rin+8 hp+10
rin「調子のんな。……玉子焼きは甘いのと、しょっぱいの、どっち」
? いまから取りに行く | love.rin+7 hp+10
rin「走るな。汁がこぼれる。……ゆっくり来い。待ってるから」
/
`;
