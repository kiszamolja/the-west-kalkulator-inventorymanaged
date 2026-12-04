// ==UserScript==
// @name         The West Munkaruha-választó
// @namespace    the-west-munkaruha
// @version      1.0.7
// @description  Gombok a munkaablakban: egy kattintással a legtöbb munkapontot, tapasztalatot, terméket vagy szerencsét adó ruha, a munka fokozatát is figyelembe véve; villám gomb a leggyorsabb ruhához az úthoz; zZ gomb a hotelben és a kaszárnyában a legjobb regenerációs ruhához; gomb az építésnél a legtöbb munkapontot adó ruhához; életerő gomb az Eszközök ablakban; ruha-összehasonlító a jobb oldali menüsávban.
// @author       smcZ
// @homepageURL  https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/
// @match        https://*.the-west.hu/game.php*
// @match        https://*.the-west.net/game.php*
// @match        https://*.the-west.com/game.php*
// @match        https://*.the-west.de/game.php*
// @match        https://*.the-west.pl/game.php*
// @match        https://*.the-west.cz/game.php*
// @match        https://*.the-west.sk/game.php*
// @match        https://*.the-west.es/game.php*
// @match        https://*.the-west.fr/game.php*
// @match        https://*.the-west.it/game.php*
// @match        https://*.the-west.nl/game.php*
// @match        https://*.the-west.gr/game.php*
// @match        https://*.the-west.pt/game.php*
// @match        https://*.the-west.ro/game.php*
// @match        https://*.the-west.se/game.php*
// @grant        none
// @updateURL    https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-munkaruha.user.js
// @downloadURL  https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-munkaruha.user.js
// ==/UserScript==

/*
    MUKODES

    A nativ munkaablak sorainak vegere kis gombok kerulnek:
    - tapasztalat sora (csillag): Tapasztalat - a legtobb tapasztalat;
    - szerencse sora (lohere): Szerencse - a legtobb munkapont (a szerencses
      talalat erteke csak a munkaponttol fugg);
    - termek sora (ing): Gyujtogeto - a legtobb termek;
    - a Tavolsag mellett (villam): Gyorsszett - a leggyorsabb ruha az uthoz,
      mentett szettbol egy keressel, ha van eleg gyors.
    Zart (lakatos) munkanal a felirat fole kerul, hany munkapont hianyzik, es
    Munkapont / Tapasztalat / Gyujtogeto gomb. Az erod, a varos es a
    kuldetesado ablakanak fejleceben villam gomb. Az epitesi ablakban
    (varos, erod) a Munkaido mellett kalapacs: a legtobb epitesi munkapont.

    MERT TENYEK, AMIKRE EPUL

    - Egy darab munkapontja: item.getValue(skills) es a munkara szolo resz
      (BonusExtractor.getWorkPointAddition), egy szette ItemSet.getSetValue.
      munkapont(uj ruha) = munkapont(most) - ruha(most) + ruha(uj).
    - A termekesely- es a tapasztalat-bonusz: BonusExtractor.getExportValue
      (drop, experience); a szett drop-jat a getMergedBonus kihagyja, ezert a
      getMergedStages fokozataibol adjuk ossze.
    - Elvegezhetoseg (west.job.Job.prototype.canDo): a karakter szintje eleri
      a munka szintjet, VAGY a munkapont eleri a nehezseget (malus + 1).
    - A munka fokozata (csakanyok, JobCalculator) a munkapontbol es a
      nehezsegbol jon. A termekesely es a tapasztalat a fokozattal no: bronz k
      csillagnal (k+1)/6,25 resz, bronz 5-tol teljes, a teli arany 5 a termekre
      meg x1,5. Merve harom karakteren, bronz 0-tol arany 5-ig.
    - A premium es az osztalybonusz allando szorzo, a ruha valasztasan nem
      valtoztat.
    - A JobsModel.Beans munkapontja ruhacsere utan egy lepessel le van maradva,
      ezert a friss erteket a calcJobPoints adja.
    - A munkaablak oszlopait a jatek ruhacsere utan ujrarajzolja, ezert a gombok
      a tartalompanelbe kerulnek, nem az oszlopokba.
*/

(function ()
{
    'use strict';

    var NEV = 'Munkaruha-választó';
    var VERZIO = '1.0.7';
    var TESZT = false;

    var WEBOLDAL = 'https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/';

    // FRISSITES, a Kalandsegito es a Kereskedopult mintajara. A fajlnev allando,
    // verzio nelkul: a GitHub Pages-en mindig ugyanaz a fajl frissul. A felulet
    // a jatek sajat ablaka, naponta legfeljebb egyszer. A script @grant none
    // modban fut, ezert sima fetch es localStorage (nincs GM_*).
    var FRISS_URL = WEBOLDAL + 'the-west-munkaruha.user.js';
    var FRISS_IDOKOZ = 6 * 60 * 60 * 1000;
    var FRISS_NAP_KULCS = 'smcz-munkaruha-frissites-nap';
    // A TESZT-epito true-ra allitja: a konzolban smczMunkaruhaFrissProba() mutatja
    // az ablakot, kulso keres nelkul. Kiadasban false.
    var FRISS_PROBA = false;
    // A KIADAS VALTOZASAI. Ezt olvassa ki a MAR TELEPITETT regi valtozat a
    // letoltott uj fajlbol. Minden eles kiadas elott jovahagyott sorok. Legfeljebb 3-5 rovid sor, JSON-kent olvassuk (dupla idezojel,
    // visszaper nelkul). A ket jelolo sor nem valtozhat.
    /* VALTOZASOK KEZDETE */
    var VALTOZASOK = [];
    /* VALTOZASOK VEGE */

    // Szunet a slotonkenti keresek kozott, ezredmasodpercben, veletlen szorassal.
    var SLOT_SZUNET_MIN = 120;
    var SLOT_SZUNET_SZORAS = 200;
    // A kereso egy allapotban legfeljebb ennyi reszeredmenyt tart meg.
    var FRONT_MAX = 400;
    // Egy szett darabszam-kombinacioinak felso hatara.
    var KOMBO_MAX = 3000;
    // Milyen surun nezzuk a nyitott munkaablakokat, ezredmasodpercben.
    var FIGYELES_IDOKOZ = 600;

    var OSZTALY = 'smcz-mrv';
    var IKONLAP = 'https://westhu.innogamescdn.com/images/tw2gui/iconset.png?15';

    // A munkaablak ruhacsere utan 2000 ms mulva kerdezi le ujra a szervert (nativ
    // checkWearChanged). Ha a friss munkapontot nem a calcJobPoints adja, hanem a
    // csillagsav, ennyit varunk az utolso ruhacsere utan.
    var FRISSULES_VARAS = 3000;

    var allapot = {
        dolgozik: false,
        utolsoRuhacsere: 0,
        // a "mentsd el" tipp: 'most' az elso darabonkenti gyors oltozeskor, utana 'volt'
        gyorsTipp: null,
        // t34: a "mentsd el" tipp az Eszkozok ablak eroharcos gombjainal, egyszer
        erodTipp: null,
        alvasTipp: null,
        // a "mentsd el" tipp a Tapasztalat es a Gyujtogeto gombnal (t23), egyszer
        munkaTipp: null,
        // t23: a kovetkezo munkagomb-szamitas ne nezze a mentett szetteket (elavult szett utan)
        mentettNelkul: false,
        // TESZT: az uj ablakok osztalyanak kiirasa, alapbol kikapcsolva
        ablakNaplo: false
    };

    function naplo(szoveg, adat)
    {
        if (typeof adat === 'undefined') console.log('[' + NEV + '] ' + szoveg);
        else console.log('[' + NEV + '] ' + szoveg, adat);
    }

    function hiba(e, hol)
    {
        console.error('[' + NEV + '] hiba itt: ' + hol, e);
    }

    function uzenet(szoveg, hibaE)
    {
        try
        {
            new UserMessage(szoveg, hibaE ? UserMessage.TYPE_ERROR : UserMessage.TYPE_HINT).show();
        }
        catch (e)
        {
            naplo(szoveg);
        }
    }

    function kerekit(x)
    {
        return Math.round(x * 10000) / 10000;
    }

    /* ================================================================== */
    /* Ertekeles                                                           */
    /* ================================================================== */

    // Merve: a JobsModel.Beans neha ures (0 elem), a JobList viszont ott van.
    // (Hogy a Beans mitol telik meg, nem mertuk.) A nehezseg a malus + 1 (harom munkan ellenorizve:
    // Marhahajtas 39, Aranyasok kifosztasa 2761, Antilopvadaszat 2801).
    // Merve (west.job.Job.prototype.canDo): egy munka elvegezheto, ha
    //   Character.level >= munka.level  VAGY  munka.malus < calcJobPoints().
    // A bevezeto kuldetessor alatt csak a szint szamit. Vagyis a munkapont-hatar
    // csak akkor szamit, ha a karakter meg nem erte el a munka szintjet.
    // Merve: Katonai korhaz epitese (szint 104) 131-es karakterrel -690 munkaponttal
    // is elvegezheto; Munkavallalas regeszkent (szint 215) a hatar alatt minden
    // tovabbi carry-t elutasit a szerver.
    function munkapontKell(szint)
    {
        if (typeof szint !== 'number' || typeof Character === 'undefined') return true;
        return Character.level < szint;
    }

    // A munka fokozata (csakanyok) a jatek JobCalculator-a szerint (merve, 2026-10-01):
    // lepcso = nehezseg / 5 felfele kerekitve, tobblet = munkapont - nehezseg.
    // Bronz, ha a tobblet kisebb, mint lepcso + 1 (csillag = munkapont / lepcso);
    // kulonben tobblet / lepcso csillag: 1-5 ezust, 6-10 arany 1-5, folotte arany 5.
    function fokozat(mp, nehezseg)
    {
        var lepcso = Math.ceil(nehezseg / 5) || 1;
        var tobblet = mp - nehezseg;
        if (mp <= 5 || tobblet - lepcso < 1) return {
            szin: 'bronz',
            csillag: Math.max(0, Math.floor(mp / lepcso)),
            lepcso: lepcso
        };
        var c = Math.floor(tobblet / lepcso);
        if (c <= 5) return {
            szin: 'ezüst',
            csillag: c,
            lepcso: lepcso
        };
        return {
            szin: 'arany',
            csillag: c > 10 ? 5 : c - 5,
            lepcso: lepcso
        };
    }

    function fokozatSzoveg(f)
    {
        return f.szin + ' ' + Math.min(f.csillag, 5);
    }

    // Merve 18 munkan (alapertek / termek alapesely / 6, a jatek felfele kerekit):
    // bronz k csillag (k+1)/6,25, bronz 5-tol, ezustben es aranyban teljes;
    // a teli arany 5 meg x1,5.
    function termekResz(f)
    {
        var r = f.szin === 'bronz' && f.csillag < 5 ? (f.csillag + 1) / 6.25 : 1;
        if (f.szin === 'arany' && f.csillag >= 5) r *= 1.5;
        return r;
    }

    // Merve 16 munkan (1 oras tapasztalat / alap tapasztalat): bronz k csillag (k+1),
    // bronz 5-tol 6,25 es ott megall (ezust, arany, arany 5 sem ad tobbet).
    function tapasztalatResz(f)
    {
        return f.szin === 'bronz' && f.csillag < 5 ? (f.csillag + 1) / 6.25 : 1;
    }

    // A gomb celja: a fokozat resze szor (1 + a ruha bonusza).
    function pontszam(cel, mp, nehezseg, bonusz)
    {
        var f = fokozat(mp, nehezseg);
        return (cel === 'drop' ? termekResz(f) : tapasztalatResz(f)) * (1 + bonusz);
    }

    // Ennyi munkapont felett a fokozat mar nem ad tobbet.
    function teljesFokozatMp(cel, nehezseg)
    {
        var lepcso = Math.ceil(nehezseg / 5) || 1;
        return cel === 'drop' ? nehezseg + 10 * lepcso : 5 * lepcso;
    }

    function jobAdat(jobId)
    {
        var j = JobList.getJobById(jobId);
        if (!j || !j.skills || typeof j.malus !== 'number') return null;
        var b = typeof JobsModel !== 'undefined' && JobsModel.Beans ? JobsModel.Beans[jobId] : null;
        return {
            id: jobId,
            skills: j.skills,
            nehezseg: j.malus + 1,
            szint: j.level,
            mpKell: munkapontKell(j.level),
            nev: j.name,
            beansMp: b ? b.jobpoints : undefined
        };
    }

    // A kepessegsulyok duplaja. A getValue es a getSetValue a sulyokban linearis, a
    // munkapont-bonusz ("+N munkapont") viszont nem fugg tole, ezert
    // ertek(dupla) - ertek(sima) a tiszta kepessegresz (t32, az epitesnel kell).
    function dupla(skills)
    {
        var d = {};
        for (var k in skills) d[k] = skills[k] * 2;
        return d;
    }

    // Egy darab: munkapont, termekesely, szerencse (kepIs: a kepessegresz kulon is).
    function darabErtek(darab, skills, jobId, kepIs)
    {
        var lp = darab.getValue(skills) || 0;
        var kep = kepIs ? (darab.getValue(dupla(skills)) || 0) - lp : 0;
        var drop = 0;
        var luck = 0;
        var exp = 0;
        var lista = (darab.bonus && darab.bonus.item) || [];
        if (lista.length)
        {
            var ex = new west.item.BonusExtractor(Character, darab.getItemLevel());
            for (var i = 0; i < lista.length; i++)
            {
                lp += ex.getWorkPointAddition(lista[i], jobId) - ex.getWorkPointAddition(lista[i], -1);
                var e = ex.getExportValue(lista[i]);
                if (e.key === 'drop') drop += e.value;
                if (e.key === 'luck') luck += e.value;
                if (e.key === 'experience') exp += e.value;
            }
        }
        return {
            lp: lp,
            drop: kerekit(drop),
            luck: kerekit(luck),
            exp: kerekit(exp),
            kep: kep
        };
    }

    // Egy szett bonusza az adott darabokkal.
    function szettErtek(kulcs, idk, skills, jobId, kepIs)
    {
        var ki = {
            lp: 0,
            drop: 0,
            luck: 0,
            exp: 0,
            kep: 0
        };
        var leiro = west.storage.ItemSetManager.get(kulcs);
        if (!leiro) return ki;
        var szett = new west.item.ItemSet(
        {
            key: kulcs,
            items: idk,
            bonus: leiro.bonus
        });
        ki.lp = szett.getSetValue(skills, jobId) || 0;
        if (kepIs) ki.kep = (szett.getSetValue(dupla(skills), jobId) || 0) - ki.lp;
        var fokok = szett.getMergedStages() || [];
        var ex = new west.item.BonusExtractor(Character);
        for (var i = 0; i < fokok.length; i++)
        {
            var e = ex.getExportValue(fokok[i]);
            if (e.key === 'drop') ki.drop += e.value;
            if (e.key === 'luck') ki.luck += e.value;
            if (e.key === 'experience') ki.exp += e.value;
        }
        ki.drop = kerekit(ki.drop);
        ki.luck = kerekit(ki.luck);
        ki.exp = kerekit(ki.exp);
        return ki;
    }

    // Egy teljes osszeallitas pontos erteke, szettbonuszokkal.
    function pontosErtek(idk, skills, jobId, kepIs)
    {
        var ki = {
            lp: 0,
            drop: 0,
            luck: 0,
            exp: 0,
            kep: 0
        };
        var szettek = {};
        for (var i = 0; i < idk.length; i++)
        {
            var d = ItemManager.get(idk[i]);
            if (!d) continue;
            var e = darabErtek(d, skills, jobId, kepIs);
            ki.lp += e.lp;
            ki.drop += e.drop;
            ki.luck += e.luck;
            ki.exp += e.exp;
            ki.kep += e.kep;
            if (d.set) (szettek[d.set] = szettek[d.set] || []).push(idk[i]);
        }
        for (var k in szettek)
        {
            var s = szettErtek(k, szettek[k], skills, jobId, kepIs);
            ki.lp += s.lp;
            ki.drop += s.drop;
            ki.luck += s.luck;
            ki.exp += s.exp;
            ki.kep += s.kep;
        }
        ki.drop = kerekit(ki.drop);
        ki.luck = kerekit(ki.luck);
        ki.exp = kerekit(ki.exp);
        return ki;
    }

    function rajtamIdk()
    {
        var ki = [];
        for (var i = 0; i < Wear.slots.length; i++)
        {
            var w = Wear.wear[Wear.slots[i]];
            if (w) ki.push(w.getId());
        }
        return ki;
    }

    // A csillagsav szovege ("N kepessegpontot adsz hozza."), ruhacsere utan 2 mp-ig regi.
    function csillagsav(ab)
    {
        var sav = ab && ab.querySelector('.job_starprogressbar');
        var cim = sav ? (sav.getAttribute('title') || '') : '';
        var m = cim.match(/(-?\d+)/);
        return m ? parseInt(m[1], 10) : null;
    }

    function friss(jobId)
    {
        var j = JobList.getJobById(jobId);
        return !!(j && typeof j.calcJobPoints === 'function');
    }

    // A friss munkapont. Merve: a JobList calcJobPoints() ruhacsere utan azonnal az uj
    // erteket adja, egyebkent egyezik a csillagsavval (nyitott es zart ablakban is).
    // Tartalek: a csillagsav, vegul a Beans.
    function ablakMunkapont(ab, job)
    {
        try
        {
            var j = JobList.getJobById(job.id);
            if (j && typeof j.calcJobPoints === 'function')
            {
                var v = j.calcJobPoints();
                if (typeof v === 'number' && !isNaN(v)) return {
                    ertek: v,
                    forras: 'calcJobPoints'
                };
            }
        }
        catch (e)
        {
            hiba(e, 'calcJobPoints');
        }
        var c = csillagsav(ab);
        if (c !== null) return {
            ertek: c,
            forras: 'munkaablak'
        };
        if (typeof job.beansMp === 'number') return {
            ertek: job.beansMp,
            forras: 'Beans (lehet, hogy regi)'
        };
        return null;
    }

    /* ================================================================== */
    /* Jeloltek                                                            */
    /* ================================================================== */

    // Alapazonositonkent a legmagasabb szintu viselheto darab, a viseltekkel egyutt.
    function elerhetoDarabok()
    {
        var alaponkent = {};
        var alapok = Bag.getItemsIdsByBaseItemIds();
        for (var b in alapok)
        {
            var idk = alapok[b];
            for (var i = 0; i < idk.length; i++)
            {
                var o = ItemManager.get(idk[i]);
                if (!o || Wear.slots.indexOf(o.type) === -1) continue;
                if (typeof o.wearable === 'function' && !o.wearable()) continue;
                if (!alaponkent[b] || o.getItemLevel() > alaponkent[b].getItemLevel()) alaponkent[b] = o;
            }
        }
        for (var j = 0; j < Wear.slots.length; j++)
        {
            var w = Wear.wear[Wear.slots[j]];
            if (!w) continue;
            var r = ItemManager.get(w.getId());
            if (!r) continue;
            var ab = r.getItemBaseId();
            if (!alaponkent[ab] || r.getItemLevel() >= alaponkent[ab].getItemLevel()) alaponkent[ab] = r;
        }
        var ki = [];
        for (var k in alaponkent) ki.push(alaponkent[k]);
        return ki;
    }

    function kombinaciok(tomb, db)
    {
        if (db > tomb.length || db <= 0) return [];
        if (db === tomb.length) return [tomb];
        if (db === 1) return tomb.map(function (x)
        {
            return [x];
        });
        var ki = [];
        for (var j = 0; j < tomb.length - db + 1; j++)
        {
            var tobbi = kombinaciok(tomb.slice(j + 1), db - 1);
            for (var k = 0; k < tobbi.length; k++) ki.push([tomb[j]].concat(tobbi[k]));
        }
        return ki;
    }

    function binom(n, k)
    {
        var r = 1;
        for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
        return r;
    }

    // Egyes darabok slotonkent, es szettblokkok (a szettbonuszhoz szukseges darabszamokkal).
    function adatEpites(job, cel)
    {
        var slotIndex = {};
        Wear.slots.forEach(function (s, i)
        {
            slotIndex[s] = i;
        });
        var egyes = Wear.slots.map(function ()
        {
            return [];
        });
        var szettDarabok = {};
        var viselt = {};
        rajtamIdk().forEach(function (id)
        {
            viselt[id] = true;
        });

        var kepIs = cel === 'kep';
        elerhetoDarabok().forEach(function (o)
        {
            var e = darabErtek(o, job.skills, job.id, kepIs);
            var j = {
                idk: [o.getId()],
                mask: 1 << slotIndex[o.type],
                lp: e.lp,
                cel: e[cel],
                szett: o.set || null,
                blokk: false,
                rajta: !!viselt[o.getId()]
            };
            egyes[slotIndex[o.type]].push(j);
            if (o.set) (szettDarabok[o.set] = szettDarabok[o.set] || []).push(j);
        });

        var blokkok = [];
        for (var kulcs in szettDarabok)
        {
            var lista = szettDarabok[kulcs];
            if (lista.length < 2) continue;
            var leiro = west.storage.ItemSetManager.get(kulcs);
            if (!leiro || !leiro.bonus) continue;
            var szamok = Object.keys(leiro.bonus).map(Number).filter(function (n)
            {
                return n >= 2 && n <= lista.length;
            });
            for (var s = 0; s < szamok.length; s++)
            {
                var n = szamok[s];
                var forras = lista;
                if (binom(forras.length, n) > KOMBO_MAX)
                {
                    forras = lista.slice(0).sort(function (a, b)
                    {
                        return (b.cel - a.cel) || (b.lp - a.lp);
                    }).slice(0, Math.max(n, 10));
                }
                var kombok = kombinaciok(forras, n);
                for (var q = 0; q < kombok.length; q++)
                {
                    var k = kombok[q];
                    var mask = 0;
                    var utkozik = false;
                    var lp = 0;
                    var celOssz = 0;
                    var idk = [];
                    for (var z = 0; z < k.length; z++)
                    {
                        if (mask & k[z].mask) utkozik = true;
                        mask |= k[z].mask;
                        lp += k[z].lp;
                        celOssz += k[z].cel;
                        idk.push(k[z].idk[0]);
                    }
                    if (utkozik) continue;
                    var sz = szettErtek(kulcs, idk, job.skills, job.id, kepIs);
                    blokkok.push(
                    {
                        idk: idk,
                        mask: mask,
                        lp: lp + sz.lp,
                        cel: kerekit(celOssz + sz[cel]),
                        szett: kulcs,
                        blokk: true
                    });
                }
            }
        }
        return {
            egyes: egyes,
            blokkok: blokkok
        };
    }

    /* SZURES-KEZDET */
    // A kereso elott kidobja a bizonyithatoan felesleges jelolteket (t22). Csak azt,
    // amit ugyanazokon a helyeken mas jeloltek munkapontban ES celban is legalabb
    // ugyanugy kivaltanak, igy a kereso legjobb eredmenye nem valtozhat. A pontszam
    // mindkettoben no (soha nem csokken), ezert ez a jatek pontszamara is igaz.
    // Szettdarabot egyedul soha nem dob ki (a szettbonusz miatt kesobb jo lehet).

    // A nem megvert pontok: munkapont szerint csokkeno, a cel szigoruan novekvo.
    function paretoSzur(lista)
    {
        var r = lista.slice(0).sort(function (a, b)
        {
            return (b.lp - a.lp) || (b.cel - a.cel);
        });
        var ki = [];
        var legCel = -Infinity;
        for (var i = 0; i < r.length; i++)
        {
            if (r[i].cel > legCel)
            {
                ki.push(r[i]);
                legCel = r[i].cel;
            }
        }
        return ki;
    }

    // Egyes darabok: a szett nelkulit kidobja, ha ugyanarra a helyre van mas darab,
    // ami munkapontban es celban is legalabb annyit ad. Pontos egyezesnel egy marad:
    // a rajta levo, kulonben az elobbi.
    function szuresEgyes(egyes)
    {
        return egyes.map(function (lista)
        {
            return lista.filter(function (x, i)
            {
                if (x.szett) return true;
                for (var j = 0; j < lista.length; j++)
                {
                    if (j === i) continue;
                    var y = lista[j];
                    if (y.lp < x.lp || y.cel < x.cel) continue;
                    if (y.lp > x.lp || y.cel > x.cel) return false;
                    if (x.rajta) continue;
                    if (y.rajta || j < i) return false;
                }
                return true;
            });
        });
    }

    // Szettblokk: kidobja, ha ugyanazokon a helyeken egyes darabokbol (vagy ures
    // hellyel) kirakhato legalabb ugyanannyi munkapont es cel.
    function szuresBlokkok(slotSzam, egyes, blokkok)
    {
        var helyFront = [];
        for (var s = 0; s < slotSzam; s++) helyFront.push(paretoSzur((egyes[s] || []).concat([
        {
            lp: 0,
            cel: 0
        }])));
        var tar = {};

        function maszkFront(mask)
        {
            if (tar[mask]) return tar[mask];
            var f = [
            {
                lp: 0,
                cel: 0
            }];
            for (var h = 0; h < slotSzam; h++)
            {
                if (!(mask & (1 << h))) continue;
                var uj = [];
                for (var a = 0; a < f.length; a++)
                {
                    for (var b = 0; b < helyFront[h].length; b++)
                    {
                        uj.push(
                        {
                            lp: f[a].lp + helyFront[h][b].lp,
                            cel: f[a].cel + helyFront[h][b].cel
                        });
                    }
                }
                f = paretoSzur(uj);
            }
            tar[mask] = f;
            return f;
        }
        return blokkok.filter(function (bl)
        {
            var f = maszkFront(bl.mask);
            for (var i = 0; i < f.length; i++)
            {
                if (f[i].lp >= bl.lp && f[i].cel >= bl.cel - 1e-9) return false;
            }
            return true;
        });
    }

    function szures(slotSzam, adat)
    {
        var egyes = szuresEgyes(adat.egyes);
        return {
            egyes: egyes,
            blokkok: szuresBlokkok(slotSzam, egyes, adat.blokkok)
        };
    }
    /* SZURES-VEGE */

    /* OPT-KEZDET */
    // A kereso. Slotonkent halad, minden reszallapotban csak a nem megvert
    // (munkapont, cel) parokat tartja meg. A munkapontot a szukseges mennyisegnel
    // levagja, mert afolott mar csak a cel szamit. Egy szettbol legfeljebb egy blokk.
    function optimalizal(slotSzam, egyes, blokkok, kell, frontMax)
    {
        var TELJES = (1 << slotSzam) - 1;
        var frontok = new Array(TELJES + 1);
        frontok[0] = [
        {
            lp: 0,
            cel: 0,
            idk: [],
            szettek: '|'
        }];

        var alsoBlokk = [];
        for (var i = 0; i < slotSzam; i++) alsoBlokk.push([]);
        for (var b = 0; b < blokkok.length; b++)
        {
            var also = 0;
            while (!(blokkok[b].mask & (1 << also))) also++;
            alsoBlokk[also].push(blokkok[b]);
        }

        function kapott(lp)
        {
            return lp < kell ? lp : kell;
        }

        // Csak azonos szetthasznalatu reszeredmenyek verhetik meg egymast.
        function nyes(lista)
        {
            lista.sort(function (a, b)
            {
                return (b.cel - a.cel) || (kapott(b.lp) - kapott(a.lp));
            });
            var ki = [];
            var legjobbLp = {};
            for (var i = 0; i < lista.length; i++)
            {
                var k = kapott(lista[i].lp);
                var sz = lista[i].szettek;
                if (!(sz in legjobbLp) || k > legjobbLp[sz])
                {
                    ki.push(lista[i]);
                    legjobbLp[sz] = k;
                }
            }
            if (ki.length > frontMax) ki = ritkit(ki);
            return ki;
        }

        // Ritkitas: eloszor a szetthasznalattol fuggetlenul meg nem vert elemek
        // (igy a legtobb munkapontot ado is biztosan marad), a maradek helyre a tobbi.
        function ritkit(ki)
        {
            var alap = [];
            var tobbi = [];
            var legjobb = -Infinity;
            for (var i = 0; i < ki.length; i++)
            {
                var k = kapott(ki[i].lp);
                if (k > legjobb)
                {
                    alap.push(ki[i]);
                    legjobb = k;
                }
                else tobbi.push(ki[i]);
            }
            if (alap.length > frontMax)
            {
                var r = [];
                var lepes = (alap.length - 1) / (frontMax - 1);
                for (var j = 0; j < frontMax; j++) r.push(alap[Math.round(j * lepes)]);
                return r;
            }
            return alap.concat(tobbi.slice(0, frontMax - alap.length));
        }

        // Egyes darabok: ami slotjaban mindket szamban meg van verve, sosem jobb valasztas.
        egyes = egyes.map(function (lista)
        {
            var rendezett = lista.slice(0).sort(function (a, b)
            {
                return (b.cel - a.cel) || (kapott(b.lp) - kapott(a.lp));
            });
            var ki = [];
            var legjobb = -Infinity;
            for (var i = 0; i < rendezett.length; i++)
            {
                if (kapott(rendezett[i].lp) > legjobb)
                {
                    ki.push(rendezett[i]);
                    legjobb = kapott(rendezett[i].lp);
                }
            }
            return ki;
        });

        function tovabb(uj, forrasok, elem)
        {
            var cel = frontok[uj] || (frontok[uj] = []);
            for (var i = 0; i < forrasok.length; i++)
            {
                var x = forrasok[i];
                if (!elem)
                {
                    cel.push(x);
                    continue;
                }
                if (elem.blokk && x.szettek.indexOf('|' + elem.szett + '|') !== -1) continue;
                cel.push(
                {
                    lp: x.lp + elem.lp,
                    cel: Math.round((x.cel + elem.cel) * 10000) / 10000,
                    idk: x.idk.concat(elem.idk),
                    szettek: elem.blokk ? x.szettek + elem.szett + '|' : x.szettek
                });
            }
            if (cel.length > frontMax * 8) frontok[uj] = nyes(cel);
        }

        for (var mask = 0; mask < TELJES; mask++)
        {
            if (!frontok[mask]) continue;
            var f = nyes(frontok[mask]);
            frontok[mask] = null;
            var s = 0;
            while (mask & (1 << s)) s++;
            var bit = 1 << s;
            tovabb(mask | bit, f, null);
            for (var c = 0; c < egyes[s].length; c++) tovabb(mask | bit, f, egyes[s][c]);
            for (var d = 0; d < alsoBlokk[s].length; d++)
            {
                if (alsoBlokk[s][d].mask & mask) continue;
                tovabb(mask | alsoBlokk[s][d].mask, f, alsoBlokk[s][d]);
            }
        }
        return frontok[TELJES] ? nyes(frontok[TELJES]) : [];
    }
    /* OPT-VEGE */

    // A kivalasztott darabok mellett a kihagyott slotokban maradnak a viseltek.
    function teljesOsszeallitas(idk)
    {
        var slotok = {};
        for (var i = 0; i < idk.length; i++)
        {
            var d = ItemManager.get(idk[i]);
            if (d) slotok[d.type] = idk[i];
        }
        for (var j = 0; j < Wear.slots.length; j++)
        {
            var s = Wear.slots[j];
            if (!slotok[s] && Wear.wear[s]) slotok[s] = Wear.wear[s].getId();
        }
        var ki = [];
        for (var k in slotok) ki.push(slotok[k]);
        return ki;
    }

    // A legjobb ruha a gomb celjara: a legnagyobb fokozat-resz x (1 + bonusz).
    // A munkapont a fokozaton at szamit (merve), ezert a kereso a teljes fokozatig
    // figyeli. Ha a karakter meg nem erte el a munka szintjet, a munkapont a
    // nehezseget is el kell erje (canDo). Dontetlennel a tobb munkapont nyer.
    function celSzett(job, alap, cel)
    {
        var kezdes = Date.now();
        var adat = adatEpites(job, cel);
        var adatKesz = Date.now();
        var celMp = teljesFokozatMp(cel, job.nehezseg);
        if (job.mpKell) celMp = Math.max(celMp, job.nehezseg);
        var kell = Math.max(0, celMp - alap);
        var szurt = szures(Wear.slots.length, adat);
        var szuresKesz = Date.now();
        var front = optimalizal(Wear.slots.length, szurt.egyes, szurt.blokkok, kell, FRONT_MAX);
        var keresesKesz = Date.now();

        // Biztonsagi halo: a kereso eredmenyei melle a mostani ruha es a nativ
        // Munkaruhazat ruhaja is jelolt.
        var tobbi = [rajtamIdk()];
        try
        {
            var nativ = west.item.Calculator.getBestSet(job.skills, job.id);
            if (nativ && nativ.getItems) tobbi.push(nativ.getItems());
        }
        catch (e)
        {
            hiba(e, 'nativ getBestSet');
        }

        var most = {};
        rajtamIdk().forEach(function (id)
        {
            most[id] = true;
        });

        // A legjobb pontszam nyer. Egyenlo pontszamnal a kevesebb cserevel jaro
        // (a mostani ruha 0 csere, igy az marad), utana a tobb munkapont (t22;
        // elotte egyenlo pontszamnal a tobb munkapont nyert, es feleslegesen cserelt).
        function valaszt(front)
        {
            var jeloltek = front.map(function (f)
            {
                return f.idk;
            }).concat(tobbi);
            var legjobb = null;
            for (var i = 0; i < jeloltek.length; i++)
            {
                var idk = teljesOsszeallitas(jeloltek[i]);
                var e = pontosErtek(idk, job.skills, job.id);
                if (job.mpKell && alap + e.lp < job.nehezseg) continue;
                var p = kerekit(pontszam(cel, alap + e.lp, job.nehezseg, e[cel]));
                var csere = 0;
                for (var c = 0; c < idk.length; c++)
                {
                    if (!most[idk[c]]) csere++;
                }
                if (!legjobb || p > legjobb.pont || (p === legjobb.pont && (csere < legjobb.csere ||
                        (csere === legjobb.csere && e.lp > legjobb.ertek.lp))))
                {
                    legjobb = {
                        idk: idk,
                        ertek: e,
                        pont: p,
                        csere: csere,
                        forras: i < front.length ? 'kereso' : (i === front.length ? 'mostani ruha' : 'nativ Munkaruhazat')
                    };
                }
            }
            return legjobb;
        }
        var legjobb = valaszt(front);

        if (TESZT)
        {
            var darab = function (eg)
            {
                return eg.reduce(function (a, l)
                {
                    return a + l.length;
                }, 0);
            };
            naplo('kereses: ' + darab(adat.egyes) + ' darab, ' + adat.blokkok.length + ' szettblokk; szures utan ' +
                darab(szurt.egyes) + ' darab, ' + szurt.blokkok.length + ' szettblokk; vegso front ' + front.length +
                ', adat ' + (adatKesz - kezdes) + ' ms, szures ' + (szuresKesz - adatKesz) + ' ms, kereses ' +
                (keresesKesz - szuresKesz) + ' ms, teljes fokozat ' + celMp + ' munkapontnal (meg ' + kell + ')' +
                (job.mpKell ? ', a nehezseg is feltetel' : '') + ', gyoztes: ' + (legjobb ? legjobb.forras + ', ' +
                fokozatSzoveg(fokozat(alap + legjobb.ertek.lp, job.nehezseg)) + ', pontszam ' + legjobb.pont +
                ', csere ' + legjobb.csere : 'nincs'));
            // Kettos futas: a szures nelkuli kereso is lefut, es a pontszamuknak egyeznie kell.
            try
            {
                var t0 = Date.now();
                var regiFront = optimalizal(Wear.slots.length, adat.egyes, adat.blokkok, kell, FRONT_MAX);
                var regi = valaszt(regiFront);
                var rp = regi ? regi.pont : null;
                var up = legjobb ? legjobb.pont : null;
                if (rp !== up) naplo('SZURES ELTERES: szurve pontszam ' + up + ', szures nelkul ' + rp +
                    (regi ? ' (' + regi.forras + ')' : ''));
                else naplo('szures ellenorzes: a pontszam egyezik (' + up + '), szures nelkul a kereses ' +
                    (Date.now() - t0) + ' ms');
            }
            catch (e)
            {
                hiba(e, 'szures ellenorzes');
            }
        }
        return legjobb;
    }

    /* ================================================================== */
    /* Gyorsszett szamitas (a Munka gyorsszett 0.5.6 Szamito-ja, szo szerint) */
    /* ================================================================== */

    function Szamito(opciok)
    {
        this.opciok = {
            skills: {},
            sort: null,
            weapon: null,
            side: 'attack',
            level: Character.level,
            wearable: true
        };
        for (var k in (opciok || {})) this.opciok[k] = opciok[k];
        this.memo = {};
    }

    // Alap azonosito-e, vagy fejlesztett darab azonositoja.
    Szamito.prototype.alapAzonosito = function (id)
    {
        var veg = id.toString().substr(-3);
        for (var i = 0; i <= 5; i++)
        {
            var minta = ('000' + (i || 0).toString()).slice(-3);
            if (veg.match(minta)) return false;
        }
        return true;
    };

    // Egy bonusz-leiro objektum kulcsa es erteke.
    Szamito.prototype.bonuszErtek = function (leiro, darabSzint, szint)
    {
        szint = szint || (this.opciok.level ? this.opciok.level : Character.level);
        var kivon = new west.item.BonusExtractor(
        {
            level: szint
        }, darabSzint);
        var ertek;
        var elem = leiro;

        if (elem.type === 'character')
        {
            ertek = kivon.getCharacterItemValue(elem);
            elem = elem.bonus;
            if (elem.type in kivon.keyDescMapping) ertek = Math.round(100 * ertek);
        }
        else if (elem.type in kivon.keyDescMapping)
        {
            ertek = kivon.getValue(elem);
            ertek = Math.round(100 * ertek);
        }
        else
        {
            ertek = kivon.getValue(elem);
        }

        var kulcs;
        switch (elem.type)
        {
            case 'skill':
            case 'attribute':
                kulcs = elem.name;
                break;
            case 'fortbattle':
                kulcs = 'fort_' + elem.name + (elem.isSector ? '_sector' : '');
                break;
            case 'job':
                kulcs = elem.type + (elem.job && elem.job === 'all' ? '' : '_' + elem.job);
                break;
            default:
                kulcs = elem.type;
        }

        return {
            key: kulcs,
            value: ertek
        };
    };

    // Egy darab osszes bonusza kulcs-ertek terkepkent.
    Szamito.prototype.darabBonusz = function (darab, kepessegre, szint)
    {
        szint = szint || (this.opciok.level ? this.opciok.level : Character.level);

        var kulcs = darab.short + '_' + darab.getItemLevel() + '_' + szint + '_' +
            JSON.stringify(this.opciok) + '_' + kepessegre;
        if (this.memo[kulcs]) return this.memo[kulcs];

        var kivon = new west.item.BonusExtractor(
        {
            level: szint
        }, darab.getItemLevel());
        var ki = {};
        var opciok = this.opciok;

        function hozzaad(k, v)
        {
            if (k === 'damage') return;
            ki[k] = ki[k] || 0;
            ki[k] += v;
        }

        function kepessegVagyAttributum(k, csakAttributum)
        {
            if (CharacterSkills.allAttrKeys.includes(k)) return true;
            return !csakAttributum && CharacterSkills.allSkillKeys.includes(k);
        }

        function darabszam(o)
        {
            return o && Object.keys ? Object.keys(o).length : 0;
        }

        // A lo sebessege: minel kisebb a speed, annal gyorsabb.
        if (darab.speed) hozzaad('ms', Math.round(1 / darab.speed * 100 - 100));

        if (darab instanceof west.item.Weapon)
        {
            hozzaad(darab.type + '_damage_min', darab.getDamage(
            {
                level: szint
            }).min);
            hozzaad(darab.type + '_damage_max', darab.getDamage(
            {
                level: szint
            }).max);
        }

        if (typeof darab.bonus.attributes === 'object' && darabszam(darab.bonus.attributes) > 0)
        {
            for (var a in darab.bonus.attributes)
            {
                if (kepessegre && darab.bonus.attributes[a])
                {
                    if (typeof opciok.skills === 'object' && a in opciok.skills)
                    {
                        hozzaad(a, darab.bonus.attributes[a]);
                    }
                    var kulcsok = CharacterSkills.getSkillKeys4Attribute(a);
                    for (var c = 0; c < kulcsok.length; c++) hozzaad(kulcsok[c], darab.bonus.attributes[a]);
                }
                else if (!kepessegre && darab.bonus.attributes[a])
                {
                    hozzaad(a, darab.bonus.attributes[a]);
                }
            }
        }

        if (typeof darab.bonus.skills === 'object' && darabszam(darab.bonus.skills) > 0)
        {
            for (var s in darab.bonus.skills)
            {
                if (darab.bonus.skills[s]) hozzaad(s, darab.bonus.skills[s]);
            }
        }

        if (darab.bonus.item.length)
        {
            for (var i = 0; i < darab.bonus.item.length; i++)
            {
                var erintett = kivon.getAffectedSkills(darab.bonus.item[i]);
                var kulon = this.bonuszErtek(darab.bonus.item[i], darab.getItemLevel(), szint);
                if (kepessegre)
                {
                    for (var k in erintett) hozzaad(k, erintett[k]);
                }
                var beveszi = !kepessegre || !kepessegVagyAttributum(kulon.key) ||
                    (kepessegre && kepessegVagyAttributum(kulon.key, true) &&
                        typeof opciok.skills === 'object' && kulon.key in opciok.skills);
                if (beveszi) hozzaad(kulon.key, kulon.value);
            }
        }

        // Hasznalati targy, akcio vagy munkabol eso darab nem szamit.
        if (darab.usebonus || darab.action || JobList.dropsItem(darab.item_id)) ki = {};

        this.memo[kulcs] = ki;
        return ki;
    };

    // Egy szett sajat bonusza a mar elert fokozatok alapjan.
    Szamito.prototype.szettBonusz = function (szett, kepessegre, szint)
    {
        szint = szint || (this.opciok.level ? this.opciok.level : Character.level);

        var kivon = new west.item.BonusExtractor(
        {
            level: szint
        });
        var ki = {};
        var fokozatok = szett.getMergedStages();
        var opciok = this.opciok;

        function hozzaad(k, v)
        {
            if (k === 'damage') return;
            ki[k] = ki[k] || 0;
            ki[k] += v;
        }

        function kepessegVagyAttributum(k, csakAttributum)
        {
            if (CharacterSkills.allAttrKeys.includes(k)) return true;
            return !csakAttributum && CharacterSkills.allSkillKeys.includes(k);
        }

        for (var i = 0; i < fokozatok.length; i++)
        {
            var erintett = kivon.getAffectedSkills(fokozatok[i]);
            var kulon = this.bonuszErtek(fokozatok[i], 0, szint);
            if (kepessegre)
            {
                for (var k in erintett) hozzaad(k, erintett[k]);
            }
            var beveszi = !kepessegre || !kepessegVagyAttributum(kulon.key) ||
                (kepessegre && kepessegVagyAttributum(kulon.key, true) &&
                    typeof opciok.skills === 'object' && kulon.key in opciok.skills);
            if (beveszi) hozzaad(kulon.key, kulon.value);
        }

        return ki;
    };

    // Szett bonusza es a benne levo darabok bonuszai egyben.
    Szamito.prototype.szettOsszesen = function (szett, nyersen)
    {
        var ki = this.szettBonusz(szett, true);
        var darabok = szett.items;
        for (var i = 0; i < darabok.length; i++)
        {
            var id = darabok[i] * (this.alapAzonosito(darabok[i]) ? 1000 : 1);
            var b = this.darabBonusz(ItemManager.get(id), true);
            for (var k in b)
            {
                ki[k] = ki[k] || 0;
                ki[k] += b[k];
            }
        }
        return nyersen ? ki : this.keplet(ki);
    };

    // Egy szettkonteener osszes bonusza, darabok es szettek egyutt.
    Szamito.prototype.konteenerBonusz = function (konteener, kepessegre, szint)
    {
        var ki = {};
        var darabok = konteener.getItems();
        for (var i = 0; i < darabok.length; i++)
        {
            var b = this.darabBonusz(ItemManager.get(darabok[i]), kepessegre, szint);
            for (var k in b)
            {
                ki[k] = ki[k] || 0;
                ki[k] += b[k];
            }
        }
        for (var j = 0; j < konteener.sets.length; j++)
        {
            var sz = this.szettBonusz(konteener.sets[j], kepessegre, szint);
            for (var k2 in sz)
            {
                ki[k2] = ki[k2] || 0;
                ki[k2] += sz[k2];
            }
        }
        return ki;
    };

    // A vegso pontszam. Mozgassebessegre: (100 + lovaglas + ms) * (1 + speed / 100).
    Szamito.prototype.keplet = function (bonusz, tipusFelulir)
    {
        var opciok = this.opciok;
        var pont = 0;

        function pontok(k)
        {
            return CharacterSkills.getSkill(k).points;
        }

        function kerekit(szam, tizedes)
        {
            return Math.round(szam * Math.pow(10, tizedes)) / Math.pow(10, tizedes);
        }

        var premium = Premium.hasBonus('character');
        var vezetes = Math.pow(((bonusz.leadership || 0) + pontok('leadership')) *
            (Character.charClass === 'soldier' ? (premium ? 1.5 : 1.25) : 1), 0.5);
        var munkasSzorzo = Character.charClass === 'worker' ? (premium ? 1.4 : 1.2) : 1;
        var munkasPlusz = Character.charClass === 'worker' ? (premium ? 10 : 5) : 0;
        var eletero = ((bonusz.health || 0) + pontok('health')) *
            (Character.charClass === 'soldier' ? (premium ? 20 : 15) : 10) + 10 * opciok.level + 90;
        var eroderSebzes = (bonusz.fort_damage || 0) + (bonusz.fort_damage_sector || 0);
        var kozelharc = ((bonusz.left_arm_damage_min || 0) + (bonusz.left_arm_damage_max || 0)) / 2 + eroderSebzes;
        var rejtozes = opciok.side === 'attack' ?
            (bonusz.hide || 0) + pontok('hide') : (bonusz.pitfall || 0) + pontok('pitfall');
        var vezetesNyers = (bonusz.leadership || 0) + pontok('leadership');
        var celzas = (bonusz.aim || 0) + pontok('aim');
        var kiteres = (bonusz.dodge || 0) + pontok('dodge');
        var kezdoBonusz = 15 * (1 - Character.level / 250) + 10;

        var tipus = tipusFelulir || (typeof opciok.skills === 'string' ? opciok.skills : undefined);

        switch (tipus)
        {
            case 'ms':
                pont += kerekit((100 + (bonusz.ride || 0) + (bonusz.ms || 0) + pontok('ride')) *
                    (1 + (bonusz.speed || 0) / 100), 0);
                if (!bonusz.ride && !bonusz.speed) pont = 0;
                break;
            case 'fort_resistance':
                pont += kerekit(300 * rejtozes / eletero + (bonusz.fort_resistance || 0), 0);
                break;
            case 'fort_offense':
                pont += kerekit((vezetes + Math.pow(celzas, 0.5) + Math.pow(rejtozes, 0.6) +
                    (bonusz.fort_offense || 0) + (bonusz.fort_offense_sector || 0) + kezdoBonusz) * 1.15 * munkasSzorzo, 2);
                break;
            case 'fort_defense':
                pont += kerekit((vezetes + Math.pow(kiteres, 0.5) + Math.pow(rejtozes, 0.6) +
                    (bonusz.fort_defense || 0) + (bonusz.fort_defense_sector || 0) + kezdoBonusz) * munkasSzorzo, 2);
                break;
            case 'fort_damage':
                pont += Math.round(kozelharc + kozelharc * vezetesNyers / eletero);
                break;
            case 'fort_hp':
                pont += eletero || 0;
                break;
            case 'construct':
                pont += Math.floor((3 * ((bonusz.build || 0) + pontok('build')) +
                    (bonusz.repair || 0) + pontok('repair') +
                    (bonusz.leadership || 0) + pontok('leadership')) / 100 * (100 + munkasPlusz)) + (bonusz.job || 0);
                break;
            default:
                if (typeof opciok.skills === 'object')
                {
                    for (var k in opciok.skills)
                    {
                        if (bonusz[k]) pont += opciok.skills[k] * (bonusz[k] || 0);
                    }
                }
        }

        // A ruha nelkuli alapertek levonasa.
        if (!tipusFelulir && typeof opciok.skills === 'string')
        {
            pont -= this.keplet({}, opciok.skills);
        }

        if (isNaN(pont) || pont < 1) pont = 0;
        return pont;
    };

    // Rendezesi ertek: mi szamit elsodlegesen es masodlagosan.
    Szamito.prototype.rendezesiErtek = function (bonusz, szettkent)
    {
        var ki = {};
        var tipus = typeof this.opciok.skills === 'string' ? this.opciok.skills : undefined;
        switch (tipus)
        {
            case 'ms':
                ki.tmp = (bonusz.ride || 0) + (bonusz.ms || 0);
                ki.val = bonusz.speed || 0;
                break;
            case 'fort_resistance':
                ki.tmp = this.keplet(bonusz);
                ki.val = bonusz.fort_resistance || 0;
                break;
            case 'fort_offense':
                ki.tmp = this.keplet(bonusz);
                ki.val = (bonusz.fort_offense || 0) + (bonusz.fort_offense_sector || 0);
                if (szettkent) ki.val = 0;
                break;
            case 'fort_defense':
                ki.tmp = this.keplet(bonusz);
                ki.val = (bonusz.fort_defense || 0) + (bonusz.fort_defense_sector || 0);
                if (szettkent) ki.val = 0;
                break;
            default:
                ki.tmp = this.keplet(bonusz);
                ki.val = 0;
        }
        return ki;
    };

    // Fel tudod-e venni a darabot.
    Szamito.prototype.viselheto = function (darab)
    {
        if (this.opciok.wearable === true)
        {
            if (darab.characterSex && (darab.characterSex !== Character.charSex || Character.charClass === 'greenhorn')) return false;
            if (darab.characterClass && darab.characterClass !== Character.charClass) return false;
            if (darab.duelLevel && darab.duelLevel > Character.duelLevel) return false;
        }
        var kedvezmeny = Character.itemLevelRequirementDecrease;
        var osszes = kedvezmeny.all + (kedvezmeny[darab.type] || 0);
        return !(darab.level && darab.level - osszes > this.opciok.level);
    };

    // Egy szetthez tartozo darabok kozul melyek vannak meg neked.
    Szamito.prototype.elerhetoDarabok = function (alapIdk, mindet)
    {
        var elsok = [];
        var osszes = [];
        for (var i = 0; i < alapIdk.length; i++)
        {
            var idk = Bag.getItemsIdsByBaseItemId(alapIdk[i]);
            if (idk.length)
            {
                var darabok = Bag.getItemsByItemIds(idk);
                for (var j = 0; j < darabok.length; j++)
                {
                    if (mindet || this.viselheto(darabok[j].obj))
                    {
                        if (j === 0) elsok.push(darabok[j].getId());
                        osszes.push(darabok[j].getId());
                    }
                }
            }
            else if (Wear.carries(alapIdk[i]))
            {
                elsok.push(Wear.getByBaseId(alapIdk[i]).getId());
                osszes.push(Wear.getByBaseId(alapIdk[i]).getId());
            }
        }
        return [elsok, osszes];
    };

    // Darablistabol szettek kiemelese.
    Szamito.prototype.darabokbolSzettek = function (eredmeny)
    {
        var szettek = {};
        var darabok = eredmeny.items;
        var maradek = [];

        for (var i = 0; i < darabok.length; i++)
        {
            var o = ItemManager.get(darabok[i]);
            if (o.set)
            {
                if (szettek[o.set])
                {
                    szettek[o.set].items.push(o.getId());
                }
                else
                {
                    var leiro = west.storage.ItemSetManager.get(o.set);
                    szettek[o.set] = new west.item.ItemSet(
                    {
                        key: leiro.key,
                        items: [o.getId()],
                        bonus: leiro.bonus
                    });
                }
            }
            else
            {
                maradek.push(o.getId());
            }
        }

        for (var kulcs in szettek)
        {
            var vanMar = eredmeny.sets.findIndex(function (s)
            {
                return s.key === kulcs;
            });
            if (vanMar === -1) eredmeny.sets.push(szettek[kulcs]);
        }

        eredmeny.items = maradek;
        return eredmeny;
    };

    // A vegleges darablista egy eredmenybol.
    Szamito.prototype.hasznaltDarabok = function (eredmeny, alapIdKent)
    {
        var ki = [];
        if (typeof eredmeny !== 'object') return ki;

        var mind = eredmeny.items.slice(0);
        for (var i = 0; i < eredmeny.sets.length; i++)
        {
            mind.push.apply(mind, eredmeny.sets[i].getItems());
        }

        for (var j = 0; j < mind.length; j++)
        {
            var taskaban = Bag.getItemByItemId(mind[j]);
            if (!taskaban)
            {
                ki.push(alapIdKent ? parseInt(mind[j] / 1000, 10) : mind[j]);
                continue;
            }
            var rajtam = Wear.get(taskaban.getType());
            var rajtamJobb = rajtam &&
                rajtam.getItemBaseId() === taskaban.getItemBaseId() &&
                rajtam.getItemLevel() >= taskaban.getItemLevel();
            var valasztott = rajtamJobb ? rajtam : taskaban;
            ki.push(alapIdKent ? valasztott.getItemBaseId() : valasztott.getId());
        }
        return ki;
    };

    // A fo szamitas.
    Szamito.prototype.legjobb = function ()
    {
        var onmaga = this;
        var eroderKulcsok = ['fort_offense', 'fort_defense', 'fort_damage', 'fort_resistance', 'fort_hp'];

        if (typeof this.opciok.skills === 'object' && $.isEmptyObject(this.opciok.skills)) return [];

        // 1. Minden jatekbeli szett, a nalad levo darabokkal.
        var osszesSzett = [];
        var szettLeirok = west.storage.ItemSetManager.getAll();
        for (var i = 0; i < szettLeirok.length; i++)
        {
            var leiro = szettLeirok[i];
            var elerheto = this.elerhetoDarabok(leiro.items)[0];
            if (elerheto.length)
            {
                osszesSzett.push(new west.item.ItemSet(
                {
                    key: leiro.key,
                    items: elerheto,
                    bonus: leiro.bonus
                }));
            }
        }

        // 2. Slotonkent a legjobb onallo darab.
        var legjobbDarabok = (function ()
        {
            var slotok = {};
            var ki = [];
            var alapok = Bag.getItemsIdsByBaseItemIds();

            for (var n in alapok)
            {
                var darab = ItemManager.get(alapok[n][0]);
                var tipus = darab.getType();
                var ertek = onmaga.rendezesiErtek(onmaga.darabBonusz(darab, true));
                slotok[tipus] = slotok[tipus] || [];

                var fegyverSzures = tipus === 'right_arm' && onmaga.opciok.weapon &&
                    darab.sub_type !== onmaga.opciok.weapon;
                if (!fegyverSzures && (ertek.tmp || ertek.val) && onmaga.viselheto(darab))
                {
                    slotok[tipus].push(
                    {
                        item: darab,
                        id: darab.getId(),
                        base_id: darab.getItemBaseId(),
                        tmp: ertek.tmp,
                        val: ertek.val
                    });
                }
            }

            for (var p in slotok)
            {
                var lista = slotok[p];
                var rajtam = Wear.get(p);
                if (rajtam)
                {
                    var r = ItemManager.get(rajtam.getId());
                    var re = onmaga.rendezesiErtek(onmaga.darabBonusz(r, true));
                    var fegyverSzures2 = p === 'right_arm' && onmaga.opciok.weapon &&
                        r.sub_type !== onmaga.opciok.weapon;
                    if (!fegyverSzures2)
                    {
                        lista.push(
                        {
                            item: r,
                            id: r.getId(),
                            base_id: r.getItemBaseId(),
                            tmp: re.tmp,
                            val: re.val
                        });
                    }
                }

                slotok[p] = lista.sort(function (a, b)
                {
                    if (!(a.tmp || a.val)) return 1;
                    if (!(b.tmp || b.val)) return -1;
                    if (p === 'animal' && onmaga.opciok.skills === 'ms')
                    {
                        return b.tmp * (1 + b.val / 100) - a.tmp * (1 + a.val / 100);
                    }
                    return (b.val - a.val) || (b.tmp - a.tmp);
                });

                if (slotok[p].length) ki.push(slotok[p][0].item);
            }
            return ki;
        })();

        // 3. Konteener a legjobb onallo darabokbol.
        var alapKonteener = new west.item.ItemSetContainer();
        for (var c = 0; c < legjobbDarabok.length; c++)
        {
            alapKonteener.addItem(legjobbDarabok[c].getId());
        }

        // 4. Szettkombinaciok, amik jobbak, mint az onallo darabok ugyanazokban a slotokban.
        var jeloltek = (function (szettek, legjobbak)
        {
            var ki = [];

            function fegyverSzures(idk)
            {
                if (!onmaga.opciok.weapon) return idk;
                var jobbKezuek = [];
                var kidobando;
                for (var i = 0; i < idk.length; i++)
                {
                    var o = ItemManager.get(idk[i]);
                    if (o.type === 'right_arm') jobbKezuek.push(idk[i]);
                    if (o.type === 'right_arm' && o.sub_type !== onmaga.opciok.weapon) kidobando = idk[i];
                }
                if (jobbKezuek.length < 2) return idk;
                return idk.filter(function (x)
                {
                    return x !== kidobando;
                });
            }

            function csupaKulonSlot(idk)
            {
                var latott = {};
                for (var i = 0; i < idk.length; i++)
                {
                    var t = ItemManager.get(idk[i]).type;
                    if (latott[t] === true) return false;
                    latott[t] = true;
                }
                return true;
            }

            function jobbMintAzOnallok(szett, legjobbak2)
            {
                var slotok = szett.getUsedSlots();
                var osszeg = {};
                for (var i = 0; i < legjobbak2.length; i++)
                {
                    if (slotok.indexOf(legjobbak2[i].getType()) !== -1)
                    {
                        var b = onmaga.darabBonusz(legjobbak2[i], true);
                        for (var k in b)
                        {
                            osszeg[k] = osszeg[k] || 0;
                            osszeg[k] += b[k];
                        }
                    }
                }
                return onmaga.szettOsszesen(szett) > onmaga.keplet(osszeg);
            }

            for (var d = 0; d < szettek.length; d++)
            {
                var szett = szettek[d];
                for (var db = szett.items.length; db > 0; db--)
                {
                    if (!szett.bonus.hasOwnProperty(db)) continue;
                    var szurt = fegyverSzures(szett.items);
                    var valtozatok = kombinaciok(szurt, db);
                    for (var h = 0; h < valtozatok.length; h++)
                    {
                        if (!csupaKulonSlot(valtozatok[h])) continue;
                        var uj = new west.item.ItemSet(
                        {
                            key: szett.key,
                            items: valtozatok[h],
                            bonus: szett.bonus
                        });
                        if (jobbMintAzOnallok(uj, legjobbak)) ki.push(uj);
                    }
                }
            }
            return ki;
        })(osszesSzett, legjobbDarabok);

        // 5. Azonos slotokat lefedo jeloltek kozul a legjobb.
        var szurtJeloltek = (function (lista)
        {
            var ki = [];
            var csoportok = {};
            for (var i = 0; i < lista.length; i++)
            {
                var sajat = onmaga.rendezesiErtek(onmaga.szettBonusz(lista[i], true), true);
                if (sajat.tmp < 1 && sajat.val < 1) continue;

                var jel = JSON.stringify(lista[i].getUsedSlots().sort());
                var egyutt = onmaga.rendezesiErtek(onmaga.szettOsszesen(lista[i], true), true);
                if (egyutt.tmp || egyutt.val)
                {
                    csoportok[jel] = csoportok[jel] || [];
                    csoportok[jel].push(
                    {
                        set: lista[i],
                        tmp: egyutt.tmp,
                        val: egyutt.val
                    });
                }
            }
            for (var p in csoportok)
            {
                csoportok[p] = csoportok[p].sort(function (a, b)
                {
                    if (!(a.tmp || a.val)) return 1;
                    if (!(b.tmp || b.val)) return -1;
                    return (b.val - a.val) || (b.tmp - a.tmp);
                });
                if (csoportok[p].length) ki.push(csoportok[p][0].set);
            }
            return ki;
        })(jeloltek);

        // 6. A jatek sajat kombinalo es kiegeszito logikaja.
        var eredmenyek = west.item.Calculator.fillEmptySlots(
            west.item.Calculator.combineSets(szurtJeloltek), legjobbDarabok);
        eredmenyek.push(alapKonteener);

        // 7. Pontozas.
        for (var e = 0; e < eredmenyek.length; e++)
        {
            eredmenyek[e] = this.darabokbolSzettek(eredmenyek[e]);
            var osszBonusz = this.konteenerBonusz(eredmenyek[e], true);
            eredmenyek[e].tmp = this.keplet(osszBonusz);
            eredmenyek[e].hp = this.keplet(osszBonusz, 'fort_hp');
            if (typeof this.opciok.skills === 'string' && eroderKulcsok.includes(this.opciok.skills))
            {
                eredmenyek[e].stats = {};
                for (var f = 0; f < eroderKulcsok.length; f++)
                {
                    eredmenyek[e].stats[eroderKulcsok[f]] = this.keplet(osszBonusz, eroderKulcsok[f]);
                }
            }
        }

        // 8. Rendezes.
        var opciok = this.opciok;
        eredmenyek.sort(function (a, b)
        {
            if (opciok.sort)
            {
                var lepes = (a.tmp >= 10000 && b.tmp >= 10000) ? 1000 :
                    ((a.tmp >= 1000 && b.tmp >= 1000) ? 100 : 25);
                var ax = Math.round(a.tmp / lepes) * lepes;
                var bx = Math.round(b.tmp / lepes) * lepes;
                return (bx - ax) || (b.stats[opciok.sort] - a.stats[opciok.sort]);
            }
            return b.tmp - a.tmp;
        });

        return eredmenyek;
    };

    // A leggyorsabb osszeallitas targyazonositoi (a gyorsszett szamoltGyorsSzett-je szerint).
    function gyorsIdk()
    {
        return celIdk('gyors');
    }

    /* ================================================================== */
    /* Celok a villamhoz es a zZ gombhoz                                   */
    /*                                                                     */
    /* Merve (2026-10-03): a regen bonusz sima tort (0.3 = 30%), szintfuggo */
    /* sehol, a szettfokozatok osszeadodnak (getMergedStages). Alvas       */
    /* kozben a maximum szoba-szorzo x (1 + regen) toltodik orankent, az   */
    /* energia es az eletero egyforman (Character.energyRegen / healthRegen).*/
    /* A cel ezert a regen-osszeg; a ruha maximum eleterejet a jatek       */
    /* atoltozeskor visszavagja, az nem szamit.                            */
    /* ================================================================== */

    var CELOK = {
        gyors:
        {
            skills: 'ms',
            tipp: 'gyorsTipp',
            nincs: 'Nem találtam gyorsabb ruhát.',
            kesz: 'Felvettem a leggyorsabb ruhát',
            marRajta: 'Már a leggyorsabb ruha van rajtad',
            szettben: 'a gyors szettben'
        },
        alvas:
        {
            skills:
            {
                regen: 1
            },
            tipp: 'alvasTipp',
            nincs: 'Nincs regenerációs tárgyad.',
            kesz: 'Felvettem az alvó ruhát',
            marRajta: 'Már a legjobb alvó ruha van rajtad',
            szettben: 'az alvó szettben'
        },
        // t34: erodharc (a Szamito kepletei; az eletero merve: 3430 = maxHealth, 2026-12-04).
        // A tamadas, vedekezes es ellenallas a harc oldalatol is fugg (oldal: true):
        // tamadokent a rejtozes, vedokent a csapdaallitas szamit.
        eletero:
        {
            skills: 'fort_hp',
            nev: 'életerő',
            tipp: 'erodTipp',
            nincs: 'Nem találtam több életerőt adó ruhát.',
            kesz: 'Felvettem a legtöbb életerőt adó ruhát',
            marRajta: 'Már a legtöbb életerőt adó ruha van rajtad',
            szettben: 'ebben a szettben'
        },
        tamadas:
        {
            skills: 'fort_offense',
            oldal: true,
            nev: 'támadás',
            tipp: 'erodTipp',
            nincs: 'Nem találtam jobb erődharcos támadó ruhát.',
            kesz: 'Felvettem a legjobb támadó ruhát',
            marRajta: 'Már a legjobb támadó ruha van rajtad',
            szettben: 'ebben a szettben'
        },
        vedekezes:
        {
            skills: 'fort_defense',
            oldal: true,
            nev: 'védekezés',
            tipp: 'erodTipp',
            nincs: 'Nem találtam jobb erődharcos védekező ruhát.',
            kesz: 'Felvettem a legjobb védekező ruhát',
            marRajta: 'Már a legjobb védekező ruha van rajtad',
            szettben: 'ebben a szettben'
        },
        sebzes:
        {
            skills: 'fort_damage',
            nev: 'sebzés',
            tipp: 'erodTipp',
            nincs: 'Nem találtam nagyobb sebzést adó ruhát.',
            kesz: 'Felvettem a legnagyobb sebzést adó ruhát',
            marRajta: 'Már a legnagyobb sebzést adó ruha van rajtad',
            szettben: 'ebben a szettben'
        },
        ellenallas:
        {
            skills: 'fort_resistance',
            oldal: true,
            nev: 'ellenállás',
            tipp: 'erodTipp',
            nincs: 'Nem találtam nagyobb ellenállást adó ruhát.',
            kesz: 'Felvettem a legnagyobb ellenállást adó ruhát',
            marRajta: 'Már a legnagyobb ellenállást adó ruha van rajtad',
            szettben: 'ebben a szettben'
        }
    };

    // t34: az erodharc oldala (Tamado / Vedo), a valasztast megjegyzi (bongeszonkent).
    var ERODOLDAL_KULCS = 'smcz-munkaruha-erodoldal';

    function erodOldal()
    {
        try
        {
            return localStorage.getItem(ERODOLDAL_KULCS) === 'defense' ? 'defense' : 'attack';
        }
        catch (e)
        {
            return 'attack';
        }
    }

    function erodOldalBeallit(o)
    {
        try
        {
            localStorage.setItem(ERODOLDAL_KULCS, o === 'defense' ? 'defense' : 'attack');
        }
        catch (e)
        {}
    }

    // A Szamito beallitasai egy celhoz (az oldalfuggo celoknal a valasztott oldal).
    function celOpciok(celNev)
    {
        var c = CELOK[celNev];
        return {
            skills: c.skills,
            side: c.oldal ? erodOldal() : 'attack'
        };
    }

    function celIdk(celNev)
    {
        var sz = new Szamito(celOpciok(celNev));
        var lista = sz.legjobb();
        if (!lista.length) return [];
        return sz.hasznaltDarabok(lista[0]) || [];
    }

    // A ruha pontos regeneracios bonusza (tort, 2.46 = 246%), szettfokozatokkal.
    // A kereso bonuszonkent egeszre kerekit, ezert az uzenet ezt irja ki.
    function regenOsszeg(idk)
    {
        var ossz = 0;
        var szettek = {};

        function ertek(b, ex)
        {
            var v, t;
            if (b.type === 'character')
            {
                v = ex.getCharacterItemValue(b);
                t = b.bonus && b.bonus.type;
            }
            else
            {
                v = ex.getValue(b);
                t = b.type;
            }
            return t === 'regen' ? (v || 0) : 0;
        }
        for (var i = 0; i < idk.length; i++)
        {
            var d = ItemManager.get(idk[i]);
            if (!d) continue;
            var lista = (d.bonus && d.bonus.item) || [];
            if (lista.length)
            {
                var ex = new west.item.BonusExtractor(Character, d.getItemLevel());
                for (var j = 0; j < lista.length; j++) ossz += ertek(lista[j], ex);
            }
            if (d.set) (szettek[d.set] = szettek[d.set] || []).push(idk[i]);
        }
        var ex0 = new west.item.BonusExtractor(Character);
        for (var k in szettek)
        {
            var leiro = west.storage.ItemSetManager.get(k);
            if (!leiro) continue;
            var szett = new west.item.ItemSet(
            {
                key: k,
                items: szettek[k],
                bonus: leiro.bonus
            });
            var fokok = szett.getMergedStages() || [];
            for (var f = 0; f < fokok.length; f++) ossz += ertek(fokok[f], ex0);
        }
        return ossz;
    }

    // Az uzenet vege: a gyorsszettnel semmi, az alvo ruhanal a regeneracio.
    function celUtotag(celNev, idk)
    {
        if (CELOK[celNev] && CELOK[celNev].nev) return erodUtotag(celNev, idk);
        if (celNev !== 'alvas') return '';
        try
        {
            var sz = Math.round(regenOsszeg(idk) * 1000) / 10;
            return ' (+' + String(sz).replace('.', ',') + '% regeneráció)';
        }
        catch (e)
        {
            hiba(e, 'celUtotag');
            return '';
        }
    }

    // t34: az erodharcos ertek a felvett ruhaban (a Szamito keplete, teljes ertek a sajat
    // pontokkal), es oldalfuggo celnal az oldal. A mereshez is: ezt vetjuk ossze a harc adataival.
    function erodUtotag(celNev, idk)
    {
        try
        {
            var cel = CELOK[celNev];
            var sz = new Szamito(celOpciok(celNev));
            var k = new west.item.ItemSetContainer();
            if (!k.sets) k.sets = [];
            if (!k.items) k.items = [];
            for (var i = 0; i < idk.length; i++) k.addItem(idk[i]);
            var v = sz.keplet(sz.konteenerBonusz(sz.darabokbolSzettek(k), true), cel.skills);
            var szam = String(Math.round(v * 100) / 100).replace('.', ',');
            return ' (' + cel.nev + ' ' + szam + (cel.oldal ? ', ' + (erodOldal() === 'defense' ? 'védő' : 'támadó') + ' oldalon' : '') + ')';
        }
        catch (e)
        {
            hiba(e, 'erodUtotag');
            return '';
        }
    }

    /* ================================================================== */
    /* Munkasor vedelme                                                    */
    /*                                                                     */
    /* Merve: ha a munkasorban van munka, es a ruha munkapontja a munka    */
    /* nehezsege ala esik, a szerver minden tovabbi carry-t elutasit       */
    /* ("Jelenleg ervenytelen targyakat viselsz!"), azt a cseret viszont   */
    /* meg atengedi, amelyik a hatar ala visz. A sorban levo feladat        */
    /* data.job-ja tartalmazza a munka id-jet, skills-et es malus-at;      */
    /* a data.job_points a sorba tetelkori tobblet volt (3520 - 2641 = 879).*/
    /* ================================================================== */

    function sorbanLevoMunkak()
    {
        var ki = [];
        var volt = {};
        var q = (typeof TaskQueue !== 'undefined' && TaskQueue.queue) || [];
        for (var i = 0; i < q.length; i++)
        {
            var t = q[i];
            if (!t || t.type !== 'job' || !t.data || !t.data.job) continue;
            var j = t.data.job;
            if (volt[j.id] || !j.skills || typeof j.malus !== 'number') continue;
            volt[j.id] = true;
            var szint = typeof j.level === 'number' ? j.level : (JobList.getJobById(j.id) || {}).level;
            if (!munkapontKell(szint)) continue;
            ki.push(
            {
                id: j.id,
                nev: j.name,
                skills: j.skills,
                nehezseg: j.malus + 1
            });
        }
        return ki;
    }

    // Minden sorban levo munkara a karakter sajat resze: friss munkapont - mostani ruha.
    function kotesekEpitese(most)
    {
        return sorbanLevoMunkak().map(function (m)
        {
            var jl = JobList.getJobById(m.id);
            var friss = jl && typeof jl.calcJobPoints === 'function' ? jl.calcJobPoints() : null;
            if (typeof friss !== 'number' || isNaN(friss)) return null;
            m.alap = friss - pontosErtek(most, m.skills, m.id).lp;
            return m;
        }).filter(function (m)
        {
            return m;
        });
    }

    // Egy osszeallitasra a legkisebb munkapont-tobblet a sorban levo munkak kozott.
    function legkisebbTobblet(idk, kotesek)
    {
        var ki = {
            tobblet: Infinity,
            munka: null
        };
        for (var i = 0; i < kotesek.length; i++)
        {
            var k = kotesek[i];
            var t = k.alap + pontosErtek(idk, k.skills, k.id).lp - k.nehezseg;
            if (t < ki.tobblet) ki = {
                tobblet: t,
                munka: k
            };
        }
        return ki;
    }

    function ertekLista(allas)
    {
        var ki = [];
        for (var s in allas) ki.push(allas[s]);
        return ki;
    }

    // Biztonsagos sorrend: mindig azt a cseret valasztja, amely utan a legkisebb
    // tobblet a legnagyobb. Ha valamelyik lepesnel minden lehetoseg 0 ala vinne, nem jo.
    function biztonsagosSorrend(celIdk, kotesek)
    {
        var cel = {};
        celIdk.forEach(function (id)
        {
            var d = ItemManager.get(id);
            if (d) cel[d.type] = id;
        });
        var allas = {};
        Wear.slots.forEach(function (s)
        {
            if (Wear.wear[s]) allas[s] = Wear.wear[s].getId();
        });
        var hatra = Wear.slots.filter(function (s)
        {
            return cel[s] && allas[s] !== cel[s];
        });
        var sorrend = [];
        var lepesek = [];
        while (hatra.length)
        {
            var legjobb = null;
            for (var i = 0; i < hatra.length; i++)
            {
                var proba = {};
                for (var k in allas) proba[k] = allas[k];
                proba[hatra[i]] = cel[hatra[i]];
                var e = legkisebbTobblet(ertekLista(proba), kotesek);
                if (!legjobb || e.tobblet > legjobb.e.tobblet) legjobb = {
                    slot: hatra[i],
                    e: e,
                    allas: proba
                };
            }
            if (legjobb.e.tobblet < 0) return {
                ok: false,
                sorrend: sorrend,
                lepesek: lepesek,
                akad: legjobb
            };
            sorrend.push(legjobb.slot);
            lepesek.push(legjobb.slot + ' ' + legjobb.e.tobblet);
            allas = legjobb.allas;
            hatra.splice(hatra.indexOf(legjobb.slot), 1);
        }
        return {
            ok: true,
            sorrend: sorrend,
            lepesek: lepesek
        };
    }

    /* ================================================================== */
    /* Oltozes (a Munka gyorsszett 0.5.6 oltoztet fuggvenye alapjan)       */
    /* ================================================================== */

    // Csak azokat a slotokat valtjuk, ahol mas darab kell. Levetni nem vetkoztetunk.
    // sorrend: ha meg van adva, ebben a slotsorrendben cserel (munkasor vedelme).
    // Ha a szerver elutasit egy cseret, megall, es a hibauzenetet visszaadja.
    // Az oltozes vegen a jatek kepernyojenek frissitese a szerver utolso valaszabol.
    // Merve (2026-10-10): egy masik script altal becsomagolt Bag.updateChanges hibat dobott
    // ("Crafting.recipes[itemID].resources is not iterable"), es mivel a lepesek egy
    // blokkban futottak, a bonuszpontok, a sebesseg, a wear_changed jelzes es a karakterkep
    // frissitese elmaradt (a karakter nem frissult F5-ig). A nativ ruhacserenel is jott.
    // Ezert minden lepes kulon fut: egy hiba csak a sajat lepeset hagyja ki (t28).
    function lezarasAlkalmaz(valasz, felvettek, levettek)
    {
        var hibak = [];

        function lepes(nev, fv)
        {
            try
            {
                fv();
            }
            catch (e)
            {
                hibak.push(nev);
                hiba(e, 'oltoztet / lezaras / ' + nev);
            }
        }
        lepes('szettbonusz', function ()
        {
            WearSet.setUpItems(valasz.setItems);
            WearSet.workPointBonus = valasz.workPointBonus;
        });
        lepes('levetel', function ()
        {
            for (var a = 0; a < levettek.length; a++)
            {
                Wear.remove(levettek[a].type);
                if (levettek[a].type === 'right_arm') EventHandler.signal('character_weapon_changed', [levettek[a]]);
            }
        });
        lepes('felvetel', function ()
        {
            for (var r = 0; r < felvettek.length; r++)
            {
                Wear.add(felvettek[r].item_id);
                if (felvettek[r].type === 'right_arm') EventHandler.signal('character_weapon_changed', [felvettek[r]]);
            }
        });
        lepes('taska', function ()
        {
            Bag.updateChanges(valasz.changes, 'wear');
        });
        lepes('bonuszpontok', function ()
        {
            CharacterSkills.updateAllBonuspoints(valasz.bonus.allBonuspoints);
        });
        lepes('sebesseg', function ()
        {
            Character.setSpeed(valasz.speed);
        });
        lepes('eletero', function ()
        {
            Character.calcMaxHealth();
            EventHandler.signal('health', [Character.health, Character.maxHealth]);
        });
        lepes('jelzes', function ()
        {
            EventHandler.signal('wear_changed', [
            {
                added: felvettek,
                removed: levettek
            }]);
        });
        lepes('karakterkep', function ()
        {
            if (wman.getById(Wear.uid)) Wear.renderWear();
        });
        return hibak;
    }

    function oltoztet(idk, kesz, sorrend)
    {
        var cel = {};
        for (var i = 0; i < idk.length; i++)
        {
            var darab = ItemManager.get(idk[i]);
            if (darab) cel[darab.type] = darab;
        }

        var teendo = [];
        var slotok = sorrend || Wear.slots;
        for (var j = 0; j < slotok.length; j++)
        {
            var s = slotok[j];
            var most = Wear.wear[s];
            if (cel[s] && (!most || most.getId() !== cel[s].item_id)) teendo.push(s);
        }
        if (!teendo.length)
        {
            kesz(0);
            return;
        }

        var utolsoValasz = {};
        var felvettek = [];
        var levettek = [];
        var hibaSzoveg = null;

        function lezarasErvenyesites()
        {
            if ($.isEmptyObject(utolsoValasz)) return;
            lezarasAlkalmaz(utolsoValasz, felvettek, levettek);
        }

        function kesleltet(fuggveny)
        {
            return function ()
            {
                var ervek = arguments;
                var onmaga = this;
                setTimeout(function ()
                {
                    fuggveny.apply(onmaga, ervek);
                }, SLOT_SZUNET_MIN + Math.floor(Math.random() * SLOT_SZUNET_SZORAS));
            };
        }

        function kovetkezo(index)
        {
            if (index === teendo.length)
            {
                try
                {
                    lezarasErvenyesites();
                }
                catch (e)
                {
                    hiba(e, 'oltoztet / lezaras');
                }
                kesz(felvettek.length, hibaSzoveg);
                return;
            }

            var slot = teendo[index];
            var mostRajtam = Wear.wear[slot];

            Ajax.remoteCall('inventory', 'carry',
            {
                item_id: cel[slot].item_id,
                last_inv_id: Bag.getLastInvId()
            }, kesleltet(function (valasz)
            {
                if (valasz && !valasz.error)
                {
                    utolsoValasz = valasz;
                    felvettek.push(ItemManager.get(cel[slot].item_id));
                    if (mostRajtam && mostRajtam.obj) levettek.push(mostRajtam.obj);
                }
                else
                {
                    naplo('nem sikerult felvenni: ' + slot, valasz);
                    hibaSzoveg = (valasz && valasz.error) || 'ismeretlen hiba';
                    kovetkezo(teendo.length);
                    return;
                }
                kovetkezo(index + 1);
            }));
        }

        kovetkezo(0);
    }

    /* ================================================================== */
    /* Gombok                                                              */
    /* ================================================================== */

    function jobIdAblakbol(ab)
    {
        var m = ab.className.match(/wjob-(\d+)/);
        return m ? parseInt(m[1], 10) : null;
    }

    function szazalek(x)
    {
        return Math.round(x * 100) + '%';
    }

    function josoltAblak(szoveg, arany)
    {
        var n = parseInt(String(szoveg).replace(/[^0-9]/g, ''), 10);
        if (isNaN(n) || typeof arany !== 'number' || !isFinite(arany)) return '-';
        return Math.round(n * arany) + (String(szoveg).indexOf('%') >= 0 ? '%' : '');
    }

    function ellenorzesNaplo(ab, jobert, elotte, joslat)
    {
        if (!TESZT) return;
        setTimeout(function ()
        {
            try
            {
                var mp = ablakMunkapont(ab, jobert);
                var sav = ab.querySelector('.job_durationbar_long .job_value_yieldfound.yield1');
                var xp = ab.querySelector('.job_durationbar_long .job_value_experience:not(.nextStage)');
                var ut = ab.querySelector('.job_way_time');
                naplo('ELLENORZES munka ' + jobert.id + ' ' + jobert.nev +
                    ' | josolt munkapont ' + joslat.mp + ', ' + (mp ? mp.forras + ' ' + mp.ertek : '-') +
                    ', csillagsav ' + csillagsav(ab) +
                    ' | drop elotte ' + szazalek(elotte.drop) + ', josolt ' + szazalek(joslat.drop) +
                    ' | exp elotte ' + szazalek(elotte.exp) + ', josolt ' + szazalek(joslat.exp) +
                    ' | fokozat josolt ' + joslat.fok +
                    ' | 1 oras termek elotte ' + elotte.sav + ', josolt ' + josoltAblak(elotte.sav, joslat.termekArany) + ', most ' + (sav ? sav.textContent : '-') +
                    ' | 1 oras tapasztalat elotte ' + elotte.xp + ', josolt ' + josoltAblak(elotte.xp, joslat.xpArany) + ', most ' + (xp ? xp.textContent : '-') +
                    ' | ut elotte ' + elotte.ut + ', most ' + (ut ? ut.textContent : '-'));
            }
            catch (e)
            {
                hiba(e, 'ellenorzesNaplo');
            }
        }, 3000);
    }

    // Ha nemreg volt ruhacsere, megvarjuk, amig a munkaablak frissul.
    function inditas(ab, mod)
    {
        if (allapot.dolgozik) return;
        var eltelt = Date.now() - allapot.utolsoRuhacsere;
        var jid = jobIdAblakbol(ab);
        if (eltelt < FRISSULES_VARAS && !(jid !== null && friss(jid)))
        {
            if (TESZT) naplo('utolso ruhacsere ' + eltelt + ' ms-e volt, varunk ' + (FRISSULES_VARAS - eltelt) + ' ms-ot');
            allapot.dolgozik = true;
            gombAllapot();
            setTimeout(function ()
            {
                allapot.dolgozik = false;
                gombAllapot();
                inditas(ab, mod);
            }, FRISSULES_VARAS - eltelt + 100);
            return;
        }
        if (mod === 'epites') epitesInditas(ab);
        else if (mod === 'gyors' || mod === 'alvas' || (CELOK[mod] && CELOK[mod].nev)) gyorsInditas(ab, eltelt, mod);
        else szamolasEsOltozes(ab, mod, eltelt);
    }

    /* ================================================================== */
    /* Gyors ruha mentett szettbol                                         */
    /*                                                                     */
    /* Nincs beegetett nev: az osszes mentett szettet pontozzuk a gyorsszett*/
    /* sebessegkepletevel, es ha barmelyik legalabb olyan gyors, mint a     */
    /* kiszamolt legjobb, arra valtunk egy keressel (switch_equip).         */
    /* A szettlista betoltese (inventory/show_equip), a valtas es az        */
    /* idokorlat a Munka gyorsszett 0.5.6 szerint.                          */
    /* ================================================================== */

    var SZETTVALTAS_IDOKORLAT = 15000;

    function szettLista(kesz)
    {
        try
        {
            Ajax.remoteCallMode('inventory', 'show_equip',
            {}, function (d)
            {
                var lista = (d && d.data) ? d.data : [];
                // A switchEquip sikeraga az EquipManager.list tombbol epiti ujra a Felszereles
                // kezelot. Ha ez nincs feltoltve, kivetel jon, es a wear_changed jelzes elmarad.
                try
                {
                    EquipManager.list = lista;
                    if (d && typeof d.max !== 'undefined') EquipManager.max = d.max;
                    if (d && typeof d.premium_max !== 'undefined') EquipManager.premiumMax = d.premium_max;
                    if (d && typeof d.hasPremium !== 'undefined') EquipManager.hasPremium = d.hasPremium;
                }
                catch (e)
                {
                    hiba(e, 'szettLista / EquipManager feltoltes');
                }
                kesz(lista);
            });
        }
        catch (e)
        {
            hiba(e, 'szettLista');
            kesz([]);
        }
    }

    function mentettSzettFelvetel(id, kesz)
    {
        var meghivva = false;

        function egyszer()
        {
            if (meghivva) return;
            meghivva = true;
            clearTimeout(ora);
            try
            {
                EventHandler.unlisten('wear_changed', figyelo);
            }
            catch (e)
            {}
            kesz();
        }

        function figyelo()
        {
            egyszer();
            return EventHandler.ONE_TIME_EVENT;
        }

        var ora = setTimeout(function ()
        {
            naplo('a szettvaltas nem jelzett vissza idoben');
            egyszer();
        }, SZETTVALTAS_IDOKORLAT);

        try
        {
            EventHandler.listen('wear_changed', figyelo);
            EquipManager.switchEquip(id);
        }
        catch (e)
        {
            hiba(e, 'mentettSzettFelvetel');
            egyszer();
        }
    }

    // Egy osszeallitas sebessegpontja a gyorsszett kepletevel.
    function sebessegPont(sz, idk)
    {
        var k = new west.item.ItemSetContainer();
        if (!k.sets) k.sets = [];
        if (!k.items) k.items = [];
        for (var i = 0; i < idk.length; i++) k.addItem(idk[i]);
        return sz.keplet(sz.konteenerBonusz(sz.darabokbolSzettek(k), true));
    }

    // Merve (2026-09-29): a nativ EquipManager.replaceEquip a lista bejegyzeset helyben
    // frissiti, de a cipot elirassal a "food" mezobe irja, a "foot" a regi marad.
    // Ezert ha van "food" mezo, az a friss cipo.
    function mentettIdk(szett)
    {
        var ki = [];
        for (var i = 0; i < Wear.slots.length; i++)
        {
            var s = Wear.slots[i];
            var id = (s === 'foot' && ('food' in szett)) ? szett.food : szett[s];
            if (id) ki.push(id);
        }
        return ki;
    }

    // A jatek sajat szettlistaja, ha mar be van toltve (a Felszereles kezelo ezt frissiti).
    function jatekLista()
    {
        try
        {
            if (EquipManager.list && typeof EquipManager.list.sort === 'function') return EquipManager.list;
        }
        catch (e)
        {}
        return null;
    }

    // t23: a Tapasztalat es a Gyujtogeto gomb mentett szettje. Csak akkor nyer, ha a
    // pontszama legalabb a kiszamolt legjobb (rosszabbat soha nem valaszt); akkor egy
    // keressel (switch_equip) valtunk ra a darabonkenti oltozes helyett.
    function mentettMunkara(job, alap, celKulcs, legjobb, lista)
    {
        var jo = null;
        var naploSor = [];
        for (var i = 0; i < lista.length; i++)
        {
            var idk = mentettIdk(lista[i]);
            if (!idk.length) continue;
            var e;
            try
            {
                e = pontosErtek(idk, job.skills, job.id);
            }
            catch (h)
            {
                hiba(h, 'mentettMunkara ' + lista[i].name);
                continue;
            }
            if (job.mpKell && alap + e.lp < job.nehezseg) continue;
            var p = kerekit(pontszam(celKulcs, alap + e.lp, job.nehezseg, e[celKulcs]));
            naploSor.push(lista[i].name + ' ' + p);
            if (p < legjobb.pont) continue;
            if (!jo || p > jo.pont || (p === jo.pont && e.lp > jo.ertek.lp)) jo = {
                szett: lista[i],
                idk: idk,
                ertek: e,
                pont: p
            };
        }
        if (TESZT) naplo('mentett szettek a munkahoz (legjobb ' + legjobb.pont + '): ' + (naploSor.join(', ') || 'nincs') +
            ' | ' + (jo ? 'valasztott: ' + jo.szett.name + ' ' + jo.pont : 'egyik sem eleg jo'));
        return jo;
    }

    function gyorsInditas(ab, eltelt, celNev)
    {
        celNev = celNev || 'gyors';
        var cel = CELOK[celNev];
        var sz, legjobb, legjobbPont;
        try
        {
            sz = new Szamito(celOpciok(celNev));
            var eredmeny = sz.legjobb();
            legjobb = eredmeny.length ? (sz.hasznaltDarabok(eredmeny[0]) || []) : [];
            if (!legjobb.length) return gyorsDarabonkent(ab, eltelt, celNev);
            legjobbPont = sebessegPont(sz, legjobb);
        }
        catch (e)
        {
            hiba(e, 'gyorsInditas / szamitas');
            return gyorsDarabonkent(ab, eltelt, celNev);
        }

        function keres(frissit)
        {
            var betolt = function (kesz)
            {
                var meglevo = jatekLista();
                if (!frissit && meglevo) return kesz(meglevo, false);
                szettLista(function (lista)
                {
                    kesz(lista, true);
                });
            };
            allapot.dolgozik = true;
            gombAllapot();
            betolt(function (lista, friss)
            {
                allapot.dolgozik = false;
                gombAllapot();
                var jo = null;
                var naploSor = [];
                for (var i = 0; i < lista.length; i++)
                {
                    var idk = mentettIdk(lista[i]);
                    if (!idk.length) continue;
                    var p;
                    try
                    {
                        p = sebessegPont(sz, idk);
                    }
                    catch (e)
                    {
                        hiba(e, 'sebessegPont ' + lista[i].name);
                        continue;
                    }
                    naploSor.push(lista[i].name + ' ' + p);
                    if (p >= legjobbPont && (!jo || p > jo.pont)) jo = {
                        szett: lista[i],
                        pont: p,
                        idk: idk
                    };
                }
                if (TESZT) naplo(celNev + ': kiszamolt legjobb ' + legjobbPont + ' | mentett szettek: ' + (naploSor.join(', ') || 'nincs') +
                    ' | ' + (jo ? 'valasztott: ' + jo.szett.name : (celNev === 'gyors' ? 'nincs eleg gyors' : 'nincs eleg jo')) +
                    (friss ? ' (friss lista)' : ' (tarolt lista)'));
                if (jo) return mentettreValtas(ab, jo, celNev);
                // t35: a tarolt listat nem toltjuk ujra. A jatek mentesnel es torlesnel maga frissiti
                // (merve 2026-10-18), felulirasnal helyben (EquipManager.replaceEquip, a cipo a "food"
                // mezoben, lasd mentettIdk); a valtas utani ellenorzes is friss listat ker, ha elteres van.
                // (t34-ig minden sikertelen keresesnel ujratoltotte: 1 felesleges keres kattintasonkent.)
                allapot[cel.tipp] = !allapot[cel.tipp] ? 'most' : 'volt';
                gyorsDarabonkent(ab, eltelt, celNev);
            });
        }
        keres(false);
    }

    function munkaAblak(ab)
    {
        return !!(ab && ab.classList && ab.classList.contains('jobwindow'));
    }

    // Darabonkenti gyors oltozes. Munkaablakban a regi ut (a munka adataival es a TESZT
    // ellenorzessel), mas ablakban (erod, varos, kuldetesado) munka nelkul.
    function gyorsDarabonkent(ab, eltelt, celNev)
    {
        celNev = celNev || 'gyors';
        var cel = CELOK[celNev];
        if (celNev === 'gyors' && munkaAblak(ab)) return szamolasEsOltozes(ab, 'gyors', eltelt);
        var gy;
        try
        {
            gy = celIdk(celNev);
        }
        catch (e)
        {
            hiba(e, 'gyorsDarabonkent / szamitas');
            uzenet('A számítás hibára futott, részletek a konzolban.', true);
            return;
        }
        if (!gy.length)
        {
            uzenet(cel.nincs);
            return;
        }
        var celIdkLista = teljesOsszeallitas(gy);
        var sorrend = null;
        var kotesek = kotesekEpitese(rajtamIdk());
        if (kotesek.length)
        {
            var vegso = legkisebbTobblet(celIdkLista, kotesek);
            if (vegso.tobblet < 0)
            {
                uzenet('A sorban lévő munkához (' + vegso.munka.nev + ') ebben a ruhában nem lenne elég munkapontod (' +
                    (vegso.munka.nehezseg + vegso.tobblet) + ', kell ' + vegso.munka.nehezseg + ').', true);
                return;
            }
            var bs = biztonsagosSorrend(celIdkLista, kotesek);
            if (!bs.ok)
            {
                uzenet('Nem tudok úgy átöltözni, hogy közben megmaradjon a munkapont a sorban lévő munkához (' +
                    bs.akad.e.munka.nev + '). Mentett szettel egy lépésben átválthatsz.', true);
                return;
            }
            sorrend = bs.sorrend;
        }
        allapot.dolgozik = true;
        gombAllapot();
        oltoztet(celIdkLista, function (db, hibaSz)
        {
            allapot.dolgozik = false;
            gombAllapot();
            if (hibaSz)
            {
                uzenet('Nem sikerült minden darabot felvenni (' + db + ' sikerült): ' + hibaSz, true);
                return;
            }
            var utotag = celUtotag(celNev, celIdkLista);
            if (!db)
            {
                uzenet(cel.marRajta + utotag + '.');
                return;
            }
            uzenet(cel.kesz + utotag + '.' + (allapot[cel.tipp] === 'most' ?
                ' Ha elmented a Felszerelés kezelőben (bármilyen néven), legközelebb egy lépésben átöltözöl.' : ''));
        }, sorrend);
    }

    function mentettreValtas(ab, jo, celNev)
    {
        celNev = celNev || 'gyors';
        var cel = CELOK[celNev];
        var utotag = celUtotag(celNev, jo.idk);
        var rajtam = rajtamIdk().slice(0).sort().join(',');
        if (rajtam === jo.idk.slice(0).sort().join(','))
        {
            uzenet(cel.marRajta + ' (' + jo.szett.name + ')' + utotag + '.');
            return;
        }
        var kotesek = kotesekEpitese(rajtamIdk());
        if (kotesek.length)
        {
            var v = legkisebbTobblet(jo.idk, kotesek);
            if (v.tobblet < 0)
            {
                uzenet('A sorban lévő munkához (' + v.munka.nev + ') ' + cel.szettben + ' nem lenne elég munkapontod (' +
                    (v.munka.nehezseg + v.tobblet) + ', kell ' + v.munka.nehezseg + ').', true);
                return;
            }
        }
        var elottUt = ab.querySelector('.job_way_time');
        var elotte = elottUt ? elottUt.textContent : '-';
        allapot.dolgozik = true;
        gombAllapot();
        mentettSzettFelvetel(jo.szett.equip_manager_id, function ()
        {
            allapot.dolgozik = false;
            gombAllapot();
            // Ellenorzes: azt kaptuk-e, amit vartunk. Ha a mentett szett kozben megvaltozott
            // (a lista elavult volt), friss listaval a legjobbat vesszuk fel darabonkent.
            var kapott = rajtamIdk().slice(0).sort().join(',');
            if (kapott !== jo.idk.slice(0).sort().join(','))
            {
                if (TESZT) naplo(celNev + ': a valtas utan mas van rajtad, mint vartuk | vart: ' + jo.idk.join(',') + ' | kapott: ' + kapott);
                szettLista(function ()
                {
                    uzenet('A mentett szett (' + jo.szett.name + ') megváltozott, ezért most a legjobbat veszem fel.', true);
                    gyorsDarabonkent(ab, FRISSULES_VARAS, celNev);
                });
                return;
            }
            uzenet(cel.kesz + ' egy lépésben: ' + jo.szett.name + utotag + '.' + (munkaAblak(ab) ? ' Munka indítása után öltözz át a munkához.' : ''));
            if (TESZT) setTimeout(function ()
            {
                var ut = ab.querySelector('.job_way_time');
                naplo('ELLENORZES ' + celNev + ' szett: ' + jo.szett.name + ' | ut elotte ' + elotte + ', most ' + (ut ? ut.textContent : '-'));
            }, 3000);
        });
    }

    function szamolasEsOltozes(ab, mod, eltelt, opciok)
    {
        opciok = opciok || {};
        var mentettNelkul = allapot.mentettNelkul;
        allapot.mentettNelkul = false;
        var jobId = jobIdAblakbol(ab);
        var job = jobId !== null ? jobAdat(jobId) : null;
        if (!job)
        {
            uzenet('Nem találom a munka adatait.', true);
            return;
        }

        var most = rajtamIdk();
        var mostErtek = pontosErtek(most, job.skills, job.id);
        var ablakMp = ablakMunkapont(ab, job);
        if (!ablakMp)
        {
            uzenet('Nem tudom kiolvasni a munkapontodat a munkaablakból.', true);
            return;
        }
        var alap = ablakMp.ertek - mostErtek.lp;
        var elottSav = ab.querySelector('.job_durationbar_long .job_value_yieldfound.yield1');
        var elottXp = ab.querySelector('.job_durationbar_long .job_value_experience:not(.nextStage)');
        var elottUt = ab.querySelector('.job_way_time');

        if (TESZT) naplo('munka ' + job.id + ' ' + job.nev + ' | szint ' + job.szint + ' (karakter ' + Character.level + ', munkapont ' +
            (job.mpKell ? 'kell' : 'nem feltetel') + ') | nehezseg ' + job.nehezseg + ' | munkapont most ' +
            ablakMp.ertek + ' (' + ablakMp.forras + ') | ruha most ' + mostErtek.lp + ' | karakter sajat resze ' + alap +
            ' | utolso ruhacsere ota ' + (allapot.utolsoRuhacsere ? Math.round(eltelt / 1000) + ' mp' : 'nem volt'));

        var cel;
        try
        {
            if (mod === 'gyors')
            {
                var gy = gyorsIdk();
                if (!gy.length)
                {
                    uzenet('Nem találtam gyorsabb ruhát.');
                    return;
                }
                var gyTeljes = teljesOsszeallitas(gy);
                cel = {
                    idk: gyTeljes,
                    ertek: pontosErtek(gyTeljes, job.skills, job.id)
                };
            }
            else if (mod === 'munkapont' || mod === 'szerencse')
            {
                var szett = west.item.Calculator.getBestSet(job.skills, job.id);
                var idk = szett && szett.getItems ? szett.getItems() : [];
                if (!idk.length)
                {
                    uzenet('A játék nem talált jobb munkaruhát.');
                    return;
                }
                var teljes = teljesOsszeallitas(idk);
                cel = {
                    idk: teljes,
                    ertek: pontosErtek(teljes, job.skills, job.id)
                };
            }
            else
            {
                cel = celSzett(job, alap, mod === 'tapasztalat' ? 'exp' : 'drop');
                if (!cel)
                {
                    uzenet('Nincs olyan ruhád, amiben ezt a munkát el tudod végezni.', true);
                    return;
                }
            }
        }
        catch (e)
        {
            hiba(e, 'szamitas');
            uzenet('A számítás hibára futott, részletek a konzolban.', true);
            return;
        }

        // t23: ha cserelni kell, egy legalabb ilyen jo mentett szett egy keressel felveheto.
        // A szettlistat egyszer toltjuk be (1 show_equip), utana a jatek tarolt listajat nezzuk.
        var mentett = null;
        if ((mod === 'tapasztalat' || mod === 'gyujtogeto') && cel.csere > 0 && !mentettNelkul)
        {
            var lista = jatekLista();
            if (!lista && !opciok.listaUtan)
            {
                allapot.dolgozik = true;
                gombAllapot();
                szettLista(function ()
                {
                    allapot.dolgozik = false;
                    gombAllapot();
                    szamolasEsOltozes(ab, mod, eltelt,
                    {
                        listaUtan: true
                    });
                });
                return;
            }
            try
            {
                mentett = mentettMunkara(job, alap, mod === 'tapasztalat' ? 'exp' : 'drop', cel, lista || []);
            }
            catch (e)
            {
                hiba(e, 'mentettMunkara');
                mentett = null;
            }
            if (mentett) cel = {
                idk: mentett.idk,
                ertek: mentett.ertek,
                pont: mentett.pont,
                csere: 1,
                forras: 'mentett szett'
            };
        }

        var joslat = {
            mp: alap + cel.ertek.lp,
            drop: cel.ertek.drop,
            exp: cel.ertek.exp
        };
        joslat.fok = fokozatSzoveg(fokozat(joslat.mp, job.nehezseg));
        // A jatek ablakaban latott ertek varhato valtozasa (a mert szabaly szerint).
        joslat.termekArany = pontszam('drop', joslat.mp, job.nehezseg, joslat.drop) /
            pontszam('drop', ablakMp.ertek, job.nehezseg, mostErtek.drop);
        joslat.xpArany = pontszam('exp', joslat.mp, job.nehezseg, joslat.exp) /
            pontszam('exp', ablakMp.ertek, job.nehezseg, mostErtek.exp);
        if (TESZT) naplo('valasztott ruha', cel.idk.map(function (id)
        {
            var d = ItemManager.get(id);
            return d ? d.name : id;
        }));

        // Munkasor vedelme: a sorban levo munkak nehezsege egyik lepesnel se legyen alatta.
        var sorrend = null;
        var kotesek = kotesekEpitese(most);
        if (kotesek.length)
        {
            var vegso = legkisebbTobblet(cel.idk, kotesek);
            if (vegso.tobblet < 0)
            {
                uzenet('A sorban lévő munkához (' + vegso.munka.nev + ') ebben a ruhában nem lenne elég munkapontod (' +
                    (vegso.munka.nehezseg + vegso.tobblet) + ', kell ' + vegso.munka.nehezseg + ').', true);
                return;
            }
            if (mentett)
            {
                // Egy keressel valtunk, nincs koztes allapot: csak a vegso ruha szamit.
                if (TESZT) naplo('munkasor: mentett szett, csak a vegso allapot szamit, legkisebb tobblet ' + vegso.tobblet);
            }
            else
            {
                var bs = biztonsagosSorrend(cel.idk, kotesek);
                if (TESZT) naplo('munkasor: ' + kotesek.map(function (k)
                {
                    return k.id + ' ' + k.nev + ' (kell ' + k.nehezseg + ', sajat resz ' + k.alap + ')';
                }).join(', ') + ' | sorrend es legkisebb tobblet: ' + bs.lepesek.join(', ') + (bs.ok ? '' : ' | NINCS biztonsagos sorrend'));
                if (!bs.ok)
                {
                    uzenet('Nem tudok úgy átöltözni, hogy közben megmaradjon a munkapont a sorban lévő munkához (' +
                        bs.akad.e.munka.nev + '). Mentett szettel egy lépésben átválthatsz.', true);
                    return;
                }
                sorrend = bs.sorrend;
            }
        }

        allapot.dolgozik = true;
        gombAllapot();

        function vege(db, hibaSz)
        {
            allapot.dolgozik = false;
            gombAllapot();
            if (hibaSz)
            {
                uzenet('Nem sikerült minden darabot felvenni (' + db + ' sikerült): ' + hibaSz, true);
                ellenorzesNaplo(ab, job,
                {
                    drop: mostErtek.drop,
                    exp: mostErtek.exp,
                    sav: elottSav ? elottSav.textContent : '-',
                    xp: elottXp ? elottXp.textContent : '-',
                    ut: elottUt ? elottUt.textContent : '-'
                }, joslat);
                return;
            }
            var szovegek = {
                munkapont: ['Már a legtöbb munkapontot adó ruha van rajtad (' + joslat.mp + ' munkapont).',
                    'Felvettem a legtöbb munkapontot adó ruhát (' + joslat.mp + ' munkapont).'],
                szerencse: ['Már a legszerencsésebb ruha van rajtad (' + joslat.mp + ' munkapont).',
                    'Felvettem a legszerencsésebb ruhát (' + joslat.mp + ' munkapont).'],
                tapasztalat: ['Már a legjobb tapasztalat ruha van rajtad (+' + szazalek(joslat.exp) + ' tapasztalat, ' + joslat.fok + ').',
                    'Felvettem a tapasztalat ruhát (+' + szazalek(joslat.exp) + ' tapasztalat, ' + joslat.fok + ').'],
                gyors: ['Már a leggyorsabb ruha van rajtad.',
                    'Felvettem a leggyorsabb ruhát. Munka indítása után öltözz át a munkához.' +
                    (allapot.gyorsTipp === 'most' ? ' Ha elmented a Felszerelés kezelőben (bármilyen néven), legközelebb egy lépésben átöltözöl.' : '')],
                gyujtogeto: ['Már a legjobb gyűjtögető ruha van rajtad (+' + szazalek(joslat.drop) + ' termékesély, ' + joslat.fok + ').',
                    'Felvettem a gyűjtögető ruhát (+' + szazalek(joslat.drop) + ' termékesély, ' + joslat.fok + ').']
            };
            var sz = szovegek[mod] || szovegek.munkapont;
            if (!db)
            {
                uzenet(sz[0]);
                return;
            }
            var szoveg = sz[1];
            if (mentett) szoveg = szoveg.replace(/\)\.$/, ', egy lépésben: ' + mentett.szett.name + ').');
            else if ((mod === 'tapasztalat' || mod === 'gyujtogeto') && db > 1 && !allapot.munkaTipp)
            {
                allapot.munkaTipp = 'volt';
                szoveg += ' Ha elmented a Felszerelés kezelőben (bármilyen néven), legközelebb egy lépésben átöltözöl.';
            }
            uzenet(szoveg);
            ellenorzesNaplo(ab, job,
            {
                drop: mostErtek.drop,
                exp: mostErtek.exp,
                sav: elottSav ? elottSav.textContent : '-',
                xp: elottXp ? elottXp.textContent : '-',
                ut: elottUt ? elottUt.textContent : '-'
            }, joslat);
        }

        if (mentett)
        {
            if (rajtamIdk().slice(0).sort().join(',') === mentett.idk.slice(0).sort().join(',')) return vege(0, null);
            if (TESZT) naplo('valtas mentett szettre: ' + mentett.szett.name + ' (1 keres, switch_equip)');
            mentettSzettFelvetel(mentett.szett.equip_manager_id, function ()
            {
                // Ellenorzes: azt kaptuk-e, amit vartunk. Ha a mentett szett kozben megvaltozott,
                // friss listaval, mentett szett nelkul, darabonkent szamolunk ujra.
                var kapott = rajtamIdk().slice(0).sort().join(',');
                if (kapott !== mentett.idk.slice(0).sort().join(','))
                {
                    allapot.dolgozik = false;
                    gombAllapot();
                    if (TESZT) naplo(mod + ': a valtas utan mas van rajtad, mint vartuk | vart: ' + mentett.idk.join(',') + ' | kapott: ' + kapott);
                    szettLista(function ()
                    {
                        uzenet('A mentett szett (' + mentett.szett.name + ') megváltozott, ezért most darabonként öltözöm.', true);
                        allapot.mentettNelkul = true;
                        inditas(ab, mod);
                    });
                    return;
                }
                vege(1, null);
            });
            return;
        }
        oltoztet(cel.idk, vege, sorrend);
    }

    // A zart ablak Munkapont gombjanak ikonja: a jatek kis csakanya.
    var CSAKANY = 'https://westhu.innogamescdn.com/images/window/job/jobstar_small_gold.png';

    // Az ikonok eltolasa (eltolas: [x, y] pixel): a jatek ikonlapjan a rajz nem mindig
    // a 16x16-os kocka kozepen ul; a jatekban elo allitva (2026-09-29).
    // A villam a Tavolsag lathato csikjahoz (.job_way) igazodik, nem a kulso kerethez.

    // Merve (Marhak megjelolese, 7 ruha): a tapasztalat = alap x (1 + tapasztalat-bonusz),
    // a munkapont nem szamit bele; a szerencses talalat dollarerteke csak a munkaponttol
    // fugg, a ruha szerencse-bonuszatol nem. Ezert a Szerencse a legtobb munkapontot adja.
    var GOMBOK = [
    {
        mod: 'gyors',
        melle: '.job_way',
        ikon: '-96px -32px',
        buborek: '<b>Gyorsszett</b><br>Felveszi a leggyorsabb ruhát, hogy hamarabb odaérj.<br>Az út ideje a munka indításakor rögzül: indítás után öltözz át a munkához<br>(Tapasztalat, Szerencse vagy Gyűjtögető).'
    },
    {
        mod: 'tapasztalat',
        sor: '.job_value_experience:not(.nextStage)',
        ikon: '-128px -16px',
        eltolas: [-1, -1],
        buborek: '<b>Tapasztalat</b><br>Felveszi a legnagyobb tapasztalat-bónuszt adó ruhát,<br>amelyben ezt a munkát még el tudod végezni.'
    },
    {
        mod: 'szerencse',
        sor: '.job_value_luck',
        ikon: '-144px -32px',
        eltolas: [1, 1],
        buborek: '<b>Szerencse</b><br>Felveszi a legtöbb munkapontot adó ruhát.<br>Ez adja a legértékesebb szerencsés találatot.'
    },
    {
        mod: 'gyujtogeto',
        sor: '.job_value_yieldfound.yield1:not(.nextStage)',
        ikon: '-32px -48px',
        eltolas: [-1, 0],
        buborek: '<b>Gyűjtögető</b><br>Felveszi a legnagyobb termékesélyt adó ruhát,<br>amelyben ezt a munkát még el tudod végezni.'
    }];

    function gombAllapot()
    {
        $('.' + OSZTALY + '-gomb, .' + OSZTALY + '-cimkes, .' + OSZTALY + '-akcio').each(function ()
        {
            var tiltott = this.getAttribute('data-tiltva') === '1';
            this.style.opacity = tiltott ? '0.4' : (allapot.dolgozik ? '0.5' : '1');
            this.style.cursor = tiltott || allapot.dolgozik ? 'default' : 'pointer';
        });
    }

    function stilusBetoltes()
    {
        if (document.getElementById(OSZTALY + '-stilus')) return;
        var st = document.createElement('style');
        st.id = OSZTALY + '-stilus';
        st.textContent =
            '.' + OSZTALY + '-gomb{position:absolute;z-index:5;width:24px;height:24px;box-sizing:border-box;' +
            'display:flex;align-items:center;justify-content:center;background:#4a2c1a;border:1px solid #c9a26b;' +
            'border-radius:4px;cursor:pointer}' +
            '.' + OSZTALY + '-gomb[data-tiltva="1"]{border-style:dashed}' +
            '.' + OSZTALY + '-gomb:hover{border-color:#f3e2b8}' +
            '.' + OSZTALY + '-gomb span{display:block;width:16px;height:16px;background-image:url(' + IKONLAP + ');background-repeat:no-repeat}' +
            '.' + OSZTALY + '-zart{position:absolute;z-index:6;display:flex;flex-direction:column;align-items:center;gap:8px}' +
            '.' + OSZTALY + '-hiany{font-size:12px;color:#f3e2b8;background:rgba(30,18,10,.75);padding:3px 10px;border-radius:3px;white-space:nowrap}' +
            '.' + OSZTALY + '-sor{display:flex;gap:8px}' +
            '.' + OSZTALY + '-cimkes{display:flex;align-items:center;gap:6px;padding:7px 10px;background:#4a2c1a;border:1px solid #c9a26b;' +
            'border-radius:4px;color:#f3e2b8;font-family:Georgia,serif;font-size:13px;cursor:pointer;white-space:nowrap}' +
            '.' + OSZTALY + '-cimkes[data-tiltva="1"]{border-style:dashed}' +
            '.' + OSZTALY + '-cimkes:hover{border-color:#f3e2b8}' +
            '.' + OSZTALY + '-cimkes span{display:block;width:16px;height:16px;background-image:url(' + IKONLAP + ');background-repeat:no-repeat}' +
            '.' + OSZTALY + '-akcioikon{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;z-index:2;' +
            'background-image:url(' + IKONLAP + ');background-repeat:no-repeat;background-position:-96px -32px}' +
            '.' + OSZTALY + '-gomb span.' + OSZTALY + '-svg{background-size:16px 16px;background-position:center}' +
            '.' + OSZTALY + '-erodpanel{position:absolute;z-index:20;width:128px;box-sizing:border-box;padding:6px 8px 8px;' +
            'background:#e8d9b5;border:2px solid #5a371e;border-radius:5px;box-shadow:0 3px 8px rgba(0,0,0,.45);font-size:12px;color:#32200f}' +
            '.' + OSZTALY + '-erodcim{font-weight:bold;margin-bottom:5px}' +
            '.' + OSZTALY + '-oldalak{display:flex;gap:3px;margin-bottom:6px}' +
            '.' + OSZTALY + '-oldalak span{flex:1;text-align:center;padding:2px 0;border:1px solid #c9a26b;border-radius:4px;background:#d2be96;cursor:pointer}' +
            '.' + OSZTALY + '-oldalak span.' + OSZTALY + '-aktiv{background:#4a2c1a;color:#f3e2b8}' +
            '.' + OSZTALY + '-erodsor{display:flex;align-items:center;gap:8px;padding:2px 0;cursor:pointer}' +
            '.' + OSZTALY + '-erodsor:hover{color:#7a3b10}' +
            '.' + OSZTALY + '-gomb.' + OSZTALY + '-kicsi{position:static;width:20px;height:20px;flex:none}' +
            '.' + OSZTALY + '-kepgomb{cursor:pointer}' +
            '.' + OSZTALY + '-kepgomb img{display:block;width:100%;height:100%}' +
            '.' + OSZTALY + '-kepgomb:hover img{filter:brightness(1.2)}';
        document.head.appendChild(st);
    }

    function gombokFelrakasa(ab, pane)
    {
        GOMBOK.forEach(function (g)
        {
            var el = document.createElement('div');
            el.className = OSZTALY + '-gomb';
            el.setAttribute('data-mod', g.mod);
            if (g.tiltva) el.setAttribute('data-tiltva', '1');
            el.style.display = 'none';
            if (g.kep)
            {
                var kep = document.createElement('img');
                kep.src = g.kep;
                kep.alt = '';
                kep.style.cssText = 'width:16px;height:16px;object-fit:contain';
                el.appendChild(kep);
            }
            else
            {
                var ik = document.createElement('span');
                ik.style.backgroundPosition = g.ikon;
                if (g.eltolas) ik.style.transform = 'translate(' + g.eltolas[0] + 'px,' + g.eltolas[1] + 'px)';
                el.appendChild(ik);
            }
            pane.appendChild(el);
            try
            {
                $(el).addMousePopup(g.buborek);
            }
            catch (e)
            {
                hiba(e, 'buborek');
            }
            el.addEventListener('mousedown', function (e)
            {
                e.stopPropagation();
            });
            el.addEventListener('click', function (e)
            {
                e.stopPropagation();
                e.preventDefault();
                if (g.tiltva || allapot.dolgozik) return;
                inditas(ab, g.mod);
            });
        });
        gombAllapot();
    }

    // A gombokat minden koron a sorokhoz igazitjuk, mert a jatek ujrarajzolja az oszlopokat.
    function igazitas(ab, pane)
    {
        var p = pane.getBoundingClientRect();
        if (!p.width) return;
        var sav = ab.querySelector('.job_durationbar_long') || [].slice.call(ab.querySelectorAll('.job_durationbar')).pop();
        GOMBOK.forEach(function (g)
        {
            var el = pane.querySelector('.' + OSZTALY + '-gomb[data-mod="' + g.mod + '"]');
            if (!el) return;
            if (g.melle)
            {
                var m = ab.querySelector(g.melle);
                var mr = m ? m.getBoundingClientRect() : null;
                if (!mr || !mr.width || ab.querySelector('.job_rightSide.job_overlay'))
                {
                    el.style.display = 'none';
                    return;
                }
                el.style.left = Math.round(Math.min(mr.right - p.left + 6, p.width - 26)) + 'px';
                el.style.top = Math.round(mr.top - p.top + mr.height / 2 - 12) + 'px';
                el.style.display = 'flex';
                return;
            }
            var sor = sav ? sav.querySelector(g.sor) : null;
            if (!sor)
            {
                el.style.display = 'none';
                return;
            }
            var r = sor.getBoundingClientRect();
            var s = sav.getBoundingClientRect();
            var jobbSzel = Math.max(r.right, s.right) - p.left;
            el.style.left = Math.round(Math.min(jobbSzel + 6, p.width - 26)) + 'px';
            el.style.top = Math.round(r.top - p.top + r.height / 2 - 12) + 'px';
            el.style.display = 'flex';
        });
    }

    /* ================================================================== */
    /* Zart munkaablak                                                     */
    /*                                                                     */
    /* Merve: a munkapontzarat a .job_rightSide.job_overlay jelzi, a       */
    /* csillagsav ilyenkor is mutatja a friss munkapontot, a Beans         */
    /* jobpoints erteke viszont ures.                                      */
    /* ================================================================== */

    var ZART_GOMBOK = [
    {
        mod: 'munkapont',
        felirat: 'Munkapont',
        kep: CSAKANY,
        buborek: '<b>Munkapont</b><br>Felveszi a legtöbb munkapontot adó ruhát, ami kinyitja a munkát.'
    },
    {
        mod: 'tapasztalat',
        felirat: 'Tapasztalat',
        ikon: '-128px -16px',
        eltolas: [-1, -1],
        buborek: '<b>Tapasztalat</b><br>Felveszi azt a ruhát, ami épp kinyitja a munkát,<br>és a lehető legtöbb tapasztalatot adja.'
    },
    {
        mod: 'gyujtogeto',
        felirat: 'Gyűjtögető',
        ikon: '-32px -48px',
        eltolas: [-1, 0],
        buborek: '<b>Gyűjtögető</b><br>Felveszi azt a ruhát, ami épp kinyitja a munkát,<br>és a lehető legtöbb termékesélyt adja.'
    }];

    // A panel tartalma. Csak akkor epul ujra, ha a munka vagy a ruha valtozott.
    function zartTartalom(ab, panel, jobId)
    {
        var job = jobAdat(jobId);
        if (!job) return;
        var eltelt = Date.now() - allapot.utolsoRuhacsere;
        if (eltelt < FRISSULES_VARAS && !friss(jobId)) return;
        var kulcs = jobId + '|' + allapot.utolsoRuhacsere;
        if (panel.getAttribute('data-kulcs') === kulcs) return;
        panel.setAttribute('data-kulcs', kulcs);

        var mp = ablakMunkapont(ab, job);
        if (!mp) return;
        var hiany = job.nehezseg - mp.ertek;
        var lehetseges = null;
        try
        {
            var alap = mp.ertek - pontosErtek(rajtamIdk(), job.skills, job.id).lp;
            var nativ = west.item.Calculator.getBestSet(job.skills, job.id);
            var idk = teljesOsszeallitas(nativ && nativ.getItems ? nativ.getItems() : []);
            lehetseges = alap + pontosErtek(idk, job.skills, job.id).lp;
        }
        catch (e)
        {
            hiba(e, 'zart panel / legjobb munkaruha');
        }
        var elerhetetlen = lehetseges !== null && lehetseges < job.nehezseg;

        while (panel.firstChild) panel.removeChild(panel.firstChild);
        var sor1 = document.createElement('div');
        sor1.className = OSZTALY + '-hiany';
        sor1.textContent = hiany > 0 ?
            hiany + ' munkapont hiányzik (' + job.nehezseg + ' kell, most ' + mp.ertek + ')' :
            'A munkapontod elég (' + job.nehezseg + ' kell, most ' + mp.ertek + ')';
        panel.appendChild(sor1);

        var sor2 = document.createElement('div');
        sor2.className = OSZTALY + '-sor';
        ZART_GOMBOK.forEach(function (g)
        {
            var el = document.createElement('div');
            el.className = OSZTALY + '-cimkes';
            if (elerhetetlen) el.setAttribute('data-tiltva', '1');
            if (g.kep)
            {
                var kp = document.createElement('img');
                kp.src = g.kep;
                kp.alt = '';
                kp.style.cssText = 'width:16px;height:16px;object-fit:contain';
                el.appendChild(kp);
            }
            else
            {
                var ik = document.createElement('span');
                ik.style.backgroundPosition = g.ikon;
                if (g.eltolas) ik.style.transform = 'translate(' + g.eltolas[0] + 'px,' + g.eltolas[1] + 'px)';
                el.appendChild(ik);
            }
            el.appendChild(document.createTextNode(g.felirat));
            sor2.appendChild(el);
            try
            {
                $(el).addMousePopup(elerhetetlen ?
                    '<b>' + g.felirat + '</b><br>A legjobb munkaruhádban is csak ' + lehetseges + ' munkapontod lenne, ' + job.nehezseg + ' kell.' :
                    g.buborek);
            }
            catch (e)
            {
                hiba(e, 'zart buborek');
            }
            el.addEventListener('mousedown', function (e)
            {
                e.stopPropagation();
            });
            el.addEventListener('click', function (e)
            {
                e.stopPropagation();
                e.preventDefault();
                if (elerhetetlen || allapot.dolgozik) return;
                inditas(ab, g.mod);
            });
        });
        panel.appendChild(sor2);
        gombAllapot();
        if (TESZT) naplo('zart munka ' + jobId + ' ' + job.nev + ' | nehezseg ' + job.nehezseg + ' | munkapont most ' + mp.ertek +
            ' (' + mp.forras + ') | legjobb munkaruhaban ' + lehetseges);
    }

    function zartPanel(ab, pane)
    {
        var zar = ab.querySelector('.job_rightSide.job_overlay');
        var panel = pane.querySelector('.' + OSZTALY + '-zart');
        if (!zar)
        {
            if (panel) panel.style.display = 'none';
            return;
        }
        var jobId = jobIdAblakbol(ab);
        if (jobId === null) return;
        if (!panel)
        {
            panel = document.createElement('div');
            panel.className = OSZTALY + '-zart';
            pane.appendChild(panel);
        }
        zartTartalom(ab, panel, jobId);
        if (!panel.firstChild) return;

        panel.style.display = 'flex';
        var p = pane.getBoundingClientRect();
        var z = zar.getBoundingClientRect();
        var szoveg = zar.querySelector('.job_overlay_text');
        var t = szoveg ? szoveg.getBoundingClientRect() : z;
        panel.style.left = Math.round(z.left - p.left + (z.width - panel.offsetWidth) / 2) + 'px';
        panel.style.top = Math.round((szoveg ? t.top : z.bottom - 60) - p.top - panel.offsetHeight - 10) + 'px';
    }

    /* ================================================================== */
    /* Villam az uti celok ablakainak fejleceben                           */
    /*                                                                     */
    /* Merve (2026-09-30): a kerek gombok (.tw2gui_window_buttons) az      */
    /* ablak tetejen 5-25 px magasan, jobb szeluk mindig ugyanott (724);   */
    /* a szalag a huzhato .tw2gui_inner_window_title, a tartalom 70 px-nel */
    /* kezdodik. A villam az ablakba kerul, nem a szalag elembe, igy a     */
    /* kattintas nem indit huzast. Az utazo vasar osztalyat meg nem        */
    /* mertuk (nem volt elerheto): a TESZT kiirja az uj ablakok osztalyat, */
    /* ha a konzolban bekapcsoljak: smczMunkaruhaAblakNaplo(true).         */
    /* Merve (2026-10-03): a varosi boltok osztalya tailor / gunsmith /    */
    /* general (mind trader is, de a trader-t nem vesszuk, mert mas        */
    /* kereskedoablak is viselheti).                                       */
    /* t25 (MrA): az Eszkozok ablak (wear) is ide kerult; a kalandoszto    */
    /* (window-quest_employer) villamja a Seta gomb melle koltozott.       */
    /* ================================================================== */

    var UTICEL_ABLAKOK = ['townoverview', 'fort', 'tailor', 'gunsmith', 'general', 'wear'];
    var FEJLEC_BUBOREK = '<b>Gyorsszett</b><br>Felveszi a leggyorsabb ruhát, hogy hamarabb odaérj.';
    var latottAblakok = typeof WeakSet === 'function' ? new WeakSet() : null;

    function uticelAblak(ab)
    {
        for (var i = 0; i < UTICEL_ABLAKOK.length; i++)
        {
            if (ab.classList.contains(UTICEL_ABLAKOK[i])) return true;
        }
        return false;
    }

    function fejlecVillam(ab)
    {
        var el = ab.querySelector(':scope > .' + OSZTALY + '-fejlec[data-mod="gyors"]');
        if (!el)
        {
            el = document.createElement('div');
            el.className = OSZTALY + '-gomb ' + OSZTALY + '-fejlec';
            el.setAttribute('data-mod', 'gyors');
            el.style.zIndex = '10';
            var ik = document.createElement('span');
            ik.style.backgroundPosition = '-96px -32px';
            el.appendChild(ik);
            ab.appendChild(el);
            try
            {
                $(el).addMousePopup(FEJLEC_BUBOREK);
            }
            catch (e)
            {
                hiba(e, 'fejlec buborek');
            }
            el.addEventListener('mousedown', function (e)
            {
                e.stopPropagation();
            });
            el.addEventListener('click', function (e)
            {
                e.stopPropagation();
                e.preventDefault();
                if (allapot.dolgozik) return;
                inditas(ab, 'gyors');
            });
            gombAllapot();
        }
        var g = ab.querySelector(':scope > .tw2gui_window_buttons');
        var gr = g ? g.getBoundingClientRect() : null;
        if (!gr || !gr.width)
        {
            el.style.display = 'none';
            return;
        }
        var a = ab.getBoundingClientRect();
        el.style.left = Math.round(gr.right - a.left - 24) + 'px';
        el.style.top = Math.round(gr.bottom - a.top + 9) + 'px';
        el.style.display = 'flex';
    }

    /* ================================================================== */
    /* Erodharc gombok az Eszkozok ablak fejleceben (t34, MrA: A valtozat)  */
    /*                                                                     */
    /* A cim bal oldalan, a villam tukorkepeben: Erodharc (lenyilo panel:  */
    /* Tamado / Vedo kapcsolo, Tamadas, Vedekezes, Sebzes, Ellenallas),     */
    /* mellette jobbra Eletero. A kepletek a Szamito-ban (eredetileg mas    */
    /* script kepletei, MrA elfogadta, kesobbi erodharcban merjuk).         */
    /* Az ikonok sajat rajzok (SVG), a villam keretevel.                    */
    /* ================================================================== */

    function svgIkon(ut)
    {
        return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
            ut + '</svg>') + '")';
    }
    var ERODIKON = {
        bastya: svgIkon('<path fill="#f0c86e" d="M3 15V6h1V3h2v2h1V3h2v2h1V3h2v3h1v9z"/>'),
        eletero: svgIkon('<path fill="#f0c86e" d="M8 14.5 2.3 8.6a3.3 3.3 0 0 1 5.7-4 3.3 3.3 0 0 1 5.7 4z"/>'),
        tamadas: svgIkon('<g stroke="#f0c86e" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 2.5 13 13M13.5 2.5 3 13M2.5 10.5l3 3M10.5 13.5l3-3"/></g>'),
        vedekezes: svgIkon('<path fill="#f0c86e" d="M8 1 14 3 13.2 9.5 8 15 2.8 9.5 2 3z"/>'),
        sebzes: svgIkon('<path fill="#f0c86e" d="M8 1C8 1 3 7.2 3 10.2a5 5 0 0 0 10 0C13 7.2 8 1 8 1z"/>'),
        ellenallas: svgIkon('<path fill="#f0c86e" d="M3 3 6 2l2 3 2-3 3 1-.5 11h-9z"/>')
    };
    // t42 (MrA, 2026-12-05): az Erodharc lenyilo egyelore ki van kapcsolva (a negy keplet nem szamol
    // jol); az Eletero a helyere kerul. A pontos meres utan true-val visszakapcsolhato.
    var ERODHARC_GOMB = false;
    var ERODHARC_BUBOREK = '<b>Erődharc</b><br>Támadó, védekező, sebző vagy ellenálló ruha,<br>a választott oldal (támadó / védő) szerint.';
    var ELETERO_BUBOREK = '<b>Életerő</b><br>Felveszi a legtöbb életerőt adó ruhát.';
    var ERODSOROK = [
        ['tamadas', 'Támadás'],
        ['vedekezes', 'Védekezés'],
        ['sebzes', 'Sebzés'],
        ['ellenallas', 'Ellenállás']
    ];

    function fejlecGomb(ab, mod, ikon, buborek, katt)
    {
        var el = ab.querySelector(':scope > .' + OSZTALY + '-fejlec[data-mod="' + mod + '"]');
        if (el) return el;
        el = document.createElement('div');
        el.className = OSZTALY + '-gomb ' + OSZTALY + '-fejlec';
        el.setAttribute('data-mod', mod);
        el.style.zIndex = '10';
        var ik = document.createElement('span');
        ik.className = OSZTALY + '-svg';
        ik.style.backgroundImage = ikon;
        el.appendChild(ik);
        ab.appendChild(el);
        try
        {
            $(el).addMousePopup(buborek);
        }
        catch (e)
        {
            hiba(e, 'fejlec buborek ' + mod);
        }
        el.addEventListener('mousedown', function (e)
        {
            e.stopPropagation();
        });
        el.addEventListener('click', function (e)
        {
            e.stopPropagation();
            e.preventDefault();
            katt();
        });
        gombAllapot();
        return el;
    }

    function erodPanel(ab)
    {
        var p = ab.querySelector(':scope > .' + OSZTALY + '-erodpanel');
        if (p) return p;
        p = document.createElement('div');
        p.className = OSZTALY + '-erodpanel';
        p.style.display = 'none';
        var h = '<div class="' + OSZTALY + '-erodcim">Erődharc</div><div class="' + OSZTALY + '-oldalak">' +
            '<span data-oldal="attack">Támadó</span><span data-oldal="defense">Védő</span></div>';
        for (var i = 0; i < ERODSOROK.length; i++)
        {
            h += '<div class="' + OSZTALY + '-erodsor" data-mod="' + ERODSOROK[i][0] + '"><span class="' + OSZTALY + '-gomb ' +
                OSZTALY + '-kicsi"><span class="' + OSZTALY + '-svg" style=\'background-image:' + ERODIKON[ERODSOROK[i][0]] +
                '\'></span></span>' + ERODSOROK[i][1] + '</div>';
        }
        p.innerHTML = h;
        ab.appendChild(p);
        p.addEventListener('mousedown', function (e)
        {
            e.stopPropagation();
        });
        p.addEventListener('click', function (e)
        {
            e.stopPropagation();
            e.preventDefault();
            var t = e.target.closest ? e.target.closest('[data-oldal], .' + OSZTALY + '-erodsor') : null;
            if (!t) return;
            if (t.hasAttribute('data-oldal'))
            {
                erodOldalBeallit(t.getAttribute('data-oldal'));
                oldalJeloles(p);
                return;
            }
            if (allapot.dolgozik) return;
            p.style.display = 'none';
            inditas(ab, t.getAttribute('data-mod'));
        });
        oldalJeloles(p);
        return p;
    }

    function oldalJeloles(p)
    {
        var o = erodOldal();
        var sp = p.querySelectorAll('[data-oldal]');
        for (var i = 0; i < sp.length; i++) sp[i].className = sp[i].getAttribute('data-oldal') === o ? OSZTALY + '-aktiv' : '';
    }

    // A panel bezarasa, ha mashova kattintanak (egyszer feliratkozunk).
    var erodPanelZaro = false;

    function eszkozokGombok(ab)
    {
        if (!ERODHARC_GOMB) return eletGombEgyedul(ab);
        var panel = erodPanel(ab);
        var erod = fejlecGomb(ab, 'erodharc', ERODIKON.bastya, ERODHARC_BUBOREK, function ()
        {
            if (panel.style.display === 'none')
            {
                oldalJeloles(panel);
                panel.style.display = 'block';
            }
            else panel.style.display = 'none';
        });
        var elet = fejlecGomb(ab, 'eletero', ERODIKON.eletero, ELETERO_BUBOREK, function ()
        {
            if (allapot.dolgozik) return;
            panel.style.display = 'none';
            inditas(ab, 'eletero');
        });
        if (!erodPanelZaro)
        {
            erodPanelZaro = true;
            document.addEventListener('mousedown', function (e)
            {
                var t = e.target;
                if (t && t.closest && t.closest('.' + OSZTALY + '-erodpanel, .' + OSZTALY + '-fejlec[data-mod="erodharc"]')) return;
                var ps = document.querySelectorAll('.' + OSZTALY + '-erodpanel');
                for (var i = 0; i < ps.length; i++) ps[i].style.display = 'none';
            }, true);
        }
        var g = ab.querySelector(':scope > .tw2gui_window_buttons');
        var gr = g ? g.getBoundingClientRect() : null;
        if (!gr || !gr.width)
        {
            erod.style.display = 'none';
            elet.style.display = 'none';
            panel.style.display = 'none';
            return;
        }
        var a = ab.getBoundingClientRect();
        // A villam bal szele gr.right - a.left - 24, a jobb szeltol (a.width) ennyire van:
        var tav = Math.round(a.width - (gr.right - a.left));
        var fent = Math.round(gr.bottom - a.top + 9);
        erod.style.left = tav + 'px';
        erod.style.top = fent + 'px';
        erod.style.display = 'flex';
        elet.style.left = (tav + 27) + 'px';
        elet.style.top = fent + 'px';
        elet.style.display = 'flex';
        panel.style.left = tav + 'px';
        panel.style.top = (fent + 27) + 'px';
    }

    // t42: csak az Eletero gomb, az Erodharc gomb helyen (a villam tukorkepeben).
    function eletGombEgyedul(ab)
    {
        var elet = fejlecGomb(ab, 'eletero', ERODIKON.eletero, ELETERO_BUBOREK, function ()
        {
            if (allapot.dolgozik) return;
            inditas(ab, 'eletero');
        });
        var g = ab.querySelector(':scope > .tw2gui_window_buttons');
        var gr = g ? g.getBoundingClientRect() : null;
        if (!gr || !gr.width)
        {
            elet.style.display = 'none';
            return;
        }
        var a = ab.getBoundingClientRect();
        elet.style.left = Math.round(a.width - (gr.right - a.left)) + 'px';
        elet.style.top = Math.round(gr.bottom - a.top + 9) + 'px';
        elet.style.display = 'flex';
    }

    // TESZT: minden ujonnan megnyitott ablakrol egy sor, hogy uj uti celokat (pl. az utazo
    // vasart) konnyen hozzaadhassunk.
    function ablakNaplo()
    {
        if (!TESZT || !allapot.ablakNaplo || !latottAblakok) return;
        var ablakok = document.querySelectorAll('.tw2gui_window');
        for (var i = 0; i < ablakok.length; i++)
        {
            var ab = ablakok[i];
            if (latottAblakok.has(ab)) continue;
            latottAblakok.add(ab);
            var cim = ab.querySelector('.tw2gui_inner_window_title');
            naplo('uj ablak | cim: ' + (cim ? cim.textContent.replace(/\s+/g, ' ').trim().slice(0, 50) : '?') + ' | osztaly: ' + ab.className);
        }
    }

    /* ================================================================== */
    /* zZ gomb a hotel ablakaban                                           */
    /*                                                                     */
    /* Merve (2026-10-03): az ablak osztalya hotel-<szam> (pl. hotel-2568),*/
    /* az Alvas gomb a jatek haromreszes gombja (div.tw2gui_button,        */
    /* bal es jobb vegzaro, kozepso hatter, textart_title) a .buttonsleep  */
    /* dobozban, 100 x 36. A zZ ugyanebbol a gombbol epul, ugyanolyan      */
    /* magasan, az Alvas bal oldalara (MrA, t25; t20-t24 a szobalista      */
    /* keretenek jobb also sarkaban, t19 az Alvas jobb oldalan volt).      */
    /* Csak atoltoztet, aludni nem kuld; alvas kozben is mukodik (MrA).    */
    /* Kaszarnya (t30, MrA): az erod kaszarnyajanak ablaka barracks-<szam> */
    /* (pl. barracks-14), az Alvas gomb ugyanaz a jatekgomb, 140 x 36, a   */
    /* .fbb_formbox dobozban (merve 2026-12-03). Merve az is, hogy a ruha  */
    /* regenje itt is (1 + regen)-szeresere emeli az energia es az         */
    /* eletero toltodeset (0% ruha: 0,125 / 0,133, 246%: 0,432 / 0,461),   */
    /* ezert ugyanaz a kereses jo ide is.                                  */
    /* ================================================================== */

    var ALVAS_BUBOREK = '<b>Alvó ruha</b><br>Felveszi a legjobb regenerációs ruhát. Alvás közben is működik.';

    function hotelAblak(ab)
    {
        for (var i = 0; i < ab.classList.length; i++)
        {
            if (/^hotel-\d+$/.test(ab.classList[i])) return true;
        }
        return false;
    }

    function kaszarnyaAblak(ab)
    {
        for (var i = 0; i < ab.classList.length; i++)
        {
            if (/^barracks-\d+$/.test(ab.classList[i])) return true;
        }
        return false;
    }

    /* ================================================================== */
    /* Gomb a jatek akciogombja (Seta, Alvas) bal oldalan (t25, MrA)       */
    /*                                                                     */
    /* Merve (2026-10-09): a Seta es az Alvas 100 x 36-os tw2gui_button.   */
    /* Hotel: .buttonsleep; kalandoszto: .fingerboard (az ablak            */
    /* window-quest_employer); utmutato tabla: parbeszedablak              */
    /* (tw2gui_dialog), a gombsor .tw2gui_dialog_actions, az elso gomb a   */
    /* Seta (mas script utana tehet sajat gombot, majd a Megse jon).    */
    /* A gomb negyzet, az akciogomb magassagaval, AKCIO_RES px-re balra,   */
    /* a helyet minden korben az akciogomb tenyleges helyebol szamoljuk.   */
    /* Merve (2026-10-09, t25): a tw2gui_button stilusa margin-top: -2px;  */
    /* a mi gombunk helyet a jatek gombjanak mar eltolt helyebol szamoljuk,*/
    /* ezert a sajat margonkat nullazzuk (t25-ben 2 px-szel feljebb volt). */
    /* A res t25-ben 6 px volt, MrA szerint tul nagy.                      */
    /* ================================================================== */

    // A gomb es az akciogomb kozti res, pixelben (TESZT-ben a konzolbol allithato).
    var AKCIO_RES = 2;

    // jobbra (t32): a gomb a megadott elem JOBB oldalara kerul, { res, meret, kep }:
    // res px res utan, meret x meret, az elem kozepevel egy magasban, a gomb a kep
    // (t33: az epitesi ablakban a jatek kerek epitesi ikonja a Munkaido legordulo mellett).
    function akcioGomb(tarto, akcio, mod, buborek, jobbra)
    {
        var el = tarto.querySelector('.' + OSZTALY + '-akcio[data-mod="' + mod + '"]');
        var ar = akcio ? akcio.getBoundingClientRect() : null;
        if (!ar || !ar.width)
        {
            if (el) el.style.display = 'none';
            return;
        }
        // Az abszolut hely viszonyitasi doboza: a tarto ablak vagy parbeszedablak, ha
        // pozicionalt, kulonben az akciogomb sajat viszonyitasi doboza.
        var szulo = tarto;
        try
        {
            if (getComputedStyle(tarto).position === 'static' && akcio.offsetParent) szulo = akcio.offsetParent;
        }
        catch (e)
        {}
        if (!el)
        {
            el = document.createElement('div');
            el.setAttribute('data-mod', mod);
            if (jobbra && jobbra.kep)
            {
                el.className = OSZTALY + '-akcio ' + OSZTALY + '-kepgomb';
                el.innerHTML = '<img src="' + jobbra.kep + '" alt="">';
            }
            else
            {
                el.className = 'tw2gui_button ' + OSZTALY + '-akcio' + (mod === 'alvas' ? ' ' + OSZTALY + '-alvas' : '');
                el.innerHTML = '<div class="tw2gui_button_right_cap"></div><div class="tw2gui_button_left_cap"></div>' +
                    '<div class="tw2gui_button_middle_bg"></div>' +
                    (mod === 'alvas' ? '<div class="textart_title">zZ</div>' : '<span class="' + OSZTALY + '-akcioikon"></span>');
            }
            el.style.position = 'absolute';
            el.style.zIndex = '10';
            el.style.margin = '0';
            szulo.appendChild(el);
            try
            {
                $(el).addMousePopup(buborek);
            }
            catch (e)
            {
                hiba(e, 'akciogomb buborek');
            }
            el.addEventListener('mousedown', function (e)
            {
                e.stopPropagation();
            });
            el.addEventListener('click', function (e)
            {
                e.stopPropagation();
                e.preventDefault();
                if (allapot.dolgozik) return;
                inditas(tarto, mod);
            });
            gombAllapot();
        }
        var sr = el.parentNode.getBoundingClientRect();
        var bx = el.parentNode.clientLeft || 0, by = el.parentNode.clientTop || 0;
        var meret = jobbra && jobbra.meret ? jobbra.meret : Math.round(ar.height);
        el.style.width = meret + 'px';
        el.style.minWidth = meret + 'px';
        el.style.height = meret + 'px';
        el.style.left = Math.round((jobbra ? ar.right + jobbra.res : ar.left - AKCIO_RES - meret) - sr.left - bx) + 'px';
        el.style.top = Math.round((jobbra ? ar.top + (ar.height - meret) / 2 : ar.top) - sr.top - by) + 'px';
        el.style.display = '';
    }

    function alvasGomb(ab)
    {
        akcioGomb(ab, ab.querySelector('.buttonsleep .tw2gui_button:not(.' + OSZTALY + '-akcio)'), 'alvas', ALVAS_BUBOREK);
    }

    function kaszarnyaGomb(ab)
    {
        akcioGomb(ab, ab.querySelector('.fbb_formbox .tw2gui_button:not(.' + OSZTALY + '-akcio)'), 'alvas', ALVAS_BUBOREK);
    }

    /* ================================================================== */
    /* Kalapacs gomb az epitesi ablakban (t32)                             */
    /*                                                                     */
    /* Merve (2026-12-04): a varos (es az erod) epitesi ablaka buildwindow */
    /* osztalyu (pl. build-<varos>-<x>-general). Az epites a jatekban sima */
    /* munka: new west.job.Build(), id 1000, skills build 3, leadership 1, */
    /* repair 1 (argumentum nelkul, minden epuletnel ugyanaz). A jatek      */
    /* calcJobPoints-a: kepessegpont, munkasnal lefele kerekitve x 1,05     */
    /* (premiummal x 1,10), plusz WearSet.getWorkPointAddition(1000).      */
    /* Ellenorizve: 2244 kepesseg + 639 bonusz = 2883 (katona). Az ablak    */
    /* "+N hozzaadott pont" sora = munkapont - (nehezseg + 1).             */
    /* A munkas szorzoja csak a kepessegreszre hat, ezert a kereso a       */
    /* darabok kepessegreszet kulon is viszi (cel: 'kep'); a front a       */
    /* (munkapont, kepesseg) parokon a pontos legjobbat is tartalmazza.    */
    /* A gomb a Munkaido legordulo jobb oldalan, vele egy magasban (MrA,   */
    /* B valtozat), t33: a jatek kerek epitesi ikonja, 36 px (A kinezet). A BuildWindow-hoz nem nyulunk: mas script a            */
    /* forrasszovegebol forditja ujra az init-jet.                         */
    /* ================================================================== */

    var EPITES_BUBOREK = '<b>Építő ruha</b><br>Felveszi a legtöbb munkapontot adó ruhát az építéshez.<br>Az építést nem indítja el.';
    // t33 (MrA): akkora, mint a tobbi akciogombunk (36 px), a legordulo kozepevel egy
    // magasban, AKCIO_RES px-re tole; a kep az ablak sajat kerek epitesi ikonja.
    var EPITES_MERET = 36;

    function epitesAblak(ab)
    {
        return ab.classList.contains('buildwindow');
    }

    function epitesGomb(ab)
    {
        // Ikon nelkul (meg nem toltott ablak) nincs gomb: akcio nelkul az akcioGomb elrejti.
        var ikon = ab.querySelector('img.build_icon');
        akcioGomb(ab, ikon && ikon.src ? ab.querySelector('.build_duration .tw2gui_combobox') : null, 'epites', EPITES_BUBOREK,
        {
            res: AKCIO_RES,
            meret: EPITES_MERET,
            kep: ikon ? ikon.src : ''
        });
    }

    function epitesSzorzo()
    {
        return Character.charClass === 'worker' ? (Premium.hasBonus('character') ? 1.1 : 1.05) : 1;
    }

    // A jatek kepletevel: (sajat kepesseg + ruha kepesseg) x szorzo, lefele kerekitve,
    // plusz a ruha munkapont-bonusza (lp - kep), plusz ami a ruhan kivul jon (0 varhato).
    function epitesOsszes(alap, e)
    {
        return Math.floor((alap.kep + e.kep) * alap.szorzo + 1e-9) + (e.lp - e.kep) + alap.plusz;
    }

    function epitesInditas(ab, opciok)
    {
        opciok = opciok || {};
        var mentettNelkul = allapot.mentettNelkul;
        allapot.mentettNelkul = false;
        var b, job, alap, most, mostE, jatekMp, jatekKep;
        try
        {
            b = new west.job.Build();
            job = {
                id: b.id,
                skills: b.skills,
                nev: 'Építés'
            };
            most = rajtamIdk();
            mostE = pontosErtek(most, job.skills, job.id, true);
            jatekKep = b.calcSkillPoints();
            jatekMp = b.calcJobPoints();
            alap = {
                szorzo: epitesSzorzo(),
                kep: jatekKep - mostE.kep
            };
            alap.plusz = jatekMp - Math.floor(jatekKep * alap.szorzo + 1e-9) - (mostE.lp - mostE.kep);
        }
        catch (e)
        {
            hiba(e, 'epites / alap');
            uzenet('Nem tudom kiszámolni az építési munkapontodat.', true);
            return;
        }
        if (TESZT)
        {
            var ws = null;
            try
            {
                ws = WearSet.getWorkPointAddition(job.id);
            }
            catch (e)
            {}
            naplo('epites ' + job.id + ' ' + JSON.stringify(job.skills) + ' | jatek: kepesseg ' + jatekKep + ', munkapont ' + jatekMp +
                ', WearSet bonusz ' + ws + ' | modell, ruha most: kepesseg ' + mostE.kep + ', bonusz ' + (mostE.lp - mostE.kep) +
                (ws !== null && ws !== mostE.lp - mostE.kep ? ' (ELTER a WearSet-tol)' : '') + ' | sajat kepesseg ' + alap.kep +
                ', szorzo ' + alap.szorzo + ', maradek ' + alap.plusz + (alap.plusz ? ' (0 kellene)' : ''));
        }

        var kezdes = Date.now();
        var legjobb;
        try
        {
            var adat = adatEpites(job, 'kep');
            var szurt = szures(Wear.slots.length, adat);
            var front = optimalizal(Wear.slots.length, szurt.egyes, szurt.blokkok, Infinity, FRONT_MAX);
            var tobbi = [most];
            try
            {
                var nativ = west.item.Calculator.getBestSet(job.skills, job.id);
                if (nativ && nativ.getItems) tobbi.push(nativ.getItems());
            }
            catch (e)
            {
                hiba(e, 'epites / nativ getBestSet');
            }
            var mostSzett = {};
            most.forEach(function (id)
            {
                mostSzett[id] = true;
            });
            var valaszt = function (fr)
            {
                var jeloltek = fr.map(function (f)
                {
                    return f.idk;
                }).concat(tobbi);
                var lj = null;
                for (var i = 0; i < jeloltek.length; i++)
                {
                    var idk = teljesOsszeallitas(jeloltek[i]);
                    var e = pontosErtek(idk, job.skills, job.id, true);
                    var t = epitesOsszes(alap, e);
                    var csere = 0;
                    for (var c = 0; c < idk.length; c++)
                    {
                        if (!mostSzett[idk[c]]) csere++;
                    }
                    if (!lj || t > lj.pont || (t === lj.pont && (csere < lj.csere || (csere === lj.csere && e.lp > lj.ertek.lp))))
                    {
                        lj = {
                            idk: idk,
                            ertek: e,
                            pont: t,
                            csere: csere,
                            forras: i < fr.length ? 'kereso' : (i === fr.length ? 'mostani ruha' : 'nativ Munkaruhazat')
                        };
                    }
                }
                return lj;
            };
            legjobb = valaszt(front);
            if (TESZT)
            {
                naplo('epites kereses: ' + adat.blokkok.length + ' szettblokk, szures utan ' + szurt.blokkok.length + ', front ' + front.length +
                    ', ' + (Date.now() - kezdes) + ' ms | gyoztes: ' + legjobb.forras + ', ' + legjobb.pont + ' munkapont (most ' + jatekMp +
                    '), csere ' + legjobb.csere);
                var t0 = Date.now();
                var regi = valaszt(optimalizal(Wear.slots.length, adat.egyes, adat.blokkok, Infinity, FRONT_MAX));
                if (!regi || regi.pont !== legjobb.pont) naplo('SZURES ELTERES (epites): szurve ' + legjobb.pont + ', szures nelkul ' + (regi ? regi.pont : null));
                else naplo('szures ellenorzes (epites): egyezik (' + legjobb.pont + '), szures nelkul ' + (Date.now() - t0) + ' ms');
            }
        }
        catch (e)
        {
            hiba(e, 'epites / kereses');
            uzenet('A számítás hibára futott, részletek a konzolban.', true);
            return;
        }

        // Mentett szett: ha legalabb ilyen jo, egy keressel valtunk ra (mint a munkagomboknal).
        var mentett = null;
        if (legjobb.csere > 0 && !mentettNelkul)
        {
            var lista = jatekLista();
            if (!lista && !opciok.listaUtan)
            {
                allapot.dolgozik = true;
                gombAllapot();
                szettLista(function ()
                {
                    allapot.dolgozik = false;
                    gombAllapot();
                    epitesInditas(ab,
                    {
                        listaUtan: true
                    });
                });
                return;
            }
            var naploSor = [];
            (lista || []).forEach(function (sz)
            {
                var idk = mentettIdk(sz);
                if (!idk.length) return;
                try
                {
                    var e = pontosErtek(idk, job.skills, job.id, true);
                    var t = epitesOsszes(alap, e);
                    naploSor.push(sz.name + ' ' + t);
                    if (t >= legjobb.pont && (!mentett || t > mentett.pont)) mentett = {
                        szett: sz,
                        idk: idk,
                        ertek: e,
                        pont: t
                    };
                }
                catch (h)
                {
                    hiba(h, 'epites / mentett ' + sz.name);
                }
            });
            if (TESZT) naplo('epites, mentett szettek (legjobb ' + legjobb.pont + '): ' + (naploSor.join(', ') || 'nincs') + ' | ' +
                (mentett ? 'valasztott: ' + mentett.szett.name + ' ' + mentett.pont : 'egyik sem eleg jo'));
        }
        var cel = mentett || legjobb;
        if (TESZT) naplo('epito ruha', cel.idk.map(function (id)
        {
            var d = ItemManager.get(id);
            return d ? d.name : id;
        }));

        // Munkasor vedelme, mint a tobbi gombnal.
        var sorrend = null;
        var kotesek = kotesekEpitese(most);
        if (kotesek.length)
        {
            var vegso = legkisebbTobblet(cel.idk, kotesek);
            if (vegso.tobblet < 0)
            {
                uzenet('A sorban lévő munkához (' + vegso.munka.nev + ') ebben a ruhában nem lenne elég munkapontod (' +
                    (vegso.munka.nehezseg + vegso.tobblet) + ', kell ' + vegso.munka.nehezseg + ').', true);
                return;
            }
            if (!mentett)
            {
                var bs = biztonsagosSorrend(cel.idk, kotesek);
                if (!bs.ok)
                {
                    uzenet('Nem tudok úgy átöltözni, hogy közben megmaradjon a munkapont a sorban lévő munkához (' +
                        bs.akad.e.munka.nev + '). Mentett szettel egy lépésben átválthatsz.', true);
                    return;
                }
                sorrend = bs.sorrend;
            }
        }

        function ellenoriz()
        {
            if (!TESZT) return;
            setTimeout(function ()
            {
                try
                {
                    var uj = new west.job.Build();
                    var nfo = ab.querySelector('.build_progress_nfo');
                    var v = uj.calcJobPoints();
                    naplo('ELLENORZES epites: josolt ' + cel.pont + ' | jatek calcJobPoints ' + v + (v === cel.pont ? ' (egyezik)' : ' (ELTER)') +
                        ' | ablak: ' + (nfo ? nfo.textContent : '-'));
                }
                catch (e)
                {
                    hiba(e, 'epites ellenorzes');
                }
            }, 3000);
        }

        function vege(db, hibaSz)
        {
            allapot.dolgozik = false;
            gombAllapot();
            if (hibaSz)
            {
                uzenet('Nem sikerült minden darabot felvenni (' + db + ' sikerült): ' + hibaSz, true);
                ellenoriz();
                return;
            }
            if (!db)
            {
                uzenet('Már a legtöbb munkapontot adó építő ruha van rajtad (' + cel.pont + ' munkapont).');
                return;
            }
            var szoveg = 'Felvettem az építő ruhát (' + cel.pont + ' munkapont' + (mentett ? ', egy lépésben: ' + mentett.szett.name : '') + ').';
            if (!mentett && db > 1 && !allapot.munkaTipp)
            {
                allapot.munkaTipp = 'volt';
                szoveg += ' Ha elmented a Felszerelés kezelőben (bármilyen néven), legközelebb egy lépésben átöltözöl.';
            }
            uzenet(szoveg);
            ellenoriz();
        }

        allapot.dolgozik = true;
        gombAllapot();
        if (mentett)
        {
            if (rajtamIdk().slice(0).sort().join(',') === mentett.idk.slice(0).sort().join(',')) return vege(0, null);
            mentettSzettFelvetel(mentett.szett.equip_manager_id, function ()
            {
                var kapott = rajtamIdk().slice(0).sort().join(',');
                if (kapott !== mentett.idk.slice(0).sort().join(','))
                {
                    allapot.dolgozik = false;
                    gombAllapot();
                    if (TESZT) naplo('epites: a valtas utan mas van rajtad, mint vartuk | vart: ' + mentett.idk.join(',') + ' | kapott: ' + kapott);
                    szettLista(function ()
                    {
                        uzenet('A mentett szett (' + mentett.szett.name + ') megváltozott, ezért most darabonként öltözöm.', true);
                        allapot.mentettNelkul = true;
                        epitesInditas(ab);
                    });
                    return;
                }
                vege(1, null);
            });
            return;
        }
        oltoztet(cel.idk, vege, sorrend);
    }

    function kalandosztoAblak(ab)
    {
        return ab.classList.contains('window-quest_employer');
    }

    function kalandosztoVillam(ab)
    {
        akcioGomb(ab, ab.querySelector('.fingerboard .tw2gui_button:not(.' + OSZTALY + '-akcio)'), 'gyors', FEJLEC_BUBOREK);
    }

    // Utmutato tabla (t26): a parbeszedablak tartalmaban a tabla kepe van
    // (.fingerboard_dialog, images/fingerboard/fingerboard.png; merve 2026-10-09), ez
    // nyelvfuggetlen. A Guidepost.show-hoz nem nyulunk: mas script a forrasszovegebol forditja
    // ujra, igy egy csomagolo eltori (t25-ben a tabla nem nyilt meg).
    function utmutatoParbeszed(d)
    {
        if (d.getAttribute('data-smcz-utmutato') === '1') return true;
        if (d.getAttribute('data-smcz-utmutato') === '0') return false;
        var tartalom = d.querySelector('.tw2gui_dialog_content');
        if (!tartalom) return false;
        var ok = !!tartalom.querySelector('.fingerboard_dialog img[src*="fingerboard/fingerboard"]');
        d.setAttribute('data-smcz-utmutato', ok ? '1' : '0');
        if (TESZT) naplo('parbeszedablak: ' + (ok ? 'utmutato tabla' : 'mas'));
        return ok;
    }

    function utmutatoVillam(d)
    {
        akcioGomb(d, d.querySelector('.tw2gui_dialog_actions .tw2gui_button:not(.' + OSZTALY + '-akcio)'), 'gyors', FEJLEC_BUBOREK);
    }

    function figyeles()
    {
        try
        {
            ablakNaplo();
            var uticelok = document.querySelectorAll('.tw2gui_window');
            for (var u = 0; u < uticelok.length; u++)
            {
                if (uticelAblak(uticelok[u])) fejlecVillam(uticelok[u]);
                if (uticelok[u].classList.contains('wear')) eszkozokGombok(uticelok[u]);
                if (hotelAblak(uticelok[u])) alvasGomb(uticelok[u]);
                if (kaszarnyaAblak(uticelok[u])) kaszarnyaGomb(uticelok[u]);
                if (epitesAblak(uticelok[u])) epitesGomb(uticelok[u]);
                if (kalandosztoAblak(uticelok[u])) kalandosztoVillam(uticelok[u]);
            }
            ohIkon();
            var parbeszedek = document.querySelectorAll('.tw2gui_dialog');
            for (var p = 0; p < parbeszedek.length; p++)
            {
                if (utmutatoParbeszed(parbeszedek[p])) utmutatoVillam(parbeszedek[p]);
            }
            var ablakok = document.querySelectorAll('.jobwindow');
            for (var i = 0; i < ablakok.length; i++)
            {
                var ab = ablakok[i];
                var pane = ab.querySelector('.tw2gui_window_content_pane');
                if (!pane) continue;
                if (!pane.querySelector('.' + OSZTALY + '-gomb')) gombokFelrakasa(ab, pane);
                igazitas(ab, pane);
                zartPanel(ab, pane);
            }
        }
        catch (e)
        {
            hiba(e, 'figyeles');
        }
    }

    /* ================================================================== */
    /* Ruha-osszehasonlito (t36, MrA: TERV-munkaruha-osszehasonlito.md)    */
    /*                                                                     */
    /* Ket felszereles bonuszai egymas mellett. Nyitas a jobb oldali        */
    /* menusavbol (merleg ikon). Az ablak (t39) a Kereskedopult sajat     */
    /* ablaka (shadow DOM, a jatek kepeivel): elore jon, hatra megy,        */
    /* talcara kerul, az osszes bezarasa bezarja; helyet, magassagot ment.  */
    /* Merve (2026-12-04): a BonusExtractor kitalalt szinttel ({ level })   */
    /* is a jatek szamitasat adja (a fejlesztes kis erteknel is legalabb    */
    /* +1); ItemManager.getByBaseId(alap, 0-5) a fejlesztett valtozat;      */
    /* a fegyver sebzese a damage { damage_min, damage_max } mezo; a jatek  */
    /* kepessegbonusza (getSkill(k).bonus) a tulajdonsag bonuszat is        */
    /* tartalmazza, ezert a tablazat is igy mutatja. Szerverkeres nincs,    */
    /* kiveve a mentett szettek egyszeri betolteset, ha a jatek meg nem.    */
    /* ================================================================== */

    var OH_ID = OSZTALY + '-osszehasonlito';
    var OH_SZELES = 880;
    // t38: a magassag huzhato (a Kereskedopult fogantyujaval), megjegyezve; a tablazat ennyivel kisebb.
    var OH_MAGAS_KULCS = 'smcz-munkaruha-osszehas-magas';
    var OH_MAGAS_ALAP = 500, OH_MAGAS_MIN = 420, OH_TABLA_KULONBSEG = 140;
    // A jatek sajat gorgetosav-kepe (60 x 30), a Kereskedopult 1.0.5-bol.
    var OH_GORGETO = 'url("data:image/png;base64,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")';
    // A jatek sajat ablakkepei (a Kalandsegito / Kereskedopult pult temajabol): papir, keret, cimsav, vezerlok.
    var OH_TEMA = ':host{' +
        '--tw-paper-tile:url(\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iMTI4MCIgaGVpZ2h0PSI2MDAiPjxkZWZzPjxnIGlkPSJ0aWxlIj48c3ZnIHdpZHRoPSI2NDAiIGhlaWdodD0iMzAwIiB2aWV3Qm94PSI0MCA2MCA2NDAgMzAwIj48aW1hZ2Ugd2lkdGg9IjcyMSIgaGVpZ2h0PSI0MjAiIHhsaW5rOmhyZWY9ImRhdGE6aW1hZ2UvanBlZztiYXNlNjQsLzlqLzRBQVFTa1pKUmdBQkFRRUFTQUJJQUFELzJ3QkRBQW9IQndnSEJnb0lDQWdMQ2dvTERoZ1FEZzBORGgwVkZoRVlJeDhsSkNJZklpRW1LemN2SmlrMEtTRWlNRUV4TkRrN1BqNCtKUzVFU1VNOFNEYzlQanYvMndCREFRb0xDdzRORGh3UUVCdzdLQ0lvT3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096di93Z0FSQ0FHa0F0RURBU0lBQWhFQkF4RUIvOFFBR2dBQUF3RUJBUUVBQUFBQUFBQUFBQUFBQUFFQ0F3WUVCZi9FQUJjQkFRRUJBUUFBQUFBQUFBQUFBQUFBQUFBQkF3TC8yZ0FNQXdFQUFoQURFQUFBQWVaNmJtdW13MSt2YXZQdXFSZVc1a2J6MUpZek5pU291UnhaYkdrcVJVckZHaUlLQXVhTG1vcWlTRU5BMVpBMk5waW01QWFCcGpFQ2k1Qk1CcWpNcFJWVFZEQ2tKaXVXaXVXV2xWQXdKWUpDSElTMUxrVjUzQW1xY3RRbWlWVFNsOFBHZGZ5T25QemhtK1gwT201bnE4ZGZvV25uMVFGamFvVnBraVJhVEdnQmpKblZtVHRFTUNRSW1oSmFrS2FkQXdtZ0VEaENDNEpLcUJhUkthSk5XcFlEUW13a2JCb0dDR2hGa3NHTUtnclF6RW96UzZHUVdwQ2lGR2lnTlZBV2todUtVU3pqNS9NZE55dWsrZVViNC9XKzc4UDd1RzMxNlR6cnBGbFRVMHdCRkJuU0NxUWFDWXdRNUVLU1lHQTNJaXBBNmhscE1Za05vRk5RcXBBMHdtNW9hb0lLQUJrdFRGdVdNRlRFQTBEWUFKZ3FRaWdndVNWWVEyeUNrU3FVcVlBTUFZUm50a3Z5UGlmZCtKM1BuQ05zL1Iwbks5VG4xOWR4V2ZXaExUUVRvQ2hBRXEwQ2RFM0FhcUtRUWhLbExKU1FFeG9RMHFHMDZKcFFuRkR6dVJVMHFFRGJTVXhrc1lJU29ZSUdNUURUUk1WVUFKdWhDWU1ZczdRcHNKS1FrMHFuU1lUWUpYSklOVFBYT1g1UE9kSnltblBsTXpmTDM5UHpQU1k2ZllxYno2YzI3RTBoNlphQ0FLU2t1V2lpV0lVbWhGSVZBTWtGU29GcEFxUU5xU2liSWJaSlFHZTBFVzNFelpTS1FCSXhBbU1sa3kwTjJBMlNBTUFHZ2JLcE5sa0t5V0dJSkdTVVJJTUdBb3RMTkloVGFsK1Z5dlZjdnBQbGdiNCszcHVXNmJIWDdkNGFaOTd1WGVXQVoySUtpak1wb3AweUxtcHRLalNUSzBpNUVNbGxXbVhMVkJVeEJhSnBvQk10d3dSSlFnYmxsSUNWVURRRGFaSkpHbFJkTVRwQWtLVENwWlRSVklReHlDWVNxVXBPa0VYR2tTcm1oWE1TeFNxWE12aDQvc3VKMDU4WWpmUDNkTnpQUzQ2ZlR1YXk3MHZLdXVka2tsd3JJcVdyb3FoREl6MlJGd3hLcVFsaG10SWpWb29UazBxS0lZRkRaRHFRYUNKdk9BVFc3bXJBQVVVRXE0R01FV0V1a0RkV1FXR1pySW1VS3BvQUtTWUljd2s1bHRKaVZJWk5BcVJDcFN6TlJ6ZkR4L1ZjcnBQbmdiNWUzb2ViNkxIVDdaNWZSajNzbEhVOURnc05mUHZTbHFMZURQU1pUVzhLQXZOR2s1cXZUT1JKcVpzMWZsbzJ2TFFweXlVd0xsMVNsSnBMVXFnbmxiSGJONWxtczVzMElvYVJZRWhkUlVVQ3RwelNVUTZKcFJRa055eHBxZ1NoeUpVZ2lnSUVLcXFHVTVZSVVxejF4NXZ5ZVc2ZmxkT2ZHSTN5OS9RYzMxR092cDlNN1o5cGFYWVZWV2ViVzBUT2daQlFtbU5NTTNRWmxVZWRlaEdWM2FaVnFWRnRraklrcEEyQXdvQkdaYzhxYWRSRm9rR1cwNmNDUXBVRG14eFVsV2dTZFVpa1NGUkxvb20wU0JCbnFsekt6aTBVSmdUYVkwNUJOU3psdGh6MTgvaytzNC9UbnhnYjVlbnJPVTZ2THY2R3MxbDNUVldhTlBxSnpaSmNHYkhDYlFKeXRKTkJPRm9XaVp0MEtvZGJLYkpDUnpjUVhMRzA2VGxna0ZKaG1yUkphQmtqaTVSc29LVkV6WVVJcDFMR0NBbHhSRlZTbGphQlRVUVN4WmJVVTg2R0FDcVpRRkJuY3pyNS9FOXp4R25QaUdiNWV6cU9WNmZIVDZ1bVd1ZmRDTE5hejA2aVlrMGxNaEZyTk5wTTFLbzBFeldreXl5cVlOSnBCT3MwRTB4WjJDZElxV0NRaVJnMmtJYUdtQ0dFMHhGU0tzbWh0TVUxSTNORFJRbFNBQUdnQUFtb0FwU3BWSW0zQUowbFNpVTU1c3hXYzY4bkhkYnlHblBqRWI1ZW5wdWM2ZkxUNm1pZU9sQ3JybGE1M1lxQ3dxUWJ6c3RKaWxzS2tDYWt0S2dUQlZRTlZOaUtpRXdWeTJLZ0pta1NEQk1FTUUwMHBOa2c2UXdITkZ4U0dnSkxrcHBpRXdhQVRReVdySXRCT1I1M0VVSlN1cENoTXpUbm16bnBNdnl1UzYzbGRlZkNNMno5ZlU4cDF1T24xYW1zdXhsZFFHN0pCZ0FGVFZqVFFWbmRBQ0pxcFpMa2xxeTBPd0JEbHBaYlVqYXUxelNTWjBTNWpVQWtOb3NCT0c0b2JsMHhBcWlpa0EybUEwTnd4cG9RQUlBcVFZZ3FXaERJa2Nxd0lhRUthSllqU09iODdrZXc0elRueUNOOC9SMkhKZFpscDlYU0x5Nml0Sm9yTzdKYWtzbGhjVlpRQ1NERzVZRFE1YUZwblpiaXFZNUNhVU9LQnRWUWdHZ0ptNGhKelRBbEJpS2dFd29BQk1LQUZTQ3BiRTJnUWhweURpNGFDMEVSU0N3QUFhaUcxS3dDVmN5d211Yjg3aWUyNDNYbnhETnMvVjFITGRibjM5alhPOCt0SmpReXBoTTZCbFRRM04yRGJTVlVxRXNxYUJScG1sVWdvVmxEZFFVaVNnbG9nWUFCVXhjUUpsb21EUUkzTktBaGdJTUJvWU1CVWdhRUNBY3VSdE9CTktBckcwU3RwMFRSSkl4Uk5RbFV5ekdtY2ZINWJxdVQwbmpBMno5SFljajEyZmYyc3Q2ejZ5c2tZNUkyeTBoSk1kUmZVYlFKVkpBd2RUUXBxUmlvb1FtbFoxVktrSk5FdE9LVFFrU09XeVFWVkxrWXFCcWhNUlFnSExHMERCRHFXQ2FFREpWVEsyZ2FFQXdUSFlBQTBRMGhRQ0dpWlpqVEtQbGNoMS9KYWMrTURiajFkWnlYWFo5L2NJeXo2OU1WUUVURnlxVUhLVmNYMUd3c1V0U3pVTXBnUzJ4VW1pbWtKeTExSmRqUUVzSXBFMGtFQWdKcEJJcXNHRlN4T2FHTkN0TUV3Qk1HbU9XRXNCSm9rRkxRbWpBcFVnWW5BTkFnQnk1UkNsU3ZPUGo4bDJISGFjK1FEYlBidWVKN2JMVDZGUldmZWhLU2FLVlBLeHBsanVhc29SWWswQ3RTeU1Dd3BERVFCSlFveG9JQUpaU0VJVEJFaUhNQTNRMkRWSW1tQ2FDaWFvUVEwTVRHSmlBUUpWSUpzUUVESFFGQ0dnQWhUVWlFYzJrcFdvZWZOODNCOTF4R25Qa0EzejM3UGpPeHk3K3BwbGVYYmFhMUZSWTZHRGJzZDU2MlFXckRPODFvWWt0Z3hnSmdnb2x0QU1JSEFWRktDRUJBME1rdENWQUF3Q2dUUWxhRTB3cEFBQXdFbUFBSlVFakJBRGFCdWFDYWtBSVV1WldCQ204NVNXcGZuOFYyM0U2YytZRGZMZnNPUjZiTFQ2M295OU9XZ0NSTkZPNG9xbGRubjJic1puUXBkRVVBM0xzb21oTkE2UU1LSkdpSTB6QUJXbUloZ2t3cE5BTUVtQlVzYUFZTVFBRENhRURsZ0lHbUNhQUhJS2tBd0dNRTBJVGhSYWxTRkRsektTNGw4WEVkanlPblBrQTN6MzZybGVxejcrNHBySHZRVEFBblhMYXk3bXVvWjZJbTA2R2toTmhuU2NKdDFOQURhUXBNYWFxTTdtV1FBQUFRSmlMVFEzSU5BRlN4c2t0SmdJcWdJUUlhRU1tZ0JpRXdHZ0FFd0c1WTB3UTBUTkhObFVvbWFVc1JlZlBYeXVUNnJsTnMvT0J0bnYxdko5YmxwOVhXTHkwdVdJbk5MR2sxWlZSWFhOVm5yVFVzVTNJMkNKVm11alRSb2t0RFFwTUVRRVVsa0pHTkRFd0JGQUNZVWhrRG14QWhnaW1GQ0ZEa1E1dUJ0b0FBRXhvWUFEUUEwd0hJQ1lsVXlpYzhqTzVsenoxejU2K1p5WFg4anJ4NVFOODkrdzQzc011L3I2UVphV21pYVFVNWQ1b1IxSzB5czBjMVFOSkZLaHBnb0dVQUtwQ3FobzAwU21MRWF3SnpheTB3UURBQlVoTUJYSWxPUVpMS1JtYUtoWWJCQUpTWUthbFJnQXFRYUJpQmd4SUFCSzBPRk5MbE1Ybk9sbmNjWDUvRzloeHUzR0lHK1cvVWN4MVdlbjNhSGpvcHJNcVVGTWk4M2VPM1UwSUIzblk2a05HaXhwVVNNRURKUUE0azFCQ2FZU3d5dElhRU5wcTNJbEpBT1dOcGdOQWdHNUMwMEFBbklVVEswUzBwT1NpV055eGdBQUFnYlJLbkpEa0lVYVo4OVJscGx6Zms4djFQTGI4ZVlEYkxick9TNnpQVDcybVdtT2l6dVNBcEZOS3g2WnZxYVZJUFRORnVLTmlHVTVkak1nMk05Q1p1U2N0UUxRQ2FSSnlTNWFzUU9XQ2FZd0FZeE5BMEFJQmdpbkxHbklKb1NLRTFRRFJOQURBWTBJRU1tb0JDaUNBQ1ZUY2MzUEhmRG0vSzVYcStTMzR4QTJ5MjZqbFB2Y2Q5YS9tM2pwNzgvSWoyVjRMVDFMeUhVOXo4SWZRUEFKN3ErZFZ2MGp3QjlDL2wwZlJmemtuMEQ1OUgwSytXejZNK0VQYS9uaDlGL05ENlM4RW50WHowZlJQQUh1cndNOXg0UTkwK09UNkI0R2U1K0ZudGZnWjdUNTdQZXZGSjczNEE5NjhMTnRmRUh1UENqM3Y1N3M5MWVCbjBGNFE5NjhTUGMvbmtmUVBudGZmSGprK2d2RUh0UENqM1A1OVMrNDhEajNUNDVsOVdPSG41dms1ZjdIeE44NEExNFBjRWV5dzQ3UUFNRVFBbUEwQk5BVUFOQVVnUVFLTUFBUUFCQU1BbEFBQzBBZ0FDQlNnQUJBQlJBQUNOQURBU0FBQVlVQURBQkFEQUFJQUFBQkFEQVFDa2dHWUw1UEVIWElCMVAvL0VBQ3dRQUFFQ0JBVUVBZ0lEQVFFQUFBQUFBQUVBRVFJUUV5QURCQ0V3TVJJelFFRUZVQ00wSWpKZ0pCVC8yZ0FJQVFFQUFRVUN3Vmt3K0doc3UwL2ZyU1hFaFpvaGM3YkhxWEcyYkJQMTRBbjd1elhZeFJvc0ZaSCtuRXduUk9rUE15RU5BeVpNbVpIV1RKdEplN1hsenQ2M3NtbWJmWGdjeUUydnp2NitNTkZseXl5WXNkcGpiWkFMbmFFbVFGcnpmY05yM0N4MDZkUE4wNmRPblRwNU9ubTZ6dXVGbUM0VURBWk5xRTJ2ZTVreWE1dkJmeW5zZlllMG9yTWE0V0lRWVdXRXNsRm9MblR1dmRnMndqTVdlcGxQWTY2a0wzSGlzbTNTczJXdzhUaFlFUVdUR2x6cm03aTgydHUrOXMzQ1lQbEZab2ZqeFlnenJBMVdSN1V4SnBpNTk3alpLRnc4TVhIWUs5ek15czMyTVhRT3NHSmw4ZWZ4VEd3YkNnWlBKOW84WEc3MzYrb1BHZC9XeFl0RmdMSS8wZWVzdlVPNE56aVhzcmlZbHJieFkrMGZMSWRaM3NZN3NzdVdXU242RW5VTVQyT25UeUVuVHk5VDEyUjRodDlQNFhPMW5nK0RtQzRXQ3NrMU1URWlFTkxDaHd2ZXExUmNwckhlWW0wenB0bmJLSGpGRGF6WWZMNG8wV0U2eWZhZFE3WE1pdFcxc0JLZWVxQXRLRW1tTHhzdmFQSFBOMmE3R0k3TEFXVUFvdG9FNkJud0U2RXVRZ2lVNmhlUlhDMEthVG9UZlY1aE5KcitVTkxXM1drUEl6Ui9CaS8xV0FXV1Q3Y2h3OW5LOWl6MmluMWw2bjdteUUzUXZLOUJEWUhqZXR3ck45bkdPaXdWa3Y2aVRyMmloeWpNUExnVDlMcTBzRzI5cldQZUQ0cHVlNHl6djYrTndzTHFXU2NRQ1BWNWV3aU5CeTZPc3VvcDExNmRTNms2RVFsMUYrb0tvRjFoRFZFNkNKeUkzUUtjWHV0VjY5RlBJemVRa0VWNmtKZ29wMDZkUE43emJ6TnJTb3VNNzJNWHFsZ0xLajhjTUljQkJOcUUyZ0Vtc1pOSmwweTFYVENqaGdMbzE2VXk2WEhRRTFyVEFuNmtKbmdjTmNKQ1JRdGFUSmswallVMjdGeG05Y0RHYnBXRXNwMlliQk16UFBUYTBtY01qSnRSWWRkb0loQzBXbmI5WEZOY0xSZEZ4ajY0T0p3c09KbGxQMXdKaWZ1WlFSRnpTZFJJTzBnWG43azhuOEJ5aDVBTExxMmlzY2ZpamllRllTeW5ZaHU5ek11Ym5rT1BUSnBEUkErTSs4TnhwUHRZL2F4T0ZncktkbUZGQ1FrOW51MWswdmZDZWJCTm9udWI2WTcrT2Z3NHY5VmhMSmRtRXJreUY0WE5qTmExdlAwaDJTZWtiaFJXYlA4QXo0bkN3eXkrUEw0ZTE3czkzY3BwTW1rM21uYTkrQVpaNHRsc1NLV0NzaDIwVjYyQW5rTHdXWHQ3dmYwQjU4Zk85akZsZ2xaRS9oQ09xRzRKTmVPZGtXSDdITi9yNHAwV0VzajJFMjY2RXh1SDdqTmRqRTRXR3NoK3Vua0wvYy9mbmpiZnpjMTJJM1pZU3lHdUF5QVJoWEV5aFAzUFQ3RStQbXkyWHhPRmhGbDhjYlcxNVVRMEVLYmVhVG9lWVBQTXMvRTJEaW1XRXZqZXlCcVYxU2RGQ3h0OGZlRlo3c1luQ3czWHhmWWZXUHFlRWFUaHNHdy8rQ01zOSt2RzhzSmZHdU1CZzVZeWFVVUxpRU50anhQZmx0NGJvNnJQRDhHSndzSXI0ekVIUzY0UmtKRXJtOG8ydEprZnYva0krbkF4VExEWHgwQUdDbzRtSTFFaVZBN2JicDlCci9nczdCMTRFZkNnZFpUVEx5ZVJDYmZIK0N4dFlJM2xockxIOFBJRWpMMXdoL2ppc1grc2NvRms0bnl3a1puWUNQMmI2K0ptRDA0VVhDZ0t5ZjZvNUp0RmpvVEtmWC9DK3N4Mm96b29HV1JQL1BGRWhyRHNQL0lXRkNaM0Q5dm1OTUtJQmxockpQRmhDSFVTTnpJd3kxZEdGTm9MTmRvL2Nac3RnWW5DZ1h4eC9GRW5hNFdQcmEyeTFoKzFNaXM5cGdSeWdMTDR6dEVybVQyRGl4dkNQZ2lYdjZJb3JQZnJ4bDVRTDQ5di9PaGI3bTloUSt0SGtGRlp2OWVPV0dzaDJCdGV3bmt6Z0R4QjlpVVZtZXhId29Ga1AxOXB0ZU5odkFid251SGllNW1SV1o3TVhDaEsrT0w1YTBwMDhndUVGN20xanB2b0craHpoYkFpTW9GOFpGL0cwM2o3Ri9IS2RaNkpzQ09XR3ZqUitLOGxBc2hQaVl0OXByWGE4ekd5UHBpaXM1Mkk1UUw0M3N6Tm52Mko4ekRybWZxeHB4RFViSSt2S0t6bllqbEN2ak96TTJoRG1UaWI2QlF6SzFXdHJQY2ZGZnppaXM3K3ZFWlFMNDJMOGFlN3BRQVJzZENUb0ZPblRwMENBRTZkT25UMk9qYWZDaU1hQkxQNVJVU3pzZjRZcFFsbGtZaENxcmlycFVDcWhWUXF5cWg2b1ZVS3NBYW9WVUtzcXdWWUt1cTZyQlZnampoREdDckJWbFdWWUtzRldDcmhWZ3E2cmhWZ3F5cmhWd3F3VlpWZ3F3VlVLc0ZXVllLc0ZXQ3JCVmdxd1ZZS3NGV0NyQlZncXdWWUtzRldDckJWUXF5ckJWZ3F3VllLc0ZXQ3JCVmdxd1ZZS3NGV0NyaFZWV0NyQlZncXdWY0tzRlhDckJWZ3F3UnhsRmpMTng5VUpNOE1rQVJ4S3BFcWtTcVJLcEV1dUpkY1M2NGwxbGRjU3FSS3BFdXVKVklsVWlWV0pWSWtNU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJa1k0bEdYbi84UUFHaEVCQVFFQkFRRUJBQUFBQUFBQUFBQUFBbEFRQVFBUk1QL2FBQWdCQXdFQlB3RXpGaGhmUHlXY21MRE1XR1lzTXhZWml3ekZobDg4c014WVppd3pGaG1MRE1XR1lzNU1XY21MRE1XR1lzTXhZWml3ekZobVBETWVHWThQWmYzeTdRLy94QUFkRVFBQ0F3RUJBUUVCQUFBQUFBQUFBQUFDRUFBRFVCRUJNU0V3LzlvQUNBRUNBUUUvQVR6QVI0UFoyZG5mNEFpekFSNWxhUE1CSG1BanpBUjVmc0JIbCt5dEhtVm84eXRIbUFqekFSNWxhTE1CRm1Wb3N3RWVaV2p6SzBlWldqeksvaVBNcVZtWlVqeksvaVA1bVZmRWZrNU9UazVpY25KeWNsZm40dmN6eGYvRUFDb1FBQUFFQlFNRkFBRUZBQUFBQUFBQUFBQUJBakVRRVNBaFlEQkFjVUZRVVdHQlVoSXljb0toLzlvQUNBRUJBQVkvQXVnTFdlSHVocWJDL2ZWY0RwRXk4SHJIQzJEcTkwS1BwaTl1aDBKTXNYVUxRWUdnM0xGNWRURFJVcjMydWZiSitJTkErZGVXaExZUzdnY1dtRHRLK0xtR01vcUxyUEZ6b1dyRjUrRGowSDNWZkNsOERwQ3hUQlcxTFFiVHVMZDlWd0xwbHMyd2RmRkI4NHV1TGhYT0xtSGhZS00vTmI2UnhrWTlSc0hZTjMwNUM4by9ZTlQrM1ZtWU93dC9zR2hZKytxb0xaeXdNd3JpaE8ybVdBcTRvVHNieHRnYXVLQzJ0aGZBVmNVZmNJbWV1dWhYT0xtT3NWYzdpWGZ6b2JyaTZxQ3hkZkVXQll1dmdOSDdpNnFGbGkvSjBIemk2bzJCei9LRnNWVklYaWY4dG5iQkZVS1I0T2NMNHJMOHFQMWZsRzlGOFFWNm9SeFMrSkhRampGem9UaTZqOVVKbHNKWU9yaWhPTHE0bzlUeGRWQitqRmhmRlRvVnppNWg0dDF4ZFU2Q3hkWEZDY1hWeFI5eGRYRkNrK0R4ZVhrNkRQeWVMblIvYlZuaFNxUHVoYkQxQm9tbWQ1Nk0rNFdGOTZaZWFEUHlIcmVodys5ZlVlRHhmUmZaOFVFSEQ2RGh3OEhEaHc0Y1BGNE9IRGh3NGNPSEQwT0hEaHc4WGk0Y09IZzlEaHc0Y09IRGh3NGNPSERodzRjT0hEaHc0Y09IZzhIRGg2di94QUFvRUFBQ0FnTUFBZ01BQWdNQkFRRUJBQUFBQVJFaEVERkJVV0VnY1lHUm9UQ3gwY0hoOFBILzJnQUlBUUVBQVQ4aFZQOEE2SGFVUzlFVitpUXlLRm82TlVUZUZXSEpvbVVxNlMyU20vOEFRcllkYUVMcnRtZ3BmQk9Cd29KbC9RNjZkRC9RdUFsQitqWTEvSS9LTTMrR3hSSkFsWkF4RGZvZzBGYXJoQzJWQndSQnc2VnNuUXFYNkpFVWJ5YUlRUnpDSmlqY01qeCs0Y1llSG9ra2J5bkJ1TVNkR2ZaL2JDbHYrRmhaNVA0U3VBZ3RTTFVuOENBN1FtMjNFZElZMHhhR3RNUndmM0pzS3dTTjZGdTJFUzYvK0U2cEcwekltMlBvODNBMTBWRUNoQ20rbWphK2gwanB0RFd6Z2Y4QUFrbExuWkhCS2ZzalpNY0pqaEU5Tk10ZXlHT0VZMUZEVXNhL2dsMUR3NElMK3k1cy9vNVl4eUR3ZUtGcnlhTnFZTmkwYkdMWHJEOURaUE1maVJrcFBBazVISjZPN05Hc01jeWhvK2doaTAvckNtdGp0NmJhTHFoWDZGQkNnMGhxaDA5ZjNsakZIMzlsRmNOYU5JZHpSc0oyeDBnVmFHcFdJWFJibmhQOEUxaWJKZEh2M2hBeDBPVVNTZVRHNUpudWhCUDBOOUV4djBTU1BWRXdzT0grQy9zWlIwU3czaDA4RGRhT0hCTWQ0U1NUa2gra0NTYm9ZOU5IdU5KOENreCtiSUVvMnlid21odENRMkpvdzkyZnhIc2hDSWpaRjRLOUQwSmRHTWxDRHI5eHY5eEJKbjA0VXcxSlpvM05raDZQMDNvUkpQbEd4Ymthb2doK0JvMVEzQkVrSGdjRVRWM2hzbGVjUVJpSGlCaVU0NXNtRmpna1FTUDdKd21pdUUrQmlaME1rYkd5U2NaK0REME5BZmdwUi9wUHdSai9BSUp0NHorUEpNbkVpWklTYkR1Q0dvWlpKTm5vTDZKeHcvOEFSMHZSUkpFNk5MeVFWa0M5a1IwZmRRaS9Jc0o0VE8wVDVHSlFUWTlaT0MxTEpQRFEwM29pSElsSktSQWZ0SElORXlPa0lkZG9aSG9WTTJ4NjJiSG8zb2lScCtKTkVEVU9UUVNiR2w0STZSSkNlRjdFb2VFZXNOVGpYZHNJcGIraFhnUVYwS2NDM0E1UlpCR0c0MnorUmZvS2ZBNGFOTFlqN0pXN0U1UjZJSko4RTRSSXZZclB6OXcvMlgwV3VrNHQ0WFNmUktRM1JFOFpvZHc0NlJZVkhORUVReEVlQ0MyeHI3Z2l2SitHaGpESFpRSWJ4dzJvSXpBeVBKS2gvd0RoQjlrV2FPNDB6L3d0ZktwdkczVFE1VSt3bG9wZjJWbDh5WXNUL2dUc2FoRU5qWXlIMW5SOU1hTmhLU0YvSnpQdVNEcWhzU1J1RVRDOGk4ajM2OGtRSThrMVR5MjBpU3RNOVlKSVZPTTlvYndvY3lMRWpYdkN3dkpSQ2s1aFFiR1h3VG81d2tjMWhQWkVFZUNLT2tJcmhETjBvMkxoa1dkR2p3RW9IckJmNnlkcTU1SkhrUG95UjhyYVkxSWxwQ1JRUnBDdlpDSmcyUkFnaHVDRW5PcEhkZEtZWkxleHN6L3dZbkVPNUpFeE1jVEVFaWVpMUZaZUd6UnhSV0VrMW82TnVEd1JLUDVDd2NEVkQxU0hlRXVzYmhuSkV4dUdKZGdaQkJOME4wS2hJYll5Umo5RFBRdWNMZU5Fd3laVWpmaFNkTzRma1lrTzhGR3hPaVQrMGVKelNHc09reEowVndROTZIYlg2V2tNU2IxQTd4bzRTL0ExTkRrbW9JOGNIL0JON05CTnpvbTMvUkJNWVg5bjRSTitCcWhmUXJKOEQraGZ3SUVjUERTS0tpSy85SWt4TFpGUkJFSVhvcVNTSmptRytqd3U2Tm9kY0pJL2tmOEEvYzBGaFdqN0ZOa2tDV09FYkl4OWpHZEg5Q3ZjRnliMGhya0VHeEQ2VmZCcGFiYVNPakMydEVmWTNCMGlWSXZZMDJPZGpnalE3N0pSU1JzZjlDblQySjM2Rzhrd3JITGtTYkNsUFk0ZEJWc2JibnlUY0UvUTB6NzJhRVBlaFVqZTQraCtoR3IyYkZiZU5jb3JhUTdHVWhNbnBCT0dTU28zaHl4R214Rkd6NkdQNkVVZWlhSG9XcEVMTWVoNkhSSjNXRXAyTW1SQlIwc1k4TWxFQjR6RTZNTFAvUXFlN1lvSitSUmxJckVsamVQR3lxcVRvU2FiL3BwS1lvVzlIQlE0Um9XNW4rUk5hUTVycFk2K2h6TkV1SWdkOW9VS2NPVkQxREdra1QwUS9ZcWI4RWl0d2JGaHJwMG9SUUsxaTRFWDlESUhKN0ovc3FVRXVrMkk0UHdleFA4QUJhbzF3Mk5DMGg3VjQwaVI0ZEtzUHdmVExUSExleDE4R2JJZ0t2OEFwaGlwV1FkNkpSWTA5d253Nk1na1R1RGtpZDNRdjdCcCtCb2M3R3A2ZkJxRnVtSmI0SlBvMUhObmlEYndUMW0vSjJVV21ScUtRVldML3dCR2lteUdHSE1scGlUMGlHV1BVRDNvMnRrd1dndWQ0NFVxSWtXaUlzOW1nM0lremhNbW1HWG9XNEhWRVltaDdvNlhzNUx3MFJXSXd4TzRST0tKaDQ2TWsvdHh0UmhKNkhrbDladzRhMGNlU3lHZXlaZERhRGQrVDZmb3pnYVRXaEwwQ1RKdjM2R2Jpc1gvQU1NVFVkRlNTeTFZMWlVUTVOdW9YMlgwU2diQmVrakhQazlrTkNQY2o5TTZXOE9GUW1lQlZ2SFNCb2RDSTROQ1ExUDRSVXNoOVBXRjk0Y290b1VVTk5GaUxQVUVEM2hxc1AxaDdvZ1ZNNk5XUDNockR4QThWSGtLMG1KUTZhdDJrcERwY09qRmJRblJLTzZsa3dnaUdzK3hLMkp3UkwzUW85QnVObEZJbStoTDh5Ylh0QzlxWjJVTnJUSHNjd2hJV29QMFNsYkZZV3FaZjJOdzlIa1FnandTUFpRaGl4WXFsTEdLSVY0YncxeVJhR2FGczRRUm9nOUVVUjVJT0RGclBCamsySWtiNlR0b25Fa2srUm5kNDRYaHJDQ1kzQ2lDZUdQeUhoVXlHUk1pU0JYdHNYMk1vR1VoUXY4QXBBU1NlaCtpVGVocWhhRDdHMSttNEYvQWRMeUxvVDZvMnRFc2FuZ2lpR04rQk9YMmlYSW5ZMVZqVmJGczRKdUJ2ckVqS0xaUDhFeWlGRVdmUXRZTml0WTRlc25CR2tiUXNhUDBlRWl6cHdZeWVZYlE2R2cvZ1FueUNTK0NzS0pIdjRhU2ZaNU1TMEp3anhkcitsUTU4QmJraFgyU29FL3VRaXhMYTZOQ2FmOEFTQTBDbHBqUXE2SjYyaVRrMFc4alNySVhMSWlUMmh6SHZ5SlR5cVE2RUpMeVZTclFxdHg2SGg0UXVXakdzNDJma25RdUpZNmhnbWh0RGhpZUU0NktTWWdoTFRET0tLYVFxMldRcmV4dGVTL1NVcDhscmdiayt4YlRISVdwRS8wZU5qSmdUTUdnL0lWTmtHYkRkYkpVN0hvVDdKUTRHMGlmWTJob0s4bWhQd1Rab05Ka1NLMVBFazVieFcrMVE3S2Y5V0lkSXBwYllVYmFGZlloY2RFNlppZjJPRGZSYk1DL0dHaU9FRmlQQlFwaUI3YUhPSE5vYWY0eHJ0SWtsSG84RStCS3JKNEZGMG9zaDVTTkVWWFVKRHN0bDdleVBJMHRRS0NCU0ZWbFlLOG5CcVRGaW90c2hZNENLcVFrazFvbXlWQTlqMUFsV05QSkxGc2daSW9naEFsai9jUzdHcUVSQ0tkUU1RanMyUnpXSW9nZE1VTWVOWWJOdENmaEtFWS9RaG91a1FSMFNsQzg0UnVTUFJKSENPaXR0R3VDWnVqVHY4STlpWHNpeHk2UFMreHBNRXJTc2RyaVpNY1ZrbWpuN0l4OUZSVkNYaEMrb0YwSnNtVGdrL0pGWVd5RDlHbStHeUMzMktzUEZGK2kzcytpVDdOTkNSN0ZJcTROblJJNk5Ub1VvZ1FKWFdPQzBLUktSd1F5Qm9aMm1hQzdPRjRJUFE1Sk5uTXJxR29lUjl1Rkp0b2kyZVNac2lLTnF5andteVdIYXNTaGpYOFl0QW1GWHNXSmh3YVBIUndiYUZRbW1Yb1NXMlJRNklwbHdWcnJLbVNkNk42SklnZEhWbTJ4Yk5ONFkvVmk4SVl2UndZN1I2T245QzNocXRrMnRFdW9UZW5oYUdJUTBKa3ppQjBjb1RKdk9zTWZuSDRXSlE0TzFYbkQvc3VDZGZIaHFJVmZZbUNXOFE4RHdEUzJPWHdTaENFOEt3dGpWbWkxb1RUc2pySDRXNmdUaFFGMGZHMk5WUDhBQVNablNGVFZtbXlJMjlGRWlXOFhJNFJDYUdsb1M0SmNnOUxPdWpjaSs4TTZSNHhGa0xFRWZnaUV4WWFFdGk4Q09QRWpkQ0QwUVdlc095YUhyTHFDRFBzMkhaQ3pyREhvZmsvdGlIT0dTMk1hV3lVb2w1UDAwV0tjRTVkamVUVXNVeWJJS1Q5aWtVYmNrTWFqYW1OSnZMb3RCMlVkYzBkQ1FoSnB3TGdzdDhFUFp6MkppQ0w5RFhCVVBRc2ZwSXRaUTlDVTBJanFJYVFrZElzNE9QSk5raVIrajJzTFpOd1RKM0V4UjBuQ0JiRzM0SXFTTzdJV0dTT3pSSXh0a1gzaGxEQ3Q2VWovQUxURUUwTFp6RjhFdzlZV0xiWWpJR29INVZpVXUwZWdnaUIxN05zaCtrTzU4aitpbmFQOUgwcEVKckNwRGNHNElJaCtEeVNtUHdNWWxpYlBlTzRnZ1hnMElzVXJDeEExZWhVNndvRmVFUndlOGVoa0tEWXhiZFdOc2F4d1VIRGFnakxvYUdNUVJMZ3JWazhlTTM5SFFMM0ZzWXA3aVdKMFBlRm9rb05rT0RoRkU5RGIwUW9pU0tHbXJraWhDMkd3bFdpMnhRUWxLakpLeEdqc0hhd3hqeE5mRkNYQ1Bqb1dveE4vQitpUWtUaFdpZURoZlpzZHcycEhhdGZCd2NLT3huZzlqNWcwZER0YUpGcFB2RzJoWmxLVWZZbHJ3eEJJNlIvSW5jRHhNRHRsa1NPRE9CcE1YdGtOZXhiR29KbENFRTBJTjB4MFdvOEZ6SnZZMEhReGpWQ1JIUi9RMUtFdC9EZUUreGhZMlJoaVZ5VFZEME1WNGhSWWtwektoQk1Jb2NDZyt6Z2svSWl5VU1hU0pKSmpFOEc2UFE5akhSTi9laWNXc0lXeG42RDMyVVFKQ0ZQU01JMjhLRHB3c1pLSkVxdjRJTk1oYjZhME1GZU9IckRpVGZDRzJoUVd3eG9zalNLK09xOFlXeWZoM0dzUENHaGV5Ukg2TTRkeFB3Nklad1pOa1RtUmpzWXhpUlROQ25naytCWXU2eEtmMGRVaFN0NGs1QjNOQ2ljVmljUkE0MlNXWlIyelE5aVM4QytqOEYwaGJORUtTRVNMb2xRbFdJeEUwTmV4L1h4NmV4ZXgyVEdXVGxNUjZJd3RuZldHL2hQdzVlR2JXSDhaeDR3OUYxRkg0NFo4a052VWJvV3hKTURFZUZZMGxZbWlSZVM5RGh5eERZU2xGTldhb1JvYmxVVEl0MnhPVXljUEV5anBVR2hXS3N2UXNQUGNkR2JQRWVjem5nOUNkZkFrYVBSQ3c4STdteEhNb2RFNG5ER3gvd0JqMVdDYlpIRXVFNFBEQ1loSk5EUWtocEd2ckplTUViWWlJYUxrWGttWGhxaVkvUnVoYjBJVTU0Y0xpaFNXM1lpY0liT0RIaHFNSmVjZEk4Q0djTHpId1NqRVo5ZHdReXpXUGZ3WWo2K2ZCb2hKanMvSmsxaE1IdW1rMVpySEIzd29GU3hyaWh5Vmp0SXFKc1IwZ2F4TUNkNGFuVEVyR21TRWxEOGxFU0VtZXlNVm9pY0liK0xFUGFHTFpKMFR4d1dZakNNTENRdC9CNGV4RUNKSnlzY3pBa1JtS3dkS1NKU1ZJa21VWSt5Ukh6M09qbWhvRWpwVXo3R21ob1Ewb2FaYklGWVFzeldoMTlIMWovUXpiSk5xaGFLNDNoNngrRWl0RWZCNndqYnpPRmlTL2g5RWl4T1pPWTVoMmJ5L2lzOStQQnM1WjRDZEJmSlBIaElSK1JMUTR3RlpORjFuL3dCUS9iRnNmc1pwN2tsTkROSWs5NFF6U3dseG10YUVrd0xGY0lGVE40V1hub3ZSSThOakg0TklUUDB1VHVlNGtUd243eXRTYkVMS1dKT1lqREhtQkdzVDhIT0ZoRzlIK3g2UlhSZm1FYklBdXNLdzFab0gwTjI5bjBNajBKUWJqUkl4Q3hGNFkyK0NlaUtZVmZ3Tnc3eE1INXZFQ0U4UGVHTVdHVFpURFFrTVRHU1cyYnh6NUxZMG1RUVF5SkVzMFFPOE5DR2R3L2ozNXNjRXlWOVFOaldxRmF3Z1k1M2dVbkNGYVdIaEprdHNhaHVDbVVKN0hva1FzTGVDU0pRNG1SK1pPU1JLS0VPUkoraUVTUmhmQm5SWWVPb2tUOGtuY3JNME1RNXgwOW5SL0NUcEVrVUllR1Q4K21zOCtPeHFpRkFtVHRvUklzZTdnZUgydzJ0SmRHVjlKcGdRa1QzaFBxeEpRbEd4NVdXY05QSGo1RWlEYlFkOTQyaTFSQ2dTRTdOL0N2OEFFM0RKZmduNE1SQXZtdmkvZzJUVkN2NEptOGNJR1BDeE1ESG85aXNpTDJ4UlRnV0pJbE9wSVVHaEUwTjdnUk01Z1dXUVFLdUZmaFA4RFVjd3pZejh3dlB3WXNQTFdIaHZ3SjRqTFh5VCtDcHY0ZHc4b2pDMExFZkJ2RFpJamVHTmxINVFrTGM0U1VXWG9PQWJ5SjNUR2FwQ25SVlJMa2FWbEVPU1lzbVNlQzBMSzM4WUlFaUNQaDNDSHZFNGVzUFlsQkFrTFp6Q1dOZXlhK0MwUEUramh6RXlYODFoSGZnOE84WGh1UnZCdjREWE9hK0ZCS0lFb0lTb3hJem1oSnBrWVdKSVR3VFRQSW5pQlZtTCtFWmZ4ZWpmQjBUV0dSamVibjRNWkJ2RGpFWVdPQ05PTXdiSmJXeGl3dm5QdzFqdERvYlRHcFJJZk1xTHgrbmdyWEJ3bGV4TEUwZHdUeEZGSFpCbEZObmd5Q1VmV040aWZqR1VQRHdtVDhZSW9qRUdzVFlvR0lqS1JCT09tdDQ0Y3g5NFNzZUdMSytYUGkvNk5td2lqOWlUakNOczBrS0R4YjlDUU5vU2hRUGVFVE9oWGhXSm15YW9rc3QyUTIwTVRJc0ZZOExDSUlzZ2VFTmZDQjFSUG9XR0pVUWEwTk1YZ1RzcjROTEwwTDJhTmxRT010UHlhNlhscWpXdmhlYnd5OEk1alF6K2JDbE0xVVhESVVwR21LQ3dvbkNRaEswemdwZW1IVHVoN0JNU3lSTVdJMExDZndvVzNpU002Y3REWndtamV4WjVoSEJlWG5ReWhuTThKSitHbGlQOFBNUEQwSjdURzBhWTlESkQ2SVpYTllvOXNKMGorUW5RN0Y0d2s4RWpsWWNBczhQd2ZRaExoRGswZCtDdFB3UWk5alg3OGRrTHlTVVJGaWVaL1JNUjNFbDU1OEp4Uk9iRmhmTGYrSkI2bkJuN2NHdVBPZ1pOa3pKb29WSStCa1B5YUpFeVVTaHBONU9pVGVGWGNUWldZcktJelpPZVpXaGxQUXhMTTNRL3MwckVpU2JMTzVoWVpQd1o5SHI0VGxNUlB4MzhHSWFHNU5KaVU2eEh3UlVoYVJlaU8rbERTTzRqeVpKSWh3TjRrZUZJeWFsZEZpRFZDMWhrMlNNV1dONFlzS3lDamhYZ2hsSVc4cmVGV2ZHRmV5TU00TFl4NFNiTm5NOStNWTRUaVNzY3hzZERWckNMaFRDSVJyRUQrMDNnbW96TjRWOEhvVG9rcnF5YlVsbVJJNmhBVEFuT0U1ZWhFNGFFeEN3eHVjdk1FVFZIQmljRXJEM2o2RWQrTlNUQ09Za1loNlBRa1JCcEU1ZnhqSERSYkk1bHJERVBZa2lONkZFNncvUWsvc0xlaEtNTnN1Y0wrQmFKVUNjMmhJOXYwVWRGSis4VFk5RWlSQ0hhY0tXL1FoL0ZqV0dOREhvMHpzL01mUkpjbXNMNkZvMmNKclpKUE1aTk1VemhubUx6aldJK0R2NEpZNEkzZUVKV2M3NTRIaWNHeHY4QVJMMXpQdXhGNUlLT05zWDErRXNsVEE1blJGaktDSGc5VFpwZjRLZUxON050OEVFajZ3NE1VdC9GRTRlSFpBMWVKa2o0UFVwQzBKVVA0WG1NcmdqeGptVWhML0ZzZ2ZvNGZwekRjWTFsK2hqb2VyRXRpVmQvYzdGdVNDZFVSUWtOaTJLbmhOZUNmQzJMNk45aURuME1OenBpZGRGQWpXT2tKdVlHdmVIOEpFeGs1ZGxwNGJFOGV5RG1heWlOK3hRUDBmWm9XSGlTSlpvYndlT2ZKYStQUGtoaitqeUhTU2JuYWxtMENQS0dFZlE2Ry9adEhvNFFTTFo4RzFZMDRaRGpZclJJaWZCN0NoSW1SSnlkR3BFSGxKQjNEa2JOekZrRW9lNUp3UXowME1UaENibkMwYkZsQm9uRWtubzRRZEc2UDBzbjRSUitrMy9qZVc2RlNLSGo2aUp6clZvZE5ZWDBiZnNLemFIWitDZUQvd0JpR2ZHQkduTURhLzZUQzhNYVQySG9sd0pIakpoRGc1WkloTms1ZmdYR0ZRazB6MGFHTm5NUUk5bGlaOUVZdlhNUkE4czNqNkZoWmV4L0RlRjVPRVJvUytVRlluemhyREdJZG9lWWhLMWg0NUkxNmk0bXlhbzJyd2hiT2VUME54c1dtemhMS2ZncDl3TnlPVWxleXNEVFpvYmtpS0pjUk5mN0pucWlTVU1mMk9nOUc4eU1qdUo2VE9HbEk2WGttcCtFay9EWTRpOE54cENIS0pKeTd3anBHSStUR3hXOGNIOFlrYUtZc3Rka2kyV0dFOFJKa3FOaVNMMk8xUTNlSFJGZXphU1JwSXphRkVjS1FsN0lVcElUWkM4UWlDVllKem9ocy84QTFIZzhBbFBwQWJHb2l2YkVsRGVhL3NhU1NSaTBVRTZKTjVUdkgxalR4SlA2VXliSmtsb1dmZmdqdXVqOGlmQkpPRTFpY3lTSmlHMWhWalJLSldKb1dHelVaUnNRcHR0Q0h5RXJkc1I0S0V2WEJMNmV3VTJ4cjVKSkVrbExVVFIwRDhoa2p3S0VpR3RXTkdKMnVIbFpBMmpiVHM3MFJlb2dTK1J6SGlhUGNld2cweUhXTHlEOHcxUWdYbElpSGs5aDdEM0ZHeUE5d3ZJTHpIdlBjVmJMOW51UGNlNDkyQkowcUM4aDdzYUhrOWd2SWV3OXg3ajNIdXhHN292TWU0OWcvSUpaMlhiSDVqM0h1UFllNDloN3ozRDh3anlLallqM1dSSm1NbVFzRjdqMkhzUGNQekh1RzE3THB5QTl3Z0xLV1p3M3ZQWU9NTHppbncxK1dEenRtQitROWg3QmZBYmFzZTg5bUY3RDNmRmJaZWZHOXg3RDNZemcvd0E0SklMYlliQmY0TnNOdG41TUQyWndjZzloQzJQbEx6Ly8yZ0FNQXdFQUFnQURBQUFBRU5oTnlrT0w5L0h3NDE4MEQ4NCttdEZiaW01MzQ3dHZxYjJZWDJXclc0ZjdtbTg2WWJiWkhMb3VHREdQdC96VGJYK3g5TjRqbDRvVHNvbnRoQTdyRXBnVThYR1lBVkk4MkVvc1VFc25JK0lhZWJWZGFNV2FXZVNjNThhZEdiZkxoMlEvVHJvdzRRTUVqRTh1ckFVRUF5Zmk4djAwZHFsVVBBVzAycENGdjdUYVN3Mnp3Nkh4dGROckFBY1dZYUdUdWptQjc2WVJCUmI4QkVBMU1EVFlRdFlxaGhzc2VxS0s2U3pENGtBMG5CN25LSHp4Tjg2M3ZqUHM5Mmp2TmJucHowaitrdDlUelhieVp0T3RNN3ZvenFWYVgyOGxFa0ZNeFV5ZWI5K2dpdjBNbm1EQUlEa1pNVGFtTkU0a0VHQmZIak1sMDh4NEwyNzBpTE40UjcycjZWZms1QlNudmRhNEYzSC9BUE1CZkNVZTFZbjRmODlJajNxSUpJMFQ5cExHMkhlUFBCeU1uclhnOEZzczVDQi9oQTloZTJwSlYrWmdJV1A5SCtWT2VCY3pOOXFTR3VmVGhoYWhCU0hzcnB5eVI1RHdCY0RxNXpaOUpMSTVnZ3hZS0RraFc0elgza0huRjRYR3ZvYkxQeHdoQ0YzQlNrR1ZLeHR5V1BiNDVBNVdLR1YxTGtpMWhiYVVQUk9KMGxzSXRPa0VWd2dRK1F3bHduWC9BT3V4aUxFeTZyaFFTQ0pHY3BlaWVaRmc3UUZBcUt4N0xGSnBzdmlPU3BSaDFkamN5RjQrdU9Bbis5SmRGM2JyMzM3Wm16VHgxUkg5ZXpEVnB0aDlXMjZCRFFPUmxIaUJ3aXd5Z3BPZUhOZFR1Z3lYamJTM1J2ckIvUThGWWszei9MakQ5UkxTRm1vYkVSVVZHK1FXNnc3TGRxK2w2MXFiRjJWZk9iYk5SWlZoUHJqSG43eG1LaXloOXZZOEVoUCtFQ1NyMEh0eDZkaUdQWCtCQVhNdkx6TjVzb0NMU2ErUzl4cWJsaEwzSm9NVjcvbUNIUSs1SkIxNnUwUkpRUlJNQTRGM2RrVW1pSUthYTIvOUZMOUlVejllTW1lK3VEeUVVeGlwQXh0eFJabHZsb3R0RnAxSTdIN3Z2VEN6RGo1OTVwMW5XL0hHSy9QUXZFdWlWQ2lHdHhsbnl1UmNUclJSRHQvYTdXMmpxZkgvQUJVWlFTend1NDNUdnRDY3cyNHNqTmNhK2JvMXdVNncvd0NzOGUrZGR2d0s5c2tOdTl1Z1pZSG9Qc0kvL3dDMFRTNmh3Y2doMFRPM0hQWFByUFBmaFRMdlAwK0ZnUjU3L1ZjdjI1MERKNEsrT3NrRUQzckUxMU5OTGluanFESytPU3lxdHZQUGlFRlhRb1p2UDZOY3NmVTd1K2tNSWNueEp0eUpkRDc0c2s2eUhmQ0hEdkgzOVYzVC9FTlJQb1JSOUN1VE9aay9rNG94K3RGcS9lejdEQW9nanJzSGJaRlRqNVlSRkhieW9FazhBcEx5ZThHbmd6WVJVYnh5cmdFbzdwbm84bUc4cG5LVnh5b2VXT2FxdXR4WlZ2S3lhdG85aDlSQTloaGYraStDaUNEZStEZmpqamVmZmVpZmllakQvakRqZkQvL0FINHczdy9uWUhnUC84UUFIeEVBQXdBREFRRUJBUUVCQUFBQUFBQUFBQUVSRUNBd01VQlFJVUZSLzlvQUNBRURBUUUvRUN4OTN6ZUowUWp4ai9nZkdFeWxyQ0VJUWhDRUlRaENFd2hDRUlRaEJJL2xQSGxiVFo4N2xhVXBTbEtVcGNYS3liK0lmeDNXNjNTbEx1aHluaEQ1VEsydnpvOFBOajdVZk40dlJDUEdQOGpIc3Q0VFNFNXduRkNQR0g4dzBUU0M2M0x4ZmdRai9lUEFtTmx6ZEg4VDF1RUxaY1ZTNnY3bGhhekhwY1hEZ3VyMW5SQ3ovd0FqSHhlaSt0QzBXUGpTNzM2Rm90bDBldDBYU2w3clFmNUN3dDE0ZXZwTnI4Nnd0RjRtR1BDSHd2eFBxVFI1cFJsKzljZC9pcmhzYjVMNkZoQzMyUHYvQURsT2FFSTk3WG1kWmw3VG9oQ3o5NVkveFVJV1hzZVhpRCttOFVJUjZ4N0hoai9HUWoxaURLaWpZMlVwU2xLaTRxTG1vcUtVL21ibWxLVXBTbHhTbEtVb21RV2VGK1k4Zi8vRUFCOFJBQU1CQUFJREFRRUJBQUFBQUFBQUFBQUJFUkFnTVRCQVVDRkJVZi9hQUFnQkFnRUJQeEFvWEorb2k1L1M4bUxIajMvb1hGY3FVdTBwU2xLVXBTbEtVcFM4UXBSTXBTaloreW45aTQzMVZ5aENFNXM2WW5ZdkJjbm9yaE5heVpPREVJZG1MaXZCT0UyWk9jMkVJVFZreG44YlF1VDlSYi9lYkZqeDhOQzVQTzhmS1krVUlRaE9MMml4NHo5NTFlTFhpWS9CQ1kvSTE0THJ4MVhDa0piT0NIa0pxeGtFc1hsWjFpeGpPaCt1RlpDVHlMakNjWjRweGZCUWhjb1R6VDBXTWV1ckVMYnIxWlBkWXpyaS9na0x3UWs5NTQ5OVJJZ3ZJL2JZOWYySmNWOE40enJ4dlY4Smp4blRhNElYR2ZBWk0ybVhVTFo0MzZqSGpHL1huVVhCQ3gvQVl4alA3enFMZ2lGK0N4akdkYzY4RUlmd21NWTl1dkJDRVg0TEdNWjB6cHFGa1F2Z01ZeGpFL0huWGd0V05pNUwyR01ZK2RMaE5wZkRmVFl4ajBvaWloTUlRakl5TWpJeU1qSXlNaklSa1pHUmtaQ01qSVJrWkNFSVFoQ01qSVJrWlJRMkc1RDZCLy9FQUNjUUFRQURBUUFDQWdJQ0FnTUJBUUFBQUFFQUVTRXhRVkZoY1lHUkVLR3h3ZEhoOFBFZy85b0FDQUVCQUFFL0VPb2grQkJndzVLMjRYd1VGdVRtYStJSnd5N1E3eHJ4RnF4NWdIdE9HYTlpR1VYbmlhUFJ2ektUdlBVclBaeHJJTzhHNk5QV0tPRkYxYkdnQ3M0eVZWVUM5Qjc4d1dqRHEzeEMzUUN1WXNRd292djNGWW9CZUpWU3B0UURzS1cxNEhiZ0ZyQkkrZnhDTHNiMkZOblJ1NFNlYSt2ajFLV0ZnYXhGMHBPUUFhUlMzTkVOSGtwcEJvVHgwdC9VWEtCdDJtS21yTFVkM1VEUW5Uc0tLcWpmYm1uYmZUc3BTZ3EvMUNVMjM1SllLcTN4RzRBTnJyRW85Zk1MWmdXRERnTjgvTVFDa211RjVueEZSanQrWXUzZXlxUm42aFFXNy8xRkZQcWJVb2dUcEFNejJJQzQ4Z3ZJTm0welR5TTQ4ZytXSTFqenlUUkFQdVdjYWRsVzBMVHpDKzJ2dnpGRE5jL2MwYlVvUk9kanV3M3hVc0pRM3J6S0x1c0lxWFZWNGx0SjBxV0c4bWhubnNzYU1YWUw4VENtZnVWS2JWZW9pazIrd1JQeHlPaWdwaXFPWEZYdUsyNE1SeUg0UVlWSzNHZVlnMVBtZ25WVGhTbzdBRnZ0QjF3dkN1dzZMdTNrT2hpY2xyRkYrSmVsZGRZa1d3Qzl6M09BSFo2dVlhVUhxQUZQeGNzcmgrWUFLM0JkYmI4bFgrNEVMMCs0b2lyVjBIL3Z1ZG9zOXdiTmFkUEVwRnkrK0xmRXRkc00zMUE1VVZ0OEo0QlVRUVJwSFZBR3ErMzM5d0tlMnVTOHFWZlh0VGh4bzZmMUhSRFJsTnFwOXh1cGE4cFJTOFpVRkczcDlUcUVEOVhBanFVOFZHZFQrVUJmaExEV0I2elJoTmxMRmx1RkJmVCtvM2VSR3JhMlZZbEMvd0JSQSs1VldMN3V5aHhmeE1wS2dHQ1RrSDJmMUxkcjBvbURSY0JIVTl3QVM2NXdKaWpLbk82UzlsVFVINFFCZUJMR3NPemlvYStZS29lZkJGVUxOOHNOVXVCV1JBUWpUYWxtOWZsRzZPTlFVRGk0ZVZvVkg1VmhYSlZpdkhmbWRJaW54S2ZLRkRRYTlUazZiaUJnL2lWYVZ0eDgxeVdCQndoWEY0ZDhRVUZ0K2Q1RjRlMzZnRll0dklWbEJtV0FZU3dGNXUxRkZGclRaYjBtUVlPZVlackI2ZnVWT2htOFgvRjdBL01PdXpBZko1bWxBYTdPTmVXa3dUaDFoNXhWOHl3SkFMNVgxTUR3L3BBcTN4Nmx0VjZsQ3N5VW9VR3BpbWg3RmhLdytvZ0FGYmtQa3Y4QXpBRUxxdlB1ZU1OamV5Y1BjQTBOMXp4UEllZHprdTBSUjIvRUxEajRxSlhpMzVsbWduZldPU2hWVlEyQktlVG56TFFlc2JXQURoQlRRejBCYm5tTmwzZm1jbXZxSGlzOTNBaSs0S21yZ3c5dmJnbTBPOElBb29hOFJLU0RLbFVuNllOaDZRRGpYcEJYZ1B4S1dIWWxYRklha0ZXRzNQa3YzTW9ieDdGZFZqNlQzUS9LV0JYd3FVbG1FTGR1bDhzeFBsL2NFMjl1QTBUSG1HY0Y4UHVYZ2NmaUh3Z0lybitwaFJLRjY5NUxGbFl6Tkt3TzNLSGd5NHRQRXVIQ2hIVy9YWlVhTVBHeDZjRW9zcTQwTHpDTFA2VFFMZ0FMdmZjMGJMNlZMSFdvZzBWZDlqYjZNYk9ubitvTnBVMVRTcFFLYXU5Z3A0cDlta01DRjgzL0FBdE5hOEgvQURFaEdydDZwa3NISUpCKzBvOElkQ0tWVXNQRXJrWU5RVlJVeWRnODVPTFVDVUFkK1ljblI1NWx4V20vY2RQcERTMTh4clEzVDF5ZUN2QkI1YmR6d0FjalIxUFI5UVZMTzcySXQwWjd1ZEZZNUg0Y3k1YU81ZllacFk4d29Hc2NLaVNuZmlLWmdML1U3UmZiR3B5L2ozQlhTVW0vRUZYb3grSmRxYk1pcEFyZk1SNHZZT3FkMldmS0tXVi9jRkhrZjRsQkR4MlVWK2ZETUh0Z2tCZHZ4QVZOMVh4TitMK3BZVmxQQ290SDM3aWozSU40RDh5eTZwL0VVNUxYNDlxUnF1M25xNXlhd2g5YVFhVzJsWmNGRitEOVI3cDU1Y2ZWWnhIWTljZWlwWU90WStXV20wNTh5dllpNFhVUVg1WHpMV0EvY1dOS2pGU0NEMlQ1SkgzZHlLckxWN25kZUJlK1prVzBFQ240ZUluRFMvaU5qSG5pQ05xdnFlMTMvVU5ZYTVoRGRwV3lpdWo4eXlBTmtTOFBmOVM3L3dBUzhxQVpFUWpWYkJRMkNhK29TL3B2NHlRQzFmQ1d1cW5JQkhmSjdpTFRudU1JTmwvUGlaVUhDR1cxNDZjbDF5bE9SUUlqV2VvSmVmWVJJQTA5cDRSTEM4NHZtRnJ0N3l1VGdCV0ZzZHF5NVJDMlBpcHZ5K0xJZUZiN20xbmg3RnF5UWJ2WHd0OFJDUFIyV2xMRDFrNnBiZlVEeG8rZkVBVytvcUxXUHpBRU41WUV5NDc2N0FqVWoyNHdwUzgrSmVqaDlST0tvVis0NnZVUGNzeGgyNEk4YUR6QW9FSy91Qk0wZUpqZmp6bkk1S2FoU3V2cWlJUXJ0MWNXeENuMS93QnhWalE1eXBkQTFMQWc0Q1p3Z1dWYS9GYktNRjN0eWdlZll3YWQzNzh5am1iRzF1LzVua2dYNXJzc0RiS1h3d3VDYXY4QXFVcFRrb0grNEVYWGVRY28xRThxNzVBTFFxODVOVy9tcFFGTlZIWWJHK0oxMXVCYUdQSlZBc1g1STlGLzRuRStDVVZzZjl4RjVkUzF4YjBTVVcrZlpCVUxjL0RLblZlTGxQYk9FcnBPeXhSM25KK0VyM0NKQUpuN2plbEdhUzNkL011MHArNGhXTEdGOW1Db0RqaUwvUDhBVUpUNEtXay84MUFUZXh0a0x0TDVUUUQvQUxnSU1MVjhncHBxbHVvV2ZGbkQ1aHJYdllJSmZKNFJYOXlsRjRUUGlMUVUrMll4TGFCZmp6TGxmVVR5UHFQYUR2dnhBTEl1V0JlWk9BamZ4TEtOVi9pQ0NyMWpURTdQSEZKNThTNFp6ckUzUUI5OWpnM2d4RkxRcm5xSXhkdFpFYkRRYkNrRzk4TEFYUUNtK29EVTE1b2liaWZsQ3EzWDB3YmJ1NytlU3dOQTl5bEtyOWtIVHZ5UTh2OEFLTE44bjNMbHovcUlhZFBMSzBINGE1SFZpMGM3QkFyaStPWEJwOE8xQTRVTCtJUFp2MFM3cGltdVQydHVQNG5ZUnZDcFMrdGxQaUFRY1Y2bnNmWUdRUWF3ZGcwSjlLdVVVUnUvRXR0UElyZitwN05MZnFaV3Qxd2xYUVI5dmp5NXBodGVvZHBQM0N1SENWVDVkSVViUnM5YktIYnNyaEVzS2FENWlIS3U0Q3FidnhVdFhsWHVJVUg0Z3BubXZkeWhLUm5rSWFEbnFJdHA1R3kzaFA3bFc4TjZ5c0RaN3lBU2w3OFJvYWQ4MVBGMy93QlFxMm5zVE01NWlWYkJ5UFJjSXRQSCs0WExLSHIrSlNCZmtwQThCOTErQ05UYlBjeW9zdDJ1eE1EcDFKYUszYW5EWkNtdzJPUU5YSzl5anB2cnhCUUF3ZVltNmZVVHZ6QXRhSHhFdWp0cTFIUVVHajEySWFMejFBbThQbUtqZkNQWWREekVVME45a1RVNTh5cjEvU0lSU3RscFlvVVdzSXJ0QkFBRFZlcDZWanNOK1FjcjRuUzZRWXNnT2xqdHNIYTZQRmNJQThENmg0Y2NtMmhqMTJJQkp3RlhlRmVJUEF0UlF1aFY4U09tdjY4eEJiN3A4UVp3S01adDl0aTEzSGxYUEMxMTFZaFE0UHFXRDQ5cktUdHoxRnZyVUtMZmZReEg3OVE4RTZkcUQ1WHl4RUx5dkYrWlpOcUNuNGxLTFcvcU5oTHFXQnNjN0E0clBtTjMzTDhRVXFncklDdmlVcmI5M0s2Ulo4eExPdDJjTG9ZMDVjRExHdmM4dXZVTEs1OTNMdTB2a0tnYXA3RlhRcjhURkZ5VmluTHFObms5eWdCNWZ0Z0NlQzlHTTNLOHp4VWExTVNOQ3ExWElpais0THFwbE1BbmtMNzVNQWZ0Z2V1VnJEaWNseWxXOFhWNlFsVkhoTDNQdWlZK3RSL3FWUlkyYlRDTFlwcDdVcXNIejVsWFJ1YUpablFnY3BSZ0t1ZlVBTVVIdWRNK2RnSXhwdjRsa2JpK3NpSUFOZUk2NzdveVdVYTAvcVhnMXB6c0JhZ2ZjUXNCNjh3eGJEMUtBRGIvQUVRZFVNL3RBQ2diOUUzdy9SR2ptY3F1eFhUelpDbU9QZVRVVXRaVjVONFJkRGVXWEc0bS9ETnJOdGErNHRDUnhnbzd2eEw5NjMyWENOK3B1S3BaWUlIMlRiaTJvdE4xaDJJN3JiOHhMQU9kOTNGMGc0YXh6VVM4d2dKcnZ6NWd2QSs4NUV4bEE5MUhYb3ZvdWFkYkNGVkcxYStxSXEwQzlJbmxpN3QzNGphRlh5NTBPdkkvWXZxRU8zdlc0R25pUFVGcVBqVEk0eGxMTHo2OHp6QUp5SmYxRURPMXMrU2oyVFZnZW9IRzYrSWY5S21yMVR4VVM3ajNDK2VodVhLb3M5UFVDdEtIekZEUHg2aThVNllWTFEyMFJzUGZPK0lnVldSdzBvMDBRTFJlL1VWRGJ3cE94YXQvVUFIa3J5V1V1d3JRSTJXK2YxT2xsZk53Mi9COHl0NFlXQnBkSTlmSnl6L1V0ajh4WHpHRENoRjdTUUhYZVZBRkxSdmVzdGFVcXdyc0FzYlhZb2x0dGRJRVhYNHVXcW8rbDZ3QXR5bVhuY05MbWtwMWpSWjErNVlKaStYRnBUNWcwOHZOOFJvS05IWDNQT25wRUxvRHllNTVqZy91SzdGczZGTHczc2JYVVA4QWFWQVU3aVFBUkd2Y2VOZGZtYlhLcHlOaFFMNmZNZXdLNllhaDU0cUlDdWpIWlFGVmtBZ0FudU5XbkVYVEJ3RGJjUUtoZCtLRHNRUVcwODl2eEIydXE3RmpjREs5eTlCWUc4eUFRQVdYY3FMVmpDM1FBUFVyTXIxbUhvKzJlYkRzQUJSS3V2a2lXR0ZzY1lnTUhoUUV0UnMxMkFvdytwUnBNOHJnVkZGdDB3S0dpVlpodnRpQmRmREtWeXlzZ0EyT2VvRk0rQzRVRmVFU3NGRVJaMWFqZW5YODhsUlFYTUx5SU5YNjdCSlo1dG5tVzlXaEVMb2FldXhlMjJzaURwdzdCaGRqNUp0VUxLOXd0Z2ZMWWxBQVZSVWFXQ3czUEVGV0c1MkVmNUxsclNMNEhNL00wQW41aVZGY3kyQ0E2SDl6QkVDRDd2OEE2akFyK1Y3L0FBRFViOVFXb29XOXcvOEFzVERtZkVOUjBZRVNqdmlHMVZyM1o2VnpiYWdKWWdMcnlob2piRjZPZGcwdXpJQnhvK0VDR3JXOWRDZEdGbXl6ZG5RN0xHZzBjdWZSbktsTnYwTElwQ1B4RmVhV1llR0xVQ01OaTVTcUFlMktvQzdQTTB3SUJWNjE0Y2c0TkFTcVV2UDdpRWEremV4dWtKWFNWQkNyOXg2VjhsTlgwZk1RNFh4NGxPTGZ1QXNZZk1FUjYxTE1XMU9qb2ZFQ0tVUHFFc3I5eWcydmdJSjU4ZW85SjdnU3gycTlCSDRScXl6cnlwVGpsZk1iR3Q3d2xQaytXZjNYSmczUGlCUEpYcUpLZFBwbHV1L0pOTkducWNZZWNuQlYzTmp4ZUh4RklCWDJoWUIvVXVxRzNzQlpjdnhEeGNxWExhOGdzZmJCZTF5SG5haTAxVjk0ZGxFMmo2bGpqUFZSSTFvY2pYdHI4VFVyMUhCOE02Sys3dVVIUEg2Z0J0eDVVeWlYM3NiclZoZTFHdktWWkdxTm1rUXZmM0wzaEhLVWlIM0VxTTF5WGdXaWJYeC91VWdSUjVteCtLZk1FeFFRc2pBdXFzMnJqekJwYXIxQVZ2RnlvdEprQlRWNUJ0dFZLSHlFY3ErL0VzVGxuekxLOXpKUTEraVVac1hYRG42aFpmbzl6QzZ2di9uNGg1RHRWQTZOOWx0QkVkQkQxckErSlVXczhuZm1Wd1E4cUdYMzkxS253RFRVS0I1WEQ0LzVqQVFkeVhMUkxiZTNHQUQwM3o3Z3lhdkNBSGtjL1V3Q2grNEFwZmRURVdGZHFOQm9CZ0xHbC9FS2xiWEJoamNmTXRnenRSV3dOdC9xSjA4ZTRORytmaU1Cb2cyVzhmQ1FvNzVmSk1BTHZ4TmlxVjRZQ2xxeEI0YkFnV3QxNmpac2ZTQzI3M2wxTEExUWZVc3hhdm16UUFDMTRsa0N0OHBhbFZkL3FKU1lIcUJkSytvQkNwbktpVW9LWDJjajBMdnNnSzFwdHlzT2FLUG1JbTFUbVFlVDd1WFk5T3c4c2lYbHVlNWpBTEtsTktQaUxkMVkzQzBUVTh5MTI5bnJkeENpNVRSckx2dlpxOFZCNEZoQjd1dTlsV0RWVkEwOHY5U3BzQjlUVDNMckh4Nmx0OHVHc1hMOVJwRDE4UkdLOHQrSXd6WXJIdy9nbUI4RzRBbzNKOU41TENnTnZ2aUZxbFhNd1hXQWpUT1QyZlg2bGpMblhjOFI1M3g2Z2wxbzc5VEJEV0RhcHI5dzBDbVVFOFJEbWk3dDdMbHE5VUhKaXA4RGxSVlFkcXJaMFdnd0ttMEpYaEkxME4rRlpGRmRHTndxVm95bUtXbHM5YkFGcUR4QUJqcGwrSmdBSGdSQmc4UUE4bmtGR1dMQWVIV0JacWc5UVdCdXU5bDNqamVGUUdnenk1RGpoR3lYaVkxTFFXQjhlcHFYZnZZT2h2ZkRIWGcrNTdnbnNnMkdBNFN1RnV2TEY0cmVzc0FSWGc5UnNBN3N4KzJPeHR0czJmNml0WWZjTEN6VHRWQlg0ZUNmQlZac1lVdmVWRVUrQ1oxWGZFQlFHajFGckdPaGpVNWZOZkVGZ011QktFcjFFRHBxQ1RIUWcwR1ZjQUR6dllMS0RrQncwMXoyUnA3VkZVSlQ2bUdWMDdOT0RuSlFzL2dqaFZVOUppdm52eE9IMy9VclExYXltMHR2MUtsVzB1UjViWHhCeGVMalJ0WGt3WFI5UkdpRDVTM093MW1NRHpGNE15OER4YzJDN0dFSWVWMi9NcVdXajVsQVAySU9rdHJzUHNSWTFTZlVGYUsrZmlNS2VlWTRMVjh2RVdJWTl4b0tJc0lxTjc4UldBS2VtVVhNUDZscFZDbWZLQTBrRlVSUUNxM0QzVThDWHZYZ2lJbmowWEhRbzlmY1ZLVTlucVgyRksyVTF1TjlsT3l3OGovVVNncEVxbzkyNENJV3RFcWcwUGt1VUJ3UFhJZ2hvK1kzRHlRV0hvOWtwUXQ5a1FZdFBtYzcwakFxazhlNEdWdVpVRDNVMi9VUlh2ZkVTRnUrSWhmbjVpbGdVK29VYjhLbUNGNTR5Qm9VSDFHbDVaTExLL0VzQldIek9GVzJKWWpsOFpZV0gyeERhd2ZFZUdBTFR2cVZXQXBqUlNpSmtEd3dPU25rS0htNVFTdWNnOUZmdWFYUm00ais1c3RkamE4UEFrd2c2UU5EMzU5UnpIdGVJOUh5ZUpWcFRudUJwQUhtNHV0cnoxT1ZuUE04cng1WkM2UHhjVHdPZTVTaXIyQUFSbHowZVhibWg5MUtwV3NnV3lwUy9tS08vdVVyOCtaVkd5a0RxRXVpcXJQNDhVUHhjdHB2SjQ1a0VQS2dkaTJyNGJFMHl2S2gwRFhsOFI3V2lYRWl5aDhTenJCcGNBQWQ3VXRnVStleENpL0dxbGpaS2NDc2dlbXUxQm9DK1l3V0JpcUdFcUZsNlNvc3F0eU1TNWJGN0JOUlE1RkxsYk0vK3dLc2RHemtSTUZWNVpZQUFRb0ltd2FQeHlkeDFtdXdvQUJFTUJaMXVVbDJ5dThpWEFzTWJpV1U5VlVVTlBFeGREMjRaZVBoaWZYUDB5Z0FyU1dWcDc3bDhLRDhlWS9RK0tnYXZrdldPZTRncGo3bDFGbnFKZXRIcXBWTmM4TVcxSzlFU3FSKzhnZDhrMDBXbnNzTFUrdk1QbDdsd1czc3NLOGo3UG9xTjFBenNMTnZqK3BUcmZWeDMwKy9VQXF5WEFBUFdWVUhYd2dhUEdSb3Foc3BiWkNBQnVCbGVXTmlIekRLWmZ1NVNoTzlpVjIxOVR1NzMzNGxnMnBUM3lWbEMvaVcvd0JqczhyY05tZGZHNnhmbEkxTVNJV3RYMldML3FWankvekRMQmZ6TzMzZHVvbHUzRzJyT1M4ODNFaXhZVEFmeVNub0ZIdTVzSXBaUHVyZ2lVbmpoeVVpd3Vyci9Nc2JvcnNSdXFTNGVKaXBRL0NBZGhSOHhGQ2kwTitwMFVYejZRVXpMZVBtTUt4OGNnYThiL3VYRUd2bU9Zd1NxakVkWWJ2bU4wVWZwMlhGcXdjWEdJcEIzcENnUW9lYmpvS3Q4Y2xONjN3cDJORVZVS3E3djVqWVduYkw4UVRvMWVtTU5JTjliMktQWnZ6QWRYT01aeWgra3NGQ0s3NmxLRm9nUG85M0FVTkZKNG5nUWNCNDh5aDkvRUd6dlhJUW8rZk1iV3A0NzZob2RPa2NyVmZic1JzZDh1eXpBMTZQRWFncW9ORkxyNmlxbmwyV3dNcVhLZ1AxRWFPbll0R2tkcFZrUURINWk4OWY1bHBzMmwyK096ZStaZWovQUZLMDM2cUd4cytiamJYRDVpdE1hbkxDMGJibVZ5QXJYTDFnaVBpTFRVdDh3VnRmTy9NS0RYUGJ0ekRyZGtWSFdxNWMxU2ZuSUxYdTRERkxxdVJ0TTYwMU9RTC9BREd4enJrc05QSCs1WTZGTlhIRFhicllJMm5ld0xLZGlWL0pyVVdIVEpZaHY5eHQ1bjNFZHV2eDRnY0ZHUEZGZWRqRGthdnRnQnBhOWMvZ1VkZmdNRFNteTYwVVJrcWpSbjZoS3piZG5qT0VvRjBqeW80S3FqYWNxSlBYeEFMQ05mVXFKQUk5MkdpZy9xRUJWMTI1UVZSNnlBcVdmQ0VybzlmVXNIQ2VQTEc2a28xNDdjSDZkUG1WVVNyc1UyVUZvb21ZN2FSZXNscFFHdDJQMUZMNUZQckx3SWtHMk9xMCtYYWlxcjVLdm54RUF2UTNoRmxUU0tZUGliQ1J1VitwZ0xhbGwrSUttd3l2ek9zYmZxS3gzUFhKY3J0UUtjc2lsRFo5UVVsbElpbEZ2K3A0c2J4UWdUV2UxalVpMGxDTWZaRVVMTDljbHphTmNxTDhKTFdlSGlhclBPUUJzcGZxRnh2MGlSUkZlSDFPQUY4bCtKVERZZHlOcHFuaUt4dTZneGFzN01RdFhpYktLeGFXWTgrSWpBaU1zYmIvQUlsUFI5UWdGVWVtRHFpTWFpMTJybXFnQXRYN2xBSXN3R0twd0hFaFRQMmpRQy9VdFQvMVFBQkFmTEswRCsvaU1kOFByc0tuaStXelhlZTE0aVVxN0RkZzFZdHZQbVV0dmRoVnZucjRoeHQ4RTl3U3ErY2xEZG5zcFdsVDdsQzYwT3dzWGVNd2J1L3VBTjkvMUZUcTRlSmJZUGlHTVBuTThBbE1kMnhwNW5aMXFkeEJzUENNQnVQTDRnS2tyeGN1TGdhUkhUbXBVNnNzN0tRQStiNURXNG5uUTB4T09UQ2VIK0dOVzNjMGhrMjM1dnRTeDhFYlNCRWFMNmlEU3crUFVKb0JQSG1PVzhBcDlRU3JNb3IxR3RhSUwvNURoVWJTSHBLaGswcThnRFVtMzNNMm1MaXRRV1FMZmRITDBEdWYvSWxuQnhIaE1sS3ZuM0hwYUJ4T3dPeHNmcUJMMjZPL0VERzBRVXgrNWVMZFlOcFJSQXEwODlSOEtoSUMyTUs0UzY3S0MzeDQ3TGpBSHIzRURhcVVHR3hEMEZhY2xhQVAxRDI3OU10b0w3bGpmSjBHVFZBeFBFVGg5cmN3TjIrTUlXU3QyMi9QcUtYcmx4Z1ZoQkUxM3RrVU50Wkw1YUV3TDJtRENzLzNIQVp1UzN6Yk9hRWlPcmdoYnM2VEFoU2ZFVlFaNHlObEorUGNMRVk4MzZocDczd3k1SFQvQUZEb0xpaUdzNWNBVU1QbVZYUmErWVVIYjlSQVpYUEJEMHVudTdLaWx5bEplTCtpVmpoWHFVWk9lQ0x5OG56UnBaWXZ4REpSbDMvTWVnYzhmeHM0dmdJcTk3citiZ0ZYVmJBaXgxZkgxRER3L1hZU2lDZlVhcUFjWkZXQjQvY04xeEJZTlV3MHA0Nzl3Q1dLMlh5YlZqd3dFb3Z5WEJvVUF0V2ZNUjBzK2E4eE9LK0tpcmJWZFl5NU5FbzJYTHJhMUd5N2RsUzhOYzFsbmc4d0k0ZDJrQzJtZUhZbFl2N1I3cjZQaVpyUXl1aXZKeUI0YzI1VEZsbVN5NVNmM0cxTFZ6dktMNG1oYlQ1SUJmTC9BQkRhdGFQVWNDUE96d3RGK0liVlh5OXdiV1dvd0luNmRocFdmbUZIRUxqcFA4eTdGdTk4U3kzVnRpTkEwcTVZUGxDdDNWSE1saUhON0VncjhwWnZzbktUWUdSRGg1L2NWdU5nV3ZmaVVXVGJ4OXhxeC9ETFJXakxsd0FDdStTS1BEdmlVcm9xUnhlVUd6U3FZbXRnVHZuQ1dDM2s4QW14dTYyVk9jNUd4cGNHcTZFMERYWTVaTlAxTEZGdE9TbUZ6NGcyK2tuUjVYK29sdGFhWUEyd3h2N09FYkxlU3pDL2NkZmtpQWZjWkJiVmtJNnRXK21wZXEwYThuWitZcXY2aGNJdFVEcjl4TFFOeHdDSG0yQnhhZVR6RGFlSGFncGhtWGZpSTN6NWxIWlZjZ282WGZxWXRsZjM5enpqZEtUL0FITFVpcDZTT3dBMDFZajVQNFRSeXEyejNCQjNMNHhPaTdPejVMeUhncUYxaENQbCtvbGIxOHpkYUhjamtBNFEwWWhDTkcvUHpCQWNCWVF0citMZ3FlMk5Rc0t0UGNFMk5XOWlXeitwbm5UNmhiMy9BQkZWYjEvVEU5dWU1UXhpWDV0ZnJrSHB4OXdZY0h5UWdmNk9SMGVGaEhPdk1SS0xWUzRCNHJZVXFwcUZsQ3ZjVjZGSlFpR3JpVFJkRXZEWlkyaDdqV1FZOHhOY0xLMWltaXZtRy83bmdmRVZYL1VDb1dCY3FxWGU4alVjeC9NQzZGdnhDaW9YVGdmTWMrZnNqcFZxSDlSU2o1N2NDdE5ndUNCbnFiZHgxcjlNcERHNVliSExnc3BleGRSMnVWT1phanpGK1F4aUtGNkR5eW1oOHM2dUJwOG4rSlpmcHlXbEhZM1dOZVpoaDl6MWNVTGVDVXRSZHhseDZQR1FnS2g1S2x6SnU5ZkUwWjRjUEdzekRVZEIxN1BFV3N1dm1QU01sRHpyRjhQN2xuQXdnYU41TEFWdm1JNDNPRUo1RDZqSWNmbnhFR3ZEbWRaVmw1blNacFRaUnFvalF5b1MydkQyVkhGV2RoSzdRbytabkJLZGdTQ1hkNjhtVU5YTk9zclRST05ISURvM2RjNUd5Z0QrMHNTdDIwOFJ4VFhsK29CVitmRTJqbVFvTk4rYWhVNkIyL01SaW40blFmbHVCWFNGbUZIbGdZaTdYaUxRMG9lNEtLMHJLR3ZPMTRsU3VoWXJkVlVGWi9jUUtkSHpEOUVDL05rZWtWNjFLOU9mTXhDOU9RVmN4NGxndk1sRW81RGJZOTZRMHJsTXZHMmk4bS9rZXhsdU9rdUNOMzg5ZzBoL1VLci9BSWkzZkVaQjhUMnExRmk4bDBzeFA3Z2hwOGVZV3VvRktLVkVEUVNWK0hpTkEwNUZiQ2tLOHhDeDQrWjVHN0hBbCtvTlhRcVhQajZua2ZNY3ZFUkhEOHhwTnY4QTVtQ05NKzM2bmdqb2pmOEE0c21GeTEydjR1clZaTnpvS1YrWUpjK1lFUTBWS0cxUDNIcWVFWWFSYytmRXNSTFpHb3hYSitCVHZxWG1lSlNjRlBuMUZLMVg0akxxcUR6QUdWMUxhalN6dGVZMlZ5bHA3bGc4RlNyQ3BNZ0ZJNlJSUjBONUxXWGpYR0FXdzNVc283NlI4empXeGxTcEUyMTVpbEduMlIrZ0RPRml6L0VLRGNwZlQvRUdmQjdoZEQ1OFNnRGg3U3lxM2ZxRnJjb21NTndRYUlGTjhaY1JkdzFvNTZsbzZ4TE4vQ2NVT3pDMUh6TGZINWxVbEhqek9sZWt2WXVvWU9zdlpVS1RucVd0d3VPQWlNUTRoOHg5a3VwVzJXUUtyZm5JVnF2bzh5clF5L01MWFZQek9sWFRPRlFyUjRSejQ5c0JZWDhTM0R6Y3ZsQUxqbmRSQ3kvTVNnR09RU25pb29IUlBGeldSby80bnRidmhBRndEN093cDgzUmhRWC9BUEpwUmRwRjYwT3l1VzhtbnhGcDhSVmR5SkZZWXU4U00zLzFVU1EyaC9DbXErNmppR3diZHNnMktWY3Z6RTBEQXh3bzJIUitVUXJjWVVIYnFhcFpzL0hpWVczT3lnMnV4UDAyUVFLNjhxTkNQcWlvbkQxVXVObi9BQ2xSWUt5Z29WdldZSzkvbUlBOGpQSFRvemEyN2VIeExXZ1MyRU5tYjRtMjJoNGplY093ZHNWSHVadjFJMUZWY1JYNElFdm5zYXhmT3dkaTZyMUFtVmU1TUo0Zk1GTGQ5eWpRZnFCVS9TNG15dmY3bWo1WmhuNmxINEo0NnNxNy93QlJLYkJoUHNuZVo1QzZnN1NtSzVleGJUR29qVGJQaUw4TGtRQ2pmeFBKMlg5ZmNTMTRsUDJSMWtUVDlwaUFTakN4ZlJNRnNRbm1ya0Y0Si96RWFzUExpYVZBWGVOeHE5YXcyMHZKWmpvVFJuWjBXWDdsQklhdHE2OFNuekE0TGtCeGNpaFZkZkVLL3dEZXhCc2RJcXJ4Zm1IQXhXa2FTMGkzbHhIaDU1TEM5OVN5elpla1ZxVjlrTTBNN2ZmNHNiOXBEeW1ZdnpJMFRsRHNzVlRYb1BNc0doOUVMcUZ0TkZRTWpzUUJyYTllWXIwZG10ZGxFOXpsUlVDcnJmRTZxdFBFTmxTNkFTRkF1NnhTVU5kbW5COFNyVHlSVHFjQklESWd2Y2xVYTFKU2dTdk5SWGxyMTJVNERYdVZCYlBxWUlmRnkwNDJJVzNVZkViNTRUa1ZWcjlRS1d2d1E0RmpSc3ErNWQ0V0VSYjVrcWZjRjA1ZitKcHN2Nmd0NGE1R0dqZFl4U3FuYmVEUGo5UVdXNUNIVy9jWGZ4T0ZFcnhXRW9zWGhQajA0c0tHZVkvQXNLQ3A1WExnang2ZXBZb05mOFJWTzE3WVZWYStwNFJEWlJ2YkloV3o2bDBVK1piVnk0bEFkK29xTDJLK2llQmVRdnZJanl1dG5ralhoaUlVZXV6QnF4R09ZL2lvcldsTDVoUkhWYytaYmg0WUpXRlhMWGJpVjhqKzU2b2g0Z3ZYOHhqUzQ3U3dnbUZMaFZtVHlseEpZdFV0VzF4K3B3MVk2UFBtSWFORFQ1anNOclIrV0VkWW9yUEZRc2M0eVdCRi9NNmM1TFBFQVBjRmpkYitwaWEvZmlEVTZleGx2RVNDKzlZb3RIdjdoc0tHbnc5Z1F0RWVmY05WdCtZYUt1bkxsclhFS2dCcTY3Q3BySGFnNkVwdWVKZ0YyRHo3bFhkaTBGb1N6L2dsWHY4QW96UHVlSnhWbEhEektBQXQzVThKU3ZNYWhYN1BjMVdnbEcrcjR6cTJWcytSbjl3dHlteUd1bEUrOWxGck9RQUw1VXNFWGxxbUpYeE83RFkzUzFoTVFSdDNFbGU5Z1V6ZlVVYWVFT28xWWhBNUFjQ09tMmZFTkdzV0poZ1N6OFNpdGdnOFdCZ0ZENWdNZk1vZ25tNGVXM1VTV3daWTVqNmppL3BDMjlveTNiWWdYTFg3alEzVHhPVjNCZEI5enFIMUY3WmtzbGVGL3FVeFZmTVZOSmNmTDFrdXowaW5oc1dEMUExUitHSnQrcGdPMmYzRXIvazkvd0FJNGRpSzBCNUdwN1l6NWFLWHNyWXByNTVGVXF3OHMyNGZpSHNVWEtlK0lLTWhlakVBbms5TVV4VUZCVFpjdEZwNDVFQXRjOEVOS0t2K0k0c09Oa09CdCs1VGFGbCtaMEJTRzFBRVVlVFhEWUxyeVI4RmEvMUJmRDVaVlU3WEl2TDdCZVBQWU4ydStHNVRUdWNuUlRheTdXVUYyK3dvVFZlNHVydmZFVGlySWhmdEpVY2NtRlVsZWZjV0ZiVWIrTCs1ZHMvY0s0eWd5ZWNsWldRUVZ5M1dEdllxODJLNWVUQ2c4eXB0MFV3MFdRNzNzUGxDbXIvTVNxR25tNGNLN0FuSDhSblg5U3gxc0NYL0FJaUt6MXNRVWRlcGxvNzZpTFoyK3p5Mk9QdUQvTXUxV0h4R25JZmhYSXZDN05wWktxeGN1NWV3dG9sRVBLaTJ3MDdIZzl6M1dXVDhuWjFjOGJXb0xhN1V1TkdZRStTQ3dIRCtGNFBzc1ZGRFJyN2dtaXg5L0VFdWNwYWpEN1pBQUh6NVlXeU5jS3NnNkxnNjVuSTFaZTVBNjhrU1ZzTUF4dnpGRG5QY3NyUDNLK0Y3RVMvS1FzOEIwdUtkS011V1JjcnhEUSsvQkVMV29KVkdrcDh3ZU9WK29Rd0I1KzQvUW9nRmJyMU1HSTNVcFlpTUtQSkZMSmI2SlRkbHppalJXTXlCK1pRS2VUSzdIeU4rNDZGc1RZTloyWFBoWG1KRE1lNDh1YnY5UXpPTUhzUThtcGhpOWVNYW1LQ0F3Yk9BSkxPU3d5b3FDbHE1ZXlqc3ZLOCs1YWxOekJPU2xaQzBvWEJEc3UyM0phbTVjRk1RcXZxQUR2bVdDMUx2dklwaDRnQzZOaHZqa1Zwc3BsdDNlMTVsMEFQd3h2RG9kaGF2NTVGZmdoejVnQTVjMDA0N1BXeTI2NFBZbExRaEVPZVRQdVZybjFFd1ZzVGdmL0p2QnlVNlZxR0ZuR0kvd1BQMjR2c0gwYk8yb2NHNGhEUTc3aThsbng3ampXMGYzQ25yY0ZFdjYrb3lKcWpzUmU4aUhTWU5YTTRaZHdMR3pndHRTMU5WQlI4RVVOVFBFd0FGZkVReU9URG5tQ08zOXdXYkpCRkViT1hLYlN2VUlCdTNzb05HM0VHdDg1QlhtNm1YajJMby91S0tOTGphalRYWlpTalBMNm1OblBNTkt2ZmN1OUdxbm5XM3NWVzdGamJFNzZZbFkwc3VueDlSMzBnaGhyN2d2V3N1NTZpb0cxaGpkaEtYZUp3SHpQUHpHZ2x3WHkvZ2hxTGQ4cWFhbUtFYW1RNlJtMEwzN2xOSzloQlJ5WHdtVEV4TUZIU0ZWbU1WT1AzRnR1ODlFb21YYzBvUWJ1NVlrMFhSWXhiYjVtOWVHNFZZSHFPSGZ6QlphZkgzTU9YZkkwNktIOVRXb0tpMzRtVnkxZ3NzaVZUakZndy9KenNDTVV0OGpxY1B2K0M3OUowZHB2OEFjWUY5UEU5VHV2M0FRNFBJVFVjTGdrcXFweW9CSWQ3OEVQV1BoY1kvbVpTa3VLSEpiYXpsUjNYb2lHTGR5aGV5akNyNTh6SktvREc0TTZkL1VFTmxlSlZMbmRnYVhuWWhvRzhFYXFlWFpZOWpveE9GZDdDT2hBc0tHSnZ2SlRaTytDQTJVUjlTeDVQcVVHTk1wU3NJS0FDQXExN0ZUUW10OXdMcTVUL3lsbnh5ZGNxSis1WSsvRUJyekF2RTI2cnZaV2lyOHgwMHBneHZ2aUs5cVlkZndSZmhZWldlWmRwTTJYZnlzcSttK29ENWxENmJncnBUQThnZUNOelIxZmd6RXR5c2xTMnUrSlZzNWMwVVM4UGMwUEsvRXJTaDJmaHBnVjV6L0VUVFd5eDIvVVJxaDNzR2pTWFQvaU9yRGVReHRsK0kvZ3VWQ2ZoNFI4eGtOQVhzWlo1cVAzQVcrZndZV1grWVRjc2djdEc1bE52YWdVam01QjFVRGhSY1VpUXZ5c2dFeFNBOFcrSlI0R3RKazZGeEJ4ckFWVlFESkVDUUZxb05GWFI4eHFRZmxuY3NkcmErcFRMUm4vQys0QTducU5BM3oxQU5aWTZ4UTBjbHhyODVPaTZDSUQ4bzJ0OGtydm5JRktmVEd5aHVvZCtwMXlKYlJjWEl0NGthOTNIQmxlWExlWGsybDVjUm4rb2xZenJJWDB5eGduNWdEYURMZVRPMzJJc2FDYWV1UkhRanIyb0tpZVg4U2pUTjJJWDZPeHJZdkR3eXN1NHR1dDlRVHhFdm9FdDM5Unhrb1AxT3F1S3UvVXZqRHl0TnppNy9BRkx1aGFsOEVxanR4TER4VVFNRTh6NVI3OWRpV0RYTmx2TGUzUEpUWXl4NWpvMU12QWZNR2dWWHovQXQvWVNBVW9ua2ZCRWI0T0VxMlVvYzhNVU5FME5xTm5YZjZpSEcrNFY1c0lrdTJBT2wzRVFIbm1JVm9sQ2dkdmY5UUZuaDhSS0loVnhENWdkanRmbDVnRmpvcTVxRmVPeEZxakJOR1M4UG1VL3FLOFB4Y0ZtelRzRDU0dzdybnFGWThSQW1sdjZsaFFHejZpbHFrSlpkTEJIcUFnYjVoMTJYWENwclZiR3Iza3JxTmtDeUpTc3g1R2lOUzlzN0VhVWg3aC9jeDJZSlMrYllYVmtkRHpOc0FjN0ZEUkJxc3FtZE81NmcyWDVPd2JjU21JdDN4RnZINXVLdFV3UEtvYUxGYnpmcVBnRlR4WHFjTHFMSjMvVTVMRVBSQlNuc2VWQUM0MzJvZzJxby9tQUZaY2RpS3MxRFVBRDBSTFRBc3VaSHZRQlhqalpLQlJLOEhQNDBMSDJTemdOSGh3aGNLd3dmaytDR2hYV3JwR2djT1Y3aHRKeDl4Z0lQN21VUXZyNEpwRE0yRExjT3dkVUZwei9pVTFyZkVBbmZFcWd1SmZicGxOMkpiUkJYeWVrTWtLaExDZ20rNVpRTmo1Z1dwQmZtTkgzRmkvaUNVcHBnKzM4eEtTOUs1RXZKaWwvVWNiVWkyOS83bW00NzQ0K1lBODFNTTRVc0Vhc1JsRTFzaUw2bjRLNUtIMTl4NXhzS1UvdU50SUtaWUV1MHpKclNpZzc1dVZiZDE4UkFNSjUrcFpiNHVhVVJlME11dDh4WFpEeVdZVEQ3bXR2OVFxcUUrcG15eDE3NGw3ZG5KUXZ5UjlKZG8zVENuSDdnZ3haWGlVYWMyQTIrQ0pRN2JjNDdBNURoR1g0anFvbk5oaDdqcDl3ZmhCNWVTM0lneGl1RFp5eGVMK2lXN0RRbG1kSlhoNTRmd2hqT3hQUStDSzZBUHFNdjBsSVVheklRTG5tSWV5R01xUlUrWlNkQXcrWVdSNGhaZ0F2YmlBQnUvZnVKVE9UYnB3bG5YSW03T2tscEI4RFV3VlZmTWJwaXp5d1d6clF1Qms3blpncjIvWFlOOHRnSnFMaWk3NGhMWDA3RlhjbHZOSUFWZlo4bkprb05aWHpPaW9xd0xsQ0RseWtSUytRUUxyNGhyNmdCOVJOTUpkaXozTExCQjArSUFLZ04xNmhRSWxpakt0cDJVVVZIbVFCOVRXRFNBMG4zRUQ4UGlVU2p4SDNaRGx5YVNydnpVcnpLR3UyOWdOenM2ZnFBK0s4ekE1RUEzRlpjR0EvdVUyQ1FwY2dEMlZveTdEVVdvNldTL2ZpYmNQdkRrQ20ySmJSb3FNb0o0S2xqSlJpaVdmeVFCYjlmd3hWVEYzN2p3ai84bnBVOCs0c1MzNmxjZThoYkQ5TE5nZUltZjNLV05wQUZkZk1MQUJ5YW0ycFlRdW9lL3dDb3IxNjdLZHZrQVh6NUpVNFA4eGdlQTRSUXl5VkJYZkVickcvbjFLaG1mV3dEZnRkc1dqSTFXWThnQnc3NWpwVjNzZEJXUXpMbDJJeS9IdWJLVWptdVFlU2Q3VmZFVGNXamZjVlBCVHNiY1RzeXBGa2NXRVc2SDVubXpaZHRPZW9QM0RFcllxbko0Y0pxaWFYcEFBcXAwK2ZVcE5maUF0UUZxVWZkRXRvc2czejh3dXluSmJndzhrMmREMU1VOXkwQTZOVDQ4eGZOUzJiTHFZUU9iSEQxc0s4c05BSmRJdUdxWjh4SGI1UFQxTXZKZjdocHZJbU1MczlnTkZ2NWxOS3V1N0cxbEhMTzNGb3prL01RYW8rSmVBcGIrRENWTFdkSGlFYUtZSzl3TDdlUmlDK1ZBbDhlVUxCVThpaXcrUFVacitVVnQrUFU2Z1NuRVRZN05sTmFiOFMxQXVwVldVT3VYa3B6S3AvcVZhVnAyaVVTaFpxNXdFeDQzazhqU213QUxmR3hzRWRZSlVmdHFPaXFaVU51d0NnNUErUlVxMzhRTnQvRVMyNGdiZUhtRjk4VHkreUx2TmpacUdSVlB1WlJaRXBVbDgrcFRmeEdhdFV5QzkvU0tBYVpZN2N0RVkxdmxpVmh6VTdQWS91V3JlenRQVCtLTDkvRXFodUZMWHFYdThsRGtGY3JQRVJsS1hBdE41TFY4eTd6ejRqZ3hBcExZbVVTdkRUeEVhL1pCemFDZVQxSDZsbk9FRHA2U2xlN0VlR1dyNGc4djRxZFRqM1l1N0c3L3dCUkNFOXdnVjdtTmQ5UWhwamY1cy82anNEYlBQOEFBdXJnZzdOYi9PeElLamNBTjBwN2g2ZThpdXlIdVdyc0R3U2dGVlVZRjJQMUtkWFBQYmd5MTV5SjlWRzFFM0lHN0RuMUJMdmlhRnE3bUFZT2R5QVRDdmh3alcyNkdiUEl4OEVhMGU5bG0rTGx2ZjFMTldEOE1HYnN3dXJCa0NtMzhUaXpHdkV0VTJ2aVcrSnJ6VEZuYmhzcFVhb2ZNcDVmMU1HVVUzQUhHR2RTQzFTMzNFdXFoUTA5OFFKWTRNQ2dYK3BUejI5bHQ3ZnhLcEY1OHh0OHRUekwybzRvREVIL0FERzF1NWhrNjk3QllOZ3pVdlplZk1zRjduZm1MZk4vVWQ3QWE3QVZFR2hGekpScEJLUE1NZW9HVFBNRzk4RW9INW41bEVlcFhmVUExeVdmaUxEN21hMUsrTFUvcURRSUgrTEg2bFJCQkpvK0lMdFh4SUNVaFA4QUVBcDA1S1NrdnI4d0NrMjlXTG9OK1BNck43cnhjb1BtZERKUWNoVnFxK0lkTkI4Ui9HOFE2SG1QWVAzUE12M0tVMGMyTlZUZHUxVTBhVXp4VVBTTDVSamh5M3RWRzZERzRnalFUd1h5Vk1BWWVEeUFjSWk4Q1lEZGdaYkgyT3hiQnVhMnY2Z29ic1YrWTZEY1cyMXlkYTNGWFc4aWFBWk9HWlUxZGVIS2xvYU5pR2p5eDIrWjRnWFVSNjVLdmtwVDNFSHoyTkdyVXc2TmZVZGRzWjgzRXM3MlZ4MzNPQ1h5djNBWmpaV25JYlM1Z1hseksvUElOTWQ5UlhZN2M4Wkx3b2pyVEVMb21ubFZET09UNWZpVnhPYzJwL3VMYmZrbi9qTVA0dUNHejZjbDN6WmdHRmVOZS9UTGEzZXdGMXl5QkRUVHl2OEFISFEvTWN5bFI3NUdKV2pVR2wxMklzTjh5eXJybklJcEsrcFNuSG1HQ3FneDJhZkd5bGFRWEpRSzR4MWQrcGlyUDNLR2prNkpNdnhDQnNpUGF0T1V4VmNyUGNJRTFmY3hwZlVQakNBczJreTdZSU9RdDJZMnFsWjhRb2RJZlVCTnJzZlRMdCs0WitlUlV2Wkxwbjlwd0NkTW5pNExQY3QzOXlxMTVLUUlsVmhCYjJOcGo4U3JLeXZNRnFwdDVDNnU3K0lQaW9jOXlsYWNoNVlGZG1lNGhaNStJQUhObWxzVWZVR3JDSjllWW1OOGl1aG9ya0IxbnlObFVOd1BSQkRHTkR4YzRnbzFsSG1VV0FYTDhmbUhjNUNoZDdHTm0zSEhKMGlwZXhYeCs0bmdrc3JEWDNQVDhwUmVWaEZjcis1WUh4WkZVQUorR283dFkvbitDTjJZUEZaSDVOd3lqdVg5eWllbmg2bEYrYjh4N3lJY2ZiS3ZpS3JLdjdsdWhyTzNaS2VFb1piY0VqRE5uLzFFd1NycFI3bDBJQ1dYNW1QRU9WT21vWGVSby94RXpkZ2I2aVBxVnRIbWNSdXV6aGNEVFpCWFkrcm1SZ3RWTGRxbzJzcS9VdjMwbGpZSFp4dTdaZkE4K1llZDRlb3B0MkZkWjU1emt4OXdBRkxkNlExLzdqK2c4UUpWOHptaHlJUnQ4U2p1Y25ubVMyN3NQaUErZk11NVpzeGRuN1psNWRTMEZRUkt1ekcxY2lsZzhRS3Q1VGtxNjgzNWw0K0VIZlAvQUJBc2gvM0JmWnJ0WCtaUlQxRjZsbjRsL1A0bkh1NGMxWlMzcytPekxyMURsUmFWN0xQeEN6eDlTeTBqek4rb2F0NkNlRitHTFpWNWtZb0UyczdrQWRhSGorRE1YK1lsYW9vRDl4UXpWOE9tSFlBN25ZVmp4T214ZG85d0pya0hyd21CNGZKRGxkZzU1TWNwcTMzQ0ltQjJMYTNST2Q3QlVmOEF5TmhjRG54S1ZBdXRpeDZXRlNwWUxOcnhGang4VDFtM1d4V1RQWElMYmdFbnpGUzNEekJSWFdWVHhxZkk5NU90NThRYzU5U2twS3VOSEpRU01SMHNvUFIrSm9wdjlTbWdENmlwcHV5YUgzQkY3RDZJZ3dxQUViYkxrcG5pNWhXZVFEdnhHdWR1VXI3OVRqTnJzb29EKzRac1Y4TUtsNEh4TXBSbHhScHlXS2RnOUtpTldhUWRvYWpISUI2MTVxVmg4eGFTN0lJOGl0ajhRNkJCWmNGOVFWQzY3QlJtdmp4S1c5bWJyWVFlZmNTM3ZpZnBSMktnbHN3V25tVnE3cUszZWZ1eUVLVS9mOEVWSHpMMTV5dmNTb2I5TUlBdXM1S085MzNBQzJDekNiK29oYSt4dFN2Nmo0Yzl3aEdBSTg4U2t4MWxncUVDM1ZzU1VvTlNHa1hVWUxyblk5NzA1S2pDcW1qc1E3SHAvVUc5N0s0cG45cTJGaHNHd05aNDNzU3Y5VHZ6VVhnL2R3YllmaUtiZmp4RGhObE8zeVY0aDdZZ1d3OVRRdE94YnczVUtXTHlZclcrcC9TUCtJS0hQekVLYWw3QXZiMkllOGptSFdXdWlVdkg2WnExN0pTcUtpb0phZStKcWdhZ0FtL3pBVnJveE95aDZ5WXI1aWtvZ241amhzZmZialliaEZ6TmdMbWxucU5rS2Z0Z1VWQnB6ekJEM0RYNFkzV0ZzM3JzTk9WUGxzVlB4RnIvQURQTU04eGhYaDlSOGlhYkY2YmZJMm13dnlUbnc1L2JDRFZjL2l0NytxbU8raFJUNGlpaVB1QWFGY2pROHIrNEFWNjRRVmpzYkQwekF0Zk1hQmtSL3dCeW5oTG90eDlSa1BtL3FiTmNZQmRoT3pQa1FRRVY4UmIxenhBcTMrcFJhTThUd0Vpb2hiL3RLdjRQaVV6elVwWVlkMWlDVkVwcW9WV3V5NWJ5Z0hhK0VIMlZING03MUl2TmpRUzZsMUZydng0bHJBTCtmRUNuejZZYWNmRTk5Wkd1d1JiTCs1M3VvcVJJdGVZdFdyczY3QkNkbW16SmRaTlRIOXdIN1MydE4vaXhYWEkwNS9jczg5bDlYRWVESm84djNGMUJ4aG9pRzBXdm1WKzRxeno3aGQzY3F5VlpWZk1OVS96QXpaUjVXeFE4VG1ubWRvcU5HeC9PeHVVb1oySUQxcmtBTnFBTzJrS0FidkNCRFhUdnpLOU94eS9NcDhHdlg4RXQrNnJsc25BMTZJaWpvODlqRWVoc0NpbTQwS3IvQUtoM3UvTXZadGU1ZU9lZW9jY05RSzdrT1Y5amNIbVdsSUR6S29QZ2lMVGlnaUZFNnhNNVVBcmZEWVU5OGVaaFpBUmZtQUJEM0VOcXBnNVRsejByOFJmRVZXdVIrSjFsbXhaN1lvMnF1QzFHcXo5eStIekZ5MWk1bUVzV00rb0V2b1g0bUdNcnNzZ0cxNmhtRGZ1TDB2ekROOWU0SlRUN21LUDJoZkl3MXYxT0dUUlh6Rk5DVUN2N2xIdGtQZldDT25Uc1Uxb0dJRFYvbUxPeFNWbDl1Q1h0eE1jY2l0RXhXN09PRmhaZEsyTHluelBMYnNORGNqcWdnUGZNWFdpV0tPQkZUY2JaVXluMUN4ZHlPdjFPUEk0b095eUpHdzNJbGNMdmhFQ3pBajBQZm1EeDROL016UEQxWDhDMjIvRXVGbS9FZitJOWJGaHlVRnNYYTM4UmEwNmtSVDUvMUdnM0ZPMWU4aHdDSzNicUZxTDhUQlNXRUtVM1JMQ3B2aW9LZ0NOSGk2bEE5UUxqUkxnVmJwRTFTcHN0NC91Rk9zZENVL0UxanoyQldFNnp4R3NDUWcyeVhjYjcyTkRVVnVxWXdMbGxKcEd6a3RmSjlvaS9OUldhOGVZK0ZSQVpudWU3WmNCRGEzMUVFcHlORFczS2VGUmR6WnJpWjhRZFZBSDI3TGhGeU84TytaVlhSOTNFdFhBOE1xcUxJTmNWNmxEWWoyWTlGU3h0NGVSV3N0SUJOUDZtdVlqQzJyNGpyZVFYRjVmNmo0Snp6TGZhQmJlakxhc1l0eCs0WDF4WS9FOFJGNjloOS8xQ3VQY3RpOGkyMk9TblhmOEFVVFRzZjhSNjJWVzNuektmbDh4WHgvcmtTNXF2N214ZCttVUNqeEdyYmgzQ1B3Znd4ZG9mY1FGNzJmY3BUbkdJcFJYeEtwcXNqbmlxaGEvZk1CUzNwd2pBK0I1bERYOVM3amtMRkgvMkd2SFhjaUFqZk1iZVVYVVV2Z21ncFBVVkpRSGdJeHBXRFUxR2lLOW9yQnVCUHIxSG81UGk4bEQ5ekoyVXZaNkhaa1QySjRRTTg3RVAxTnd4ejh3YzdFQ3NmSVhaWUIveEZaeUFMVTJGUmZKbGdjbUFIL2NlMWRMTC93Q1VHcmZJUEN2NGdXYTNOQ3BTdi9NN2hVUmNjOHp5UGN5bkxsMWsxeEw4eGZmUDFINy9BQjh4SndUVjlueE1NOFJzalFVMU1IWUxWVG9HRTZ6SmRWV3dhODNBOHZQVWJXcXVvWTEwZ0NHOG0yQ1g1V3k4UEVNZFE5ZjZsWDJ0Z0Y3Y3l2UDNGb3NDTDIzd1FKeitJbGpoNmhEd1ZSWHFIeHkxUmhwT1M0VjRMNm5rUzJOKzRyMVE1OFNvVnlOcFc4eUJ3YnYrb0lSNzZ6UzdiOXdnSllQVVhrV1FEajh5OG9Tdk92YVhLSFE3c0dyVktDL1VxVWpwTEVKeGlPY0lGQitqa2JEUDdsNWFIVTRBMlV2NmdsUzhnaTFWVDVNbXFMbjlER2wzeEFyVUM1bEFkOVhNZko1VXhKbmZQaVYvY2FGTjBNYXg4T1ZNVStlL0V1ekUwNTA3RjZJSElmbGZJSzR6cS9Uekc2Y2pqdklVMGxMVng1aFh1M0dqb2xhMlZVcmJQRXBWNWZxZVIrb2dKUlBYbjFBVXEyK016ZnQ4UjM3OFhIMk1ndHBWU251Y2I4MVBwOFFYejRuay93QVQ0ajZTNWgyQXJQZ05qWktVdmg0anFEVENmSThSUnlTbndpdjZpV2JGRG40aVdycTE4UW5vWEtMUXR0Y3pBTmo3K0lVRmdhL2Y4SDIvaERYNEQyN0s5LzdJVUdKdFFEelM0WFFnS1BtQ3B6ZmNvSHFucEF0WXEvUG1GdmdlTGhOZGUzdUZnSzlYMk5jYlYzS2dXUEFWRVhDWjhSQnU1UzNFc2ZIbU4xaVh6MzZpdVA4QWNBRnNmRXByTWlQdkpkYjRsM28zVWZGanJJTm5zbUhzd0xsRm5ZL0NaSEwrcGRmajRqUUpMRzNmams4RHljYnEyZDFCK3BZWUY4QzF2M0FnNWJ2ZU02SFlnZlV1emYzRTByeEgzZXdFZC9jSGc4bm12Y2RDM1VBRGdRTTEydXBOVlBaWUF4V1JGTDhzQnQ4ZWV5aThPZW8yTytaWWVhaVUyenhmcU80MStacHdsT2JQT1BQY3BXQjd5VzBieWNGOXdZT0w5eTNPdmlBMjhNUkx1MXhhQkI1NVRrcVlKZm1DZWw5ZkVzK2o3anlPaFBYMDJQZGFTRjZSK1NVdXJEYmx2MXBtUXFSL0YvRDNseEhXQVBnbi9VOVdscW9jZ3FJRHdyS2pXWGRqTUpmSjRnamV0OUpWaXVMNDlSRFZMUE1hV2ZBOUVxMFlyMUhONEROZ29FQ2g3aTlwOTBFVkRSNkp1dWdlNHFWZHZZeTg1UGsvaVpkTGpMTWV1a1dPZ3dYV2o2bDIxZmprNm8vTXEvTUs3ZFQ5azZncGtkYkRqUDdocGNKNEVxS3NySGtIQjdLUytSUGI5eTBmSy9NSzlxZXkxK2lkb2Y4QTJhWHQvRWF5eUZIdXdxKzdFRC9tS3U2UTZCdW5XSzNUTTdMWFhVTHEvTDFMUnUrbzdqalVDbERYNHVWWjVONUtITXZ5d09rQ21sdnFVdVdSQ3RKK28vTmNnMjcrNFBTenl5enpzTU9Nb3Z0ekFCMjU2Q3BkNTVscGFmVXRyamNhemQ4VkZQbDl3TnNqc1cxOEJCQUxLWDNGSHJURWcwMkR5VUwvQUZOMVFQTEZlR200QTAxVHlWZ1BBTytZczAvcitCV3lpUUVDK2NNbUY3aGF5cXhYTGl1TUlkRnZKdHJYcVBnSVY0Nk1FcGVlNEZUencrWjJHbmg4eThWTGYxRXRmVFh0U3luS2NpUVZUeWVTQTZYUmtWdUQxRFRaTGNLZ1JhZmZxSUYxeU10ZWZNYU9LYjlSQXB6eXhGM1YvYzFoVjZqcTdxSzBPLzhBTUwwL2NGS0tyMUFSU1hDMlhoL3FXbjE4U2w0WEFBR0pvT0hpNDJNOHlucVdyczBVa1I1SHROQlZXekFEOVRzZE9XeDFVaWZUWWx1d05iaDdqZmlhZmozR21PemdySjFYK29vTGFseTFoZFJxM2wvSkJ2VDh0U3luWmdFWDh3cFNPK29CVHg0bDB2UkZEN2pLM2FYQkd2OEFNS1h2NGlBWVM5NElDbTc4VHd0czdvNUx0aGRJZnVjZmM1M0lLSHg3bXJuaUlXYnZkZzczUEVYVGI4UWJvajZSSzh3RC9DNE1DTFIrWjFmQU9YS1c0aGNWV1VxTW9LeFBXMUt3WG54L0NMbG43cUROL3dBbmdqb2dOVnNLQ2dQVUt1NzZtZzZUM0NpMitabXRDRzFTMzl3MHEwT2pBb2NIL01VV0lPZWo1am1ocXVibFRUVGxrQytUMHhIQzBSYWgzL1U1YUJ4bHFTbitabExIekxGdFMrbEdOS1hLTUk2VkM0a2lEVTNRNHhqcHUrVkRZMSt2aUJUZkkxVjFLMTh3VEtucmY0aEpSU3dhcFd4cjV5VWMvVlJ0Ymo0bEM2Z09YenNYT1B1ZTE2U3RybjFMdGc5b1dlUHFBNVB1TGRaWXVjOHhDODM2aXJ4S05iTHkwdXZpTnJGakhma252clVvQnpleFZ5ZHphOXBBUFRFR2RoUTZqVVU1NDhWN2hRMVZ3MVdMenNRUFZ4QTJOdVhqL0VOREI1bW54S2JmbVVpLzRuTDcrWmVXUFBGVFhMYXVPTnZJdE5qOTV5VUdGeDNiZ1YxTHlCWlVTRlkvRW9OSnRlbzE5eVVXeS9rbFRSNEg5a1ExNGR1LzRYeS9ScVcyN1pMZFlROVlIcjVoWmlXLy9aRWREWFBxQXBwMkFORkgzRVVZRDM2ZytRTjg5eDlBdDhuRWhhdnRSVWtCMmxsRUorVXV4U3ZXbzFvVVY2SlVLdnZpTENIcEM0YmJjcmtXbHRYaUIydmRZdHdlb1YyZThqWndWcFY4UUt0Q3VLOGhsL043aG5sVHlPM3lPLzhBaVV1OFZBVml6MlRLOUQxTFBMbnFXNEpIc3NhbXNCc280bHA0bFFhVitZVlhOOFZFZWpYbGc4R055Q1BBc0YvZnpDdzdLYnUvM0JlbzIzeWVvWGZLSmJWWjlUbmtXK0VmQXlXVVI2bG42SW9MRzJzOFF3dGJKNUtPVFJsWkFKNkdjT2xlb3Q2QkJibFFEZzErSXF1amtBYlFKenF4QjhaQTJRSzh4ZCtJSVBaZVVkOHk3WFpieC9pVWJFZjdJcFZBY2pXQTA5Ukx6OWVvVlhJdGNDb0YvY1NKNys0bEFwWHFOOE1mNmhwNFFuaWd6M3BHby9JYi9oaHlKcnNZK1JNL3hHM3g0K29mYXFmcVVTMnZrYkp4Q2RwZ2dKY0ZMdW9KWE5lOVNITlRXRytQbVdPWGxYSmtFdTlvdi9NU3dmUVp3S3Erd0MwdWVDc2luQjVqc3NJK0xoZ1VSeGw2THJYM0JlMEJ6WmJRb1gxbHBkK3ZtYXUyOHBqU0VhZnFBQmFnejZlSTJWZk9URnBUNEowUXF2RUt1MUExTVBpRGxpVkVYckxGbHlrQjUyMEpHVlRIbXBTblRzWW11U3A2U2xHNi93QnlvaTJzNVVwZzBMd3YxTExDNmh2bEFsaXZoelpadEdRUkFSTEtxOTl5L0pkKzJYYlloOVNoVzFLK3kzdnhMNmM4TXRTMENVWENlUlZQOVJKUUY4RVN4RHhFVWJGVFpWb1ZIMy9tQmU1TEx5R0paZmE4endyc3laZDNVYStqNWdhNzJCeTdxSXU4L3dDSlF4aWlzL3M3TDMxTEtMclBKNVp3aFZiS0ZQTVFaN2lJN3p4VUs2UEVSc3FvQ2xMTnVOekk5aTlqcHY4QUZxVlpGYTMwUlVxeC93QkkwSG5SMjRDMWwxTDh3NmxUMUUxZjd3TldKY1lUelVGQlZQSzlTeEFqMnpJT3ZBeFpzUzN6TlNXUHVKZ0Y5cEt5MEZnS3JMKytSQ0ZmTzVHUzBBOFgyVlRRdDI1ZHh4dnNDRW9HYlFQbHNLcWVGWGV4ZTJBeldYYVRaQldzdjM0aWhpbGpUTDRhZUdhTVllcy9NRStYNWwzS3I4eTdidCs0anJWZk1RVWcrb09kUDMyVzAxR1ZkS1MvVy81aStmNVJ5VFgvQUxSc3VuM2NFVlQ5eGZqK0dHay9BdUs2L3ZIb3NRVXZ2MFQ2SDNHMGV2aVdISDNjMi8wWTVLcDhSTGhOZmovaVhxZHhZcC9hZUd0RWZWL2NwOHc4L0hraDZSQ1c2OGZ1Rk9tTi9FNEJobHpCbmlWdk1vT0g2ajJ1VGhETlNvbVZjL3JMZTU5U2w1L011ZWErNCtqeVhHVFNIdkYrSDdsdkRURXZpSTdiVCtTa3hBbm4wS3Y1UDZYM0dpYVVpQTl6U1hnRkN1UHRSOXFEZGtLVW9JNmxpWC9BS2FtTUMxMy9BRmdkMUl4VVVMazhIK09BL1lmYWhES2Z4Q3p1ZTZsbWYvTW0vd0RGaitBQ3l1UDRCcW5XKy81aktmOEFqUG1UZitBSVAvZy93UDhBelA0Zi9tUWd3clQ1MGFvNWZ3bTdyK0lmL2lBVGZyK1FQbGZ5QVlQblRELzhnQWZ5bzMveERYRk5VTWJvaFFQOGYvL1oiLz48L3N2Zz48L2c+PC9kZWZzPjx1c2UgeGxpbms6aHJlZj0iI3RpbGUiLz48dXNlIHhsaW5rOmhyZWY9IiN0aWxlIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxMjgwIDApIHNjYWxlKC0xIDEpIi8+PHVzZSB4bGluazpocmVmPSIjdGlsZSIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMCA2MDApIHNjYWxlKDEgLTEpIi8+PHVzZSB4bGluazpocmVmPSIjdGlsZSIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTI4MCA2MDApIHNjYWxlKC0xIC0xKSIvPjwvc3ZnPg==\");' +
        '--tw-border:url(\"data:image/png;base64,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\");' +
        '--tw-title:url(\"data:image/png;base64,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\");' +
        '--tw-controls:url(\"data:image/png;base64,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\");' + '}';
    // A parbajfegyver tipusa (sub_type): a tablazat sora es a csere listaja irja ki.
    var OH_FEGYVERTIPUS = {
        hand: 'ütő',
        shot: 'lövő'
    };
    var OH_HELY_KULCS = 'smcz-munkaruha-osszehas-hely';
    var OH_SZURO_KULCS = 'smcz-munkaruha-osszehas-szuro';
    var OH_MERLEG = '<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25"><rect width="25" height="25" rx="4" fill="#8a6a3a"/>' +
        '<g fill="none" stroke="#fff6e0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 5v14M8 21h9M6 8h13"/>' +
        '<path d="M6 8l-3 6h6zM19 8l-3 6h6z"/></g><circle cx="12.5" cy="5" r="1.3" fill="#fff6e0"/></svg>';
    var OH_SZAZALEK = ['experience', 'drop', 'luck', 'dollar', 'regen', 'speed', 'pray'];
    var OH_EGYEB_NEV = {
        experience: 'Tapasztalat',
        drop: 'Találati esély',
        luck: 'Szerencse',
        dollar: 'Fizetség',
        regen: 'Regeneráció',
        speed: 'Sebesség',
        damage: 'Sebzés',
        pray: 'Ima'
    };
    var OH_ERODHARC = [
        ['fb:offense', 'Erődharc támadás'],
        ['fb:defense', 'Erődharc védekezés'],
        ['fb:resistance', 'Ellenállás'],
        ['fbs:offense', 'Szektor támadás'],
        ['fbs:defense', 'Szektor védekezés'],
        ['fbs:damage', 'Szektor sebzés']
    ];

    var oh = {
        oldalak: [null, null],
        szuro: 'teljes',
        targyLista: null,
        nyitott: null
    };

    function ohEkNelkul(t)
    {
        return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    }

    function ohEsc(s)
    {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c)
        {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    }

    function ohKep(d)
    {
        var k = d && d.image ? String(d.image) : '';
        if (!k) return '';
        if (/^https?:/.test(k)) return k;
        var cdn = 'https://westhu.innogamescdn.com';
        try
        {
            if (Game && Game.cdnURL) cdn = String(Game.cdnURL).replace(/\/$/, '');
        }
        catch (e)
        {}
        return cdn + (k.charAt(0) === '/' ? '' : '/') + k;
    }

    function ohTarolBe(k, alap)
    {
        try
        {
            var v = JSON.parse(localStorage.getItem(k));
            return v == null ? alap : v;
        }
        catch (e)
        {
            return alap;
        }
    }

    function ohTarolKi(k, v)
    {
        try
        {
            localStorage.setItem(k, JSON.stringify(v));
        }
        catch (e)
        {}
    }

    function ohUjOldal(nev, idk)
    {
        var o = {
            nev: nev,
            idk: {},
            jelolt: {},
            szint: Character.level
        };
        ohBetesz(o, idk);
        return o;
    }

    // t38: a betoltott darabok jeloltkent is megmaradnak (fegyvercsere: ugyanabbol a szettbol az uto vagy a lovo);
    // egy betolteskor helyenkent az elso darab kerul be (egy szettben ket parbajfegyver is lehet).
    function ohBetesz(o, idk)
    {
        var kesz = {};
        for (var i = 0; i < idk.length; i++)
        {
            var d = ItemManager.get(idk[i]);
            if (!d || Wear.slots.indexOf(d.type) === -1) continue;
            var j = o.jelolt[d.type] = o.jelolt[d.type] || [];
            if (j.indexOf(d.item_base_id) === -1) j.push(d.item_base_id);
            if (kesz[d.type]) continue;
            kesz[d.type] = true;
            o.idk[d.type] = d.item_id;
        }
    }

    function ohNevHozza(o, uj)
    {
        o.nev = !o.nev || o.nev === 'Saját összeállítás' ? uj : o.nev + ' + ' + uj;
    }

    /* ---------- szamitas ---------- */

    function ohAttrKulcs(k)
    {
        return CharacterSkills.allAttrKeys.indexOf(k) !== -1;
    }

    function ohSkillKulcs(k)
    {
        return CharacterSkills.allSkillKeys.indexOf(k) !== -1;
    }

    function ohElem(x, ex, add)
    {
        if (!x) return;
        if (x.type === 'fortbattle')
        {
            add((x.isSector ? 'fbs:' : 'fb:') + x.name, Number(x.value) || 0);
            return;
        }
        var munka = x.type === 'job' || (x.bonus && x.bonus.type === 'job');
        if (munka)
        {
            var wp = ex.getWorkPointAddition(x, -1);
            if (wp) add('munkapont', wp);
            return;
        }
        var e = ex.getExportValue(x);
        if (!e || !e.key || !e.value) return;
        if (ohAttrKulcs(e.key)) add('a:' + e.key, e.value);
        else if (ohSkillKulcs(e.key)) add('s:' + e.key, e.value);
        else add('x:' + e.key, e.value);
    }

    function ohTargy(d, szint, add)
    {
        var b = d.bonus || {};
        var k;
        if (b.attributes && !Array.isArray(b.attributes))
        {
            for (k in b.attributes) add('a:' + k, Number(b.attributes[k]) || 0);
        }
        if (b.skills && !Array.isArray(b.skills))
        {
            for (k in b.skills) add('s:' + k, Number(b.skills[k]) || 0);
        }
        if (b.fortbattle)
        {
            ['offense', 'defense', 'resistance'].forEach(function (n)
            {
                if (b.fortbattle[n]) add('fb:' + n, Number(b.fortbattle[n]) || 0);
            });
        }
        if (b.fortbattlesector)
        {
            ['offense', 'defense', 'damage'].forEach(function (n)
            {
                if (b.fortbattlesector[n]) add('fbs:' + n, Number(b.fortbattlesector[n]) || 0);
            });
        }
        if (d.damage && (d.damage.damage_min || d.damage.damage_max))
        {
            if (OH_FEGYVERTIPUS[d.sub_type]) add('tip:' + d.type + ':' + d.sub_type, 1);
            add('dmin:' + d.type, Number(d.damage.damage_min) || 0);
            add('dmax:' + d.type, Number(d.damage.damage_max) || 0);
        }
        var lista = b.item || [];
        if (lista.length)
        {
            var ex = new west.item.BonusExtractor(
            {
                level: szint
            }, d.getItemLevel());
            for (var i = 0; i < lista.length; i++) ohElem(lista[i], ex, add);
        }
    }

    function ohSzett(kulcs, idk, szint, add)
    {
        var leiro = west.storage.ItemSetManager.get(kulcs);
        if (!leiro || !leiro.bonus) return;
        var szett = new west.item.ItemSet(
        {
            key: kulcs,
            items: idk,
            bonus: leiro.bonus
        });
        var fokok = szett.getMergedStages() || [];
        var ex = new west.item.BonusExtractor(
        {
            level: szint
        }, 0);
        for (var i = 0; i < fokok.length; i++) ohElem(fokok[i], ex, add);
    }

    // Egy oldal osszes erteke (mod: teljes / targy / szett).
    function ohErtek(o, mod)
    {
        var v = {};
        var szettek = {};

        function add(k, n)
        {
            v[k] = kerekit((v[k] || 0) + n);
        }
        for (var s in o.idk)
        {
            var d = ItemManager.get(o.idk[s]);
            if (!d) continue;
            if (d.set) (szettek[d.set] = szettek[d.set] || []).push(d.item_id);
            if (mod !== 'szett') ohTargy(d, o.szint, add);
        }
        if (mod !== 'targy')
        {
            for (var k in szettek)
            {
                if (szettek[k].length >= 2) ohSzett(k, szettek[k], o.szint, add);
            }
        }
        // A jatek a kepessegbonuszba a tulajdonsaget is beleszamolja.
        CharacterSkills.allSkillKeys.forEach(function (sk)
        {
            var a = v['a:' + CharacterSkills.getAttributeKey4Skill(sk)] || 0;
            var sv = (v['s:' + sk] || 0) + a;
            if (sv) v['k:' + sk] = sv;
        });
        return v;
    }

    // A tablazat sorai: [kulcs, nev, csoport, tipus]; tipus: '%' szazalek, 'seb' fegyver.
    function ohSorok(v1, v2)
    {
        var sorok = [];
        var nevek = CharacterSkills.keyNames || {};
        ['right_arm', 'left_arm'].forEach(function (s)
        {
            sorok.push(['seb:' + s, s === 'right_arm' ? 'Párbajfegyver sebzés' : 'Erődharc fegyver sebzés', 'Fegyver', 'seb']);
        });
        CharacterSkills.allAttrKeys.forEach(function (k)
        {
            sorok.push(['a:' + k, nevek[k] || k, 'Tulajdonságok']);
        });
        CharacterSkills.allSkillKeys.forEach(function (k)
        {
            sorok.push(['k:' + k, nevek[k] || k, 'Képességek']);
        });
        sorok.push(['munkapont', 'Munkapont', 'Munka']);
        ['experience', 'drop', 'luck', 'dollar'].forEach(function (k)
        {
            sorok.push(['x:' + k, OH_EGYEB_NEV[k], 'Munka', '%']);
        });
        OH_ERODHARC.forEach(function (r)
        {
            sorok.push([r[0], r[1], 'Erődharc']);
        });
        var ismert = {};
        sorok.forEach(function (r)
        {
            ismert[r[0]] = true;
        });
        var egyeb = {};
        [v1, v2].forEach(function (v)
        {
            for (var k in v)
            {
                if (k.indexOf('x:') === 0 && !ismert[k]) egyeb[k] = true;
            }
        });
        Object.keys(egyeb).sort().forEach(function (k)
        {
            var n = k.slice(2);
            sorok.push([k, OH_EGYEB_NEV[n] || n, 'Egyéb', OH_SZAZALEK.indexOf(n) !== -1 ? '%' : '']);
        });
        return sorok;
    }

    function ohSzam(x, tipus)
    {
        if (tipus === '%') return String(Math.round(x * 1000) / 10).replace('.', ',') + '%';
        return String(Math.round(x * 100) / 100).replace('.', ',');
    }

    function ohTablaHTML()
    {
        var a = oh.oldalak[0], b = oh.oldalak[1];
        var v1 = a ? ohErtek(a, oh.szuro) : {};
        var v2 = b ? ohErtek(b, oh.szuro) : {};
        var h = '<table class="' + OH_ID + '-tabla"><tr class="' + OH_ID + '-fej"><td></td><td>1.</td><td>különbség</td><td>2.</td></tr>';
        var csoport = null;
        var db = 0;
        ohSorok(v1, v2).forEach(function (r)
        {
            var x, y, sx, sy;
            var nev = r[1];
            if (r[3] === 'seb')
            {
                var s = r[0].slice(4);
                var t1 = ohTipus(v1, s), t2 = ohTipus(v2, s);
                if (t1 || t2) nev += ' (' + (t1 && t2 && t1 !== t2 ? t1 + ' / ' + t2 : t1 || t2) + ')';
                var mi1 = v1['dmin:' + s] || 0, ma1 = v1['dmax:' + s] || 0, mi2 = v2['dmin:' + s] || 0, ma2 = v2['dmax:' + s] || 0;
                if (!ma1 && !ma2) return;
                x = (mi1 + ma1) / 2;
                y = (mi2 + ma2) / 2;
                sx = ma1 ? mi1 + '-' + ma1 : '0';
                sy = ma2 ? mi2 + '-' + ma2 : '0';
            }
            else
            {
                x = v1[r[0]] || 0;
                y = v2[r[0]] || 0;
                if (!x && !y) return;
                sx = ohSzam(x, r[3]);
                sy = ohSzam(y, r[3]);
            }
            if (r[2] !== csoport)
            {
                csoport = r[2];
                h += '<tr class="' + OH_ID + '-csop"><td colspan="4">' + ohEsc(csoport) + '</td></tr>';
            }
            // t38 (MrA): a ket szelso oszlop szinezve (nagyobb zold, kisebb piros), a kulonbseg semleges.
            var k = kerekit(y - x);
            var ks = k ? (k > 0 ? '+' : '') + ohSzam(k, r[3]) + (r[3] === 'seb' ? ' átl.' : '') : '0';
            var o1 = k < 0 ? ' z' : k > 0 ? ' p' : '', o2 = k > 0 ? ' z' : k < 0 ? ' p' : '';
            h += '<tr><td class="n">' + ohEsc(nev) + '</td><td class="v' + o1 + '">' + sx + '</td><td class="k">' + ks + '</td><td class="v' + o2 + '">' + sy + '</td></tr>';
            db++;
        });
        if (!db) h += '<tr><td colspan="4" class="' + OH_ID + '-ures">Tölts fel egy vagy két felszerelést a két oldalon.</td></tr>';
        return h + '</table>';
    }

    function ohTipus(v, slot)
    {
        for (var t in OH_FEGYVERTIPUS)
        {
            if (v['tip:' + slot + ':' + t]) return OH_FEGYVERTIPUS[t];
        }
        return '';
    }

    // TESZT: a Rajtam oldal a sajat szinten, teljes bonusszal, osszevetve a jatek ertekeivel.
    function ohEllenoriz(o)
    {
        if (!TESZT || !o || o.nev !== 'Rajtam' || o.szint !== Character.level) return;
        try
        {
            var v = ohErtek(o, 'teljes');
            var elter = [];
            var egyezik = 0;
            CharacterSkills.allAttrKeys.forEach(function (k)
            {
                var j = Number(CharacterSkills.getAttribute(k).bonus) || 0;
                if (j === (v['a:' + k] || 0)) egyezik++;
                else elter.push(k + ' jatek ' + j + ' / mi ' + (v['a:' + k] || 0));
            });
            CharacterSkills.allSkillKeys.forEach(function (k)
            {
                var j = Number(CharacterSkills.getSkill(k).bonus) || 0;
                if (j === (v['k:' + k] || 0)) egyezik++;
                else elter.push(k + ' jatek ' + j + ' / mi ' + (v['k:' + k] || 0));
            });
            var ws = null;
            try
            {
                ws = WearSet.getWorkPointAddition(-1);
            }
            catch (e)
            {}
            if (ws !== null)
            {
                if (ws === (v.munkapont || 0)) egyezik++;
                else elter.push('munkapont jatek ' + ws + ' / mi ' + (v.munkapont || 0));
            }
            naplo('OSSZEVETES Rajtam: ' + egyezik + ' egyezik' + (elter.length ? ', ELTER: ' + elter.join(', ') : ', nincs elteres'));
        }
        catch (e)
        {
            hiba(e, 'ohEllenoriz');
        }
    }

    /* ---------- felulet ---------- */

    function ohTargyLista()
    {
        if (oh.targyLista) return oh.targyLista;
        var l = [];
        try
        {
            var all = ItemManager.getAll();
            for (var k in all)
            {
                var d = all[k];
                if (!d || Number(d.item_id) % 1000 !== 0 || Wear.slots.indexOf(d.type) === -1 || d.usebonus || d.action) continue;
                l.push(
                {
                    id: d.item_id,
                    nev: d.name,
                    kulcs: ohEkNelkul(d.name)
                });
            }
        }
        catch (e)
        {
            hiba(e, 'ohTargyLista');
        }
        l.sort(function (a, b)
        {
            return a.nev.localeCompare(b.nev, 'hu');
        });
        oh.targyLista = l;
        return l;
    }

    function ohSzettLista()
    {
        var l = [];
        try
        {
            west.storage.ItemSetManager.getAll().forEach(function (s)
            {
                if (s && s.items && s.items.length && !/friendship_set/.test(s.key)) l.push(
                {
                    key: s.key,
                    nev: s.name,
                    items: s.items,
                    szett: true,
                    plusz: true
                });
            });
        }
        catch (e)
        {
            hiba(e, 'ohSzettLista');
        }
        l.sort(function (a, b)
        {
            return String(a.nev).localeCompare(String(b.nev), 'hu');
        });
        return l;
    }

    function ohPanelHTML()
    {
        var h = '<div class="' + OH_ID + '-racs">';
        for (var i = 0; i < 2; i++)
        {
            h += '<div class="' + OH_ID + '-oldal" data-oldal="' + i + '"><div class="' + OH_ID + '-cim">' + (i + 1) + '. felszerelés</div>' +
                '<div class="' + OH_ID + '-forras"><span data-ohm="rajtam">Rajtam</span><span data-ohm="mentett">Mentett ▾</span><span data-ohm="szett">Szett ▾</span><span data-ohm="urit">Ürít</span></div>' +
                '<div class="' + OH_ID + '-kerdoboz"><input class="' + OH_ID + '-kereso" placeholder="Tárgy keresése vagy [item=…]" autocomplete="off" spellcheck="false">' +
                '<span class="' + OH_ID + '-x" data-ohm="torol" title="Törlés">✕</span></div>' +
                '<div class="' + OH_ID + '-nev"></div><div class="' + OH_ID + '-helyek"></div>' +
                '<div class="' + OH_ID + '-szint">Szint <input class="' + OH_ID + '-szintmezo" inputmode="numeric" maxlength="3"> <span data-ohm="sajatszint">a tiéd</span></div></div>';
            if (i === 0)
            {
                h += '<div class="' + OH_ID + '-kozep"><div class="' + OH_ID + '-szuro"><span data-ohsz="teljes">Teljes</span><span data-ohsz="targy">Csak tárgyak</span>' +
                    '<span data-ohsz="szett">Csak szettek</span></div><div class="' + OH_ID + '-tablahely"></div></div>';
            }
        }
        return h + '</div><div class="' + OH_ID + '-also"><div class="' + OH_ID + '-fogo" title="Húzd a magasság állításához"><span></span></div>' +
            '<div class="' + OH_ID + '-alairas">Crafted with <span>♥</span> by smcZ</div></div><div class="' + OH_ID + '-lista" style="display:none" tabindex="-1"></div>';
    }

    // t39 (MrA): az ablak keretes resze a Kereskedopult / Kalandsegito sajat ablaka (a natív wman keret fix
    // kepdarabokbol all, magasabbra huzva szetesett). A stilus a shadow DOM-ba kerul, a jatek CSS-e nem eri el.
    function ohStilus()
    {
        var p = '.' + OH_ID;
        return OH_TEMA +
            ':host{all:initial}' +
            ':host{position:fixed;top:80px;left:80px;z-index:20;display:block}' +
            ':host([hidden]){display:none}' +
            '*{box-sizing:border-box}' +
            'button{font-family:inherit;color:inherit;font-size:inherit}' +
            '.frame{position:relative;display:flex;flex-direction:column;width:' + OH_SZELES + 'px;max-width:96vw;' +
            'border-style:solid;border-color:transparent;border-width:27px 14px 13px;' +
            'border-image:var(--tw-border) 35 16 16 16 / 27px 14px 13px stretch;' +
            'background:#e6d8b6 var(--tw-paper-tile) 0 0 / 1280px 600px repeat;background-clip:padding-box;' +
            'filter:drop-shadow(0 6px 8px #0007);font:12px/1.3 Arial,Verdana,sans-serif;color:#32200f}' +
            '.bar{position:relative;min-height:62px;padding:23px 8px 0;margin:-17px -6px 0;cursor:grab;touch-action:none;' +
            'user-select:none;-webkit-user-select:none}' +
            '.bar.fog{cursor:grabbing}' +
            '.mark{display:flex;justify-content:center;align-items:center;min-height:39px;padding:3px 7px 7px;' +
            'background:var(--tw-title) center / 100% 100% no-repeat;color:#ffe7b1;' +
            'font:700 24px/1.15 "Times New Roman",serif;text-shadow:0 1px 1px #241008}' +
            '.vez{position:absolute;right:6px;top:1px;display:flex;gap:3px}' +
            '.ctl{appearance:none;width:20px;height:20px;border:0;padding:0;border-radius:50%;cursor:pointer;font-size:0;' +
            'color:transparent;background-color:transparent;background-image:var(--tw-controls);background-repeat:no-repeat;background-size:80px 40px}' +
            '.ctl.mindzar{background-position:-20px -20px}' +
            '.ctl.mini{background-position:-40px -20px}' +
            '.ctl.zar{background-position:-60px -20px}' +
            '.ctl:hover{filter:brightness(1.2)}' +
            '.ctl:focus-visible{outline:2px solid #805a24;outline-offset:2px}' +
            '.stage{padding:4px 8px 4px}' +
            p + '-fo{position:relative}' +
            p + '-racs{display:grid;grid-template-columns:236px minmax(0,1fr) 236px;gap:10px;font:12px Arial,sans-serif;color:#32200f}' +
            p + '-cim{font:bold 13px Georgia,serif;text-align:center;margin-bottom:5px}' +
            p + '-forras{display:flex;gap:3px;justify-content:center;margin-bottom:5px}' +
            p + '-forras span,' + p + '-szuro span{border:1px solid #c9a26b;background:#d2be96;border-radius:4px;padding:2px 5px;cursor:pointer;white-space:nowrap}' +
            p + '-forras span:hover,' + p + '-szuro span:hover{background:#e2d0a8}' +
            p + '-szuro span.' + OH_ID + '-aktiv{background:#4a2c1a;color:#f3e2b8}' +
            p + '-kerdoboz{position:relative;margin-bottom:5px}' +
            p + '-kereso{width:100%;box-sizing:border-box;height:22px;padding:2px 22px 2px 6px;border:1px solid #8f7a51;background:#fbf5e6;font:12px Arial,sans-serif;color:#32200f}' +
            p + '-x{position:absolute;right:5px;top:3px;cursor:pointer;color:#6b4f2a;font-weight:bold;display:none}' +
            p + '-nev{text-align:center;font-weight:bold;min-height:15px;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
            p + '-helyek{display:grid;grid-template-columns:repeat(5,42px);gap:4px;justify-content:center}' +
            p + '-hely{width:42px;height:42px;box-sizing:border-box;border:1px solid #8f7a51;background:#bfae86;border-radius:3px;position:relative;cursor:pointer}' +
            p + '-hely img{width:40px;height:40px;display:block}' +
            p + '-hely b{position:absolute;left:1px;top:1px;background:#3a2a12;color:#f0c86e;font-size:9px;padding:0 2px;border-radius:2px}' +
            p + '-csj{position:absolute;right:1px;top:1px;width:14px;height:14px;background:url("data:image/svg+xml,' +
            encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="#3a2a12"/><path d="M11.6 6.3A4 4 0 1 0 12 9.2" fill="none" stroke="#f0c86e" stroke-width="1.8" stroke-linecap="round"/><path d="M13 3.4l-.5 3.9-3.6-1.4z" fill="#f0c86e"/></svg>') + '") center / 14px 14px no-repeat}' +
            p + '-szint{text-align:center;margin-top:6px}' +
            p + '-szint input{width:38px;height:18px;text-align:center;border:1px solid #8f7a51;background:#fbf5e6;color:#32200f;font:12px Arial,sans-serif}' +
            p + '-szint span{cursor:pointer;color:#6b3c12;text-decoration:underline;font-size:11px}' +
            p + '-kozep{background:#f2e6c9;border:1px solid #c9a26b;border-radius:5px;padding:5px}' +
            p + '-szuro{display:flex;gap:3px;justify-content:center;margin-bottom:5px}' +
            p + '-tablahely{height:' + (OH_MAGAS_ALAP - OH_TABLA_KULONBSEG) + 'px;overflow-y:auto}' +
            p + '-tablahely,' + p + '-lista{scrollbar-width:auto;scrollbar-color:auto}' +
            p + '-tablahely::-webkit-scrollbar,' + p + '-lista::-webkit-scrollbar{width:15px;height:15px}' +
            p + '-tablahely::-webkit-scrollbar-track,' + p + '-lista::-webkit-scrollbar-track{background:#4e3924 ' + OH_GORGETO + ' -30px 0 / 60px 30px repeat-y}' +
            p + '-tablahely::-webkit-scrollbar-thumb,' + p + '-lista::-webkit-scrollbar-thumb{min-height:30px;border-top:2px solid #947d53;border-bottom:2px solid #382416;' +
            'border-radius:0;background:#846841 ' + OH_GORGETO + ' -45px 0 / 60px 30px repeat-y}' +
            p + '-tablahely::-webkit-scrollbar-thumb:hover,' + p + '-lista::-webkit-scrollbar-thumb:hover{background-color:#a38953;filter:brightness(1.15)}' +
            p + '-tablahely::-webkit-scrollbar-button,' + p + '-lista::-webkit-scrollbar-button{display:none}' +
            p + '-tablahely::-webkit-scrollbar-button:vertical:decrement:start,' + p + '-lista::-webkit-scrollbar-button:vertical:decrement:start{' +
            'display:block;height:15px;background:' + OH_GORGETO + ' 0 0 / 60px 30px no-repeat}' +
            p + '-tablahely::-webkit-scrollbar-button:vertical:increment:end,' + p + '-lista::-webkit-scrollbar-button:vertical:increment:end{' +
            'display:block;height:15px;background:' + OH_GORGETO + ' 0 -15px / 60px 30px no-repeat}' +
            p + '-tabla{width:100%;border-collapse:collapse}' +
            p + '-tabla td{padding:1px 4px;border-bottom:1px solid #e3d3ad}' +
            p + '-tabla td.n{color:#5e321a}' +
            p + '-tabla td.v{text-align:right;white-space:nowrap}' +
            p + '-tabla td.k{text-align:center;white-space:nowrap;color:#7a6a4e}' +
            p + '-tabla td.z{color:#1e7a1e;font-weight:bold;background:rgba(60,150,60,.13)}' + p + '-tabla td.p{color:#b02020;background:rgba(190,40,40,.08)}' +
            p + '-fej td{font-weight:bold;text-align:center}' +
            p + '-csop td{background:#d9c49a;font-weight:bold;color:#3a2410}' +
            p + '-ures{text-align:center;color:#7a5a30;padding:20px 4px}' +
            p + '-also{position:relative;height:15px;margin-top:4px}' +
            p + '-fogo{height:15px;margin:0 250px;border-top:1px solid #a28b5d;cursor:ns-resize;display:flex;align-items:center;justify-content:center;touch-action:none}' +
            p + '-fogo span{width:44px;height:5px;background:#826844;border:1px solid #d4c49e}' +
            p + '-fogo:hover span{background:#a38953}' +
            p + '-alairas{position:absolute;right:12px;top:1px;font:11px Arial,sans-serif;color:rgba(43,33,25,.55)}' +
            p + '-alairas span{color:#d7473f}' +
            p + '-lista{position:absolute;z-index:30;width:230px;max-height:260px;overflow-y:auto;background:#f6ecd4;border:1px solid #5a371e;' +
            'border-radius:4px;box-shadow:0 3px 8px rgba(0,0,0,.45);font:12px Arial,sans-serif;color:#32200f;outline:none}' +
            p + '-lista input{width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #c9a26b;padding:3px 6px;background:#fbf5e6;color:#32200f;font:12px Arial,sans-serif}' +
            p + '-lsor{padding:3px 6px;cursor:pointer;display:flex;gap:6px;align-items:center}' +
            p + '-lsor:hover{background:#efdcae}' +
            p + '-lsor.' + OH_ID + '-kij{background:#e5d09c}' +
            p + '-lsor small{margin-left:auto;color:#7a5a30;white-space:nowrap}' +
            p + '-lsor b{margin-left:auto;border:1px solid #8a6a3a;border-radius:3px;padding:0 5px;background:#d9e6c4;color:#27500a}' +
            p + '-lcim{padding:2px 6px;background:#d9c49a;font-weight:bold;font-size:11px}' +
            p + '-lsor img{width:20px;height:20px}' +
            p + '-lures{padding:6px;color:#7a5a30}';
    }

    var OH_HOST_ID = 'smcz-munkaruha-osszehas-host';
    var OH_CIM = 'Ruha-összehasonlító';
    var ohHost = null, ohGyoker = null, ohLatszik = false, ohKapcsKesz = false;

    function ohFo()
    {
        return ohGyoker ? ohGyoker.querySelector('.' + OH_ID + '-fo') : null;
    }

    // A jatek ablakainak legmagasabb retege (mert: 101-tol felfele), a tobbi smcZ panellel egyutt.
    function ohNativMax()
    {
        var max = 100;
        try
        {
            document.querySelectorAll('[class*="window"],[class*="Window"],[id^="smcz-"][id*="-host"]').forEach(function (el)
            {
                if (el === ohHost || el.hidden) return;
                var z = parseInt(window.getComputedStyle(el).zIndex, 10);
                if (!isNaN(z) && z > max) max = z;
            });
        }
        catch (e)
        {}
        return max;
    }

    function ohElore()
    {
        if (ohHost) ohHost.style.zIndex = String(Math.min(ohNativMax() + 1, 2000000));
    }

    // t41 (MrA): hatra az 1-es retegre, pontosan mint a Kalandsegito es a Kereskedopult. A t40 20-as
    // retege a jatek ablakai fole kerult (azok egy alacsonyabb tarolo retegen allnak), ezert visszaallitva.
    // Ismert: MPI alatt a palya (19-es reteg) fedheti az ablakot.
    var OH_HATSO_RETEG = 1;

    function ohHatra()
    {
        if (ohHost) ohHost.style.zIndex = String(OH_HATSO_RETEG);
    }

    // Elso nyitas: kozepen, felul 80 px; utana a mentett helyen, mindig a kepernyon belul.
    function ohAllitPoz()
    {
        var vw = window.innerWidth, vh = window.innerHeight;
        var w = Math.min(OH_SZELES, vw * 0.96);
        var hely = ohTarolBe(OH_HELY_KULCS, null);
        var l = hely && typeof hely.left === 'number' ? hely.left : Math.max(10, (vw - w) / 2);
        var t = hely && typeof hely.top === 'number' ? hely.top : 80;
        l = Math.min(Math.max(0, l), Math.max(0, vw - w));
        t = Math.min(Math.max(0, t), Math.max(0, vh - 60));
        ohHost.style.left = Math.round(l) + 'px';
        ohHost.style.top = Math.round(t) + 'px';
    }

    // Bejegyzes a jatek ablaksavjaban (a Kereskedopult savFel-je szerint).
    function ohSavKeret()
    {
        return document.querySelector('#ui_windowbar > div.windowbar_frames');
    }

    function ohSavElem()
    {
        var k = ohSavKeret();
        return k ? k.querySelector('.windowframe.' + OH_ID + '-sav') : null;
    }

    function ohDock(mutasd)
    {
        var dock = document.getElementById('ui_windowdock');
        if (!dock) return;
        try
        {
            $(dock)[mutasd ? 'show' : 'hide']();
        }
        catch (e)
        {}
    }

    function ohSavFel()
    {
        var k = ohSavKeret();
        if (!k || ohSavElem()) return;
        var div = document.createElement('div');
        div.className = 'windowframe ' + OH_ID + '-sav minimizer4' + OH_HOST_ID;
        var cim = document.createElement('div');
        cim.className = 'windowframe_title';
        cim.title = OH_CIM;
        cim.textContent = 'Összehasonlító';
        cim.addEventListener('click', function ()
        {
            if (ohLatszik) ohMutat(false);
            else ohMegnyit();
        });
        var jobb = document.createElement('div');
        jobb.className = 'windowframe_right';
        var x = document.createElement('div');
        x.className = 'windowframe_closer';
        x.addEventListener('click', function (e)
        {
            e.stopPropagation();
            ohBezar();
        });
        jobb.appendChild(x);
        div.appendChild(cim);
        div.appendChild(jobb);
        k.appendChild(div);
        ohDock(true);
    }

    function ohSavLe()
    {
        var d = ohSavElem();
        if (d) d.parentNode.removeChild(d);
        var k = ohSavKeret();
        if (k && !k.children.length) ohDock(false);
    }

    function ohSavAllapot()
    {
        var d = ohSavElem();
        if (!d) return;
        d.classList.toggle('focus', ohLatszik);
        d.classList.toggle('minimized', !ohLatszik);
    }

    // Talcara (rejtve marad a tartalom) vagy vissza.
    function ohMutat(be)
    {
        if (!ohHost) return;
        ohLatszik = !!be;
        ohBubLe();
        if (!ohLatszik)
        {
            var fo = ohFo();
            if (fo) ohListaZar(fo);
        }
        ohHost.hidden = !ohLatszik;
        try
        {
            ohSavFel();
            ohSavAllapot();
        }
        catch (e)
        {}
        if (ohLatszik)
        {
            ohAllitPoz();
            ohElore();
        }
    }

    // Bezaras: az ablak megszunik, ujranyitaskor ures (t37, MrA).
    function ohBezar()
    {
        ohBubLe();
        ohLatszik = false;
        if (ohHost && ohHost.parentNode) ohHost.parentNode.removeChild(ohHost);
        ohHost = null;
        ohGyoker = null;
        oh.oldalak = [null, null];
        oh.listaNyito = null;
        oh.listaBill = null;
        try
        {
            ohSavLe();
        }
        catch (e)
        {}
    }

    // A jatek "osszes bezarasa" muvelete (wman metodus es a lathato gomb) ezt az ablakot is bezarja,
    // a jatek ablakaira kattintva vagy uj jatekablak nyitasakor hatra lepunk. Egyszer telepul.
    function ohKapcsolat()
    {
        if (ohKapcsKesz) return;
        ohKapcsKesz = true;
        var minden = /(?:all|alle|alles|mind|minden|osszes|összes|todos|wszyst|vse|vše|tüm|hepsi)/i;
        var bezar = /(?:close|bezar|bezár|schlie|cerr|zamkn|zavř|kapat)/i;
        try
        {
            var nevek = {};
            var pr = wman, szint = 0;
            while (pr && szint++ < 4)
            {
                Object.getOwnPropertyNames(pr).forEach(function (k)
                {
                    nevek[k] = true;
                });
                pr = Object.getPrototypeOf(pr);
            }
            Object.keys(nevek).forEach(function (nev)
            {
                if (!minden.test(nev) || !bezar.test(nev)) return;
                var fn = null;
                try
                {
                    fn = wman[nev];
                }
                catch (e)
                {}
                if (typeof fn !== 'function' || fn.__smczOhCloseAll) return;
                var cs = function ()
                {
                    try
                    {
                        return fn.apply(this, arguments);
                    }
                    finally
                    {
                        if (ohHost) ohBezar();
                    }
                };
                try
                {
                    Object.defineProperty(cs, '__smczOhCloseAll',
                    {
                        value: true
                    });
                    wman[nev] = cs;
                }
                catch (e)
                {}
            });
        }
        catch (e)
        {}
        document.addEventListener('click', function (e)
        {
            if (!ohHost || !ohLatszik) return;
            var ut = e.composedPath ? e.composedPath() : [];
            if (ut.indexOf(ohHost) !== -1) return;
            for (var i = 0; i < ut.length; i++)
            {
                var el = ut[i];
                if (!el || el.nodeType !== 1 || !el.getAttribute) continue;
                var v = [];
                ['aria-label', 'title', 'data-action', 'data-command', 'data-cmd', 'data-mit', 'class'].forEach(function (a)
                {
                    v.push(el.getAttribute(a) || '');
                });
                v.push(el.tagName === 'INPUT' ? (el.value || '') : (el.textContent || ''));
                var s = v.join(' ').replace(/\s+/g, ' ').trim();
                if (!s || s.length > 120 || !minden.test(s) || !bezar.test(s)) continue;
                setTimeout(function ()
                {
                    if (ohHost) ohBezar();
                }, 0);
                return;
            }
        }, true);
        document.addEventListener('pointerdown', function (e)
        {
            if (!ohHost || !ohLatszik) return;
            var ut = e.composedPath ? e.composedPath() : [];
            if (ut.indexOf(ohHost) !== -1) return;
            var nat = false;
            try
            {
                nat = !!(e.target && e.target.closest && e.target.closest('.tw2gui_window, [class*="tw2gui_window"]'));
            }
            catch (x)
            {}
            if (nat) setTimeout(ohHatra, 60);
        }, true);
        var db = -1;
        try
        {
            new window.MutationObserver(function ()
            {
                if (!ohHost || !ohLatszik)
                {
                    db = -1;
                    return;
                }
                var most = document.querySelectorAll('.tw2gui_window').length;
                if (db >= 0 && most > db) setTimeout(ohHatra, 60);
                db = most;
            }).observe(document.body,
            {
                childList: true,
                subtree: true
            });
        }
        catch (e)
        {}
    }

    // Fejlecnel huzva mozgat (eger es erintes), elengedeskor ment.
    function ohHuzas(bar)
    {
        var le = false, pid = null, ox = 0, oy = 0, sx = 0, sy = 0;
        bar.addEventListener('pointerdown', function (e)
        {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (e.target.closest('.ctl')) return;
            var r = ohHost.getBoundingClientRect();
            le = true;
            pid = e.pointerId;
            sx = r.left;
            sy = r.top;
            ox = e.clientX;
            oy = e.clientY;
            bar.classList.add('fog');
            try
            {
                bar.setPointerCapture(e.pointerId);
            }
            catch (x)
            {}
            e.preventDefault();
        });
        bar.addEventListener('pointermove', function (e)
        {
            if (!le || e.pointerId !== pid) return;
            ohHost.style.left = Math.max(0, sx + (e.clientX - ox)) + 'px';
            ohHost.style.top = Math.max(0, sy + (e.clientY - oy)) + 'px';
            e.preventDefault();
        });
        var vege = function (e)
        {
            if (!le || e.pointerId !== pid) return;
            le = false;
            pid = null;
            bar.classList.remove('fog');
            var r = ohHost.getBoundingClientRect();
            ohTarolKi(OH_HELY_KULCS,
            {
                left: Math.round(r.left),
                top: Math.round(r.top)
            });
        };
        bar.addEventListener('pointerup', vege);
        bar.addEventListener('pointercancel', vege);
    }

    // A jatek targybuboreka: a jatek egerfigyeloje a shadow DOM miatt csak a gazdaelemet latja, ezert a
    // gazdaelemre kotjuk az eppen az eger alatti targy ItemPopup-jat (a Kereskedopult mert megoldasa).
    var ohBubAktiv = null;

    function ohBubLe()
    {
        if (ohBubAktiv === null || !ohHost) return;
        ohBubAktiv = null;
        try
        {
            $(ohHost).removeMousePopup();
        }
        catch (e)
        {}
    }

    function ohBubFel(d, szint)
    {
        var kulcs = d.item_id + ':' + szint;
        if (ohBubAktiv === kulcs) return;
        ohBubLe();
        try
        {
            new ItemPopup(d,
            {
                character:
                {
                    level: szint
                }
            }).bindTo(ohHost);
            ohBubAktiv = kulcs;
        }
        catch (e)
        {
            ohBubAktiv = null;
        }
    }

    function ohEpit()
    {
        ohHost = document.createElement('div');
        ohHost.id = OH_HOST_ID;
        ohHost.hidden = true;
        ohGyoker = ohHost.attachShadow(
        {
            mode: 'open'
        });
        var st = document.createElement('style');
        st.textContent = ohStilus();
        ohGyoker.appendChild(st);
        var frame = document.createElement('div');
        frame.className = 'frame';
        frame.innerHTML = '<div class="bar"><span class="mark">' + OH_CIM + '</span><div class="vez">' +
            '<button type="button" class="ctl mindzar" data-mit="mindzar" title="Az összes nyitott ablak bezárása" aria-label="Az összes nyitott ablak bezárása"></button>' +
            '<button type="button" class="ctl mini" data-mit="mini" title="Tálcára küldés" aria-label="Tálcára küldés"></button>' +
            '<button type="button" class="ctl zar" data-mit="bezar" title="Bezárás" aria-label="Bezárás"></button></div></div>' +
            '<div class="stage"><div class="' + OH_ID + '-fo">' + ohPanelHTML() + '</div></div>';
        ohGyoker.appendChild(frame);
        document.body.appendChild(ohHost);
        // A gepeles ne jusson el a jatek gyorsbillentyuihez; rakattintva elore jon.
        ['keydown', 'keyup', 'keypress'].forEach(function (t)
        {
            ohHost.addEventListener(t, function (e)
            {
                e.stopPropagation();
            });
        });
        ohHost.addEventListener('pointerdown', ohElore, true);
        frame.querySelector('.vez').addEventListener('click', function (e)
        {
            var b = e.target.closest('[data-mit]');
            if (!b) return;
            var mit = b.getAttribute('data-mit');
            if (mit === 'bezar') ohBezar();
            else if (mit === 'mini') ohMutat(false);
            else if (mit === 'mindzar')
            {
                try
                {
                    if (typeof wman.closeAll === 'function') wman.closeAll();
                }
                catch (x)
                {}
                if (ohHost) ohBezar();
            }
        });
        ohGyoker.addEventListener('pointerover', function (e)
        {
            var h = e.target.closest && e.target.closest('.' + OH_ID + '-hely');
            var el = h && h.closest('[data-oldal]');
            var o = el ? oh.oldalak[Number(el.getAttribute('data-oldal'))] : null;
            var d = o && o.idk[h.getAttribute('data-hely')] ? ItemManager.get(o.idk[h.getAttribute('data-hely')]) : null;
            if (d) ohBubFel(d, o.szint);
            else ohBubLe();
        });
        ohHost.addEventListener('pointerleave', ohBubLe);
        ohGyoker.addEventListener('scroll', ohBubLe, true);
        ohHuzas(frame.querySelector('.bar'));
        var fo = ohFo();
        ohMagassag(fo, ohTarolBe(OH_MAGAS_KULCS, OH_MAGAS_ALAP));
        ohKotesek(fo);
        ohFogo(fo);
        ohKapcsolat();
    }

    function ohMegnyit()
    {
        if (!ohHost)
        {
            // t37 (MrA): uresen nyilik, a Rajtam gombbal toltheto be.
            oh.oldalak = [null, null];
            oh.listaNyito = null;
            oh.szuro = ohTarolBe(OH_SZURO_KULCS, 'teljes');
            try
            {
                ohEpit();
            }
            catch (e)
            {
                hiba(e, 'osszehasonlito ablak');
                uzenet('Az összehasonlító ablak nem nyílt meg, részletek a konzolban.', true);
                if (ohHost && ohHost.parentNode) ohHost.parentNode.removeChild(ohHost);
                ohHost = null;
                ohGyoker = null;
                return;
            }
            ohRajzol(ohFo());
        }
        ohMutat(true);
    }

    // Magassag: a tablazat az ablak - 140 (az ablak teljes magassagat mentjuk, ahogy a t38 is).
    function ohKorlat(m)
    {
        var max = Math.max(OH_MAGAS_MIN, Math.floor((window.innerHeight || 800) * 0.85));
        return Math.round(Math.max(OH_MAGAS_MIN, Math.min(max, Number(m) || OH_MAGAS_ALAP)));
    }

    function ohMagassag(fo, m)
    {
        m = ohKorlat(m);
        var th = fo.querySelector('.' + OH_ID + '-tablahely');
        if (th) th.style.height = (m - OH_TABLA_KULONBSEG) + 'px';
        oh.magas = m;
        return m;
    }

    // A fogantyu (a Kereskedopult magassagFogo-ja szerint): huzasra a magassag, elengedeskor mentes.
    function ohFogo(fo)
    {
        var g = fo.querySelector('.' + OH_ID + '-fogo');
        if (!g) return;
        var le = false, pid = null, oy = 0, kezd = 0;
        g.addEventListener('pointerdown', function (e)
        {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            le = true;
            pid = e.pointerId;
            oy = e.clientY;
            kezd = oh.magas || OH_MAGAS_ALAP;
            try
            {
                g.setPointerCapture(e.pointerId);
            }
            catch (x)
            {}
            e.preventDefault();
            e.stopPropagation();
        });
        g.addEventListener('pointermove', function (e)
        {
            if (!le || e.pointerId !== pid) return;
            ohMagassag(fo, kezd + (e.clientY - oy));
            e.preventDefault();
        });
        var vege = function (e)
        {
            if (!le || e.pointerId !== pid) return;
            le = false;
            pid = null;
            ohTarolKi(OH_MAGAS_KULCS, oh.magas);
        };
        g.addEventListener('pointerup', vege);
        g.addEventListener('pointercancel', vege);
    }

    // t41 (MrA, B valtozat): cserejel a hely jobb felso sarkaban, ha a betoltott szettekben ugyanerre a helyre
    // mas darab is jutott (pl. uto es lovo fegyver).
    function ohCserelheto(o, d)
    {
        return !!o && !!o.jelolt && (o.jelolt[d.type] || []).some(function (b)
        {
            return b !== d.item_base_id;
        });
    }

    function ohRajzol(fo)
    {
        fo = fo || ohFo();
        if (!fo) return;
        for (var i = 0; i < 2; i++)
        {
            var o = oh.oldalak[i];
            var el = fo.querySelector('[data-oldal="' + i + '"]');
            var nevEl = el.querySelector('.' + OH_ID + '-nev');
            nevEl.textContent = o ? o.nev : '';
            nevEl.title = o ? o.nev : '';
            var szm = el.querySelector('.' + OH_ID + '-szintmezo');
            if (!ohGyoker || ohGyoker.activeElement !== szm) szm.value = o ? o.szint : Character.level;
            var hh = '';
            Wear.slots.forEach(function (s)
            {
                var d = o && o.idk[s] ? ItemManager.get(o.idk[s]) : null;
                hh += '<div class="' + OH_ID + '-hely" data-hely="' + s + '" title="' + (d ? '' : 'üres') + '">' +
                    (d ? '<img src="' + ohEsc(ohKep(d)) + '" alt="">' + (d.getItemLevel() ? '<b>' + d.getItemLevel() + '</b>' : '') +
                        (ohCserelheto(o, d) ? '<i class="' + OH_ID + '-csj" title="Cserélhető: kattints a helyre"></i>' : '') : '') + '</div>';
            });
            el.querySelector('.' + OH_ID + '-helyek').innerHTML = hh;
        }
        fo.querySelectorAll('[data-ohsz]').forEach(function (s)
        {
            s.className = s.getAttribute('data-ohsz') === oh.szuro ? OH_ID + '-aktiv' : '';
        });
        var th = fo.querySelector('.' + OH_ID + '-tablahely');
        var g = th.scrollTop;
        try
        {
            th.innerHTML = ohTablaHTML();
        }
        catch (e)
        {
            hiba(e, 'osszehasonlito tablazat');
            th.innerHTML = '<div class="' + OH_ID + '-ures">A számítás hibára futott, részletek a konzolban.</div>';
        }
        th.scrollTop = g;
    }

    // Lenyilo lista a mezo vagy gomb ala. op: szuro (sajat szuromezo), valt (ugyanarra ujra kattintva bezarul),
    // mind (t38: ha a talalatok kozt legalabb ket szett van, "Mind" sor, ami mindet betolti), fokusz (billentyuzet
    // a listan). Elem: { nev, kep, jel (jobb oldali kis szoveg), plusz (+ jel), cim (nem valaszthato fejsor) }.
    // Billentyuzet (t38, MrA): le / fel nyil, Enter, Esc.
    function ohLista(fo, alatta, elemek, op, valaszt)
    {
        op = op || {};
        var l = fo.querySelector('.' + OH_ID + '-lista');
        if (op.valt && l.style.display === 'block' && oh.listaNyito === alatta)
        {
            ohListaZar(fo);
            return;
        }
        oh.listaNyito = alatta;
        var fr = fo.getBoundingClientRect(), ar = alatta.getBoundingClientRect();
        l.style.left = Math.round(ar.left - fr.left) + 'px';
        l.style.top = Math.round(ar.bottom - fr.top + 2) + 'px';
        l.style.display = 'block';
        l.innerHTML = (op.szuro ? '<input placeholder="Szűrés" autocomplete="off">' : '') + '<div></div>';
        var lh = l.querySelector('div');
        var lathato = [];
        var kij = -1;

        function jelol()
        {
            var sorok = lh.querySelectorAll('[data-i]');
            for (var i = 0; i < sorok.length; i++)
            {
                var ez = Number(sorok[i].getAttribute('data-i')) === kij;
                sorok[i].classList.toggle(OH_ID + '-kij', ez);
                if (ez && sorok[i].scrollIntoView) sorok[i].scrollIntoView(
                {
                    block: 'nearest'
                });
            }
        }

        function rajz(t)
        {
            var k = ohEkNelkul(t || '');
            var talalt = elemek.filter(function (e)
            {
                return !e.cim && (!k || ohEkNelkul(e.nev).indexOf(k) !== -1);
            });
            lathato = k ? talalt.slice(0, 60) : elemek.slice(0, 80);
            if (op.mind)
            {
                var szettek = talalt.filter(function (e)
                {
                    return e.szett;
                });
                if (szettek.length >= 2 && (k || !op.szuro)) lathato = lathato.concat([
                {
                    nev: 'Mind a ' + szettek.length + ' szett',
                    mind: szettek,
                    plusz: true,
                    vastag: true
                }]);
            }
            kij = -1;
            lh.innerHTML = lathato.length ? lathato.map(function (e, i)
            {
                if (e.cim) return '<div class="' + OH_ID + '-lcim">' + ohEsc(e.nev) + '</div>';
                if (kij < 0) kij = i;
                return '<div class="' + OH_ID + '-lsor" data-i="' + i + '">' + (e.kep ? '<img src="' + ohEsc(e.kep) + '" alt="">' : '') +
                    '<span>' + (e.vastag ? '<strong>' + ohEsc(e.nev) + '</strong>' : ohEsc(e.nev)) + '</span>' +
                    (e.jel ? '<small>' + ohEsc(e.jel) + '</small>' : '') + (e.plusz ? '<b>+</b>' : '') + '</div>';
            }).join('') : '<div class="' + OH_ID + '-lures">Nincs találat.</div>';
            jelol();
        }

        function lep(d)
        {
            var v = [];
            lathato.forEach(function (e, i)
            {
                if (!e.cim) v.push(i);
            });
            if (!v.length) return;
            var p = v.indexOf(kij);
            kij = v[p < 0 ? 0 : Math.max(0, Math.min(v.length - 1, p + d))];
            jelol();
        }

        function valasztI(i)
        {
            var e = lathato[i];
            if (!e || e.cim) return;
            ohListaZar(fo);
            if (e.mind) op.mind(e.mind);
            else valaszt(e);
        }
        oh.listaBill = function (e)
        {
            if (e.key === 'ArrowDown') lep(1);
            else if (e.key === 'ArrowUp') lep(-1);
            else if (e.key === 'Enter') valasztI(kij);
            else if (e.key === 'Escape') ohListaZar(fo);
            else return false;
            return true;
        };
        rajz('');
        l.onkeydown = function (e)
        {
            e.stopPropagation();
            if (oh.listaBill && oh.listaBill(e)) e.preventDefault();
        };
        var inp = l.querySelector('input');
        if (inp)
        {
            inp.addEventListener('input', function ()
            {
                rajz(inp.value);
            });
            ohBillentyu(inp);
            inp.focus();
        }
        else if (op.fokusz) l.focus();
        lh.onclick = function (e)
        {
            var sor = e.target.closest('[data-i]');
            if (sor) valasztI(Number(sor.getAttribute('data-i')));
        };
    }

    function ohListaZar(fo)
    {
        var l = fo.querySelector('.' + OH_ID + '-lista');
        if (l) l.style.display = 'none';
        oh.listaNyito = null;
        oh.listaBill = null;
    }

    function ohListaNyitva(fo, nyito)
    {
        var l = fo.querySelector('.' + OH_ID + '-lista');
        return !!l && l.style.display === 'block' && (!nyito || oh.listaNyito === nyito);
    }

    // A gepeles ne jusson el a jatek gyorsbillentyuihez.
    function ohBillentyu(inp)
    {
        ['keydown', 'keyup', 'keypress'].forEach(function (t)
        {
            inp.addEventListener(t, function (e)
            {
                e.stopPropagation();
            });
        });
    }

    // t38: a keresoben a szettek is (a listaban "+" jellel, a meglevo darabok melle kerulnek).
    function ohKeresoTalalat(t)
    {
        var m = String(t).match(/\[item=(\d+)\]/);
        if (m)
        {
            var d = ItemManager.get(Number(m[1]));
            return d && Wear.slots.indexOf(d.type) !== -1 ? [
            {
                id: d.item_id,
                nev: d.name,
                kep: ohKep(d)
            }] : [];
        }
        var k = ohEkNelkul(t.trim());
        if (k.length < 2) return [];
        var ki = ohTargyLista().filter(function (e)
        {
            return e.kulcs.indexOf(k) !== -1;
        }).slice(0, 40).map(function (e)
        {
            return {
                id: e.id,
                nev: e.nev,
                kep: ohKep(ItemManager.get(e.id))
            };
        });
        var sz = ohSzettLista().filter(function (s)
        {
            return ohEkNelkul(s.nev).indexOf(k) !== -1;
        }).slice(0, 12);
        if (sz.length)
        {
            ki.push(
            {
                cim: true,
                nev: 'Szettek'
            });
            ki = ki.concat(sz);
        }
        return ki;
    }

    function ohModositva(o)
    {
        if (o.nev !== 'Saját összeállítás' && !/módosítva/.test(o.nev)) o.nev += ' (módosítva)';
    }

    function ohKotesek(fo)
    {
        fo.addEventListener('mousedown', function (e)
        {
            if (!e.target.closest('.' + OH_ID + '-lista') && !e.target.closest('[data-ohm="mentett"], [data-ohm="szett"], .' + OH_ID + '-kereso, .' + OH_ID + '-hely')) ohListaZar(fo);
        });
        fo.querySelectorAll('.' + OH_ID + '-kereso').forEach(function (inp)
        {
            ohBillentyu(inp);
            var i = Number(inp.closest('[data-oldal]').getAttribute('data-oldal'));
            var x = inp.parentNode.querySelector('.' + OH_ID + '-x');
            var frissit = function ()
            {
                x.style.display = inp.value ? 'block' : 'none';
                if (!inp.value.trim()) return ohListaZar(fo);
                ohLista(fo, inp, ohKeresoTalalat(inp.value),
                {
                    mind: function (szettek)
                    {
                        ohSzettHozza(i, szettek);
                        ohRajzol(fo);
                    }
                }, function (e)
                {
                    if (e.szett) ohSzettHozza(i, [e]);
                    else
                    {
                        var o = ohOldal(i);
                        ohBetesz(o, [e.id]);
                        ohModositva(o);
                    }
                    ohRajzol(fo);
                });
            };
            inp.addEventListener('input', frissit);
            inp.addEventListener('keydown', function (e)
            {
                var nyitva = ohListaNyitva(fo, inp);
                if (nyitva && oh.listaBill && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter'))
                {
                    oh.listaBill(e);
                    e.preventDefault();
                }
                else if (e.key === 'Escape')
                {
                    // Elso Esc: a lista zar; masodik: a szoveg torlodik.
                    if (nyitva) ohListaZar(fo);
                    else
                    {
                        inp.value = '';
                        x.style.display = 'none';
                    }
                    e.preventDefault();
                }
            });
        });
        fo.querySelectorAll('.' + OH_ID + '-szintmezo').forEach(function (inp)
        {
            ohBillentyu(inp);
            inp.addEventListener('change', function ()
            {
                var i = Number(inp.closest('[data-oldal]').getAttribute('data-oldal'));
                var n = Math.max(1, Math.min(250, parseInt(inp.value, 10) || Character.level));
                ohOldal(i).szint = n;
                inp.value = n;
                ohRajzol(fo);
            });
        });
        fo.addEventListener('click', function (e)
        {
            var t = e.target;
            var szu = t.closest('[data-ohsz]');
            if (szu)
            {
                oh.szuro = szu.getAttribute('data-ohsz');
                ohTarolKi(OH_SZURO_KULCS, oh.szuro);
                return ohRajzol(fo);
            }
            var oldalEl = t.closest('[data-oldal]');
            if (!oldalEl) return;
            var i = Number(oldalEl.getAttribute('data-oldal'));
            var m = t.closest('[data-ohm]');
            var hely = t.closest('[data-hely]');
            if (m)
            {
                var mit = m.getAttribute('data-ohm');
                if (mit === 'rajtam')
                {
                    ohUjToltes(i, 'Rajtam', rajtamIdk());
                    ohRajzol(fo);
                    ohEllenoriz(oh.oldalak[i]);
                }
                else if (mit === 'urit')
                {
                    oh.oldalak[i] = null;
                    ohRajzol(fo);
                }
                else if (mit === 'torol')
                {
                    var inp = oldalEl.querySelector('.' + OH_ID + '-kereso');
                    inp.value = '';
                    m.style.display = 'none';
                    ohListaZar(fo);
                    inp.focus();
                }
                else if (mit === 'sajatszint')
                {
                    ohOldal(i).szint = Character.level;
                    ohRajzol(fo);
                }
                else if (mit === 'szett')
                {
                    ohLista(fo, m, ohSzettLista(),
                    {
                        szuro: true,
                        valt: true,
                        mind: function (szettek)
                        {
                            ohSzettHozza(i, szettek);
                            ohRajzol(fo);
                        }
                    }, function (s)
                    {
                        ohSzettHozza(i, [s]);
                        ohRajzol(fo);
                    });
                }
                else if (mit === 'mentett')
                {
                    var mutat = function (lista)
                    {
                        ohLista(fo, m, (lista || []).map(function (s)
                        {
                            return {
                                nev: s.name,
                                mentett: s
                            };
                        }),
                        {
                            szuro: true,
                            valt: true
                        }, function (e2)
                        {
                            ohUjToltes(i, 'Mentett: ' + e2.nev, mentettIdk(e2.mentett));
                            ohRajzol(fo);
                        });
                    };
                    var jl = jatekLista();
                    if (jl) mutat(jl);
                    else szettLista(mutat);
                }
                return;
            }
            if (hely && oh.oldalak[i] && oh.oldalak[i].idk[hely.getAttribute('data-hely')])
            {
                var o = oh.oldalak[i];
                var d = ItemManager.get(o.idk[hely.getAttribute('data-hely')]);
                var elemek = [];
                // t38: csere a betoltott szettek / talalatok ugyanilyen helyu darabjaira (pl. uto vagy lovo fegyver)
                var masok = (o.jelolt[d.type] || []).filter(function (b)
                {
                    return b !== d.item_base_id;
                });
                if (masok.length)
                {
                    elemek.push(
                    {
                        cim: true,
                        nev: 'Csere'
                    });
                    [d.item_base_id].concat(masok).forEach(function (b)
                    {
                        var x = ItemManager.get(b * 1000);
                        if (!x) return;
                        var tip = OH_FEGYVERTIPUS[x.sub_type] || '';
                        elemek.push(
                        {
                            nev: x.name,
                            kep: ohKep(x),
                            jel: tip + (b === d.item_base_id ? (tip ? ' · ' : '') + 'most' : ''),
                            id: b === d.item_base_id ? d.item_id : x.item_id
                        });
                    });
                }
                var fejl = !d.isUpgradeable || d.isUpgradeable();
                if (fejl)
                {
                    elemek.push(
                    {
                        cim: true,
                        nev: 'Fejlesztés'
                    });
                    for (var l = 0; l <= 5; l++)
                    {
                        var dl = null;
                        try
                        {
                            dl = ItemManager.getByBaseId(d.item_base_id, l);
                        }
                        catch (x)
                        {}
                        if (dl) elemek.push(
                        {
                            nev: 'Fejlesztés: ' + l,
                            jel: l === d.getItemLevel() ? 'most' : '',
                            id: dl.item_id
                        });
                    }
                }
                elemek.push(
                {
                    cim: true,
                    nev: ' '
                });
                elemek.push(
                {
                    nev: 'Kivétel',
                    ki: true
                });
                ohLista(fo, hely, elemek,
                {
                    valt: true,
                    fokusz: true
                }, function (e3)
                {
                    if (e3.ki) delete o.idk[d.type];
                    else o.idk[d.type] = e3.id;
                    ohModositva(o);
                    ohRajzol(fo);
                });
            }
        });
    }

    function ohOldal(i)
    {
        if (!oh.oldalak[i]) oh.oldalak[i] = ohUjOldal('Saját összeállítás', []);
        return oh.oldalak[i];
    }

    function ohUjToltes(i, nev, idk)
    {
        var sz = oh.oldalak[i] ? oh.oldalak[i].szint : Character.level;
        oh.oldalak[i] = ohUjOldal(nev, idk);
        oh.oldalak[i].szint = sz;
    }

    // t38 (MrA): a szett a meglevo darabok melle kerul (csak a sajat helyeit irja felul), igy tobb szett
    // (pl. ruha + fegyver + kutya) egyutt is betoltheto; tiszta lap az Urit gombbal.
    function ohSzettHozza(i, szettek)
    {
        var o = ohOldal(i);
        szettek.forEach(function (s)
        {
            ohBetesz(o, s.items.map(function (b)
            {
                return b * 1000;
            }));
            ohNevHozza(o, s.nev);
        });
    }

    // Ikon a jobb oldali menusavban (a Setalo modjan).
    function ohIkon()
    {
        if (document.querySelector('.' + OH_ID + '-menu')) return;
        var sav = document.getElementById('ui_menubar');
        if (!sav) return;
        var tart = document.createElement('div');
        tart.className = 'ui_menucontainer ' + OH_ID + '-menu';
        var l = document.createElement('div');
        l.className = 'menulink';
        l.title = 'Ruha-összehasonlító';
        l.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(OH_MERLEG) + '")';
        l.addEventListener('click', function ()
        {
            ohMegnyit();
        });
        var al = document.createElement('div');
        al.className = 'menucontainer_bottom';
        tart.appendChild(l);
        tart.appendChild(al);
        sav.appendChild(tart);
    }

    /* ================================================================== */
    /* Indulas                                                             */
    /* ================================================================== */

    function keszEnAJatek()
    {
        return typeof JobList !== 'undefined' && typeof JobList.getJobById === 'function' &&
            typeof Wear !== 'undefined' && Wear.wear && Wear.slots &&
            typeof Bag !== 'undefined' && typeof ItemManager !== 'undefined' &&
            typeof west !== 'undefined' && west.item && west.item.Calculator && west.storage &&
            typeof Character !== 'undefined' && typeof $ !== 'undefined' && typeof EventHandler !== 'undefined';
    }

    /* ================================================================== */
    /* Frissites (a Kalandsegito t16m kodjanak atvetele, @grant none-ra)   */
    /* ================================================================== */
    function verzioSzam(v)
    {
        return String(v).split(' ')[0];
    }

    function ujabbVerzio(a, b)
    {
        var x = String(a).split('.'), y = String(b).split('.');
        for (var i = 0; i < Math.max(x.length, y.length); i++)
        {
            var xi = parseInt(x[i] || '0', 10), yi = parseInt(y[i] || '0', 10);
            if (isNaN(xi) || isNaN(yi)) return false;
            if (xi > yi) return true;
            if (xi < yi) return false;
        }
        return false;
    }

    function probaVerzio(v)
    {
        var t = verzioSzam(v).split('.');
        var u = parseInt(t[t.length - 1], 10);
        t[t.length - 1] = String(isNaN(u) ? 1 : u + 1);
        return t.join('.');
    }

    function valtozasokSzovegbol(txt)
    {
        try
        {
            var m = String(txt || '').match(/\/\* VALTOZASOK KEZDETE \*\/[\s\S]*?=\s*(\[[\s\S]*?\]);\s*\/\* VALTOZASOK VEGE \*\//);
            if (!m) return [];
            var t = JSON.parse(m[1]);
            return Array.isArray(t) ? t.filter(function (x)
            {
                return typeof x === 'string' && x.trim();
            }).slice(0, 8) : [];
        }
        catch (e)
        {
            return [];
        }
    }

    function maNap()
    {
        return new Date().toISOString().slice(0, 10);
    }

    function frissitestKeres()
    {
        try
        {
            if (localStorage.getItem(FRISS_NAP_KULCS) === maNap()) return;
        }
        catch (e)
        {
            return;
        }
        fetch(FRISS_URL + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r)
        {
            return r.ok ? r.text() : null;
        }).then(function (txt)
        {
            if (!txt) return;
            var m = txt.match(/@version\s+(\S+)/);
            if (!m || !ujabbVerzio(m[1], verzioSzam(VERZIO))) return;
            try
            {
                localStorage.setItem(FRISS_NAP_KULCS, maNap());
            }
            catch (e)
            {
                // nem baj
            }
            frissitesAblak(m[1], valtozasokSzovegbol(txt), false);
        }).catch(function (e)
        {
            if (TESZT) naplo('frissites ellenorzese nem sikerult: ' + (e && e.message));
        });
    }

    function htmlVedes(x)
    {
        return String(x == null ? '' : x).replace(/[&<>"']/g, function (c)
        {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    var FRISS_ABLAK_ID = 'smcz-munkaruha-frissites';
    var FRISS_ABLAK_CIM = 'Munkaruha-v\u00E1laszt\u00F3 - friss\u00EDt\u00E9s';

    function frissitesAblak(ver, lista, proba)
    {
        var tart = document.createElement('div');
        tart.style.cssText = 'padding:14px 16px;font:14px/1.5 Arial,sans-serif;color:#2b2119;box-sizing:border-box;width:100%';
        var tetelek = (lista || []).map(function (x)
        {
            return "<li style='margin:0 0 4px'>" + htmlVedes(x) + '</li>';
        }).join('');
        tart.innerHTML =
            '<div>\u00DAj verzi\u00F3 \u00E9rhet\u0151 el a Munkaruha-v\u00E1laszt\u00F3b\u00F3l.</div>' +
            "<div style='margin:10px 0'><b>Jelenlegi:</b> " + htmlVedes(verzioSzam(VERZIO)) + ' &nbsp; <b>El\u00E9rhet\u0151:</b> ' + htmlVedes(ver) + '</div>' +
            (tetelek ? "<ul style='margin:0 0 10px;padding-left:20px;font-size:13px;line-height:1.45'>" + tetelek + '</ul>' : '') +
            "<div style='margin-bottom:12px'>A gombra kattintva megny\u00EDlik a Tampermonkey telep\u00EDt\u0151 ablaka, ott el\u00E9g a Friss\u00EDt\u00E9s gombot megnyomni.</div>" +
            (proba ? "<div style='margin-bottom:12px;font-size:12px;color:#923b29'>Pr\u00F3baablak a TESZT-b\u0151l: a gomb most nem nyit telep\u00EDt\u0151t.</div>" : '');
        var gomb = document.createElement('button');
        gomb.textContent = 'Friss\u00EDt\u00E9s megnyit\u00E1sa';
        gomb.style.cssText = 'padding:7px 14px;cursor:pointer;font:600 13px Arial,sans-serif;background:#3a2713;color:#f0c874;border:1px solid #8a6330;border-radius:5px';
        var kesobb = document.createElement('button');
        kesobb.textContent = 'K\u00E9s\u0151bb';
        kesobb.style.cssText = 'padding:7px 14px;cursor:pointer;margin-left:8px;font:13px Arial,sans-serif;background:rgba(247,238,219,.7);color:#5a4326;border:1px solid #8a6330;border-radius:5px';
        var alairas = document.createElement('div');
        alairas.innerHTML = "Crafted with <span style='color:#d7473f;font-size:13px;padding:0 2px'>\u2665</span> by smcZ";
        alairas.style.cssText = 'margin-top:14px;text-align:right;font:11px Arial,sans-serif;color:rgba(43,33,25,.45)';
        tart.appendChild(gomb);
        tart.appendChild(kesobb);
        tart.appendChild(alairas);
        var bezar = function () {};
        gomb.onclick = function ()
        {
            if (!proba)
            {
                try
                {
                    window.open(FRISS_URL, '_blank');
                }
                catch (e)
                {
                    // nem sikerult
                }
            }
            bezar();
        };
        kesobb.onclick = function ()
        {
            bezar();
        };
        try
        {
            var regi = wman.getById ? wman.getById(FRISS_ABLAK_ID) : null;
            if (regi)
            {
                try
                {
                    wman.close(FRISS_ABLAK_ID);
                }
                catch (e2)
                {
                    // nem baj
                }
            }
            var abl = wman.open(FRISS_ABLAK_ID, FRISS_ABLAK_CIM);
            if (abl)
            {
                ['setTitle', 'setMiniTitle'].forEach(function (n)
                {
                    try
                    {
                        if (typeof abl[n] === 'function') abl[n](FRISS_ABLAK_CIM);
                    }
                    catch (e2)
                    {
                        // nem baj
                    }
                });
                try
                {
                    if (typeof abl.setResizeable === 'function') abl.setResizeable(false);
                }
                catch (e2)
                {
                    // nem baj
                }
                abl.appendToContentPane(tart);
                bezar = function ()
                {
                    try
                    {
                        abl.close();
                    }
                    catch (e2)
                    {
                        // nem baj
                    }
                };
                return;
            }
        }
        catch (e)
        {
            // tartalek alabb
        }
        var box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:99999;width:min(560px,92vw);background:#e8d6b0;border:1px solid #5b3d1f;border-radius:3px;box-shadow:0 0 0 3px #7a5530,0 8px 22px rgba(0,0,0,.55)';
        var fej = document.createElement('div');
        fej.textContent = FRISS_ABLAK_CIM;
        fej.style.cssText = 'padding:7px 12px;background:linear-gradient(180deg,#6d4a28,#3f2814);color:#f4e0b0;font:700 13px Georgia,serif';
        box.appendChild(fej);
        box.appendChild(tart);
        bezar = function ()
        {
            box.remove();
        };
        document.body.appendChild(box);
    }

    var varakozo = setInterval(function ()
    {
        if (!keszEnAJatek()) return;
        clearInterval(varakozo);
        stilusBetoltes();
        EventHandler.listen('wear_changed', function ()
        {
            allapot.utolsoRuhacsere = Date.now();
        });
        setInterval(figyeles, FIGYELES_IDOKOZ);
        naplo(VERZIO + ' elindult. Crafted with \u2665 by smcZ - ' + WEBOLDAL);
        if (FRISS_PROBA)
        {
            window.smczMunkaruhaFrissProba = function ()
            {
                frissitesAblak(probaVerzio(VERZIO), VALTOZASOK, true);
            };
            naplo('frissitesablak probaja: smczMunkaruhaFrissProba()');
        }
        if (TESZT)
        {
            window.smczMunkaruhaAblakNaplo = function (be)
            {
                allapot.ablakNaplo = be !== false;
                naplo('uj ablakok kiirasa: ' + (allapot.ablakNaplo ? 'be' : 'ki'));
            };
            naplo('uj ablakok kiirasa (alapbol ki): smczMunkaruhaAblakNaplo(true)');
            window.smczMunkaruhaAkcioRes = function (px)
            {
                AKCIO_RES = Number(px) || 0;
                naplo('res a Seta / Alvas gomb mellett: ' + AKCIO_RES + ' px');
            };
            naplo('res a Seta / Alvas mellett (most ' + AKCIO_RES + ' px): smczMunkaruhaAkcioRes(4)');
        }
        frissitestKeres();
        setInterval(frissitestKeres, FRISS_IDOKOZ);
    }, 500);
})();
