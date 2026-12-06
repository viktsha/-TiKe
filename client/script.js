// Sprintti 1: T6 (listaus), T8 (tietosivu), T9 (haku).
// Sprintti 2: T11 (puoluesuodatin), T12 (vaalipiirisuodatin),
// T13 (järjestäminen), T14 (ministerimerkintä ja suodatus).
// Sprintti 3: T15 (puolueiden vertailunäkymä), T16 (vertailun luvut), T20 (puolueiden logot).
const API = 'http://127.0.0.1:5000';
const listanakyma = document.querySelector('#listanakyma');
const tietonakyma = document.querySelector('#tietonakyma');
const lista = document.querySelector('#edustajalista');
const maara = document.querySelector('#maara');
const haku = document.querySelector('#haku');
const virhe = document.querySelector('#virhe');
const tyhja = document.querySelector('#tyhja');
const tiedot = document.querySelector('#edustajatiedot');
const jarjestys = document.querySelector('#jarjestys');
const vainMinisterit = document.querySelector('#vainministerit');
const puolueValinta = document.querySelector('#puolue');
const vaalipiiriValinta = document.querySelector('#vaalipiiri');
let kaikkiEdustajat = [];

// T18: Suosikkien tallennus selaimeen
let suosikit = JSON.parse(localStorage.getItem('suosikit') || '[]');

function onSuosikki(id) {
  return suosikit.includes(String(id));
}

function vaihdaSuosikki(id) {
  id = String(id);

  if (onSuosikki(id)) {
    suosikit = suosikit.filter(s => s !== id);
  } else {
    suosikit.push(id);
  }

  localStorage.setItem('suosikit', JSON.stringify(suosikit));
}
// T19: Suosikkien näyttäminen etusivulla
function naytaSuosikit() {
  const suosikkilista = document.querySelector('#suosikkilista');
  const suosikkityhja = document.querySelector('#suosikkityhja');

  suosikkilista.replaceChildren();

  const edustajat = kaikkiEdustajat.filter(e =>
    onSuosikki(e.personNumber)
  );

  suosikkityhja.hidden = edustajat.length > 0;

  for (const edustaja of edustajat) {
    const li = document.createElement('li');
    const painike = document.createElement('button');

    painike.type = 'button';
    painike.className = 'edustaja';
    painike.textContent = kokoNimi(edustaja);

    painike.addEventListener('click', () => {
      window.location.href =
        `index.html?id=${encodeURIComponent(edustaja.personNumber)}`;
    });

    li.append(painike);
    suosikkilista.append(li);
  }
}
// T20: puolueen logo. Kuvat ovat kansiossa client/puoluesymbolit,
// ja tiedoston nimi on sama kuin puolueen lyhenne, esim. kok.jpg.
function puolueenLogo(puolue) {
  const logo = document.createElement('img');
  logo.className = 'puoluelogo';
  logo.src = `puoluesymbolit/${puolue}.jpg`;
  logo.alt = `${puolue.toUpperCase()} logo`;
  // Jos logoa ei löydy, kuva piilotetaan, eikä sivulle jää rikkinäistä kuvaa.
  logo.onerror = () => { logo.hidden = true; };
  return logo;
}

function kokoNimi(edustaja) {
  return `${edustaja.first || ''} ${edustaja.last || ''}`.trim();
}

function onMinisteri(edustaja) {
  return edustaja.minister === true || edustaja.minister === 1 ||
    ['true', '1'].includes(String(edustaja.minister).toLowerCase().trim());
}

function syntymavuosi(edustaja) {
  const vuosi = Number(edustaja.bornYear);
  return Number.isInteger(vuosi) && vuosi > 0 && vuosi <= new Date().getFullYear() ? vuosi : null;
}

async function haeJSON(polku) {
  const vastaus = await fetch(`${API}${polku}`);
  if (!vastaus.ok) throw new Error(`HTTP ${vastaus.status}`);
  return await vastaus.json();
}

