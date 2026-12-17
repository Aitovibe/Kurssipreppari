# Kurssipreppari – itsenäinen sovellus (Google Gemini)

Kurssipreppari on sovellus, jolla opiskelija harjoittelee koetta tai näyttöä **vain oman kurssin materiaalin** pohjalta. Tekoäly kysyy kysymyksiä, esittää tarkentavia jatkokysymyksiä ja antaa lopuksi palautteen siitä, mikä on hallussa ja mitä kannattaa vielä kerrata.

**Opiskelija ei tarvitse mitään tekoälytiliä tai erillistä sovellusta.** Hän avaa verkko-osoitteen ja voi asentaa sovelluksen laitteelleen. Tekoälynä toimii Googlen Gemini opettajan ilmaisella avaimella. Avain on piilotettu pieneen välipalvelimeen, joten opiskelijat eivät näe sitä.

Toimii Windows 11:ssä (Edge/Chrome), Androidilla (Chrome) ja iPhonella/iPadilla (Safari).

---

## Mitä opettaja tai koulu tekee kerran (n. 30–45 min)

Tarvitset kolme ilmaista tiliä: **Google**-tilin (Gemini-avain), **Cloudflare**-tilin (välipalvelin) ja **GitHub**-tilin (sovelluksen verkko-osoite). Kotisivutilan voi korvata millä tahansa koulun www-palvelimella.

### 1. Hanki Gemini API -avain
1. Mene osoitteeseen **aistudio.google.com** ja kirjaudu Google-tilillä.
2. Valitse **Get API key → Create API key**.
3. Kopioi avain talteen. Älä jaa sitä kenellekään äläkä laita sitä sovelluksen tiedostoihin.

### 2. Perusta välipalvelin (Cloudflare Worker, ilmainen)
1. Kirjaudu osoitteessa **dash.cloudflare.com** → **Workers & Pages → Create → Create Worker**.
2. Anna nimeksi esim. `kurssipreppari` → **Deploy**.
3. Valitse **Edit code**, poista pohjakoodi ja liitä tilalle tiedoston `proxy/worker.js` sisältö. Valitse **Deploy**.
4. Valitse workerin **Settings → Variables and Secrets** ja lisää:
   - `GEMINI_API_KEY` – tyyppi **Secret**, arvoksi vaiheen 1 avain
   - `ALLOWED_ORIGINS` – tyyppi Text, arvoksi sovelluksesi osoite vaiheesta 3, esim. `https://opettaja.github.io` (ilman polkua). Jos muuttuja puuttuu, välipalvelin hylkää kaikki pyynnöt.
   - (valinnainen) `RATE_PER_MINUTE` – pyyntöjä minuutissa yhdestä laitteesta, oletus 20
   - (valinnainen) `TOTAL_PER_MINUTE` – pyyntöjä minuutissa yhteensä, oletus 300
   - (valinnainen) `ALLOWED_MODELS` – esim. `gemini-2.5-flash,gemini-2.5-flash-lite`
5. Kopioi workerin osoite, esim. `https://kurssipreppari.opettaja.workers.dev`.

*Vaihtoehto komentorivillä:* `cd proxy`, `npx wrangler deploy` ja `npx wrangler secret put GEMINI_API_KEY`.

### 3. Laita sovellus verkkoon (GitHub Pages, ilmainen)
1. Luo GitHubissa uusi julkinen repository, esim. `kurssipreppari`.
2. Lataa sinne **tämän kansion sisältö** (`index.html`, `app.js`, `config.json`, `manifest.webmanifest`, `sw.js` sekä kansiot `icons`, `vendor` ja `courses`). Kansiota `proxy` ei tarvita, mutta siitä ei ole haittaa.
3. Valitse **Settings → Pages → Build and deployment: Deploy from a branch → main / (root) → Save**.
4. Hetken päästä sovellus toimii osoitteessa `https://<käyttäjänimi>.github.io/kurssipreppari/`.

### 4. Kytke sovellus välipalvelimeen
Muokkaa GitHubissa tiedostoa `config.json`:

```json
{
  "proxyUrl": "https://kurssipreppari.opettaja.workers.dev",
  "model": "gemini-2.5-flash",
  "speechLang": "fi-FI",
  "courses": []
}
```

Nyt sovellus toimii opiskelijoilla ilman asetuksia, ja tekoälyasetukset on lukittu.

Mallin nimi voi muuttua, kun Google julkaisee uusia malleja. Asetukset-välilehden **Testaa yhteys** -painike näyttää, mitkä mallit ovat käytettävissä.

