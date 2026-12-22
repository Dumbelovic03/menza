# Menzza · obaveštenja

[Postavi Worker na Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/Dumbelovic03/menza/tree/main/push)

Izaberi svoj nalog, potvrdi novi projekat menzza-push i D1 bazu DB. Proveri da je Cloudflare zamenio nulti ID baze stvarnim ID-jem. Sačuvaj ORIGIN kao https://menzza.pages.dev bez završne kose crte. Kopiraj javnu HTTPS adresu objavljenog Worker-a bez završne kose crte u pushServer u push-client.js na main. Pod zvoncetom uključi podsetnike i push na telefonu. Ako koristiš kalendar, isključi duple događaje.

Pri prvom pozivu Worker sam priprema tabele i VAPID par u D1. Ograniči pristup bazi jer sadrži privatni ključ, adrese pretplata, njihove ključeve, izabrane podsetnike i datum poslednjeg slanja. Ne objavljuj izvoz baze. Za postojeće instalacije podržani su i VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY i VAPID_SUBJECT. Stanje kartice i lokacija ostaju na uređaju. Istek je opšti podsetnik.

Raspored koristi 09 h u Beogradu, uz letnje računanje vremena. Za probu koristi Node 24, npm install i node test.mjs. Test koristi memorijsku bazu i simulira slanje. Pre masovnog korišćenja dodaj ograničenje zahteva i red za isporuku u okviru limita plana.
