// Podržani studentski centri (šifra grada odgovara bajtu 0 u fajlu 0x01 na kartici).
const CITIES={
 bg:{
  code:1,
  name:'Beograd',
  short:'BG',
  carriesOver:false,
  locations:[
   ['Agronom','Nemanjina 6, Zemun',44.840139,20.411949,'0112615315'],
   ['Đušina','Đušina 5',44.812955,20.473978,'0113235569'],
   ['Farmacija','Vojvode Stepe 450',44.747422,20.494585,'0113951378'],
   ['Glumac','Bulevar umetnosti 20',44.814668,20.408747,'0112135684'],
   ['Karaburma','Mije Kovačevića 7b',44.815661,20.492123,'0112079738'],
   ['Košutnjak','Blagoja Parovića 156',44.763295,20.427756,'0113553043'],
   ['Lola','Bulevar kralja Aleksandra 75',44.804232,20.479728,'0113400460'],
   ['Mika Mitrović','Kralja Vladimira 33',44.780044,20.475108,'0113954780'],
   ['Obilićev venac','Obilićev venac 4',44.81623,20.45681,'0112623321'],
   ['Patris Lumumba','Ljubice Luković 1',44.808968,20.494476,'0112076490'],
   ['Rifat Burdžović','Milana Rakića 77',44.796858,20.507091,'0113812576'],
   ['Studentski grad','Tošin bunar 151',44.824499,20.397403,'0113102792'],
   ['Voždovac','Vojvode Stepe 320',44.763503,20.483044,'0113955998'],
   ['Zemun','Cara Dušana 254',44.858636,20.380696,'0113713414'],
  ],
  regular(id){
   const campus=[0,2,3].includes(id)
   const lunch=campus?[690,870]:[660,id===6?870:900]
   const weekday=[[420,570],lunch,campus?null:[1020,1230]]
   const weekend=campus||id===1?[null,null,null]:[weekday[0],lunch,null]
   return [weekday,weekend,weekend]
  },
  hasWeekendPack(id){return ![0,2,3].includes(id)},
  guidePurchase:'Do 20. kupuješ po 10, 20 ili 30 obroka. <b>Od 21. možeš i pojedinačno.</b> Od 27. možeš kupiti i za sledeći mesec. Obroci važe do kraja meseca za koji su kupljeni.',
  menuNotice:null,
 },
 ns:{
  code:2,
  name:'Novi Sad',
  short:'NS',
  carriesOver:true,
  locations:[
   ['Velika menza','Dr Sime Miloševića 4',45.2462,19.8495,'0212102432'],
   ['Mala menza','Vladimira Perića Valtera 5',45.2461,19.8512,'021454910'],
   ['Restoran Bulevar','Bulevar Mihajla Pupina 20',45.2527,19.8485,'021454910'],
  ],
  regular(){
   const weekday=[[420,540],[660,900],[1020,1200]]
   const weekend=[[420,540],[660,870],null]
   return [weekday,weekend,weekend]
  },
  hasWeekendPack(){return true},
  guidePurchase:'Obroci se uplaćuju na blagajni ili e-kiosku. <b>Neiskorišćeni obroci se prenose u sledeći mesec</b> uz redovnu registraciju kartice. Studenti iz Novog Sada imaju pravo na ručak, a van mesta studiranja na sva 3 obroka.',
  menuNotice:{text:'SC Novi Sad menja jelovnik na 15 dana',url:'https://www.scns.rs/jelovnik',label:'Otvori scns.rs ↗'},
 },
}

const CITY_BY_CODE={1:'bg',2:'ns'}
const meals=['Doručak','Ručak','Večera']
const week=['Ned','Pon','Uto','Sre','Čet','Pet','Sub']
const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const at=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)
const dayType=d=>d.getDay()===6?1:d.getDay()===0?2:0

function currentCityKey(){return CITIES[state?.city]?state.city:'bg'}
function currentCity(){return CITIES[currentCityKey()]}
function cityLocations(cityKey=currentCityKey()){return (CITIES[cityKey]||CITIES.bg).locations}
function regular(id,cityKey=currentCityKey()){return (CITIES[cityKey]||CITIES.bg).regular(id)}

function schedule(timetable,d,resolve=date=>timetable[dayType(date)]){
 const minutes=d.getHours()*60+d.getMinutes()
 for(let n=0;n<=7;n++){
  const date=at(d,n),hours=resolve(date)
  for(const [i,slot] of hours.entries()){
   if(!slot||(!n&&slot[1]<=minutes))continue
   return {i,n,slot,date,active:!n&&minutes>=slot[0],minutes}
  }
 }
 return null
}