### 5. Jaa kurssit opiskelijoille
1. Avaa sovellus, luo kurssi (**Uusi kurssi**) ja lisää siihen opetusmateriaali, tavoitteet ja arviointiperusteet.
2. Valitse kurssikortista **Vie paketiksi**. Saat `.json`-tiedoston. Omat muistiinpanosi eivät tule pakettiin.
3. Valitse jakotapa:
   - **Automaattisesti kaikille:** lataa paketti GitHubiin kansioon `courses/` ja lisää se `config.json`-tiedostoon: `"courses": ["courses/sahkoturvallisuus.json"]`. Kurssi näkyy kaikille opiskelijoille merkinnällä ”Opettajan jakama” ja päivittyy, kun vaihdat tiedoston.
   - **Tiedostona:** jaa paketti Teamsissa tai Moodlessa. Opiskelija valitsee **Tuo kurssipaketti**.

### 6. Anna opiskelijoille osoite
Opiskelija avaa osoitteen ja voi asentaa sovelluksen:
- **Windows 11:** Edge tai Chrome → osoiterivin ”Asenna sovellus” tai sovelluksen **Asenna sovellukseksi** -painike
- **Android:** Chrome → ⋮ → Asenna sovellus
- **iPhone/iPad:** Safari → Jaa → Lisää Koti-valikkoon

---

## Tärkeää tietää

**Automaattinen siirtymä Flash-Liteen.** Ilmaistason Flash-mallilla on tiukka päiväraja (tällä hetkellä noin 20 pyyntöä päivässä koko koululle). Kun se täyttyy, sovellus jatkaa automaattisesti kevyemmällä Flash-Lite-mallilla, jonka päiväraja on selvästi suurempi. Flash otetaan taas käyttöön, kun kiintiö nollautuu (Suomen aikaa noin klo 10). Sovellus siirtää yksittäisen pyynnön Flash-Litelle myös silloin, kun Flash on ruuhkainen tai minuuttiraja on täynnä. Varamallin voi vaihtaa `config.json`-tiedoston kohdasta `fallbackModel`.

**Ilmaiskiintiö on pieni ja yhteinen.** Gemini-avaimen ilmaistaso rajoittaa pyyntöjä minuutissa ja päivässä, ja **kaikki opiskelijat jakavat saman kiintiön**. Tarkista ajantasaiset rajat AI Studion **Rate limits** -sivulta. Google muuttaa niitä ajoittain.
- Yksi preppaus vie noin 10–20 pyyntöä. Skannattu PDF vie yhden pyynnön kolmea sivua kohden.
- Jos koko luokka harjoittelee samaan aikaan, raja tulee helposti vastaan. Sovellus odottaa ja yrittää automaattisesti uudelleen, ja kertoo, jos päivän kiintiö on käytetty.
- Jos ilmaistaso ei riitä, avaimeen voi liittää laskutuksen (Google Cloud Billing). Flash-mallien hinta on pieni, mutta tarkista hinnat Googlelta.

**Tietosuoja.** Ilmaisella avaimella **Google voi käyttää lähetettyä sisältöä (materiaali, vastaukset) palveluidensa kehittämiseen, ja ihmiset voivat tarkastella sitä.** Siksi:
- Älä lisää materiaaliksi luottamuksellisia tai tekijänoikeudellisesti rajattuja aineistoja, joita ei saa luovuttaa kolmannelle osapuolelle.
- Ohjeista opiskelijoita, etteivät he kirjoita vastauksiin henkilötietoja.
- Selvitä koulun tietosuojavastaavan kanssa, sopiiko ilmaistaso opiskelijoiden käyttöön, etenkin alaikäisillä. Maksullisella tasolla sisältöä ei käytetä kehitykseen.
- Kurssit ja preppaushistoria tallentuvat vain opiskelijan omalle laitteelle. Mitään ei tallenneta palvelimelle.
- Sanelu käyttää selaimen omaa puheentunnistusta. Chromessa ja Edgessä puhe käsitellään Googlen tai Microsoftin palvelussa.

## Tietoturva

**Mitä sovellus ja välipalvelin tekevät suojaukseksi:**
- Gemini-avain on vain Cloudflaren Secret-muuttujassa. Se ei näy selaimelle, GitHubiin eikä välipalvelimen vastauksiin.
- Välipalvelin palvelee vain `ALLOWED_ORIGINS`-osoitetta. Jos muuttuja puuttuu, se hylkää kaikki pyynnöt.
- Välipalvelin välittää vain sen, mitä sovellus tarvitsee: tekstiä ja enintään kuusi kuvaa (JPEG, PNG, WebP).
  - Se poistaa muut kentät, kuten Google-haun, työkalut ja turvasuodattimien muutokset.
  - Se rajaa vastauksen pituuden ja pyynnön koon.
  - Se hylkää kuva-, ääni- ja videomallit.
