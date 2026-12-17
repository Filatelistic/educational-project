runOnStartup(r=>{
const held=new Set(),pressed=new Set()
let audio
r.addEventListener("keydown",e=>{
 if(!held.has(e.code))pressed.add(e.code)
 held.add(e.code)
 if(typeof AudioContext!=="undefined"){audio??=new AudioContext();if(audio.state==="suspended")audio.resume()}
})
r.addEventListener("keyup",e=>held.delete(e.code))
if(typeof window!=="undefined")window.addEventListener("blur",()=>{held.clear();pressed.clear()})
function sound(hz,d=.1,vol=.035){
 if(!audio)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type="triangle";o.frequency.value=hz;o.connect(g);g.connect(audio.destination)
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start();o.stop(t+d)
}
r.addEventListener("beforeprojectstart",()=>{
const O=r.objects,one=n=>O[n].getFirstInstance(),p=one("Player"),f=p.behaviors.Platform,
cam=one("Camera"),floor=one("Tile_1"),walls=O.Tile_2.getAllInstances(),hud=one("Text")
const {sin,cos,abs,min,max,hypot,PI}=Math,clamp=(n,a,b)=>max(a,min(b,n))
// One fixed camera per hall. All temporary instances belong to this list.
let list=[],room=0,Y=1080,t=0,world=0,zone=0,air=1,dash=0,dx=0,dy=0,face=1,
 sync=0,lever=false,jam=false,end=0,actor,field,orb,exit,rotor,bug,press,oil,shot,guard,core,arm,caption,plate,veil,
 tracks=[],gears=[],letters=0,last="",trails=[],marker,echo,beetle,oilTime=0,wind=0
const add=(n,x,y,w,h,anim)=>{
 const a=O[n].createInstance(0,x,Y+y)
 list.push(a);if(anim)a.setAnimation(anim)
 a.width=w;a.height=h;a.isVisible=true;return a
}
function box(x,y,w,h,c=[0,0,0],opacity=1){
 const a=add("FadeOverlay",x,y,w,h,"Light");a.colorRgb=c;a.opacity=opacity;return a
}
function label(x,y,w,h,s,size=18){
 const a=add("Text",x-w/2,y-h/2,w,h);a.text=s;a.sizePt=size;return a
}
function cog(x,y,d,bad=false){
 const a=add(bad?"Спрайт":"Gear",x,y,d,d)
 if(bad){a.behaviors.Solid.isEnabled=false;a.behaviors.Поворот.isEnabled=false;a.colorRgb=[1,.52,.33]}
 return a
}
function ledge(x,y,w=270,mx=0,my=0){
 const a=add("Platform",x,y+15,w,30);if(mx||my){a.setAnimation("Steam");a.width=w;a.height=30}tracks.push({a,x,y,mx,my});return a
}
function message(s,slow=false){
 if(s!==last){last=s;letters=0}
 const k=Math.floor(letters);letters+=r.dt*(slow?16:36)
 if(k<Math.floor(letters)&&k<s.length&&k%3===0)sound(slow?105:460,slow?.32:.08)
 caption.text=s.slice(0,letters);caption.isVisible=plate.isVisible=!!s
 caption.width=slow?840:760;caption.x=clamp(p.x,500,1420)-caption.width/2
 caption.y=Y+clamp(p.y-Y-232,105,790);plate.x=caption.x+caption.width/2;if(end){plate.x=960;caption.x=580;caption.y=840}plate.y=caption.y+55
 caption.sizePt=slow?21:19; if(room>=4){plate.x=960;plate.y=Y+990;caption.x=580;caption.y=plate.y-55}
}
const names=["ПРОБУЖДЕНИЕ","ПАРОВОЙ ЦЕХ","МАЯТНИКОВЫЙ ЖНЕЦ","ВЕРШИНА"]
// Physical room IDs 0–3 belong to the existing campaign. The archive bridges them.
const path=[0,4,5,6,7,8,9,1,10,11,12,13,14,15,2,3]
const records=[
 ["ПЕРВАЯ СМЕНА","Мастерская • журнал выдачи","Сборщик Т-07 получил щётку и три капли масла. В графе «имя» я оставил прочерк. К вечеру он выстучал на трубе два коротких удара.\n\nТеперь вся смена зовёт его Тик.","12345"],
 ["ПОЧТОВЫЕ ТРУБЫ","Лида • письмо с нижней улицы","Папа, ты опять придёшь после отбоя? Я нашла на лестнице маленького медного мастера. Он чинит нашу дверь, хотя она давно не скрипит.\n\nКажется, он просто ждёт тебя вместе со мной.","41625"],
 ["ДВОЙНОЙ ЗВОНОК","Архитектор • восковой валик","Я дал дочке одну минуту сверх отбоя. Повернул ключ назад, и колокол ударил дважды. Она попросила ещё.\n\nНаутро под Маятником лежала горстка чёрной пыли.","pair"],
 ["КОПИЛКА СЕКУНД","Счётная палата • протокол","Пекари выкупили час до рассвета. Докеры — четверть часа до прилива. В городской казне больше нет места для монет.\n\nА в нижнем котле заканчивается место для сажи.","link"],
 ["ЛИТЕЙНАЯ","Бригадир • ночная смена","Сажа шепчет. Вчера в ней звенели стаканы, а сегодня кто-то смеялся. Тик разложил крупицы по банкам и подписал каждую числом.\n\nПохоже, он понял раньше нас.","526143"],
 ["ОБРАТНЫЙ ХОД","Архитектор • заключение","Мы назвали это временным шлаком. Когда стрелка идёт назад, прежняя минута всё равно остаётся здесь. Мы сжимали тысячи прожитых дней между зубьями.\n\nЯ опечатал ключ. Поздно.","reverse"],
 ["КНИГА ИМЁН","Реестр • последняя перекличка","Все ремонтники остановились вместе с городскими часами. Только Т-07 отозвался. Его автономную пружину я сделал из старого будильника Лиды.\n\nОна всё ещё спешит на два удара.","pair"],
 ["СТОРОЖЕВОЙ КОНТУР","Приказ № 1 • голос Архитектора","Жнец, пока моя дочь на мосту, не допускай ни одного движения стрелки. Стекло над ней треснуло. Дай мне время подняться.\n\nПодтверди приказ двумя ударами.","link"],
 ["СТЕКЛЯННЫЙ МОСТ","Лида • цилиндр у перил","Папа, я уже дома. Тик подставил мне свою щётку, и я выбралась через люк. Ты так спешил наверх, что не заметил меня.\n\nПочему в окне всё ещё висит тот осколок?","361425"],
 ["ЗАМКНУТАЯ ЦЕПЬ","Жнец • буфер команд","Запрос отмены принят. Требуется подтверждение создателя при следующем ударе часов.\n\nСледующий удар не зарегистрирован. Повторить запрос. Повторить запрос. Повторить…","reverse"],
 ["ТОЧКА СБОРКИ","Память Т-07 • звук","Стук щётки о перила. Шаги по железной лестнице. Девочка считает до семи. Потом два коротких удара в ответ.\n\nТик прокрутил эту запись 4 812 раз.","pair"],
 ["ПОСЛЕДНЯЯ ЗАПИСЬ","Архитектор • личный канал","Тик, в твоей пружине записан каждый день, который ты помнишь. Я не вправе приказывать тебе отдать их.\n\nЯ открыл тебе дорогу. Дальше решай сам.","link"]
]
const shapes=[
 [[365,828],[854,742],[1430,824],[1270,510],[733,424],[308,504]],
 [[320,760],[733,875],[1220,701],[1535,540],[962,408],[470,350]],
 [[432,860],[965,826],[1530,749],[1135,493],[650,566],[280,304]],
 [[296,803],[697,645],[1300,853],[1560,564],[1060,341],[418,422]],
 [[452,790],[933,880],[1475,782],[1275,392],[765,546],[296,375]],
 [[330,862],[815,698],[1420,860],[1450,501],[920,310],[370,515]]
]
const links=[[0,2,5],[1,2,4,5],[0,1,3,5]]
const twins=["ABCBAC","BACCAB","CABACB"]
let puzzle,reading=false,dust=[],edges=[],notice="",noticeTime=0
const pad=v=>String(v).padStart(2,"0")
const brass=[1,.72,.36],mint=[.42,1,.87],ink=[.025,.045,.095]
function title(){return pad(path.indexOf(room)+1)+" / 16   "+(room<4?names[room]:records[room-4][0])}
function decorate(n){
 const backdrop=n===3||n===2||n>=14?"Crown":n>=7&&n!==9&&n!==12?"Archive":"Shaft"
 const a=add("FadeOverlay",960,540,1920,1080,backdrop)
 a.moveToBottom()
 one("level1_background").isVisible=false;one("ТайловыйФон2").isVisible=false
 const exposure=n===3?.24:backdrop==="Crown"?.46:.18
 box(960,540,1920,1080,ink,exposure)
 dust=Array.from({length:28},(_,i)=>box(95+(i*383)%1730,140+(i*69)%835,3+i%4,3+i%4,i%3?brass:mint,.6))
 edges=[];notice="";noticeTime=0;reading=false
}
function frameField(){
 if(room===3)return
 field.opacity=.125
 for(const sign of [-1,1]){
 const line=box(0,535,3,886,field.colorRgb,.73)
 edges.push({line,sign})
 }
}
function ringToggle(state,i){
 for(let j=max(0,i-1);j<=min(5,i+1);j++)state[j]=!state[j]
}
function nextRelay(state){
 for(let mask=1;mask<64;mask++){
 const trial=state.slice()
 for(let j=0;j<6;j++)if(mask&(1<<j))ringToggle(trial,j)
 if(trial.every(Boolean))return Math.log2(mask&-mask)
 }
 return -1
}
function buildVault(n){
 const k=n-4,[,,,mode]=records[k],layout=shapes[k%6]
 const memory=mode==="pair",circuit=mode==="link",reverse=mode==="reverse"
 const order=reverse?(k===5?"245163":"531624"):mode
 const code=memory?twins[[2,6,10].indexOf(k)]:order
 const state=Array(6).fill(circuit)
 if(circuit)for(const i of links[[3,7,11].indexOf(k)])ringToggle(state,i)
 puzzle={k,mode,code,state,turn:0,first:-1,miss:-1,timer:0,done:false,posts:[],saws:[]}
 const mirror=k>5
 for(let i=0;i<6;i++){
 let [cx,cy]=layout[i]
 if(mirror)cx=1920-cx
 if(cx>1490&&cy<500)cx=1360
 ledge(cx,cy,232)
 const gear=cog(cx,cy-65,106)
 const disc=box(cx,cy-65,54,54,ink)
 disc.angle=PI/4
 const glyph=label(cx,cy-65,72,65,"",22)
 puzzle.posts.push({cx,cy,gear,glyph})
 }
 const bridge=ledge(1000,591,156,142,0);bridge.opacity=.84
 if(k>0){
 const saw=cog(950,929,97,true)
 puzzle.saws.push({saw,base:950,amp:485,freq:1.04+k*.044})
 }
 if(k>=4){
 const saw=cog(960,582,84,true)
 puzzle.saws.push({saw,base:960,amp:230,freq:1.48+k*.029,high:true})
 }
}
function vaultTick(dt){
 const a=puzzle,{posts,k,state,mode,code}=a
 const memory=mode==="pair",circuit=mode==="link",reverse=mode==="reverse"
 const target=reverse?code.split("").reverse().join(""):code
 for(const {saw,base,amp,freq,high} of a.saws){
 saw.x=base+amp*sin(world*freq);saw.angle=world*freq*2
 if(high)saw.y=Y+631+sin(world*2.35)*68
 // Do not trap a reader on a terminal or a player landing above the rail.
 if(near(saw,saw.width/2+16)&&!posts.some(s=>near(s.gear,108))&&!a.done)return null
 }
 if(a.timer>0&&(a.timer-=dt)<=0){a.first=a.miss=-1}
 let index=posts.findIndex(s=>near(s.gear,115))
 if(!a.done&&index>=0&&hit("E")&&a.miss<0){
 const j=index
 notice="";sound(280+62*j,.23)
 if(circuit){
 ringToggle(state,j);a.done=state.every(Boolean)
 }else if(memory){
 if(!state[j]&&j!==a.first){
 if(a.first===-1)a.first=j
 else if(code[a.first]===code[j]){
 state[a.first]=state[j]=true;a.first=-1;a.done=state.every(Boolean)
 }else{a.miss=j;a.timer=1.6}
 }
 }else if(String(j+1)===target[a.turn]){
 state[j]=true;a.turn++;a.done=a.turn===target.length
 }else{notice="Другой номер. Уже настроенные звенья сохранены.";noticeTime=1.6;sound(115,.3)}
 if(a.done)sound(860,.72)
 }
 for(const [j,s] of posts.entries()){
 s.gear.angle=(j%2?1:-1)*world*(state[j]?1:.24)
 s.gear.colorRgb=state[j]?mint:j===index?[1,1,1]:[1,.76,.53]
 s.glyph.text=memory?(state[j]||a.first===j||a.miss===j?code[j]:"?"):circuit?(state[j]?"◆":"○")+String(j+1):String(j+1)
 }
 noticeTime-=dt
 const count=state.filter(Boolean).length
 const objective=memory?"Найди три пары   "+count/2+" / 3":circuit?"Зажги все узлы   "+count+" / 6":(reverse?"Справа налево   ":"Слева направо   ")+code.split("").map(v=>state[+v-1]?"◆":v).join("  ")
 let help=memory?"Открой два одинаковых знака. Запоминай, где они.":circuit?"E меняет узел и соседние номера. Например, 2 меняет 1, 2 и 3.":reverse?"Начни с правого конца кода. Нажимай E у нужного номера.":"Прыгни к шестерне и нажми E. Повтори код вверху."
 if(index!==-1&&t>3)help=circuit?"E   Изменить "+[index,index+1,index+2].filter(v=>v>0&&v<7).join(" · "):memory?"E   Открыть метку":"E   Настроить узел "+(index+1)
 else if(t>7)help=""
 if(notice&&noticeTime>0)help=notice
 if(circuit&&!a.done&&t>35&&index<0){
 const j=nextRelay(state)
 help="Архитектор   •   Следующий узел — "+(j+1)+"."
 }
 if(a.done)help=""
 return {goal:a.done?"Запись восстановлена   •   К выходу справа вверху":objective+"     •   E",hint:help,ready:a.done}
}
function openRecord(){
 reading=true;f.isEnabled=false;dash=0
 const [name,author,body]=records[room-4]
 box(960,540,1920,1080,[.01,.018,.05],.68)
 box(960,540,1210,634,brass);box(960,540,1204,628,ink)
 box(960,540,1182,602,[.075,.115,.18]);box(960,540,1178,598,ink)
 label(960,308,1130,64,"АРХИВ МИНУТ    /    "+pad(room-3)+"    •    "+name,18)
 label(960,390,1100,80,author,26).colorRgb=mint
 box(960,449,510,2,brass)
 label(960,578,1010,250,body,22)
 label(960,766,1100,65,"E   •   ПРОДОЛЖИТЬ ПОДЪЁМ",18).colorRgb=mint
 sound(523,.9)
}
function resetVault(){
 // The spool keeps complete pairs and switch positions after a fall.
 const old=puzzle
 enter(room)
 Object.assign(puzzle,{state:old.state,turn:old.turn,done:old.done})
 world=(old.phase||0)+1.85
 puzzle.phase=world
 notice="Настройка узлов сохранена.";noticeTime=1.6
}
function advance(){
 f.isEnabled=true
 const next=path[path.indexOf(room)+1]
 enter(next,true)
}


// Each chapter has a fixed-camera traversal hall and its original story hall.
// Slots are numbered from left to right on the lower and upper routes.
const tasks=[
 ["Искры завода","collect",[0,1,2,5,4,3]],
 ["Склад пружин","carry",[0,5,2,3]],
 ["Воздушная почта","dash",[1,2,4,3]],
 ["Звонница","beat",[0,4,2,5]],
 ["Мера времени","balance",[2,3,5,7,9,12],17],
 ["Остывающий металл","land",[0,1,2,5,4,3]],
 ["Отголосок","echo",[3,1,5,0]],
 ["Клапаны котла","steam",[0,2,4]],
 ["Потерянные огни","rescue",[3,2,5]],
 ["Смена караула","run",[0,5,3,2],12],
 ["Пролёт над городом","land",[2,1,3,4,5,0]],
 ["Вес противовеса","balance",[3,4,6,9,11,14],24],
 ["Азбука Тика","echo",[2,3,1,5,0]],
 ["Срочная доставка","carry",[2,3,0,5,1,4],10],
 ["Сброс защиты","steam",[5,0,4,2]],
 ["Завод сердца","beat",[0,5,3,2,4]]
]
const courses=[
 [[375,824],[891,708],[1450,835],[415,467],[901,338],[1350,523]],
 [[325,755],[812,858],[1390,655],[490,346],[950,535],[1360,306]],
 [[463,837],[1020,695],[1580,806],[270,478],[727,354],[1325,445]],
 [[342,766],[844,622],[1502,827],[398,399],[924,301],[1290,526]],
 [[421,721],[890,880],[1380,726],[330,336],[795,521],[1270,345]],
 [[285,832],[799,668],[1430,790],[520,496],[965,315],[1340,510]],
 [[430,782],[997,875],[1524,680],[312,443],[754,318],[1201,515]],
 [[310,691],[771,843],[1430,715],[382,306],[884,514],[1374,343]]
]
let hall=null
const iceBlue=[.32,.82,1],rose=[1,.38,.27]
function makeHall(){
 const id=path.indexOf(room),[name,kind,seq,limit]=tasks[id]
 const h=hall={id,name,kind,seq,limit,nodes:[],step:0,carrying:false,timer:0,flags:new Set(),done:false,flash:0,clue:"",lit:0,clouds:[],hazards:[],ribbon:[],demo:kind==="echo"?seq.length*.85+.5:0}
 const coords=courses[id%8].map(([x,y],i)=>[id<8?x:1860-x,y+(id<8?0:i%2?34:-32)])
 for(let i=0;i<6;i++){
 const [x,y]=coords[i],active=kind==="balance"||seq.includes(i)
 const a=ledge(x,y,id<8?245:218)
 if(!active){a.colorRgb=[.62,.76,.9];continue}
 const disk=cog(x,y-70,92)
 const inset=box(x,y-70,53,53,ink)
 inset.angle=PI/4
 const glyph=label(x,y-70,78,68,"",20)
 const beacon=box(x,y-139,65,5,brass)
 h.nodes[i]={x,y,a,disk,glyph,beacon}
 if(kind==="rescue"){
 const w=cog(x,y-130,34);w.colorRgb=iceBlue;h.ribbon.push({w,i})
 }
 if(kind==="steam"){
 const jet=add("Platform",x,y-70,156,45,"Steam")
 jet.behaviors.Jumpthru.isEnabled=false;jet.colorRgb=iceBlue
 h.clouds.push({jet,i})
 }
 }
 // The route across the centre moves. Rising steam doubles as a lift.
 const vertical=id%2===1
 const bridge=ledge(vertical?610:966,vertical?617:570,170,vertical?0:218,vertical?192:0)
 bridge.colorRgb=iceBlue
 if(id>=2){
 const blade=cog(970,921,107,true)
 h.hazards.push(blade)
 }
 if(id>=8&&kind!=="run")h.hazards.push(cog(965,570,86,true))
 if(kind==="carry"||kind==="run"){
 h.payload=cog(0,0,40);h.payload.colorRgb=mint
 h.bar=box(960,96,460,7,mint)
 }
 if(kind==="rescue"){
 h.nest=add("NPC",185,911,102,148,"Architect")
 label(188,783,264,49,"УБЕЖИЩЕ",15)
 }
 h.back=box(960,1023,1570,75,ink,.96)
 h.note=label(960,1023,1540,70,"",18)
 h.border=box(960,985,1570,3,brass)
 h.gate=cog(1696,252,131)
 ledge(1696,339,265)
 h.gateLabel=label(1696,135,333,64,"",17)
 h.gateLabel.colorRgb=mint
}
function hallNotice(s,d=1.6){hall.clue=s;hall.flash=d}
function returnToDock(){
 const h=hall
 p.x=170;p.y=Y+924;f.vectorX=f.vectorY=0;f.maxSpeed=400;f.gravity=1800
 p.instVars.IsDashing=false;p.instVars.CanDash=true;air=1;dash=0
 if(h.kind==="run"&&!h.done)h.step=0
 if(h.carrying)h.step--;h.timer=0;h.carrying=false
 hallNotice("Возврат к причалу.    "+(h.kind==="run"?"Эстафета начнётся заново.":"Готовые участки сохранены."))
 sound(92,.4)
}
function updateHall(dt){
 const h=hall,{kind,seq,nodes,id}=h
 const use=hit("E")
 const index=nodes.findIndex(v=>v&&near(v.disk,106))
 let hint="",goal="",value=0
 const tickMark=()=>{sound(360+h.step*72,.22);h.step++}
 const hot=seq[h.step]
 h.flash-=dt
 for(const [i,b] of h.hazards.entries()){
 b.angle+=dt*(i?-2.6:2)
 b.x=i?945+226*sin(t*1.8):975+584*sin(t*1.23)
 if(i)b.y=Y+585+sin(t*2.35)*106
 if(!h.done&&index<0&&near(b,b.width/2+15)){returnToDock();return}
 }
 let pulse=(sin(t*(id<8?2.45:3.3))+1)/2
 if(!h.done){
 switch(kind){
 case "collect":
 hint="Коснись всех шести искр в любом порядке. Каждая возвращает рывок."
 if(index>=0&&!h.flags.has(index)){h.flags.add(index);tickMark();p.instVars.CanDash=true;air=1}
 break
 case "carry":{
 hint=h.carrying?"Доставь пружину к зелёному приёмнику. Нажми E для разгрузки.":"Нажми E у золотой пружины. Неси её к зелёному приёмнику."
 if(use&&index===hot){
 h.carrying=!h.carrying;h.timer=h.carrying?(h.limit||0):0;tickMark()
 }
 if(h.limit&&h.carrying&&(h.timer-=dt)<=0){h.step--;h.carrying=false;hallNotice("Пружина остыла. Забери её снова.")}
 break}
 case "dash":
 hint="Пройди сквозь золотые кольца во время рывка. Направление задают WASD + Shift."
 if(dash>0&&index>=0&&!h.flags.has(index)){h.flags.add(index);tickMark();p.instVars.CanDash=true}
 break
 case "beat":
 hint="Нажми E у золотого колокола, когда полоса зелёная. Пропущенный такт можно повторить."
 if(use&&index===hot){
 if(pulse>.55)tickMark()
 else hallNotice("Слишком рано. Дождись зелёного сигнала.",.75)
 }
 break
 case "balance":{
 hint="E добавляет или снимает груз. Набери ровно "+h.limit+" единиц веса."
 if(use&&index>=0){if(h.flags.has(index))h.flags.delete(index);else h.flags.add(index);sound(295,.18)}
 value=[...h.flags].reduce((a,i)=>a+seq[i],0)
 goal="Вес   "+value+" / "+h.limit
 if(value>h.limit)hint="Перевес. Сними груз клавишей E и попробуй другую комбинацию."
 h.done=value===h.limit
 break}
 case "land":{
 hint="Приземляйся на светящиеся плиты. Касание в воздухе не считается."
 const v=nodes[hot]
 if(f.isOnFloor&&abs(p.x-v.x)<110&&abs(p.y-Y+52-v.y)<12)tickMark()
 break}
 case "echo":
 hint="Запомни вспышки, затем повтори их у колоколов клавишей E.   R  •  повтор сигнала"
 if(hit("R")){h.demo=seq.length*.85+.5;h.step=0}
 if(h.demo>0){
 const prev=h.lit
 h.demo=max(0,h.demo-dt)
 const elapsed=seq.length*.85+.5-h.demo
 h.lit=elapsed%.85<.64?seq[Math.floor(elapsed/.85)]:-1
 if(h.lit>=0&&prev!==h.lit)sound(285+h.lit*67,.35)
 goal="Слушай и запоминай"
 }else if(use&&index>=0){
 if(index===hot)tickMark()
 else{sound(140,.21);hallNotice("Другой звук.   R  •  повторить последовательность")}
 }
 break
 case "steam":{
 hint="У вентиля нажми E, когда голубая струя пересекает его центр. Зелёная полоса покажет момент."
 for(const {jet,i} of h.clouds){
 const v=nodes[i],offset=sin(world*(id<8?1.5:2)+i*2)*148
 jet.x=v.x+offset;jet.opacity=.55;jet.isVisible=!h.flags.has(i)
 v.open=abs(offset)<65
 if(use&&index===i&&v.open&&!h.flags.has(i)){
 h.flags.add(i);tickMark();jet.isVisible=false
 const lift=ledge(v.x,v.y-175,178)
 lift.setAnimation("Steam");lift.width=178;lift.height=28
 }
 }
 break}
 case "rescue":
 hint=h.flags.size===3?"Верни трёх светляков Архитектору внизу слева.":"Коснись светляков. Они полетят за тобой. Отведи их в убежище."
 if(index>=0&&!h.flags.has(index)){h.flags.add(index);sound(624,.25)}
 let bx=p.x,by=p.y-54
 for(const {w,i} of h.ribbon)if(h.flags.has(i)){
 w.x+=(bx-40-w.x)*min(1,dt*6);w.y+=(by+sin(t*4+i)*9-w.y)*min(1,dt*6);bx=w.x;by=w.y
 }
 if(h.flags.size===3&&near(h.nest,123)){h.done=true;for(const {w} of h.ribbon)w.isVisible=false}
 goal="Вместе   "+h.flags.size+" / 3"
 break
 case "run":
 hint="Касайся золотых маяков по очереди. Успей до истечения времени."
 if(index===hot){if(!h.step)h.timer=h.limit;tickMark()}
 if(h.step&&h.step<seq.length&&(h.timer-=dt)<0){h.step=0;h.timer=0;hallNotice("Время вышло. Начни с первого маяка.")}
 break
 }
 if(h.step>=seq.length)h.done=true
 if(h.done){
 sound(920,.75)
 const landing=ledge(1696,662,216)
 landing.colorRgb=mint
 }
 }
 if(h.payload){
 h.payload.isVisible=h.carrying;h.payload.x=p.x;h.payload.y=p.y-85;h.payload.angle+=dt*3
 h.bar.isVisible=!!h.limit&&h.timer>0&&!h.done
 if(h.limit)h.bar.width=max(1,460*h.timer/h.limit)
 }
 for(const i of nodes.keys()){
 const v=nodes[i];if(!v)continue
 const j=seq.indexOf(i)
 const free=["collect","dash","steam","rescue","balance"].includes(kind)
 const ok=h.done||h.flags.has(i)||(!free&&j<h.step)
 const active=free||(kind==="echo"?h.demo>0&&h.lit===i:seq[h.step]===i)
 v.disk.colorRgb=ok?mint:active?brass:[.38,.49,.64]
 v.disk.angle+=dt*(active?1.15:.18)
 v.a.colorRgb=ok?mint:active?brass:[.6,.64,.8]
 v.beacon.colorRgb=ok?mint:kind==="beat"&&active?(pulse>.55?mint:rose):kind==="steam"?(v.open?mint:rose):active?brass:ink
 v.beacon.width=kind==="beat"&&active?35+137*pulse:kind==="echo"&&active?205:active?104:55
 v.glyph.text=kind==="balance"?String(seq[i]):ok?"✓":kind==="echo"?String(i+1):kind==="carry"?(j%2?"↓":"↑"):kind==="dash"?"»":kind==="steam"?"E":kind==="collect"||kind==="rescue"?"✦":String(j+1)
 if(kind==="carry"&&j===h.step&&j%2)v.disk.colorRgb=mint
 }
 h.gate.angle+=dt*(h.done?1.6:.16);h.gate.colorRgb=h.done?mint:[.41,.4,.46]
 h.gateLabel.text=h.done?"ВЫХОД  ↑":"ЗАКРЫТО"
 h.note.text=h.done?"Путь открыт. Поднимись к зелёной шестерне справа вверху.":h.flash>0?h.clue:hint
 hud.text=pad(id+1)+" / 16   "+(id===0?"II":"I")+"     •     "+h.name.toUpperCase()+"     •     "+(h.done?"ГОТОВО":goal||h.step+" / "+seq.length)+(h.timer>0&&!h.done?"     "+h.timer.toFixed(1)+" с":"")+"     •     "+(p.instVars.CanDash?"◆":"◇")
 if(h.done&&near(h.gate,115)){sound(735,.4);if(room===0)advance();else enter(room)}
}


function enter(n,wing=false){
 hall=null
 for(const a of list)a.destroy()
 list=[];tracks=[];gears=[];trails=[];room=n;Y=n<2?1080:0
 t=world=dash=oilTime=wind=0;air=1;sync=n>=2?sync:0;lever=jam=false;last="";face=1
 cam.y=Y+540;floor.y=Y+1040;walls.forEach(a=>a.y=Y+540)
 p.timeScale=1;p.x=170;p.y=Y+924;p.instVars.CanDash=true;p.instVars.IsDashing=false
 f.vectorX=f.vectorY=0;f.maxSpeed=400;f.gravity=1800;p.isMirrored=false
 decorate(n)
 if(wing){makeHall()}else{
 const x=n>=4?660+((n*233)%650):[540,1180,595,960][room]
 const band=n>=4?n%2:room
 field=box(x,530,[530,480,500,1][band],900,[[.15,.54,.88],[1,.44,.08],[.16,.85,.85],[0,0,0]][band],room===3?0:.24)
 if(n!==3)marker=label(x,125,480,48,["−  ЗАМЕДЛЕНИЕ  −","»  УСКОРЕНИЕ  »","Ⅱ  ОСТАНОВКА  Ⅱ"][band],16)
 frameField()
 if(n!==3){
 exit=cog(1690,290,136);ledge(1690,374,300)
 box(1690,175,300,52,[0,0,0],.8);echo=label(1690,175,300,54,"")
 }
 if(n>=4)buildVault(n)
 else if(!n){
 actor=add("NPC",375,913,130,176,"Architect")
 ledge(550,840);ledge(880,700,260,65);ledge(1240,565,240,0,60);ledge(1470,455,200)
 orb=cog(735,680,62);rotor=cog(1110,867,220,true)
 }else if(n===1){
 ledge(385,841);ledge(785,678,240,80);ledge(1110,536,246,0,48);ledge(1500,440,260)
 for(const [x,y] of [[385,765],[785,592],[1510,362]])gears.push(cog(x,y,94))
 bug=cog(565,944,72);bug.colorRgb=[.46,1,.56]
 press=add("Tile_2",1290,160,91,345);press.behaviors.Solid.isEnabled=false
 oil=box(1290,973,410,13,[.07,.04,.115]);core=cog(1290,330,38);core.colorRgb=[.16,.09,.19]
 }else if(n===2){
 bug=cog(580,943,72);bug.colorRgb=[.46,1,.56];ledge(490,824);ledge(1250,520,260);ledge(1470,450,190)
 arm=box(490,758,16,92,[1,.64,.23]);core=cog(490,707,65)
 label(490,630,360,62,"E  •  РЫЧАГ")
 guard=add("NPC",1740,685,112,206);shot=add("Platform",1650,685,242,42,"Steam")
 shot.behaviors.Jumpthru.isEnabled=false
 rotor=cog(1030,676,326,true)
 }else{
 ledge(520,823);ledge(840,665);ledge(1160,510);ledge(1450,380,360)
 arm=box(960,261,27,489,[.86,.52,.22]);rotor=cog(960,515,307)
 for(let i=0;i<3;i++)gears.push(cog(1580+i*100,276-(i%2)*62,108))
 core=cog(1450,321,42);core.isVisible=false
 }
 if(n===1||n===2){beetle=[-1,1].flatMap(side=>[box(0,0,29,12,[.4,.88,.53]),box(0,0,10,12,[1,.87,.46])])}
 }
 veil=box(960,540,1920,1080,[.13,.37,.66],0)
 for(let i=0;i<3;i++){let a=add("Player",0,0,138,138,"Jump");a.behaviors.Platform.isEnabled=false;a.isVisible=false;a.colorRgb=[.48,.8,1];trails.push(a)}
 p.moveToTop()
 box(960,39,1920,78,[.017,.025,.048],.93);box(960,78,1920,3,[.78,.52,.27])
 hud.moveToTop();hud.x=0;hud.y=Y;hud.width=1920;hud.height=77;hud.isVisible=true
 plate=box(0,0,890,110,[.02,.03,.05],.94);caption=label(0,0,760,110,"")
}
for(const a of [...O.Platform.getAllInstances(),one("Gear"),one("NPC"),one("Спрайт")])a.destroy()
enter(0)

const near=(a,d)=>hypot(a.x-p.x,a.y-p.y)<d
const down=k=>held.has("Key"+k),hit=k=>pressed.has("Key"+k)
function reset(){sound(66,.45,.12);if(room>=4)resetVault();else enter(room)}
// Native Platform handles motion and collisions. Dash uses its velocity, never teleports.
function control(dt){
 const h=Number(down("D"))-Number(down("A")),v=Number(down("S"))-Number(down("W"))
 if(h)face=h
 const teeth=!hall&&room===3&&near(rotor,196)&&!near(rotor,115)
 const wall=p.x<115?-1:p.x>1805?1:teeth?Math.sign(rotor.x-p.x):0
 const grounded=f.isOnFloor
 if(grounded&&!dash){air=1;p.instVars.CanDash=true}
 if(oilTime>0)oilTime-=dt
 f.acceleration=oilTime>0?410:1500;f.deceleration=oilTime>0?80:1500
 if(!dash && p.instVars.CanDash && (pressed.has("ShiftLeft")||pressed.has("ShiftRight"))){
 const x=h||(!v?face:0),len=hypot(x,v)
 dx=x*1020/len;dy=v*1020/len;dash=.19;p.instVars.CanDash=false;sound(290,.19)
 }
 if(dash>0){
 dash=max(0,dash-dt);p.instVars.IsDashing=!!dash
 f.maxSpeed=dash?1020:400;f.gravity=dash?0:1800;f.vectorX=dash?dx:dx*.28;f.vectorY=dash?dy:dy*.22
 }else{
 const jump=hit("W")||pressed.has("Space")
 if(jump&&(grounded||wall||air)){
 if(!grounded&&wall){f.vectorX=-wall*515;air=1}
 else if(!grounded)air--
 f.vectorY=-800;p.setAnimation("Jump");sound(390,.09)
 }else if(!grounded&&wall&&h===wall&&f.vectorY>=-265){
 if(teeth)f.vectorX=0
 f.vectorY=down("W")?-265:55
 }
 }
 if(p.y<Y+145){p.y=Y+145;f.vectorY=max(0,f.vectorY)}
 for(let i=0;i<3;i++){
 const a=trails[i];a.isVisible=!!dash||zone===1
 if(a.isVisible){a.x=p.x-f.vectorX*.036*(i+1);a.y=p.y-f.vectorY*.036*(i+1);a.opacity=.3-i*.085;a.isMirrored=p.isMirrored}
 }
}
function tick(){
 if(reading){if(hit("E"))advance();return}
 for(const {line,sign} of edges)line.x=field.x+sign*field.width/2
 for(let i=0;i<dust.length;i++){
 const a=dust[i];a.y-=r.dt*(9+i%9*3);if(a.y<Y+96)a.y=Y+983
 a.opacity=.36+.27*sin(t*1.9+i);a.angle=t*.3+i
 }
 const dt=min(.05,r.dt),x=p.x,y=p.y-Y
 t+=dt
 if(end){
 end+=dt
 const q=min(1,end/1.65)
 core.isVisible=true;core.x=p.x+(960-p.x)*q;core.y=p.y+(515-p.y)*q-sin(q*PI)*190;core.angle+=dt*8
 p.opacity=1-.46*q
 if(q===1){
 const a=sin((end-1.65)*2)*.48
 arm.angle=a;arm.x=960-sin(a)*245;arm.y=18+cos(a)*245
 rotor.x=960-sin(a)*495;rotor.y=18+cos(a)*495;rotor.angle=a
 core.x=rotor.x;core.y=rotor.y
 gears.forEach((g,i)=>g.angle+=dt*(i===1?-1:1))
 if(end%1.57<dt)sound(155,.6)
 }
 hud.text=end<1.65?"СЕРДЕЧНИК ПЕРЕДАН":"ХРОНОС    /    ВРЕМЯ СНОВА ИДЁТ"
 message(end<2?"Тик   •   Теперь твой ход.":end<8?"Память Тика угасла. Его пружина отсчитывает каждую секунду города.":"Внизу Лида слышит бой часов. Два коротких удара. Она стучит в ответ.")
 return
 }
 zone=!hall&&room!==3&&abs(x-field.x)<field.width/2&&y>80?(room>=4?1+room%2:room+1):0
 r.globalVars.IsSlowMo=zone
 const rate=zone===1?.54:zone===2?1.65:1
 if(zone===1&&veil.opacity===0)sound(75,1.8,.12)
 p.timeScale=rate
 world+=dt*rate;veil.opacity=zone===1?.15:0
 control(dt*rate)
 let hint="",goal="",ready=room===0
 for(const {a,x:cx,y:cy,mx,my} of tracks){
 const speed=room===1?2.45:1.55
 a.x=cx+mx*sin(world*speed);a.y=Y+cy+15+my*sin(world*speed)
 }
 if(hall){if(y>1100)return returnToDock();return updateHall(dt)}
 if(y>1100)return reset()
 if(room>=4){
 const result=vaultTick(dt);if(!result)return reset()
 ;({hint,goal,ready}=result)
 }else if(!room){
 rotor.angle+=dt*rate*1.65
 if(near(rotor,131))return reset()
 if(orb.isVisible){orb.angle+=dt*rate*2;if(near(orb,74)){orb.isVisible=false;air=1;p.instVars.CanDash=true;sound(780,.35)}}
 goal="A/D  ход    W ×2  прыжок    S  вниз    Shift + WASD  рывок"
 actor.animationSpeed=2
 if(t<5&&x<255)hint="Тик, проснись. Главный Маятник встал. Из всей службы ремонта остался ты."
 if(x>=255&&x<815&&y>510){
 wind+=dt
 hint=wind<5?"Архитектор   •   Временной шлак заклинил Башню. Сведи три шестерни.":wind<10?"Наверху отдай Маятнику свою пружину. Ты потеряешь все воспоминания.":"Золотая шестерня вернёт рывок. В архиве ищи мои записи на цилиндрах."
 }
 if(x>815&&x<1390)hint="Вверх по пару. Зажми W и направление к стене, чтобы карабкаться."
 }else if(room===1){
 for(const [i,g] of gears.entries()){
 if(near(g,95)&&!(sync&(1<<i))){sync|=1<<i;sound(420+i*115,.55);g.colorRgb=[.32,1,.84]}
 if(sync&(1<<i))g.angle+=dt*rate*1.4
 }
 ready=sync===7
 goal="Под поршнем — рывок   •   Синхронизация   "+gears.map((_,i)=>sync&(1<<i)?"◆":"◇").join("  ")+"     •     Коснись трёх шестерён"
 press.y=Y+84+365*max(0,sin(world*2.35))
 core.y=press.y+165+(Y+957-press.y-165)*((world*.82)%1);core.angle+=dt*3
 if(abs(x-press.x)<65&&y<press.y-Y+217&&y>press.y-Y-216)return reset()
 if(abs(x-1290)<216&&y>904)oilTime=.74
 if(x<700&&y>730)hint="Прыгни жуку на спину. На масле Тик скользит."
 }else if(room===2){
 if(near(arm,145)&&hit("E")&&!jam){
 lever=!lever;if(lever&&shot.x<890)shot.x=1650;field.x=marker.x=lever?1030:595;field.width=lever?290:500;arm.angle=lever?.65:0;core.x=lever?520:490;sound(310,.28)
 }
 if(!jam){
 rotor.y=Y+676+sin(t*2.2)*94;rotor.angle+=dt*2.5
 if(near(rotor,181))return reset()
 shot.x-=dt*355
 if(shot.x<190)shot.x=1650
 // Freeze the jet in the redirected field only where it touches the teeth.
 const ice=abs(shot.x-field.x)<(lever?145:field.width/2)
 if(ice&&lever){
 jam=true;shot.x=1030;shot.y=Y+678;rotor.colorRgb=[.42,.82,1];sound(72,.9,.16)
 }else if(ice){
 shot.x+=dt*355
 }else if(abs(x-shot.x)<136&&abs(p.y-shot.y)<62)return reset()
 shot.behaviors.Jumpthru.isEnabled=ice;shot.colorRgb=ice?[.42,.93,1]:[1,.49,.28]
 }
 ready=jam
 goal=jam?"Жнец заклинен   •   Поднимись по застывшему пару":"Перенаправь зону остановки на Жнеца"
 if(x<770)hint=lever?"Теперь струя должна застыть в зубьях Жнеца.":"Жнец   •   Ремонт запрещён. Угроза стабильности!\nE у рычага перенаправит поле."
 }else{
 goal="Три шестерни готовы   •   Поднимись к Главному Маятнику"
 gears.forEach((g,i)=>g.angle=sin(t*1.2+i)*.12)
 if(x>=890&&x<1190)hint="Зажми W и направление к зубьям Маятника, чтобы зацепиться."
 if(x<890)hint="Архитектор   •   Твой сердечник вернёт время городу. Но ты забудешь всё."
 if(f.isOnFloor&&abs(x-1450)<170&&abs(y-327)<16){
 hint="E   •   Синхронизировать узел и отдать свою заводную пружину"
 if(hit("E")&&sync===7){
 end=.001;f.isEnabled=false;p.setAnimation("Idle");p.animationSpeed=0;sound(528,1.8,.14)
 }
 }
 }
 if(room===1||room===2){
 const stopped=room===2&&abs(bug.x-field.x)<field.width/2
 if(!stopped){
 bug.x=580+sin(world*2.13)*117;bug.y=Y+938-abs(sin(world*3.1))*(120+64*sin(world*1.73));bug.angle+=dt*rate*4
 }
 beetle.forEach((a,i)=>{const dir=i<2?-1:1;a.x=bug.x+dir*(i%2?13:32);a.y=bug.y+(i%2?-6:26);a.angle=i%2?0:dir*.48})
 if(abs(x-bug.x)<57&&abs(p.y-bug.y)<92){
 if(p.y<bug.y-28&&f.vectorY>=0){f.vectorY=-1140;air=1;p.instVars.CanDash=true;sound(622,.28)}
 else if(!stopped&&p.y>=bug.y-28)return reset()
 }
 }
 if(room!==3){
 exit.angle+=dt*rate*(ready?1:.08);exit.colorRgb=ready?[.58,1,.86]:[.6,.49,.45]
 echo.text=ready?"↑  ДАЛЬШЕ":"ЗАКРЫТО"
 if(ready&&near(exit,112)){sound(755,.55);return room===0?enter(0,true):room>=4?openRecord():advance()}
 }
 hud.text=title()+"   "+(room===0?"I":"II")+"    •    "+goal+"       •       "+(p.instVars.CanDash?"◆":"◇")
 message(hint,room===0&&x>=255&&x<815)
}
r.addEventListener("tick",()=>{tick();pressed.clear()})
})
})
