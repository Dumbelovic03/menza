const menuDate='11.06.2026.'
const menuPDF='https://www.sc.rs/uploads/elovnik_od_08_06_2026_e5f71302e5.pdf?updated_at=2026-06-11T07%3A34%3A11.597Z'
const periodFor=()=>null
const slotsFor=d=>timetable()[dayType(d)]
const packFor=d=>dayType(d)>0&&!!slotsFor(d)[1]&&![0,2,3].includes(state.place)
function dayMenu(dt){
 const pdf=$('pdf')
 pdf.href=menuPDF
 pdf.textContent='Otvori PDF ↗'
 $('menuSource').textContent='Plan od '+menuDate
 return menu[(dt.getDay()+6)%7]
}