- Nopeusrajoitus: oletuksena 20 pyyntöä minuutissa laitetta kohden ja 300 yhteensä.
- Sovelluksen sivulla on sisällön suojauskäytäntö (Content-Security-Policy). Sivu voi ajaa vain omia skriptejään ja ottaa yhteyttä vain välipalvelimeen ja Googlen Gemini-palveluun.
  - **Jos vaihdat välipalvelimen osoitetta, päivitä se myös `index.html`-tiedoston `connect-src`-kohtaan.** Sama koskee `config.json`-tiedoston kurssiosoitteita, jos ne ovat muualla kuin GitHub Pagesissa.
- Tekoälyn vastaukset ja tiedostojen sisältö näytetään aina pelkkänä tekstinä, joten niihin piilotettu koodi ei voi suorittua.
- Materiaaliin tai vastaukseen piilotetut tekoälylle annetut ohjeet eivät pääse murtamaan kehotteen rakennetta.
- Tiedostonlukijat on päivitetty (pdf.js 6, mammoth 1.13). Taulukkolukija toimii omassa eristetyssä säikeessään aikakatkaisun kanssa.
- Kun sovellus käyttää koulun välipalvelinta, laitteelle aiemmin tallennettu oma API-avain poistetaan automaattisesti.

**Mitä opettajan kannattaa tehdä:**
- **Älä liitä Gemini-avaimen Google-projektiin laskutusta**, ellei se ole tarkoituksellista. Ilman laskutusta väärinkäyttö voi korkeintaan kuluttaa ilmaiskiintiön, eikä siitä voi tulla kuluja.
- Rajoita avain Google Cloud Consolessa: **APIs & Services → Credentials →** avain **→ API restrictions → Restrict key → Generative Language API**.
- Jos epäilet, että avain on vuotanut, luo AI Studiossa uusi avain, vaihda se Cloudflaren `GEMINI_API_KEY`-muuttujaan ja poista vanha.
- Pidä GitHub- ja Cloudflare-tunnuksissa kaksivaiheinen tunnistautuminen päällä. Niillä voi muuttaa sovellusta, jota opiskelijat käyttävät.
- Jaa kurssipaketteja vain luotettavista lähteistä.

**Rajoitus:** `ALLOWED_ORIGINS` estää muita verkkosivuja käyttämästä välipalvelinta, mutta taitava käyttäjä voi silti kutsua sitä selaimen ulkopuolelta. Pahin seuraus on, että ilmaiskiintiö kuluu. Avainta ei voi saada selville.

**Ilman välipalvelinta:** Asetukset-välilehdellä voi valita **Oma Gemini API -avain**. Avain tallentuu vain kyseiseen laitteeseen. Tapa sopii opettajan omaan käyttöön tai opiskelijalle, jolla on oma avain. Älä laita avainta `config.json`-tiedostoon, koska silloin kuka tahansa näkee sen.

---

## Ominaisuudet
- **Tiedostot:** PDF (myös skannattu), Word (.docx ja vanha .doc), PowerPoint (.pptx ja vanha .ppt, myös puhujan muistiinpanot), Excel (.xlsx/.xls), LibreOffice (.odt/.odp/.ods), RTF, teksti, valokuvat
- **Tekstintunnistus:** skannatut sivut, valokuvat ja käsin kirjoitetut muistiinpanot luetaan Geminillä
- **Tekstin tarkistus:** tiedoston kohdalla on **Tarkista teksti** / **Näytä teksti** -painike. Sillä voi lukea ja korjata tunnistetun tekstin. **Seuraava epävarma kohta** hyppää Geminin epävarmoiksi merkitsemiin kohtiin ([?] ja [epäselvä]).
- **Kysymykset:** koe- tai näyttötila, tarkentavat jatkokysymykset (enintään 2) ja mallivastaus lähdeviitteineen
- **Loppupalaute:** vahvuudet, kehitettävät asiat, aiheittainen hallinta, arvio arviointiperusteita vasten ja huomiot omista muistiinpanoista
- **Puhe:** vastaaminen puhumalla (Chrome/Edge sekä Androidin Chrome; muualla näppäimistön mikrofoni) ja kysymysten lukeminen ääneen laitteen omalla puheäänellä
- **Offline:** sovellus aukeaa ilman verkkoa, mutta tekoäly tarvitsee verkon

## Päivittäminen
Kun muutat sovelluksen tiedostoja, kasvata `sw.js`-tiedoston `VERSION`-arvoa (esim. `kp-v2`). Silloin asennetut sovellukset hakevat uudet tiedostot.

## Kansiot
| Tiedosto | Tarkoitus |
|---|---|
| `index.html`, `app.js` | itse sovellus |
| `config.json` | opettajan asetukset (välipalvelin, malli, jaetut kurssit) |
| `courses/` | jaetut kurssipaketit |
| `vendor/` | tiedostojen lukukirjastot (pdf.js, mammoth, JSZip, SheetJS) lisensseineen |
| `manifest.webmanifest`, `sw.js`, `icons/` | asennettava sovellus ja offline-tuki |
| `proxy/` | Cloudflare-välipalvelin |
