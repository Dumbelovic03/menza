// SC Beograd, jelovnik od 11.06.2026. Redom doručak, ručak, večera.
// | razdvaja opcije, / odvaja priloge, + označava posnu kombinaciju.
const weekend='Lanč 1|Lanč 2|Lanč 3|Lanč 4|Lanč 5|Lanč 6/Posna večera'
const menu=[
['Mini margarin i med/Sok, čaj, hleb+|Riblja pašteta/50 g, sok, čaj, hleb+|Omlet sa sirom/Jogurt, čaj, hleb|Hrenovka/Senf, jogurt, čaj, hleb|Pečena slanina/Dva jajeta, jogurt, čaj, hleb|Burek sa mesom/Jogurt, čaj',
'Karfiol čorba|Prebranac/Pljeskavica|Pohovano pileće belo meso/Pire krompir, mešano varivo|Juneći krompir paprikaš|Prženi oslić/Blitva sa krompirom+|Lovačka šnicla/Rižoto sa spanaćem|Sezonska salata i hleb/Desert — sok ili sladoled',
'Lazanje/Kečap|Pileći batak i karabatak/Pomfrit, brokoli|Bečka šnicla/Pire, zlatna mešavina|Juneći gulaš/Rolnice od krompira|Karađorđeva šnicla/Pekarski krompir|Skuša, papalina/Šareni rižoto, carska mešavina+|Sezonska salata i hleb/Desert — knedle ili kompot'],
['Mini margarin i med/Mleko, čaj, hleb|Prženice/Tri komada, beli sir, jogurt, čaj|Šunka/Beli sir, jogurt, čaj, hleb|Omlet sa šunkom/Jogurt, čaj, hleb|Burek sa sirom/Jogurt, čaj|Humus/Čaj, hleb',
'Pileća supa|Čorbast pasulj sa rebrima|Prebranac/Prženi oslić+|Pileći batak i karabatak/Rižoto sa pečurkama, boranija sa jajima|Bečka šnicla/Pire krompir, dinstani kupus|Špageti bolonjez|Juneći gulaš/Makarone|Sezonska salata i hleb/Desert — banana, kolač ili sok',
'Pohovano pileće belo sa susamom/Pire, zlatna mešavina|Pohovani kačkavalj/Proso, tartar sos|Vešalica/Pomfrit|Pica pita/Jogurt|Lignje u kolutovima/Rižoto sa pečurkama|Musaka od testa/Jogurt|Sezonska salata i hleb'],
['Mini margarin i med/Sok, čaj, hleb+|Omlet sa kobasicom/Jogurt, čaj, hleb|Prženice/Tri komada, beli sir, jogurt, čaj|Sardina/Čaj, sok, hleb+|Hrenovka/Senf, jogurt, čaj, hleb',
'Čorba od povrća|Prebranac/Panirani oslić, kobasica|Bečka šnicla/Pekarski krompir, grašak|Pastrmka/Blitva sa krompirom+|Rolovano pileće belo/Rižoto sa spanaćem|Pljeskavica/Prženi krompir, proso|Sezonska salata i hleb/Desert — posni žitni desert, jabuka ili sok',
'Pileći medaljoni/Pomfrit, kukuruz šećerac|Musaka od krompira|Prženi oslić/Rižoto sa pečurkama+|Juneća šnicla u saftu/Pire krompir, karfiol na prezli|Lazanje/Kečap|Pita sa krompirom/Sok|Pileća krilca/Prženi krompir|Sezonska salata i hleb'],
['Mini margarin i med/Mleko, čaj, hleb|Burek sa mesom/Jogurt, čaj|Kajgana/Tri jajeta, bela kafa, čaj, hleb|Pileća prsa/Sir trapist, jogurt, čaj, hleb|Prženice/Tri komada, beli sir, jogurt, čaj|Riblja pašteta/50 g, sok, čaj, hleb+',
'Juneća supa|Čorbast pasulj sa rebrima|Prebranac/Kotlet lososa|Sladak kupus sa junetinom|Juneći gulaš/Pekarski krompir, sočivo|Bečka šnicla/Pire krompir, spanać|Ćevapčići/Pomfrit, kukuruz šećerac, kečap|Sezonska salata i hleb/Desert — sladoled ili banana',
'Gibanica sa sirom/Jogurt|Pohovano pileće belo meso/Pire krompir, proso|Pohovani kačkavalj/Šareni rižoto, tartar sos|Pljeskavica/Pomfrit, kečap|Pita sa jabukama/Sok+|Riblji štapići/Krompir salata|Sezonska salata i hleb/Desert — kompot'],
['Mini margarin i med/Sok, čaj, hleb+|Šunka/Beli sir, jogurt, čaj, hleb|Kajgana/Tri jajeta, jogurt, čaj, hleb|Humus/Čaj, hleb|Burek sa sirom/Jogurt, čaj',
'Paradajz čorba|Prebranac/Lignje u kolutovima|Juneći gulaš/Pomfrit, grašak|Pileći medaljoni/Rižoto sa pečurkama, brokoli|Pastrmka/Heljda sa pečurkama+|Musaka od krompira|Sezonska salata i hleb/Desert — sok, pomorandža ili kolač',
'Pljeskavica/Pomfrit|Bečka šnicla/Pekarski krompir, mešano varivo|Kotlet lososa/Pire od spanaća+|Makarone sa sirom/Jogurt|Krmenadla/Pire, boranija sa jajima|Pica pita/Jogurt|Sezonska salata i hleb'],
['Mini margarin i med/Mleko, čaj, hleb|Prženice/Beli sir, jogurt, čaj|Omlet sa sirom/Jogurt, čaj, hleb|Pileća prsa/Beli sir, jogurt, čaj, hleb|Hrenovka/Senf, čaj, hleb|Sardina/Čaj, sok, hleb+',
'Kokošija supa|Gust pasulj sa junetinom|Prebranac/Vešalica|Bečka šnicla/Pomfrit, boranija sa jajima|Pileći batak i karabatak/Prženi krompir, dinstani kupus|Juneća šnicla u sosu od pečuraka/Rižoto sa spanaćem|Prženi oslić/Blitva sa krompirom|Sezonska salata i hleb/Desert — jabuka, krem blok ili sok',weekend],
['Mini margarin i med/Mleko, čaj, hleb|Omlet sa sirom/Jogurt, čaj, hleb|Šunka/Beli sir feta, bela kafa, čaj, hleb|Prženice/Beli sir, jogurt, čaj|Burek sa mesom/Jogurt|Riblja pašteta/50 g, sok, čaj, hleb+',
'Goveđa supa|Prebranac/Panirani filet oslića|Pohovano pileće belo sa susamom/Pekarski krompir, sočivo|Juneći gulaš/Šareni rižoto od integralnog pirinča|Krmenadla/Pomfrit|Bečka šnicla/Pire, grašak|Špagete bolonjez|Sezonska salata i hleb/Desert — mlečna čokolada, žitni desert ili sok',weekend]]

