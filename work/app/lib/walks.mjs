// 讲解按原文证据分句。最后一列是补充问法，不能用作内容来源。
import references from './references.json' with {type:'json'}
export {references}
const walk=(id,name,en,aliases,theme,tag,motif,style,lines)=>({
 id,name,en,aliases:[name,en,...aliases.split('|')],theme,tag,motif,style,
 facts:lines.map(([topic,zh,en,ref,clues=''],i)=>({id:id+'-'+(i+1),topic,zh,en,refs:ref.split(','),clues:clues?clues.split('|'):[]}))
})
export const walks=[
walk('bagong','巴公房子','Bagong House','巴公邸|巴公馆|巴公公寓|八公房子|巴工房子|巴宫房子|巴公坊子|巴公|bagong mansion|ba gong|bagong|bagong residence|banov','一扇窗里的茶商往事','红砖公寓','红砖拱券窗、铁质曲栏和茶叶，取公寓窗边的一小段',0,[
 ['look','站在街角，先别急着拍照。顺着两面红砖墙望去，它们在这里收成了一个尖角。俯瞰整座巴公房子，平面是三角形。','Follow the two red brick walls to the corner. The whole block has a triangular plan.','bagong','三角形|形状|尖角|为什么尖|几何|shape|triangle|triangular'],
 ['person','这里原是高级公寓。出资建房的是做茶叶生意的俄国巴诺夫兄弟，人们叫他们“大巴公”和“小巴公”。','The apartments were built by two Russian tea merchants, the Banov brothers. Their local nicknames were Big Bagong and Little Bagong.','bagong','巴诺夫|茶商|哪国|国籍|谁出资|为什么叫|做什么生意|谁建|得名|who|name|russia|tea|business|owner'],
 ['date','巴公房子从1901年开始兴建，到1910年落成。','Construction began in 1901 and was completed in 1910.','bagong','起建|始建|落成|多久|多少年|竣工|1901|1910'],
 ['build','砖木结构的公寓，地上三层，地下一层。看曲栏、拱券和廊檐，还能读出近代古典复兴建筑的味道。','The Classical Revival building has a brick-and-timber structure, three floors above ground and a basement. Notice the balustrades, arches and eaves.','hotel,bagong','几层|层数|风格|砖木|地上|地下|材质|拱券|floors|storeys|stories|material|style|basement'],
 ['where','街角在江岸区鄱阳街、洞庭街、兰陵路与黎黄陂路一带。','Look near Poyang Street, Dongting Street, Lanling Road and Lihuangpi Road in Jiang’an.','bagong'],
 ['old','在成为酒店之前，这栋楼是公寓楼。2024年12月，武汉市政府网站报道，改造后的武汉风貌巴公邸酒店已对外开放。','Originally an apartment building, it reopened as a hotel. The city reported the opening of the Wuhan Bagong Hotel in December 2024.','bagong,hotel','公寓|原来用途|酒店|住人|变成|现在做什么|用途|hotel|apartment|purpose|used for'],
 ['repair','修砖时要先把外层的旧粉刷一点点剥掉，露出原砖，再用调到相近颜色的砖粉补缺。','Restorers removed the coating to expose the old brick and patched it with matching brick powder.','bagong','修缮|修复|翻新|红砖怎么|砖墙怎么修|修砖|修复砖|砖粉|补缺|缺损|砖墙怎么补|墙面|砖面|restor|renovat'],
 ['protect','1993年，巴公房子列入武汉市首批一级优秀历史建筑。2021年又被列为湖北省文物保护单位。','The city listed it as a first-class historic building in 1993. It received provincial protection in 2021.','bagong,register'],
 ['detail','尖角三楼有一间像僧帽的厅室，资料里称它为“俄国缠头尖”。','The third-floor room at the point has a cap-like shape. A city account calls it the Russian turban tip.','bagong','缠头尖|僧帽|尖阁|顶上的|turban|tip']
]),
walk('patrol','俄国巡捕房旧址','Former Russian Police Station','源泰洋行旧址|源泰洋行|俄租界巡捕房|俄国巡捕房|巡捕房|警察局旧址|yuantai|russian police','一个街角，两个名字','黎黄陂路','一段临街老窗、黄铜钥匙和素色旧账簿',0,[
 ['where','沿黎黄陂路散步，走到8号就到了。市政府公布保护范围时，用的是“汉口俄租界巡捕房旧址”这个名字。','At 8 Lihuangpi Road, the city identifies the site as the former police station of the Russian concession in Hankou.','police'],
 ['old','翻开江岸区的文物名录，同一处地方还写着另一个名字，源泰洋行旧址。括号里特意保留了原俄国巡捕房的说明。','In the district register, the same address appears under the name Yuantai Trading House, with its earlier use as the Russian police station in brackets.','register','别名|另一个|又叫|还叫|还有什么名|什么别称|曾经|原名|什么关系|源泰|也叫|same|name|other|purpose'],
 ['date','区文物名录把这处旧址的年代记作1902年。','The district register dates the building to 1902.','register'],
 ['protect','江岸区名录第43项将它列为省级文物保护单位，公布时间为2021年。','Entry 43 in the district register records provincial protection in 2021.','register'],
 ['detail','这里的保护范围并不止房屋本身。按市政府公布的界线，东南和东北两面从外墙各向外延伸10米。','The city protection boundary extends ten metres beyond both the southeast and northeast walls.','police','范围|边界|多少米|boundary|metres']
]),
walk('zhan','詹天佑故居','Zhan Tianyou’s Residence','詹天佑故居博物馆|詹天佑|詹天右|詹天又|詹公馆|zhan tianyou|zhan tian you|jeme tien yow|engineer','从故居追一条铁路','洞庭街','老式铁路测绘圆规、折起的无字工程图与一段铁轨',2,[
 ['person','这座小楼纪念铁路工程师詹天佑。在武汉，他主持的是汉粤川铁路的修建。','This museum remembers the railway engineer Zhan Tianyou. In Wuhan he directed work on the Han–Yue–Chuan Railway.','zhan','铁路|修什么|哪条线|主持|工程师|谁住|职业|rail|engineer|who|work'],
 ['date','从1912年到1919年，詹天佑在修筑汉粤川铁路期间一直住在这里，直至去世。','Zhan lived here from 1912 until his death in 1919 while working on the railway.','zhan,register','住了|居住|年代|哪几年|去世|lived|live|die'],
 ['where','故居在汉口洞庭街65号。老地址是原俄租界鄂哈街9号。','The address is 65 Dongting Street, formerly 9 Eha Street in the Russian concession.','zhan','旧址|旧地址|旧街|鄂哈街|old address'],
 ['old','故居陈列馆在1993年4月26日正式开放，2016年并入江汉关博物馆。','The exhibition opened on 26 April 1993. The museum became part of the Jianghanguan Museum in 2016.','zhan','哪年开放|何时开放|开馆|并入|归谁管|陈列馆|museum|open|part of'],
 ['protect','2001年，国务院公布詹天佑故居为全国重点文物保护单位。','The residence became a national heritage site in 2001.','zhan,register'],
 ['detail','陈列面积为500平方米。馆方用实物、图表、图片和复原的场景来讲他的故事。','The 500-square-metre exhibition tells his story with objects, charts, images and reconstructed scenes.','zhan','面积|展览|陈列面积|展陈|展品|exhibit|area']
]),
walk('august','八七会议会址','August 7 Conference Site','八七会议|87会议|八七会址|八七纪念馆|八七会|87会址|八七会议会址纪念馆|august 7|august seventh|august 7th|aug 7|baqi','日历上的八月七日','鄱阳街','一支木铅笔、素纸叠页、木质百叶窗投影，不出现旗帜或人物',0,[
 ['date','会址的名字就是一个日期。1927年8月7日，中共中央在这里召开紧急会议，后来被称为八七会议。','The name is a date. On 7 August 1927 the Central Committee of the Communist Party of China held an emergency meeting here.','assembly','得名|几月几日|谁召开|什么会|哪一天|为什么叫|who|name|date|held'],
 ['detail','这次会议确定了土地革命和武装起义的方针，并选出了以瞿秋白为首的临时中央政治局。','The meeting set a policy of agrarian revolution and armed uprising and elected a provisional Political Bureau headed by Qu Qiubai.','assembly','意义|内容|决定|方针|选出|领导|瞿秋白|结果|通过|决定了什么|policy|decision|decide|significance|leader'],
 ['where','会址在江岸区鄱阳街139号，当年的地址是三教街41号。','The site is at 139 Poyang Street, formerly 41 Sanjiao Street.','assembly,register'],
 ['old','1978年，会址恢复原貌并建起纪念馆。当年8月7日，纪念馆正式向公众开放。','The restored site opened as a memorial museum on 7 August 1978.','assembly','开馆|哪年开放|对外开放|向公众开放|纪念馆开放|建馆|建立纪念馆|museum|opened'],
 ['person','1980年5月，邓小平题写了“八七会议会址”馆名。','Deng Xiaoping wrote the inscription for the site in May 1980.','assembly','谁题|题字|题写|馆名|牌匾|谁写|wrote the name|above the entrance|inscription|calligraphy'],
 ['protect','会址在1982年被列为全国重点文物保护单位。','The site received national protection in 1982.','register,assembly'],
 ['exhibit','纪念馆列举的馆藏中，有任弼时用过的小提琴，也有陆沉用过的墨盒。','The museum lists a violin used by Ren Bishi and an ink box used by Lu Chen among its objects.','assembly','展品|藏品|乐器|小提琴|墨盒|violin|instrument|exhibits']
]),
walk('pinghe','平和打包厂','Pinghe Packing Factory','平和打包厂旧址|平和打包场|打包厂|平和厂|多牛世界|pinghe|packing plant|packing factory','红砖厂房里的棉花','青岛路','一朵饱满的白棉花、一小段燕尾钢梁与红砖工业窗',2,[
 ['old','如果把时间拨回一百多年前，送进这座厂房的是棉花。平和是英国人在汉口开设的早期棉花打包厂之一。','Bales of cotton are the clue to its name. Pinghe was one of the early British cotton-packing factories in Hankou.','cotton','打包什么|用来|做什么|棉花|谁开|哪国|英国|什么厂|用途|cotton|what did|british|pack|who'],
 ['look','留意砖墙后面的老构件。厂里还留下了燕尾形钢梁、滑道和早年的消防喷淋系统。','Look beyond the brick walls for swallowtail steel beams, chutes and an early sprinkler system.','pinghe','钢梁|喷淋|厂房|构件|建筑特色|保留|消防|beam|sprinkler|features'],
 ['date','江岸区文物名录把平和打包厂旧址的年代记作1905年。','The district heritage register dates the factory to 1905.','register'],
 ['where','旧址在青岛路10至12号，靠近青岛路与鄱阳街交会处。','The site is at 10–12 Qingdao Road near Poyang Street.','register'],
 ['repair','江岸区在2017年3月启动保护性修缮。老厂房后来变成了多牛世界时尚创意产业园。','Conservation began in March 2017. The former factory later became the Duoniu World creative industries park.','pinghe','如今|现在|多牛|改成|改造|修缮|园区|用途变化|now|today|restor|converted'],
 ['protect','按江岸区名录，旧址在2011年公布为市级文物保护单位。','The district register lists the site as protected at municipal level since 2011.','register']
]),
walk('dazhi','大智门火车站','Dazhimen Railway Station','大智门火车站候车厅|大智门站|大智门|老汉口站|大智门车站|老汉口火车站|大志门|大知门|dazhimen|da zhi men|old hankou station','一座车站的两次交接','京汉街','蒸汽火车侧影、轮缘与一枚素面老怀表',1,[
 ['date','大智门火车站在1898年动工，1903年投入使用。江岸区的文物名录把候车厅的年代也记在1903年。','Work began in 1898 and the station entered service in 1903. The district also dates the waiting hall to 1903.','hankou,register','运营|启用|投入使用|通车|始建|start|opened'],
 ['old','这里曾是京汉铁路的南端终点。出站后经车站路又能连到长江码头，火车和轮船就这样衔接了起来。','The southern terminus of the Beijing–Hankou Railway connected to Yangtze wharves along Chezhan Road, linking trains with boats.','stop,hankou','作用|铁路|终点|南端|交通|为什么重要|码头|京汉|railway|railroad|terminus|line|river'],
 ['end','1991年10月1日，新汉口火车站建成后，老站停用。新站仍借鉴了大智门的建筑特色。','The old station closed on 1 October 1991 when the new Hankou station opened. The new design retained elements of its predecessor.','hankou','停运|停用|关闭|最后|告别|搬走|退役|新汉口|停了|不再|停站|closed|closure|shut|stop operating|new station|new Hankou station|take over'],
 ['where','江岸区的保护名录把大智门火车站候车厅的位置记作京汉街。这里说的是旧站。','The Jiang’an heritage register places the old waiting hall on Jinghan Street. This is the former station.','register'],
 ['protect','2001年，候车厅成为全国重点文物保护单位。','The waiting hall received national protection in 2001.','register'],
 ['look','旧站的钟楼曾是京汉铁路终点的标志。','The clock tower marked the end of the Beijing–Hankou line.','stop','钟楼|建筑特色|外观|标志|clock|tower']
]),
walk('gude','古德寺','Gude Temple','古德禅寺|古德寺圆通宝殿|圆通宝殿|古德茅蓬|古得寺|谷德寺|古德市|古德四|gude|gu de|yuantong','抬头数一数，九塔藏了几座','工农兵路','莲花、玫瑰花窗的放射纹与拱券局部，不绘塑像',2,[
 ['look','站在地面看圆通宝殿，你能数到几座塔？殿顶共有九座，站在下面最多只能看见七座。','How many towers can you see? The Yuantong Hall roof holds nine, but at most seven are visible from the ground.','gude','几座塔|多少座塔|几座佛塔|数塔|几个塔|隐藏|几座|为什么只能|九座|七座|见七|见7|几座宝塔|塔有多少|towers|pagodas'],
 ['build','这里是佛寺。尖拱窗和玫瑰窗让人想到哥特式教堂，门洞却像一瓣瓣花。圆通宝殿把多种建筑语言放在了一起。','This is a Buddhist temple. Pointed arches and rose windows recall Gothic churches, while the doorway has petal-shaped arches. Yuantong Hall blends several traditions.','gude','教堂|像什么|风格|宗教|外观|窗户|建筑特色|佛教|玫瑰窗|尖拱窗|style|church|architecture|buddhist|windows'],
 ['date','《武汉市志》记载，清光绪三年，隆希禅师建起了“古德茅蓬”。民国初年昌宏法师主持扩建，才定名古德寺。','The Wuhan gazetteer traces the temple to a small hermitage founded by the monk Longxi in the third year of the Guangxu reign. It was enlarged and named Gude Temple in the early Republic.','gude','谁建|始建|最早|创建|旧名|原名|创办|扩建|建寺|who|founded|origin'],
 ['where','江岸区文物保护单位名录把古德寺登记在工农兵路24号。','The district heritage register lists Gude Temple at 24 Gongnongbing Road.','register'],
 ['protect','古德寺于2013年公布为全国重点文物保护单位。','Gude Temple gained national heritage protection in 2013.','register'],
 ['detail','圆通宝殿采用钢筋混凝土结构。1931年夏天洪水冲毁了寺里不少建筑，老照片里的这座大殿还立在水中。','Yuantong Hall is built of reinforced concrete. A photograph from the 1931 flood shows it standing in the water after other buildings were destroyed.','gude','材料|结构|水灾|洪水|混凝土|1931|flood|concrete|material'],
 ['name','武汉市政府网站所载的讲述里，“古德”二字取的是“心性好古，普度以德”之意。','An account published by the city links the name to a love of antiquity and helping others through virtue.','gude','得名|名字|含义|为什么叫|寓意|name|mean']
]),
walk('hsbc','汉口汇丰银行旧址','Former HSBC Building','汇丰银行大楼|汇丰银行|汉口汇丰大楼|汇丰大楼|汇丰|光大银行|hsbc|hongkong and shanghai bank','两个年份，一家银行','沿江大道','老银行铜质印台、无字凭单和黄铜蘸水笔',1,[
 ['old','在江边读这栋老楼，先分清两件事。香港上海汇丰银行早在1866年就开设了汉口分行。','There are two dates to remember. The Hongkong and Shanghai Banking Corporation opened its Hankou branch in 1866.','hankou','开业|开设|分行|营业|什么时候开|1866|设立|开办|哪家银行|谁的分行|branch|bank open|bank founded'],
 ['date','沿江大道上这栋汇丰银行大楼则在1917年建成。分行开设和大楼落成是两段历史。','The riverside HSBC building itself was completed in 1917, after the branch first opened.','beach,hankou','大楼建|建筑何时|哪年建好|楼龄|建筑年代|1917|built|building finished'],
 ['where','旧址在沿江大道143号，靠近青岛路口。','The former bank is at 143 Yanjiang Avenue near Qingdao Road.','register,beach'],
 ['protect','江岸区名录把汉口汇丰银行旧址列入近代建筑群，2006年公布为全国重点文物保护单位。','The register includes this building in a group of historic buildings protected at national level in 2006.','register'],
 ['detail','2025年8月，武汉市政府网站的今昔对照报道写到，原汇丰银行大楼当时由光大银行使用。','In August 2025 the city reported that China Everbright Bank was using the former HSBC premises.','hankou','现在|如今|后来|光大|current|today|now']
]),
walk('song','宋庆龄汉口旧居','Soong Ching-ling’s Hankou Residence','宋庆龄旧居|宋庆龄故居|宋庆龄|宋庆玲|宋庆林|华俄道胜银行|道胜银行|soong|song qingling|song qing ling|russo-chinese bank','一栋银行楼，怎样成了旧居','沿江大道','一封素色信笺与一枝盛放的白玉兰，不涉及人物肖像或手迹',2,[
 ['old','这栋楼有两重身份。江岸区名录写的是汉口华俄道胜银行旧址，又在括号里标出宋庆龄汉口旧居。','The register gives this building two identities. It was the Russo-Chinese Bank and later the Hankou residence of Soong Ching-ling.','register','别名|原来|用途|前身|哪家银行|旧银行|银行有关|什么关系|银行旧址|which bank|used for|name|formerly'],
 ['person','1926年12月，宋庆龄随国民政府迁到武汉，在这里工作、生活了八个多月。','Soong Ching-ling came to Wuhan in December 1926 with the National Government. She lived and worked here for over eight months.','bank','住了|住过|多久|工作|哪年住|什么时候来|几个月|迁到|哪年到|谁住|how long|who|live|stay|when did soong'],
 ['date','当地文史资料把华俄道胜银行这栋建筑的建造时间记作1895年。','A local historical account dates the bank building to 1895.','bank','建筑哪年|房子|1895'],
 ['where','旧居在汉口沿江大道162号。','The residence is at 162 Yanjiang Avenue.','register'],
 ['repair','2011年，这栋建筑以宋庆龄旧居的身份修缮。','The building was restored as Soong Ching-ling’s former residence in 2011.','bank','修缮|修复|翻新|restor'],
 ['protect','江岸区名录记载，旧址作为近代建筑群的一部分于2019年获国家级保护。','The district register records national protection in 2019 as part of a group of historic buildings.','register']
]),
walk('orthodox','汉口东正教堂','Hankou Orthodox Church','东正教堂|东正教会|鄱阳街教堂|东正教|orthodox|russian church','一栋教堂，两份年代记录','鄱阳街','折射天光的彩色玻璃细部与白鸽，不绘虚构建筑',1,[
 ['look','一张1931年的老明信片里，围墙后露出两座教堂的尖顶。一座是东正教堂，另一座是当时的邻居圣约翰堂。','A postcard from 1931 shows two spires above a wall. One belonged to the Orthodox Church, the other to its neighbour at the time, St John’s Church.','maps','明信片|邻居|相邻|尖顶|圣约翰|postcard|spire|neighbour'],
 ['where','沿鄱阳街寻找这座教堂，可以先记住38号。江岸区名录中的名称是汉口东正教堂。','Look for number 38 on Poyang Street. The district lists it as Hankou Orthodox Church.','register'],
 ['date','关于年代，两份官方名录写法略有不同。江岸区记作1892至1895年，湖北省名录则标为1895年。','The district dates the church to 1892–1895, while the provincial list records 1895.','register,orthodox','为什么不同|年代|哪一年|1895|1892|different'],
 ['protect','江岸区文物名录的第33项记载，汉口东正教堂在2014年列为省级文物保护单位。','Entry 33 in the district register records provincial protection in 2014.','register'],
 ['detail','在省级文物保护单位名录里，找第943号。它归入近现代重要史迹及代表性建筑一类。','Look for entry 943 in the provincial register, in the category of notable historic sites and representative buildings of the modern era.','orthodox','分类|类别|第几项|序号|编号|number|category']
]),
walk('xian','咸安坊','Xian’an Fang','咸安坊里分|咸安坊里份|咸安房|咸安纺|咸安方|xianan|xian an fang|xian’an','藏在里巷里的庭院','街区延伸','四合院天井一角、砖缝和伸过巷墙的绿叶',0,[
 ['build','在咸安坊，连成排的低层住宅里能找到中式院落的影子。西式联排住宅与传统四合院在这里融在了一起。','The low terraced houses of Xian’an Fang combine Western row-house planning with the traditional Chinese courtyard.','hankou','里分|里份|建筑|风格|特点|院落|住宅|类型|style|house|courtyard'],
 ['date','咸安坊从1915年开始修建，到1933年建成。','Construction of Xian’an Fang began in 1915 and finished in 1933.','hankou'],
 ['repair','2022年，全面修缮后的咸安坊重新开放。','Xian’an Fang reopened in 2022 after comprehensive restoration.','hankou','何时开放|重开|修缮|重新|改造|reopen|restor'],
 ['protect','1993年，咸安坊获评武汉市优秀历史建筑，实行一级保护。2007年又被纳入旧城风貌保护范围。','The city granted first-class historic building protection in 1993 and included the area in the old city conservation zone in 2007.','hankou']
]),
walk('li','黎黄陂路','Lihuangpi Road','黎黄陂|黎黄坡路|黎黄皮路|梨黄陂路|黎黄杯路|黎黄北路|街头博物馆|lihuangpi|li huang pi|li huangpi|yima street','走完六百零四米','街区延伸','旧街红砖窗、梧桐与一片老街散步的树影',0,[
 ['look','这条街只有604米长。两侧留着17处旧租界建筑，难怪人们把它叫作街头博物馆。','Lihuangpi Road is just 604 metres long. Seventeen surviving concession-era buildings make it an open-air museum.','walk,street','多长|长度|全长|多少米|几栋|几幢|多少栋|多少幢|为什么叫街头|博物馆|long|many|museum|metres'],
 ['date','这条路始建于1900年，旧称夷玛街，1946年正式定名黎黄陂路。','Laid out in 1900, it was once called Yima Street. It officially became Lihuangpi Road in 1946.','li','原名|旧名|叫什么|始建|定名|以前叫|前身|曾用名|哪一年改名|called before|formerly|old name'],
 ['name','路名和黎元洪有关。他是黄陂人，人称“黎黄陂”。','The name recalls Li Yuanhong. He came from Huangpi and was nicknamed Li Huangpi.','name','为什么叫|谁命名|由来|谁有关|黎元洪|得名|为谁|why|named after|who'],
 ['where','这里是武汉市江岸区原汉口俄租界的一段老街。沿路能找到原俄国巡捕房，附近还有巴公房子。','The road lies in the former Russian concession in Jiang’an, Hankou. Look for the former police station and nearby Bagong House.','walk,street','哪些建筑|有什么|看什么|附近|哪国|租界|nearby|what to see|concession'],
 ['protect','2023年，黎黄陂路历史文化街区入选第二批国家级旅游休闲街区。','The area joined China’s second group of national tourism and leisure districts in 2023.','walk','入选|评为|哪一批|休闲街区|national']
]),
]
