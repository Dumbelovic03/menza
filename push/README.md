# Menzza Web Push

Dok je pushServer prazan, rade samo podsetnici u aplikaciji i izvoz kalendara. Worker je pripremljen za probno povezivanje. Za javni rad sa većim brojem korisnika dodati ograničenje zahteva za pretplate i red poruka za isporuku u okviru limita izabranog plana. U bazi su URL pretplate, ključevi pretplate, izbor podsetnika i datum poslednjeg slanja. Nema broja obroka, iznosa ili lokacije. Push za istek je zato opšti.

## Povezivanje

Iz direktorijuma push uz Node.js i npm pokreni sledeće komande.

```sh
npm install
npx wrangler login
npx wrangler d1 create menzza-reminders
```

U wrangler.toml zameni REPLACE_WITH_D1_ID dobijenim ID-jem. Ako promeniš domen, uskladi ORIGIN sa adresom aplikacije bez putanje. Pokreni inicijalizaciju i generiši VAPID par jednom, lokalno.

```sh
npx wrangler d1 execute menzza-reminders --remote --file=schema.sql
npx web-push generate-vapid-keys
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT
npx wrangler deploy
```

Nalepi vrednosti samo u odgovarajuće interaktivne upite. Za VAPID_SUBJECT koristi mailto: sa svojom stvarnom adresom. Privatni ključ sačuvaj u menadžeru lozinki. Nikad ga ne stavljaj u ovaj javni repozitorijum. Samo HTTPS URL objavljenog Worker-a bez završne kose crte unesi u pushServer u push-client.js i objavi taj fajl na GitHub Pages. Pri promeni adrese ažuriraj i verziju skripte u index.html.

## Provera

Na iPhone-u otvori instaliranu aplikaciju sa početnog ekrana. Pod zvoncetom izaberi podsetnike i uključi push. Proveri upis u D1, prijem na testnom uređaju i brisanje posle isključenja. Ne aktiviraj istovremeno kalendar i push ako ne želiš duple poruke. Zakazano slanje koristi lokalnih 09:00 u Beogradu, uz promenu letnjeg računanja vremena. Uređaj može primiti obaveštenje sa zakašnjenjem.