// T11 ja T12: täytetään puolue- ja vaalipiirivalikot aineiston perusteella.
function taytaValikko(valikko, arvot, nayttoteksti) {
  const uniikit = [...new Set(arvot.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fi'));
  for (const arvo of uniikit) {
    const option = document.createElement('option');
    option.value = arvo;
    option.textContent = nayttoteksti(arvo);
    valikko.append(option);
  }
}

// T6: hae kaikki edustajat palvelimelta.
async function lataaLista() {
  try {
    const data = await haeJSON('/edustajat');
    if (!Array.isArray(data)) throw new Error('Rajapinta ei palauttanut listaa');
    kaikkiEdustajat = data;
    taytaValikko(puolueValinta, data.map(e => e.party), arvo => arvo.toUpperCase());
    taytaValikko(vaalipiiriValinta, data.map(e => e.constituency), arvo => arvo);
    taytaValikko(vertailu1, data.map(e => e.party), arvo => arvo.toUpperCase());
    taytaValikko(vertailu2, data.map(e => e.party), arvo => arvo.toUpperCase());
    paivitaLista();
    naytaSuosikit();
  } catch (error) {
    maara.textContent = 'Lataus epäonnistui';
    virhe.textContent = 'Edustajatietojen lataus epäonnistui. Käynnistä Flask-palvelin komennolla python server/app.py ja päivitä sivu.';
    virhe.hidden = false;
    console.error(error);
  }
}

// T9, T11, T12, T13 ja T14: haku, suodatus ja järjestys toimivat yhdessä.
function paivitaLista() {
  const sana = haku.value.trim().toLocaleLowerCase('fi');
  const edustajat = kaikkiEdustajat.filter(edustaja =>
    kokoNimi(edustaja).toLocaleLowerCase('fi').includes(sana) &&
    (!puolueValinta.value || edustaja.party === puolueValinta.value) &&
    (!vaalipiiriValinta.value || edustaja.constituency === vaalipiiriValinta.value) &&
    (!vainMinisterit.checked || onMinisteri(edustaja))
  );

  edustajat.sort((a, b) => {
    const nimivertailu = kokoNimi(a).localeCompare(kokoNimi(b), 'fi');
    if (jarjestys.value === 'nimi-za') return -nimivertailu;
    if (jarjestys.value === 'nuorin' || jarjestys.value === 'vanhin') {
      const vuosiA = syntymavuosi(a);
      const vuosiB = syntymavuosi(b);
      // Puuttuvat syntymävuodet viimeiseksi kummassakin ikäjärjestyksessä.
      if (vuosiA === null && vuosiB === null) return nimivertailu;
      if (vuosiA === null) return 1;
      if (vuosiB === null) return -1;
      const ero = jarjestys.value === 'nuorin' ? vuosiB - vuosiA : vuosiA - vuosiB;
      return ero || nimivertailu;
    }
    return nimivertailu;
  });
  naytaLista(edustajat);
}

function naytaLista(edustajat) {
  lista.replaceChildren();
  maara.textContent = `${edustajat.length} edustajaa`;
  tyhja.hidden = edustajat.length !== 0;

  for (const edustaja of edustajat) {
    const li = document.createElement('li');
    const painike = document.createElement('button');
    painike.type = 'button';
    painike.className = 'edustaja';

    const tekstit = document.createElement('span');
    const nimi = document.createElement('span');
    nimi.className = 'edustaja-nimi';
    nimi.textContent = kokoNimi(edustaja);

    // T14: ministerit merkitään listassa nimen viereen.
    if (onMinisteri(edustaja)) {
      const merkinta = document.createElement('span');
      merkinta.className = 'ministerimerkinta';
      merkinta.textContent = 'Ministeri';
      nimi.append(' ', merkinta);
    }

    const lisatiedot = document.createElement('span');
    lisatiedot.className = 'edustaja-lisatiedot';
    const vuosi = syntymavuosi(edustaja);
    // Tarkkaa syntymäpäivää ei ole aineistossa, joten näytetään syntymävuosi.
    lisatiedot.textContent = [edustaja.party?.toUpperCase(), edustaja.constituency,
      vuosi !== null ? `s. ${vuosi}` : null].filter(Boolean).join(' · ');
    tekstit.append(nimi, lisatiedot);

    const nuoli = document.createElement('span');
    nuoli.className = 'nuoli';
    nuoli.textContent = '›';
    nuoli.setAttribute('aria-hidden', 'true');
    // T20: puolueen logo listan rivin alkuun.
    const vasen = document.createElement('span');
    vasen.className = 'edustaja-vasen';
    if (edustaja.party) vasen.append(puolueenLogo(edustaja.party));
    vasen.append(tekstit);
    painike.append(vasen, nuoli);
    painike.addEventListener('click', () => {
      window.location.href = `index.html?id=${encodeURIComponent(edustaja.personNumber)}`;
    });
    li.append(painike);
    lista.append(li);
  }
}

haku.addEventListener('input', paivitaLista);
jarjestys.addEventListener('change', paivitaLista);
vainMinisterit.addEventListener('change', paivitaLista);
puolueValinta.addEventListener('change', paivitaLista);
vaalipiiriValinta.addEventListener('change', paivitaLista);

// T15 ja T16: kahden puolueen vertailu.
// Luvut lasketaan palvelimella, osoite on /puolueet/<puolue>/tilastot.
const vertailunakyma = document.querySelector('#vertailunakyma');
const vertailu1 = document.querySelector('#vertailu1');
const vertailu2 = document.querySelector('#vertailu2');
const vertailutaulukko = document.querySelector('#vertailutaulukko');
const vertailuvirhe = document.querySelector('#vertailuvirhe');

function naytaSarake(numero, tilastot) {
  // T20: logo puolueen nimen yläpuolelle.
  const otsikko = document.querySelector(`#vertailu${numero}nimi`);
  otsikko.replaceChildren();
  if (tilastot) {
    const nimi = document.createElement('span');
    nimi.textContent = tilastot.puolue.toUpperCase();
    otsikko.append(puolueenLogo(tilastot.puolue), nimi);
  } else {
    otsikko.textContent = '–';
  }
  document.querySelector(`#vertailu${numero}edustajia`).textContent = tilastot ? tilastot.edustajia : '–';
  document.querySelector(`#vertailu${numero}ministereita`).textContent = tilastot ? tilastot.ministereita : '–';
  document.querySelector(`#vertailu${numero}ika`).textContent =
    tilastot ? `${tilastot.keski_ika.toLocaleString('fi')} v` : '–';
}

async function paivitaVertailu() {
  // Taulukko näytetään, kun vähintään yksi puolue on valittu.
  if (!vertailu1.value && !vertailu2.value) {
    vertailutaulukko.hidden = true;
    return;
  }
  try {
    const tilastot1 = vertailu1.value ? await haeJSON(`/puolueet/${encodeURIComponent(vertailu1.value)}/tilastot`) : null;
    const tilastot2 = vertailu2.value ? await haeJSON(`/puolueet/${encodeURIComponent(vertailu2.value)}/tilastot`) : null;
    naytaSarake(1, tilastot1);
    naytaSarake(2, tilastot2);
    vertailuvirhe.hidden = true;
    vertailutaulukko.hidden = false;
  } catch (error) {
    vertailuvirhe.textContent = 'Puolueiden tietoja ei saatu ladattua. Tarkista, että palvelin on käynnissä.';
    vertailuvirhe.hidden = false;
    vertailutaulukko.hidden = true;
    console.error(error);
  }
}

vertailu1.addEventListener('change', paivitaVertailu);
vertailu2.addEventListener('change', paivitaVertailu);

// T8: hae yksittäisen edustajan tiedot personNumber-tunnisteella.
async function lataaTiedot(id) {
  listanakyma.hidden = true;
  vertailunakyma.hidden = true;
  tietonakyma.hidden = false;
  try {
    const edustaja = await haeJSON(`/edustajat/${encodeURIComponent(id)}`);
    naytaTiedot(edustaja);
  } catch (error) {
    tiedot.textContent = 'Edustajan tietoja ei saatu ladattua. Tarkista palvelimen käynnistys tai palaa listaan.';
    console.error(error);
  }
}

function kuvapaikka(edustaja) {
  const paikka = document.createElement('div');
  paikka.className = 'kuvapaikka';
  const alku = document.createElement('strong');
  alku.textContent = `${(edustaja.first || '?').slice(0, 1)}${(edustaja.last || '?').slice(0, 1)}`.toUpperCase();
  const ilmoitus = document.createElement('small');
  ilmoitus.textContent = 'Kuva ei saatavilla';
  paikka.append(alku, ilmoitus);
  return paikka;
}

// T8: hae kuvapienoiskuva Wikipediasta nimen perusteella.
async function haeWikipedianKuva(edustaja, kuvaAlue) {
  try {
    const params = new URLSearchParams({
      action: 'query', prop: 'pageimages', titles: kokoNimi(edustaja),
      pithumbsize: '480', redirects: '1', format: 'json', origin: '*'
    });
    const vastaus = await fetch(`https://fi.wikipedia.org/w/api.php?${params}`);
    if (!vastaus.ok) return;
    const data = await vastaus.json();
    const sivu = Object.values(data.query?.pages || {})[0];
    if (!sivu?.thumbnail?.source || !sivu?.pageimage) return;

    const kuva = document.createElement('img');
    kuva.className = 'edustajakuva';
    kuva.alt = `Kansanedustaja ${kokoNimi(edustaja)}`;
    kuva.onload = () => {
      const lahde = document.createElement('a');
      lahde.href = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(sivu.pageimage)}`;
      lahde.textContent = 'Kuva ja tekijätiedot: Wikimedia Commons';
      lahde.target = '_blank';
      lahde.rel = 'noopener noreferrer';
      lahde.style.display = 'block';
      lahde.style.fontSize = '11px';
      lahde.style.lineHeight = '1.4';
      lahde.style.marginTop = '6px';
      lahde.style.maxWidth = '190px';
      kuvaAlue.replaceChildren(kuva, lahde);
    };
    kuva.src = sivu.thumbnail.source;
  } catch (virhe) {
    console.info('Kuvaa ei saatu Wikipediasta:', virhe);
  }
}

function naytaTiedot(edustaja) {
  const kortti = document.createElement('div');
  kortti.className = 'tieto-sisalto';
  const kuvaAlue = document.createElement('div');
  const varakuva = kuvapaikka(edustaja);
  kuvaAlue.append(varakuva);
  haeWikipedianKuva(edustaja, kuvaAlue);

  const oikea = document.createElement('div');
  const otsikko = document.createElement('h3');
  otsikko.textContent = kokoNimi(edustaja);
  oikea.append(otsikko);

  const dl = document.createElement('dl');
  dl.className = 'tieto-rivit';
  const kentat = [
    ['Puolue', edustaja.party?.toUpperCase()],
    ['Vaalipiiri', edustaja.constituency],
    ['Syntymävuosi', edustaja.bornYear],
    ['Paikkanumero', edustaja.seatNumber],
    ['Ministeri', onMinisteri(edustaja) ? 'Kyllä' : 'Ei']
  ];
  for (const [nimi, arvo] of kentat) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = nimi;
    dd.textContent = arvo == null || arvo === '' ? 'Ei tietoa' : String(arvo);
    dl.append(dt, dd);
  }
  oikea.append(dl);
  // T17: Suosikkipainike edustajan sivulle
const suosikkipainike = document.createElement('button');
suosikkipainike.type = 'button';
suosikkipainike.className = 'suosikkipainike';

function paivitaSuosikkipainike() {
  const valittu = onSuosikki(edustaja.personNumber);

  suosikkipainike.textContent = valittu
    ? '★ Poista suosikeista'
    : '☆ Lisää suosikkeihin';

  suosikkipainike.classList.toggle('valittu', valittu);
}

suosikkipainike.addEventListener('click', () => {
  vaihdaSuosikki(edustaja.personNumber);
  paivitaSuosikkipainike();
});

paivitaSuosikkipainike();
oikea.append(suosikkipainike);
  kortti.append(kuvaAlue, oikea);
  tiedot.replaceChildren(kortti);
}

const tunniste = new URLSearchParams(window.location.search).get('id');
if (tunniste === null) lataaLista();
else if (/^\d+$/.test(tunniste)) lataaTiedot(tunniste);
else {
  listanakyma.hidden = true;
  vertailunakyma.hidden = true;
  tietonakyma.hidden = false;
  tiedot.textContent = 'Virheellinen edustajatunniste.';
}