// SC Novi Sad, okvirni sedmodnevni jelovnik (SCNS ažurira 15-dnevni plan na scns.rs).
const nsWeekend='Suvi obrok za večeru/Preuzima se uz ručak'
const menuNS=[
['Kifla i krem/Mleko ili čaj|Kajgana sa sirom/Jogurt, hleb|Stišnjena šunka/Sirni namaz, čaj, hleb|Burek sa mesom/Jogurt|Riblja pašteta/Čaj, hleb+',
'Pileća supa|Pasulj sa kobasicom|Pohovani pileći file/Pire krompir|Juneći paprikaš/Testenina|Prženi oslić/Krompir salata+|Sezonska salata i hleb/Voće ili kolač',
'Špagete bolonjez|Pileći batak/Pomfrit|Pohovani kačkavalj/Tartar sos|Pita sa sirom/Jogurt|Sezonska salata i hleb'],
['Prženice/Beli sir, jogurt|Viršle/Senf, jogurt, hleb|Pašteta/Čaj, hleb|Burek sa sirom/Jogurt|Džem i margarin/Čaj, hleb+',
'Čorba od povrća|Prebranac/Pljeskavica|Bečka šnicla/Pekarski krompir|Juneći gulaš/Rižoto|Pastrmka/Blitva sa krompirom+|Sezonska salata i hleb/Desert',
'Lazanje/Kečap|Pileći medaljoni/Pomfrit|Musaka od krompira|Pica/Jogurt|Sezonska salata i hleb'],
['Omlet sa šunkom/Jogurt, hleb|Krem sir i pecivo/Mleko ili čaj|Sardina/Čaj, hleb+|Kuvana jaja/Sir, jogurt, hleb',
'Goveđa supa|Grašak sa piletinom|Ćevapi/Pomfrit, luk|Svinjska šnicla u saftu/Pire krompir|Panirani oslić/Rižoto+|Sezonska salata i hleb/Voće ili sok',
'Gibanica sa sirom/Jogurt|Karađorđeva šnicla/Pekarski krompir|Makarone sa sirom/Jogurt|Pileća krilca/Prženi krompir|Sezonska salata i hleb'],
['Burek sa mesom/Jogurt|Šunka i kačkavalj/Jogurt, hleb|Prženice/Sir, čaj|Med i margarin/Čaj, hleb+',
'Paradajz čorba|Čorbast pasulj sa rebrima|Pohovano pileće belo/Rižoto sa povrćem|Sladak kupus sa junetinom|Lignje u kolutovima/Krompir+|Sezonska salata i hleb/Kolač ili voće',
'Pljeskavica/Pomfrit|Bečka šnicla/Pire krompir|Pita sa krompirom/Sok+|Vešalica/Pomfrit|Sezonska salata i hleb'],
['Kajgana/Jogurt, hleb|Pileća prsa/Sir, čaj, hleb|Riblja pašteta/Sok, hleb+|Burek sa sirom/Jogurt',
'Riblja čorba+|Prebranac/Prženi oslić+|Pileći batak i karabatak/Pekarski krompir|Juneća šnicla/Testenina|Musaka od krompira|Sezonska salata i hleb/Desert',
'Pohovani kačkavalj/Rižoto, tartar sos|Pileći file na žaru/Pomfrit|Pita sa jabukama/Sok+|Pica/Jogurt|Sezonska salata i hleb'],
['Prženice/Jogurt|Omlet sa sirom/Čaj, hleb|Viršle/Senf, jogurt, hleb|Sardina/Čaj, hleb+',
'Kokošija supa|Pasulj sa junetinom|Bečka šnicla/Pomfrit|Pileći batak/Rižoto|Prženi oslić/Blitva+|Sezonska salata i hleb/Desert',nsWeekend],
['Kuvana jaja/Sir, jogurt, hleb|Šunka i trapist/Čaj, hleb|Burek sa mesom/Jogurt|Džem i margarin/Čaj, hleb+',
'Goveđa supa|Pohovana piletina/Pekarski krompir|Juneći gulaš/Makarone|Svinjska krmenadla/Pire krompir|Špagete bolonjez|Sezonska salata i hleb/Desert',nsWeekend]]

const MENUS_BY_CITY={bg:menu,ns:menuNS}
