import type { brands } from "./sponsorBoards"

// JBLの架空企業台帳。看板の表示名は brands、掲出球場は placements から同じIDで参照する。
// 架空の初期設定。予算は年間の協賛枠全体で、球団に支払われた契約金とは別に扱う。
type SponsorProfile = {
  industry: string
  offering: string
  description: string
  headquarters: string
  employees: number
  annualSponsorshipBudgetUsd: number
  strategy: "地域密着" | "体験重視" | "広域認知" | "球場販売" | "会員獲得" | "法人開拓" | "技術実証" | "選手連携"
  objective: string
}

// JBL 内での比較用区分。
export function sponsorSize(employees: number) {
  return employees < 100 ? "小規模" : employees < 1000 ? "中堅" : employees < 5000 ? "大手" : "超大手"
}

export const sponsorProfiles = {
  star: {
    industry: "光学機器", offering: "天体望遠鏡・双眼鏡",
    description: "星空観察の技術を応用し、ナイターでも明るく見える観戦用双眼鏡を作る。",
    headquarters: "Newark, NJ", employees: 420, annualSponsorshipBudgetUsd: 320_000,
    strategy: "体験重視", objective: "ナイターの双眼鏡貸出で、暗い場所での見え方を試してもらう。",
  },
  air: {
    industry: "航空", offering: "国内線・団体チャーター便",
    description: "東海岸の都市を結ぶ航空会社。スポーツ団体向けに大型用具の運搬も引き受ける。",
    headquarters: "Newark, NJ", employees: 18600, annualSponsorshipBudgetUsd: 8_200_000,
    strategy: "広域認知", objective: "就航都市どうしの対戦を軸に、遠征するファンへ航空券を売り込む。",
  },
  pop: {
    industry: "清涼飲料", offering: "フルーツソーダ",
    description: "チェリーとバニラを合わせた赤いソーダが看板商品。地元のダイナーから広まった。",
    headquarters: "Paterson, NJ", employees: 1150, annualSponsorshipBudgetUsd: 960_000,
    strategy: "球場販売", objective: "家族連れの多い昼の試合で、限定フレーバーを先行販売する。",
  },
  bay: {
    industry: "金融", offering: "デジタル銀行・デビットカード",
    description: "カード決済のお釣りを自動で積み立てられる口座を若い世代に提供する。",
    headquarters: "Long Island City, NY", employees: 2300, annualSponsorshipBudgetUsd: 2_100_000,
    strategy: "会員獲得", objective: "観戦チケットの購入特典を入口に、若いファンの口座開設を促す。",
  },
  metrova: {
    industry: "都市交通", offering: "空港バス・深夜シャトル",
    description: "鉄道駅と空港を結び、イベント終了時には臨時の直行便を走らせる。",
    headquarters: "Flushing, NY", employees: 1460, annualSponsorshipBudgetUsd: 735_000,
    strategy: "地域密着", objective: "延長戦でも乗れる帰宅便を案内し、沿線での利用を増やす。",
  },
  rail: {
    industry: "鉄道物流", offering: "貨物列車・コンテナ輸送",
    description: "港と内陸の工業地帯を結ぶ貨物会社。社名は創業時に使った第9側線に由来する。",
    headquarters: "Jersey City, NJ", employees: 7200, annualSponsorshipBudgetUsd: 2_300_000,
    strategy: "法人開拓", objective: "港湾地区の荷主を試合に招待し、新しい貨物路線を提案する。",
  },
  riveton: {
    industry: "金属加工", offering: "リベット・高強度ボルト",
    description: "橋梁や鉄骨建築を支える締結部品を製造し、少量の特注品にも対応する。",
    headquarters: "Brooklyn, NY", employees: 350, annualSponsorshipBudgetUsd: 145_000,
    strategy: "法人開拓", objective: "球場の鉄骨を題材にした見学会を設け、施工会社に製品を紹介する。",
  },
  volt: {
    industry: "電力設備", offering: "蓄電池・非常用電源",
    description: "工場や大型施設向けに、停電時も照明を維持する蓄電設備を設計する。",
    headquarters: "Syracuse, NY", employees: 4800, annualSponsorshipBudgetUsd: 3_500_000,
    strategy: "技術実証", objective: "大型施設の停電対策をテーマに、蓄電設備の実演を行う。",
  },
  howlr: {
    industry: "音響機器", offering: "携帯スピーカー",
    description: "屋外で使える防滴スピーカーが主力。複数台をつないで広い範囲に音を届けられる。",
    headquarters: "Bronx, NY", employees: 180, annualSponsorshipBudgetUsd: 310_000,
    strategy: "体験重視", objective: "試合前のファン交流会で、スピーカーを連結した音響を体験してもらう。",
  },
  peak: {
    industry: "アウトドア用品", offering: "登山靴・防水ジャケット",
    description: "岩場でも滑りにくい靴底が特徴。すり減った靴底の張り替えも請け負う。",
    headquarters: "Albany, NY", employees: 2050, annualSponsorshipBudgetUsd: 1_480_000,
    strategy: "選手連携", objective: "外野手とオフの登山企画を作り、靴の耐久性を伝える。",
  },
  loop: {
    industry: "資源循環", offering: "リユースカップの貸出・回収",
    description: "競技場や音楽祭にカップを貸し出し、会場で回収して洗浄する。",
    headquarters: "Harlem, NY", employees: 94, annualSponsorshipBudgetUsd: 87_000,
    strategy: "地域密着", objective: "観客と一緒にカップの回収率を上げ、地域イベントでの導入を広げる。",
  },
  skyzip: {
    industry: "宅配", offering: "自転車便・当日配送",
    description: "街の自転車店を配送拠点にして、小売店の注文品を当日中に届ける。",
    headquarters: "Manhattan, NY", employees: 630, annualSponsorshipBudgetUsd: 420_000,
    strategy: "会員獲得", objective: "試合当日に限って応援グッズの配送料を割り引き、初回利用を促す。",
  },
  citruna: {
    industry: "果汁飲料", offering: "柑橘ジュース",
    description: "契約農園から仕入れたオレンジとグレープフルーツを季節ごとに配合する。",
    headquarters: "Lakeland, FL", employees: 3260, annualSponsorshipBudgetUsd: 1_860_000,
    strategy: "球場販売", objective: "夏のデーゲームで柑橘の飲み比べセットを販売する。",
  },
  trakko: {
    industry: "スポーツ計測", offering: "走行センサー・練習記録アプリ",
    description: "靴に取り付ける小型センサーで、一歩目の速さと加速の変化を測定する。",
    headquarters: "Cambridge, MA", employees: 220, annualSponsorshipBudgetUsd: 510_000,
    strategy: "選手連携", objective: "俊足選手のスタートを計測し、走塁講座の教材にする。",
  },
  cafe: {
    industry: "コーヒー", offering: "自家焙煎豆・移動カフェ",
    description: "移動販売車から始まった焙煎店。深煎りの水出しコーヒーで知られる。",
    headquarters: "Staten Island, NY", employees: 46, annualSponsorshipBudgetUsd: 38_000,
    strategy: "球場販売", objective: "開門前の列に移動販売車を出し、水出しコーヒーの常連を増やす。",
  },
  grain: {
    industry: "製パン", offering: "全粒粉パン・ホットドッグ用バンズ",
    description: "地元産の小麦を使い、具をたっぷり挟んでも裂けにくいバンズを焼く。",
    headquarters: "Elizabeth, NJ", employees: 560, annualSponsorshipBudgetUsd: 255_000,
    strategy: "球場販売", objective: "球場限定の長いホットドッグに専用のバンズを提供する。",
  },
  pine: {
    industry: "木製スポーツ用品", offering: "木製バット・練習用ノックバット",
    description: "メープルやバーチ材を削り、選手の好みに合わせて重心と握りの太さを調整する。",
    headquarters: "Cooperstown, NY", employees: 76, annualSponsorshipBudgetUsd: 165_000,
    strategy: "選手連携", objective: "若手打者とバットを共同開発し、同じ仕様の一般向けモデルを販売する。",
  },
  finfizz: {
    industry: "水産加工", offering: "魚介フリット・冷凍食品",
    description: "港の揚げ物屋が発祥。炭酸水を使った軽い衣のフィッシュフライが名物。",
    headquarters: "Philadelphia, PA", employees: 230, annualSponsorshipBudgetUsd: 175_000,
    strategy: "球場販売", objective: "金曜の試合で名物のフライを販売し、冷凍商品の認知も広げる。",
  },
  wharfly: {
    industry: "海運", offering: "水上タクシー・港内フェリー",
    description: "かつての荷揚げ場を乗り場に再利用し、川沿いの街を小型船でつなぐ。",
    headquarters: "Camden, NJ", employees: 140, annualSponsorshipBudgetUsd: 96_000,
    strategy: "地域密着", objective: "川の対岸から観戦に来る人向けに往復乗船券を案内する。",
  },
  tide: {
    industry: "気象情報", offering: "潮汐・波浪予報アプリ",
    description: "沿岸の観測ブイを使い、漁業者や釣り客に港ごとの海況を知らせる。",
    headquarters: "Atlantic City, NJ", employees: 69, annualSponsorshipBudgetUsd: 112_000,
    strategy: "会員獲得", objective: "試合日の水辺の天候情報を配信し、アプリの継続利用を促す。",
  },
  brassix: {
    industry: "非鉄金属", offering: "真鍮製の継手・軸受",
    description: "古い機械の交換部品を、現物から型を起こして復元する鋳造会社。",
    headquarters: "Philadelphia, PA", employees: 390, annualSponsorshipBudgetUsd: 155_000,
    strategy: "法人開拓", objective: "製造業の取引先を招き、入手困難な交換部品の相談を受ける。",
  },
  kilnco: {
    industry: "耐火材", offering: "耐火れんが・工業炉の補修",
    description: "高温に耐えるれんがを焼き、製鉄所やガラス工場の炉を整備する。",
    headquarters: "Bethlehem, PA", employees: 1380, annualSponsorshipBudgetUsd: 485_000,
    strategy: "地域密着", objective: "工業高校の生徒を観戦に招き、地元の職人と交流する機会を作る。",
  },
  torqen: {
    industry: "作業工具", offering: "トルクレンチ・電動工具",
    description: "整備士向けの精密工具を製造し、巡回車で工具の校正も行う。",
    headquarters: "Allentown, PA", employees: 5600, annualSponsorshipBudgetUsd: 2_650_000,
    strategy: "技術実証", objective: "球場整備の現場で工具の精度を実演し、整備工場への導入を促す。",
  },
  elmwick: {
    industry: "家具", offering: "無垢材の家具・修復",
    description: "古い街路樹を家具に仕立てる工房。長く使われた椅子の修理も得意とする。",
    headquarters: "Germantown, PA", employees: 28, annualSponsorshipBudgetUsd: 24_000,
    strategy: "地域密着", objective: "古い観客席を修復して展示し、地元の家具修理の相談を受ける。",
  },
  pennlo: {
    industry: "文具", offering: "万年筆・活版印刷のノート",
    description: "小さな印刷所から生まれたブランド。手書きの野球用スコアブックも製本する。",
    headquarters: "Philadelphia, PA", employees: 52, annualSponsorshipBudgetUsd: 51_000,
    strategy: "体験重視", objective: "観戦初心者にミニスコアブックを配り、記録の付け方を教える。",
  },
  lockrun: {
    industry: "水利設備", offering: "水門・ポンプの保守",
    description: "運河の閘門を整備してきた技術を生かし、河川の増水対策も手がける。",
    headquarters: "Conshohocken, PA", employees: 880, annualSponsorshipBudgetUsd: 290_000,
    strategy: "法人開拓", objective: "施設管理者を招き、大雨に備えた排水設備の更新を提案する。",
  },
  oarwell: {
    industry: "水上スポーツ", offering: "競技用オール・貸しボート",
    description: "漕艇クラブ向けにオールを製作し、週末には初心者向けのボート教室を開く。",
    headquarters: "Manayunk, PA", employees: 34, annualSponsorshipBudgetUsd: 30_000,
    strategy: "地域密着", objective: "親子観戦券に地元のボート教室の体験枠を付ける。",
  },
  drifta: {
    industry: "自転車", offering: "街乗り自転車・レンタサイクル",
    description: "川沿いの遊歩道に貸出拠点を置き、別の拠点で返却できるサービスを運営する。",
    headquarters: "Philadelphia, PA", employees: 510, annualSponsorshipBudgetUsd: 372_000,
    strategy: "会員獲得", objective: "球場周辺の返却拠点を増やし、観戦客に月額プランを案内する。",
  },
  peakora: {
    industry: "フィットネス", offering: "屋内クライミングジム",
    description: "旧倉庫を改装したジムを運営し、子どもから競技者まで使える壁を設けている。",
    headquarters: "Fairmount, PA", employees: 188, annualSponsorshipBudgetUsd: 129_000,
    strategy: "体験重視", objective: "試合前に低い壁を使った親子向けのクライミング体験を開く。",
  },
  rosellea: {
    industry: "花き小売", offering: "生花・フラワーギフト",
    description: "近郊の花農家と組み、季節の花束を毎月届ける。式典の装花も手がける。",
    headquarters: "Wayne, PA", employees: 62, annualSponsorshipBudgetUsd: 56_000,
    strategy: "地域密着", objective: "記録達成時の花束に近郊の花農家が育てた花を使う。",
  },
  casken: {
    industry: "食品製造", offering: "樽熟成ビネガー・ソース",
    description: "木樽で熟成させたリンゴ酢を使う、甘酸っぱいバーベキューソースが定番。",
    headquarters: "Lancaster, PA", employees: 290, annualSponsorshipBudgetUsd: 184_000,
    strategy: "球場販売", objective: "球場のグリル店と組み、樽熟成ソースの食べ比べを企画する。",
  },
  gallix: {
    industry: "馬具", offering: "乗馬用の鞍・革製品",
    description: "馬具職人が創業した革工房。野球グラブの革ひも交換にも対応する。",
    headquarters: "West Chester, PA", employees: 86, annualSponsorshipBudgetUsd: 116_000,
    strategy: "選手連携", objective: "守備の名手とグラブ修理の実演会を開き、革の手入れを伝える。",
  },
  hayloft: {
    industry: "農産物流通", offering: "青果の直売所・宅配便",
    description: "農家の共同出荷場から始まり、旬の野菜を家庭や飲食店へ届ける。",
    headquarters: "Lancaster, PA", employees: 460, annualSponsorshipBudgetUsd: 195_000,
    strategy: "地域密着", objective: "週末の試合前に生産者直売所を開き、野菜の定期便を案内する。",
  },
  vexaro: {
    industry: "スポーツウェア", offering: "速乾シャツ・練習着",
    description: "夏の屋外練習向けに、背中と脇で編み方を変えた軽量ウェアを開発する。",
    headquarters: "Pittsburgh, PA", employees: 8200, annualSponsorshipBudgetUsd: 4_700_000,
    strategy: "選手連携", objective: "主力選手に夏用ウェアを試着してもらい、着用時の声を商品開発に生かす。",
  },
  lapline: {
    industry: "モータースポーツ", offering: "屋内電動カート場",
    description: "電動カートの周回コースを運営し、走行後に区間別タイムを配信する。",
    headquarters: "Philadelphia, PA", employees: 156, annualSponsorshipBudgetUsd: 148_000,
    strategy: "体験重視", objective: "ファン感謝行事で選手と観客のカート対決を企画する。",
  },
  inkwell: {
    industry: "出版", offering: "地域誌・スポーツ年鑑",
    description: "地元の試合を取材し、選手のインタビューと詳細な成績をまとめた年鑑を刊行する。",
    headquarters: "Washington, DC", employees: 73, annualSponsorshipBudgetUsd: 84_000,
    strategy: "地域密着", objective: "地元記者の取材記事を球場で配布し、年鑑の予約につなげる。",
  },
  niteon: {
    industry: "照明設備", offering: "夜間照明・LED看板",
    description: "商店街のネオンサイン修理から出発し、屋外施設の照明設計に事業を広げた。",
    headquarters: "Arlington, VA", employees: 730, annualSponsorshipBudgetUsd: 640_000,
    strategy: "技術実証", objective: "夜間の選手紹介演出で、照明の色と明るさを変える技術を披露する。",
  },
  bramble: {
    industry: "菓子", offering: "ベリータルト・焼き菓子",
    description: "ブラックベリーをたっぷり使った手のひらサイズのタルトが人気の洋菓子店。",
    headquarters: "Georgetown, DC", employees: 39, annualSponsorshipBudgetUsd: 34_000,
    strategy: "球場販売", objective: "週末限定タルトを売店に並べ、近隣の本店にも足を運んでもらう。",
  },
  unionary: {
    industry: "協同組織金融", offering: "信用組合・事業融資",
    description: "地域の商店主が設立した信用組合。小規模店舗の開業を支援する。",
    headquarters: "Washington, DC", employees: 1280, annualSponsorshipBudgetUsd: 690_000,
    strategy: "地域密着", objective: "地元商店の出店日を支援し、新規事業を始める店主と接点を作る。",
  },
  blocway: {
    industry: "都市開発", offering: "複合ビルの開発・運営",
    description: "使われなくなったオフィスを、住居や小規模店舗が入る建物に改修する。",
    headquarters: "Tysons, VA", employees: 3500, annualSponsorshipBudgetUsd: 1_950_000,
    strategy: "法人開拓", objective: "球場周辺で店舗を探す事業者に、改修物件の見学会を案内する。",
  },
  regalio: {
    industry: "時計・宝飾", offering: "機械式腕時計・記念メダル",
    description: "文字盤の王冠が目印の時計工房。大会の記念品に名前を刻むサービスもある。",
    headquarters: "New York, NY", employees: 2900, annualSponsorshipBudgetUsd: 3_200_000,
    strategy: "広域認知", objective: "記録達成を祝う限定時計を発表し、中継でブランドを印象づける。",
  },
  meloon: {
    industry: "氷菓", offering: "メロンシャーベット",
    description: "果肉を残したシャーベットが主力で、夏には移動式の売店を出す。",
    headquarters: "Anacostia, DC", employees: 92, annualSponsorshipBudgetUsd: 73_000,
    strategy: "球場販売", objective: "暑い日の観戦客に移動売店で季節限定のシャーベットを販売する。",
  },
  swivix: {
    industry: "スポーツ用品", offering: "交換式スパイク・トレーニングシューズ",
    description: "土と人工芝で履き替えられるよう、靴底のパーツを交換できるシューズを販売する。",
    headquarters: "Baltimore, MD", employees: 4100, annualSponsorshipBudgetUsd: 2_800_000,
    strategy: "選手連携", objective: "内野手の足運びを題材に、土と人工芝での靴底の違いを紹介する。",
  },
  ducana: {
    industry: "外食", offering: "石窯ピザ・持ち帰り専門店",
    description: "一切れずつ注文できる薄焼きピザと、自家製のバジルソースが名物。",
    headquarters: "Washington, DC", employees: 380, annualSponsorshipBudgetUsd: 245_000,
    strategy: "会員獲得", objective: "観戦券の提示で持ち帰りピザに特典を付け、店舗アプリへの登録を促す。",
  },
  rangel: {
    industry: "測量機器", offering: "レーザー距離計・測量器",
    description: "建設現場やスポーツ施設の整備に使う小型距離計を開発する。",
    headquarters: "Alexandria, VA", employees: 640, annualSponsorshipBudgetUsd: 335_000,
    strategy: "技術実証", objective: "球場の寸法を実際に測る企画で、距離計の使い方を紹介する。",
  },
  boltport: {
    industry: "充電インフラ", offering: "電気自動車用の急速充電器",
    description: "港湾地区の配送車向け充電所を運営し、商業施設の駐車場にも展開する。",
    headquarters: "Norfolk, VA", employees: 2790, annualSponsorshipBudgetUsd: 1_530_000,
    strategy: "法人開拓", objective: "駐車場の運営会社に、試合日の混雑に対応する充電設備を提案する。",
  },
  roarbit: {
    industry: "放送・配信", offering: "スポーツ実況の音声配信",
    description: "地元チームを追う実況番組を制作し、試合後には名場面を音声で振り返る。",
    headquarters: "Alexandria, VA", employees: 320, annualSponsorshipBudgetUsd: 710_000,
    strategy: "会員獲得", objective: "試合終盤の実況を無料で公開し、音声配信の有料会員を増やす。",
  },
  flareonix: {
    industry: "舞台演出", offering: "コンサート照明・映像演出",
    description: "音楽と照明を同期させる演出を得意とし、選手入場用の映像も制作する。",
    headquarters: "Bethesda, MD", employees: 540, annualSponsorshipBudgetUsd: 860_000,
    strategy: "技術実証", objective: "選手入場時に映像と照明が音楽に合わせて変わる演出を披露する。",
  },
  zestivo: {
    industry: "調味料", offering: "ホットソース・香辛料",
    description: "燻製唐辛子と柑橘を使ったソースを製造し、辛さを選べる食べ比べセットを販売する。",
    headquarters: "Rockville, MD", employees: 235, annualSponsorshipBudgetUsd: 208_000,
    strategy: "球場販売", objective: "球場限定の辛さを用意し、売店でホットソースの小瓶も販売する。",
  },
  embera: {
    industry: "調理器具", offering: "炭火グリル・鋳鉄製の調理器具",
    description: "観戦前の屋外料理を想定し、車に積みやすい折り畳み式グリルを作る。",
    headquarters: "Richmond, VA", employees: 1660, annualSponsorshipBudgetUsd: 980_000,
    strategy: "体験重視", objective: "試合前の屋外料理教室で、持ち運びやすいグリルを試してもらう。",
  },
  frostlyn: {
    industry: "低温物流", offering: "冷凍倉庫・保冷配送",
    description: "アイスクリームや冷凍食品を、小売店やイベント会場へ温度を記録しながら運ぶ。",
    headquarters: "Frederick, MD", employees: 3700, annualSponsorshipBudgetUsd: 1_150_000,
    strategy: "法人開拓", objective: "球場売店を支える低温配送を紹介し、食品メーカーとの商談につなげる。",
  },
  glinta: {
    industry: "ガラス製造", offering: "建築用ガラス・反射防止加工",
    description: "光の映り込みを抑える加工を得意とし、展望施設や放送席向けの窓を製造する。",
    headquarters: "Silver Spring, MD", employees: 10100, annualSponsorshipBudgetUsd: 3_850_000,
    strategy: "広域認知", objective: "放送席のガラス越しに撮影した映像で、反射防止技術を広く紹介する。",
  },
  mistmere: {
    industry: "飲料水", offering: "天然水・給水設備",
    description: "湧き水を瓶詰めするほか、マイボトル用の給水所を公園や運動施設に設置する。",
    headquarters: "Silver Spring, MD", employees: 480, annualSponsorshipBudgetUsd: 316_000,
    strategy: "地域密着", objective: "観戦客向けの無料給水所を支援し、地域の運動施設にも設置を広げる。",
  },
  quillby: {
    industry: "文具", offering: "筆記具・スコアブック",
    description: "書き味にこだわった筆記具と、観戦者向けのスコアブックを作る。",
    headquarters: "Princeton, NJ", employees: 190, annualSponsorshipBudgetUsd: 260_000,
    strategy: "体験重視", objective: "スコアブックの付け方教室を開き、球場で使ってもらう。",
  },
  saltwick: {
    industry: "食品", offering: "塩味スナック・保存食",
    description: "港町の製塩から始まり、球場向けのスナックを製造する。",
    headquarters: "Philadelphia, PA", employees: 860, annualSponsorshipBudgetUsd: 740_000,
    strategy: "球場販売", objective: "球場限定の味を売店で先行販売する。",
  },
  cobaltine: {
    industry: "電機", offering: "大型表示装置・照明",
    description: "競技施設向けの表示装置と照明を設計する。",
    headquarters: "Yonkers, NY", employees: 5400, annualSponsorshipBudgetUsd: 2_900_000,
    strategy: "技術実証", objective: "球場の表示装置を実例にして、他の施設へ提案する。",
  },
  orchardly: {
    industry: "食品小売", offering: "青果の宅配",
    description: "近郊の農家から仕入れた果物と野菜を各家庭へ届ける。",
    headquarters: "Rockville, MD", employees: 640, annualSponsorshipBudgetUsd: 480_000,
    strategy: "会員獲得", objective: "観戦特典をきっかけに、定期宅配の会員を増やす。",
  },
  zephyra: {
    industry: "空調", offering: "冷暖房・換気設備",
    description: "大型施設向けの省エネ型の空調設備を製造する。",
    headquarters: "Arlington, VA", employees: 3100, annualSponsorshipBudgetUsd: 1_800_000,
    strategy: "法人開拓", objective: "夏の球場で涼しい観戦席を試し、施設の受注につなげる。",
  },
  hearthen: {
    industry: "住宅", offering: "住宅の改修・暖房器具",
    description: "古い住宅の断熱改修と暖房器具の販売を手がける。",
    headquarters: "Brooklyn, NY", employees: 72, annualSponsorshipBudgetUsd: 150_000,
    strategy: "地域密着", objective: "地元の少年野球を支援し、近所での知名度を高める。",
  },
  kestrelane: {
    industry: "保険", offering: "住まいと旅行の保険",
    description: "小さな事業者と家庭向けの保険を扱う。",
    headquarters: "Wilmington, DE", employees: 1900, annualSponsorshipBudgetUsd: 1_400_000,
    strategy: "地域密着", objective: "雨天中止の補償を紹介し、地元での契約を増やす。",
  },
  sudsora: {
    industry: "日用品", offering: "洗剤・石けん",
    description: "泥汚れに強い洗剤を作る。",
    headquarters: "Trenton, NJ", employees: 540, annualSponsorshipBudgetUsd: 420_000,
    strategy: "体験重視", objective: "ユニフォームの洗濯実演で、汚れ落ちを見せる。",
  },
  pivotly: {
    industry: "ソフトウェア", offering: "チケット・予約アプリ",
    description: "小さな施設向けの予約と電子チケットを開発する。",
    headquarters: "Brooklyn, NY", employees: 130, annualSponsorshipBudgetUsd: 260_000,
    strategy: "技術実証", objective: "球場の入場を実例にして、他の施設へ広げる。",
  },
  larkspin: {
    industry: "玩具", offering: "屋外遊具・ボール",
    description: "公園で遊ぶためのボールと遊具を作る。",
    headquarters: "Hoboken, NJ", employees: 88, annualSponsorshipBudgetUsd: 140_000,
    strategy: "体験重視", objective: "子ども向けのキャッチボール広場を開く。",
  },
  granitel: {
    industry: "通信", offering: "地域の光回線・無線通信",
    description: "中規模の都市向けに光回線と無線網を整備する。",
    headquarters: "Baltimore, MD", employees: 6200, annualSponsorshipBudgetUsd: 3_200_000,
    strategy: "広域認知", objective: "球場の無料Wi-Fiを提供し、回線の速さを知ってもらう。",
  },
  dawnmere: {
    industry: "乳製品", offering: "牛乳・ヨーグルト",
    description: "近郊の酪農家の牛乳を瓶詰めして届ける。",
    headquarters: "Frederick, MD", employees: 310, annualSponsorshipBudgetUsd: 230_000,
    strategy: "球場販売", objective: "朝の試合で飲むヨーグルトを配り、定期配達につなげる。",
  },
} satisfies Record<keyof typeof brands, SponsorProfile>
