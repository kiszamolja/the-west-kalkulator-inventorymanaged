// ==UserScript==
// @name         The West - Aranyásó
// @namespace    the-west-aranyaso
// @version      1.0.0
// @description  Arany és ezüst munkák listája napi egy betöltésből: kereső, kiválasztott munkák, XP, $ és szerencse a rajtad lévő és a legjobb ruháddal, öltözés és munkaindítás kattintásra.
// @author       smcZ
// @homepageURL  https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/
// @match        https://*.the-west.hu/game.php*
// @grant        none
// @noframes
// @run-at       document-end
// @updateURL    https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-aranyaso.meta.js
// @downloadURL  https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-aranyaso.user.js
// ==/UserScript==

(function () {
    'use strict';
    var VERZIO = '1.0.0';
    var S = {};
    S.hiba = '';
    var belsoHiba = function (hol, e) { S.hiba = 'Belső hiba (' + hol + '): ' + ((e && e.message) || String(e)); };
    var vedett = function (fn, hol) {
        if (typeof fn !== 'function') return fn;
        return function () {
            try { return fn.apply(this, arguments); } catch (e) { belsoHiba(hol, e); return undefined; }
        };
    };
    var bekotott = typeof WeakSet === 'function' ? new WeakSet() : { has: function (f) { return !!(f && f.__b); }, add: function (f) { try { Object.defineProperty(f, '__b', { value: 1 }); } catch (e) { } } };
    var setTimeout = function (fn) {
        var a = Array.prototype.slice.call(arguments);
        a[0] = vedett(fn, 'időzítő');
        return window.setTimeout.apply(window, a);
    };
    var figyel = function (cel, tipus, fn, opt) { return cel.addEventListener(tipus, vedett(fn, 'esemény: ' + tipus), opt); };
    var CDN = 'https://westhu.innogamescdn.com/images/';
    var MR = (function () {
        var FRONT_MAX = 400;
        var PENZ_ELSO_FRONT = 60;
        var PENZ_FRONT = 3000;
        var KOMBO_MAX = 3000;
        function esemenyPontSzorzo()
        {
            return S.pontSzorzo > 0 ? S.pontSzorzo : 1;
        }
        function karakterBuff(cel)
        {
            return cel === 'exp' ? S.kbXp() : (cel === 'penz' ? S.kbPenz() : 0);
        }
        var memo = null;
        function darabMemo(d, skills, jobId, kepIs)
        {
            if (!memo || kepIs || d.item_id == null || !Object.keys(skills || {}).length) return darabErtek(d, skills, jobId, kepIs);
            var k = d.item_id + ':' + jobId;
            if (!memo[k]) memo[k] = darabErtek(d, skills, jobId);
            return memo[k];
        }
        function kerekit(x)
        {
            return Math.round(x * 10000) / 10000;
        }
        function munkapontKell(szint)
        {
            if (typeof szint !== 'number' || typeof Character === 'undefined') return true;
            return Character.level < szint;
        }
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
        function szerverMp(bongeszo, fix)
        {
            var sz = esemenyPontSzorzo();
            if (sz === 1 || typeof bongeszo !== 'number') return bongeszo;
            var f = typeof fix === 'number' ? fix : 0;
            return Math.round(sz * (bongeszo - f) + f);
        }
        function fokozatSzoveg(f)
        {
            return f.szin + ' ' + Math.min(f.csillag, 5);
        }
        function termekResz(f)
        {
            var r = f.szin === 'bronz' && f.csillag < 5 ? (f.csillag + 1) / 6.25 : 1;
            if (f.szin === 'arany' && f.csillag >= 5) r *= 1.5;
            return r;
        }
        function tapasztalatResz(f)
        {
            return f.szin === 'bronz' && f.csillag < 5 ? (f.csillag + 1) / 6.25 : 1;
        }
        function penzResz(mp, nehezseg)
        {
            return mp < nehezseg ? 0 : Math.pow(mp - nehezseg + 1, 0.05);
        }
        function pontszam(cel, mp, nehezseg, bonusz)
        {
            var szorzo = 1 + bonusz + karakterBuff(cel);
            if (cel === 'penz') return penzResz(mp, nehezseg) * szorzo;
            var f = fokozat(mp, nehezseg);
            return (cel === 'drop' ? termekResz(f) : tapasztalatResz(f)) * szorzo;
        }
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
        function dupla(skills)
        {
            var d = {};
            for (var k in skills) d[k] = skills[k] * 2;
            return d;
        }
        function darabErtek(darab, skills, jobId, kepIs)
        {
            var lp = darab.getValue(skills) || 0;
            var kep = kepIs ? (darab.getValue(dupla(skills)) || 0) - lp : 0;
            var drop = 0;
            var luck = 0;
            var exp = 0;
            var penz = 0;
            var fix = 0;
            var lista = (darab.bonus && darab.bonus.item) || [];
            if (lista.length)
            {
                var ex = new west.item.BonusExtractor(Character, darab.getItemLevel());
                for (var i = 0; i < lista.length; i++)
                {
                    var altalanos = ex.getWorkPointAddition(lista[i], -1);
                    lp += ex.getWorkPointAddition(lista[i], jobId) - altalanos;
                    fix += ex.getWorkPointAddition(lista[i], jobId) || 0;
                    var e = ex.getExportValue(lista[i]);
                    if (e.key === 'drop') drop += e.value;
                    if (e.key === 'luck') luck += e.value;
                    if (e.key === 'experience') exp += e.value;
                    if (e.key === 'dollar') penz += e.value;
                }
            }
            return {
                lp: lp,
                drop: kerekit(drop),
                luck: kerekit(luck),
                exp: kerekit(exp),
                penz: kerekit(penz),
                kep: kep,
                fix: fix
            };
        }
        function szettErtek(kulcs, idk, skills, jobId, kepIs)
        {
            var ki = {
                lp: 0,
                drop: 0,
                luck: 0,
                exp: 0,
                penz: 0,
                kep: 0,
                fix: 0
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
                if (e.key === 'dollar') ki.penz += e.value;
                ki.fix += ex.getWorkPointAddition(fokok[i], jobId) || 0;
            }
            ki.drop = kerekit(ki.drop);
            ki.luck = kerekit(ki.luck);
            ki.exp = kerekit(ki.exp);
            ki.penz = kerekit(ki.penz);
            return ki;
        }
        function pontosErtek(idk, skills, jobId, kepIs)
        {
            var ki = {
                lp: 0,
                drop: 0,
                luck: 0,
                exp: 0,
                penz: 0,
                kep: 0,
                fix: 0
            };
            var szettek = {};
            for (var i = 0; i < idk.length; i++)
            {
                var d = ItemManager.get(idk[i]);
                if (!d) continue;
                var e = darabMemo(d, skills, jobId, kepIs);
                ki.lp += e.lp;
                ki.drop += e.drop;
                ki.luck += e.luck;
                ki.exp += e.exp;
                ki.penz += e.penz;
                ki.kep += e.kep;
                ki.fix += e.fix;
                if (d.set) (szettek[d.set] = szettek[d.set] || []).push(idk[i]);
            }
            for (var k in szettek)
            {
                var s = szettErtek(k, szettek[k], skills, jobId, kepIs);
                ki.lp += s.lp;
                ki.drop += s.drop;
                ki.luck += s.luck;
                ki.exp += s.exp;
                ki.penz += s.penz;
                ki.kep += s.kep;
                ki.fix += s.fix;
            }
            ki.drop = kerekit(ki.drop);
            ki.luck = kerekit(ki.luck);
            ki.exp = kerekit(ki.exp);
            ki.penz = kerekit(ki.penz);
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
            var szorzo = cel === 'penz' ? esemenyPontSzorzo() : 1;
            var skala = function (x)
            {
                return szorzo === 1 ? x.lp : szorzo * (x.lp - x.fix) + x.fix;
            };
            elerhetoDarabok().forEach(function (o)
            {
                var e = darabMemo(o, job.skills, job.id, kepIs);
                var j = {
                    idk: [o.getId()],
                    mask: 1 << slotIndex[o.type],
                    lp: skala(e),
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
                            lp: lp + skala(sz),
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
        function optimalizal(slotSzam, egyes, blokkok, kell, frontMax, kiesik)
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
                    if (kiesik && kiesik(uj, x.lp + (elem ? elem.lp : 0), x.cel + (elem ? elem.cel : 0))) continue;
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
        function penzKorlat(slotSzam, egyes, blokkok, alap, nehezseg, minPont)
        {
            var maxLp = [];
            var maxCel = [];
            for (var s = 0; s < slotSzam; s++)
            {
                maxLp[s] = 0;
                maxCel[s] = 0;
                egyes[s].forEach(function (x)
                {
                    maxLp[s] = Math.max(maxLp[s], x.lp);
                    maxCel[s] = Math.max(maxCel[s], x.cel);
                });
            }
            blokkok.forEach(function (bl)
            {
                for (var h = 0; h < slotSzam; h++)
                {
                    if (!(bl.mask & (1 << h))) continue;
                    maxLp[h] = Math.max(maxLp[h], bl.lp / bl.idk.length);
                    maxCel[h] = Math.max(maxCel[h], bl.cel / bl.idk.length);
                }
            });
            var tar = {};
            return function (mask, lp, cel)
            {
                var m = tar[mask];
                if (!m)
                {
                    m = tar[mask] = {
                        lp: alap,
                        cel: 0
                    };
                    for (var h = 0; h < slotSzam; h++)
                    {
                        if (mask & (1 << h)) continue;
                        m.lp += maxLp[h];
                        m.cel += maxCel[h];
                    }
                }
                var mp = m.lp + lp + 1;
                return mp < nehezseg || pontszam('penz', mp, nehezseg, m.cel + cel) < minPont - 0.001;
            };
        }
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
        function celSzett(job, alap, cel)
        {
            var adat = adatEpites(job, cel);
            var celMp = teljesFokozatMp(cel, job.nehezseg);
            if (job.mpKell) celMp = Math.max(celMp, job.nehezseg);
            var penzes = cel === 'penz';
            var mpFeltetel = job.mpKell || penzes;
            var kell = penzes ? Infinity : Math.max(0, celMp - alap);
            var szurt = szures(Wear.slots.length, adat);
            var tobbi = [rajtamIdk()];
            try
            {
                var nativ = west.item.Calculator.getBestSet(job.skills, job.id);
                if (nativ && nativ.getItems) tobbi.push(nativ.getItems());
            }
            catch (e)
            {
            }
            var most = {};
            rajtamIdk().forEach(function (id)
            {
                most[id] = true;
            });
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
                    var szMp = szerverMp(alap + e.lp, e.fix);
                    if (mpFeltetel && szMp < job.nehezseg) continue;
                    var p = kerekit(pontszam(cel, szMp, job.nehezseg, e[cel]));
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
            function kereses(egyes, blokkok)
            {
                var n = Wear.slots.length;
                if (!penzes) return optimalizal(n, egyes, blokkok, kell, FRONT_MAX);
                var elso = optimalizal(n, egyes, blokkok, kell, PENZ_ELSO_FRONT);
                var alsoHatar = valaszt(elso);
                return elso.concat(optimalizal(n, egyes, blokkok, kell, PENZ_FRONT,
                    penzKorlat(n, egyes, blokkok, alap * esemenyPontSzorzo(), job.nehezseg, alsoHatar ? alsoHatar.pont : 0)));
            }
            var front = kereses(szurt.egyes, szurt.blokkok);
            var legjobb = valaszt(front);
            return legjobb;
        }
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
        function legkisebbTobblet(idk, kotesek)
        {
            var ki = {
                tobblet: Infinity,
                munka: null
            };
            for (var i = 0; i < kotesek.length; i++)
            {
                var k = kotesek[i];
                var ke = pontosErtek(idk, k.skills, k.id);
                var t = szerverMp(k.alap + ke.lp, ke.fix) - k.nehezseg;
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
        return {
            fokozat: fokozat, tapasztalatResz: tapasztalatResz, jobAdat: jobAdat, pontosErtek: pontosErtek,
            rajtamIdk: rajtamIdk, teljesOsszeallitas: teljesOsszeallitas, celSzett: celSzett, fokozatSzoveg: fokozatSzoveg,
            kotesekEpitese: kotesekEpitese, legkisebbTobblet: legkisebbTobblet, biztonsagosSorrend: biztonsagosSorrend, lezarasAlkalmaz: lezarasAlkalmaz,
            memoKezd: function () { memo = {}; }, memoVege: function () { memo = null; }
        };
    })();
    var ora = function (d) {
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    };
    var szam = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
    var esc = function (t) {
        return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    };
    S.sima = function (t) {
        return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    };
    var idoSzoveg = function (mp) {
        mp = Math.max(0, Math.round(mp));
        var o = Math.floor(mp / 3600), p = Math.floor((mp % 3600) / 60), s = mp % 60;
        return (o ? o + ' ó ' : '') + (o || p ? p + ' p ' : '') + s + ' mp';
    };
    var uzen = function (s, hiba) {
        try { new UserMessage(s, hiba ? UserMessage.TYPE_ERROR : UserMessage.TYPE_HINT).show(); } catch (e) { }
    };
    S.tav = function (a, b) { return GameMap.calcWayTime({ x: a.x, y: a.y }, { x: b.x, y: b.y }); };
    var HELYEK = ['head', 'neck', 'body', 'right_arm', 'left_arm', 'belt', 'foot', 'animal', 'yield', 'pants'];
    S.ruhaJel = function () {
        var o = {};
        HELYEK.forEach(function (k) { var w = window.Wear && Wear.wear && Wear.wear[k]; o[k] = w && w.obj ? w.obj.item_id : null; });
        return o;
    };
    S.ugyanazARuha = function (a, b) {
        if (!a || !b) return false;
        return HELYEK.every(function (k) { return a[k] == b[k]; });
    };
    S.kliensNyitott = function (jl) { return !!jl && (typeof jl.canDo !== 'function' || jl.canDo()); };
    S.esemenyPont = function () { return S.esemeny && S.esemeny.pont || 0; };
    S.buffSzoveg = function (el) {
        var t = '';
        $(el).find('*').addBack().each(function () {
            var a = this.getAttribute && this.getAttribute('title');
            if (a) t += ' ' + a;
            var pp = this._mpopup, x = pp && pp.text;
            if (x && typeof x === 'object') x = x.content || '';
            if (x && typeof x === 'string') t += ' ' + x;
        });
        return t;
    };
    S.buffErtek = function (szoveg, e, csakMunka) {
        var re = /\+\s*(\d+(?:[.,]\d+)?)\s*%\s*([^<+]*)/g, m;
        while ((m = re.exec(szoveg))) {
            var v = Number(m[1].replace(',', '.')), t = m[2].toLowerCase();
            if (csakMunka && t.indexOf('munk') < 0 && (t.indexOf('párbaj') >= 0 || t.indexOf('erőd') >= 0)) continue;
            if (t.indexOf('tapasztalat') >= 0) e.xp += v;
            else if (t.indexOf('fizetség') >= 0) e.penz += v;
            else if (t.indexOf('munkapont') >= 0) { if (e.pont != null) e.pont += v; }
            else if (t.indexOf('szerencse') >= 0) e.szer += v;
        }
        return e;
    };
    S.esemenyOlvas = function () {
        var e = { xp: 0, penz: 0, pont: 0, szer: 0 };
        try {
            var szoveg = '';
            $('#buffbars .buff_div_event').each(function () { szoveg += ' ' + S.buffSzoveg(this); });
            S.buffErtek(szoveg, e, false);
        } catch (x) { }
        return e;
    };
    S.karakterBuffOlvas = function () {
        var e = { xp: 0, penz: 0, szer: 0 };
        try {
            $('#buffbars .buff_div').not('.buff_div_event').each(function () { S.buffErtek(S.buffSzoveg(this), e, true); });
        } catch (x) { }
        return e;
    };
    S.kbXp = function () { return S.karakterBuff ? S.karakterBuff.xp / 100 : 0; };
    S.kbPenz = function () { return S.karakterBuff ? S.karakterBuff.penz / 100 : 0; };
    S.esemenyFrissit = function () {
        var kb = S.karakterBuffOlvas(), kr = S.karakterBuff;
        if (!kr || kb.xp !== kr.xp || kb.penz !== kr.penz || kb.szer !== kr.szer) {
            if (kr && kb.szer !== kr.szer) { S.elo.sz = {}; S.eloMent(); }
            S.karakterBuff = kb;
            S.eloTar = { jel: null, adat: {} };
            if (kr) S.bonuszMent();
        }
        var u = S.esemenyOlvas(), r = S.esemeny;
        if (!r) { S.esemeny = u; S.bonuszMent(); return false; }
        if (u.xp === r.xp && u.penz === r.penz && u.pont === r.pont && u.szer === r.szer) return false;
        S.bonusz = { xp: Math.max(1, S.bonusz.xp + (u.xp - r.xp) / 100), penz: Math.max(1, S.bonusz.penz + (u.penz - r.penz) / 100) };
        S.pontSzorzo = Math.max(1, Math.round((S.pontSzorzo + (u.pont - r.pont) / 100) * 100) / 100);
        S.bonuszJelolt = null;
        if (u.szer !== r.szer) S.elo.sz = {};
        S.esemeny = u;
        S.eloTar = { jel: null, adat: {} };
        S.eloMent();
        S.bonuszMent();
        return true;
    };
    S.viseltFix = function (jobId) {
        try { return MR.pontosErtek(MR.rajtamIdk(), {}, jobId == null ? -1 : jobId).fix || 0; } catch (e) { return 0; }
    };
    S.pontHanyados = function (szerver, bongeszo, fix) {
        if (!(szerver > 0) || !(bongeszo > 0)) return null;
        var a = bongeszo - (fix || 0);
        return a > 0 ? (szerver - (fix || 0)) / a : null;
    };
    S.szerverPontBecsul = function (bongeszo, fix) {
        fix = fix || 0;
        return S.pontSzorzo * (bongeszo - fix) + fix;
    };
    S.bonuszJelolj = function (id, bx, bp) {
        var kozel = function (a, b) { return Math.abs(a - b) < 0.02; };
        if (kozel(bx, S.bonusz.xp) && kozel(bp, S.bonusz.penz)) { S.bonuszJelolt = null; return; }
        var j = S.bonuszJelolt;
        if (j && j.id != id && kozel(j.xp, bx) && kozel(j.penz, bp)) {
            var regi = S.bonusz.xp;
            S.bonusz = { xp: bx, penz: bp };
            S.bonuszJelolt = null;
            if (!kozel(regi, bx)) { S.elo.sz = {}; S.eloTar = { jel: null, adat: {} }; S.eloMent(); }
            S.bonuszMent();
            return;
        }
        S.bonuszJelolt = { id: id, xp: bx, penz: bp };
    };
    S.pontSzorzoAllit = function (l) {
        l = (l || []).filter(function (v) { return isFinite(v) && v >= 0.5 && v <= S.SZORZO_MAX; }).sort(function (a, b) { return a - b; });
        if (!l.length) return;
        var v = Math.round(l[Math.floor(l.length / 2)] * 100) / 100;
        if (v !== S.pontSzorzo) { S.pontSzorzo = v; S.bonuszMent(); }
    };
    S.bonuszMent = function () {
        try { localStorage.setItem(S.kulcs() + ':bonusz', JSON.stringify({ xp: S.bonusz.xp, penz: S.bonusz.penz, pont: S.pontSzorzo, ev: S.esemeny, kb: S.karakterBuff })); } catch (x) { }
    };
    S.bonuszMentett = function () {
        try {
            var v = JSON.parse(localStorage.getItem(S.kulcs() + ':bonusz') || 'null');
            if (v && Number(v.pont) >= 0.5 && Number(v.pont) <= S.SZORZO_MAX) S.pontSzorzo = Number(v.pont);
            if (v && v.ev && typeof v.ev === 'object') S.esemeny = { xp: Number(v.ev.xp) || 0, penz: Number(v.ev.penz) || 0, pont: Number(v.ev.pont) || 0, szer: Number(v.ev.szer) || 0 };
            else if (v) S.esemeny = null;
            if (v && v.kb && typeof v.kb === 'object') S.karakterBuff = { xp: Number(v.kb.xp) || 0, penz: Number(v.kb.penz) || 0, szer: Number(v.kb.szer) || 0 };
            if (v && Number(v.xp) >= 1 && Number(v.xp) <= S.SZORZO_MAX && Number(v.penz) >= 1 && Number(v.penz) <= S.SZORZO_MAX) { S.bonusz = { xp: Number(v.xp), penz: Number(v.penz) }; return true; }
        } catch (x) { }
        return false;
    };
    S.szettLista = function () {
        return S.szettNativ() || (Array.isArray(S.szettek) ? S.szettek : null);
    };
    S.szettIdoSzoveg = function () {
        if (!(S.szettIdo > 0)) return '';
        var d = new Date(S.szettIdo), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return ' (' + (S.napKulcs(S.szettIdo) === S.napKulcs(Date.now()) ? '' : p(d.getMonth() + 1) + '.' + p(d.getDate()) + '. ') + ora(d).slice(0, 5) + ')';
    };
    S.szettekMent = function () {
        try { localStorage.setItem(S.kulcs() + ':szettek', JSON.stringify({ nap: S.szettNap, ido: S.szettIdo, lista: S.szettek })); } catch (e) { }
    };
    S.szettekMentett = function () {
        var v = null;
        try { v = JSON.parse(localStorage.getItem(S.kulcs() + ':szettek') || 'null'); } catch (e) { v = null; }
        if (!v || !Array.isArray(v.lista) || !v.lista.every(function (sz) { return sz && typeof sz === 'object' && sz.equip_manager_id != null; })) return;
        S.szettek = v.lista;
        S.szettNap = v.nap || null;
        S.szettIdo = Number(v.ido) > 0 ? Number(v.ido) : null;
    };
    S.szettUres = false;
    S.szettNativ = function () {
        var g = window.EquipManager && EquipManager.list;
        return Array.isArray(g) && g !== S.szettBe && (g.length || S.szettUres) ? g : null;
    };
    S.szettAtvesz = function () {
        var g = S.szettNativ();
        if (!g) return;
        if (S.szettNap === null) S.szettNap = S.jatekNap();
        S.szettek = g.slice();
        S.szettekMent();
    };
    S.szettJel = function () {
        var l = S.szettLista();
        if (!l) return '';
        try { return l.map(function (sz) { return sz.equip_manager_id + ':' + sz.name + ':' + S.szettTargyak(sz).join('.'); }).join('|'); } catch (e) { return ''; }
    };
    S.szettFigyel = function () {
        var elotte = S.szettJel(), kezd = Date.now(), volt = !!(window.EquipManager && EquipManager.list && EquipManager.list.length);
        var nez = function () {
            if (volt && Array.isArray(EquipManager.list) && !EquipManager.list.length) S.szettUres = true;
            if (S.szettJel() !== elotte) { S.szettIdo = Date.now(); S.szettAtvesz(); if (S.felulet && S.felulet.gazda.isConnected) S.frissit(); return; }
            if (Date.now() - kezd < 10000) setTimeout(nez, 250);
        };
        setTimeout(nez, 250);
    };
    S.szettHallgat = function () {
        var E = window.EquipManager;
        if (!E) return;
        ['save', 'replaceEquip', 'deleteEquip', 'renameEquip'].forEach(function (k) {
            var f = E[k];
            if (typeof f !== 'function' || bekotott.has(f)) return;
            var uj = function () {
                try { S.szettFigyel(); } catch (e) { }
                return f.apply(this, arguments);
            };
            bekotott.add(uj);
            E[k] = uj;
        });
    };
    S.szettHely = function (sz, k) {
        if (k === 'foot' && sz && Object.prototype.hasOwnProperty.call(sz, 'food')) return sz.food;
        return sz ? sz[k] : null;
    };
    S.szettTargyak = function (sz) {
        return ['head', 'neck', 'body', 'right_arm', 'left_arm', 'belt', 'foot', 'animal', 'yield', 'pants']
            .map(function (k) { return S.szettHely(sz, k); }).filter(function (v) { return v != null; });
    };
    S.rajtaVan = function (ids) {
        return ids.every(function (it) {
            var t = ItemManager.get(it); if (!t) return false;
            var w = Wear.wear[t.type];
            return !!(w && w.obj && w.obj.item_id == it);
        });
    };
    S.szettRovid = function (nev) {
        nev = String(nev == null ? '' : nev);
        return nev.length > 12 ? nev.slice(0, 12) + '…' : nev;
    };
    S.napKulcs = function (ms) {
        var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    };
    S.VALTAS_MS = 3600000;
    S.TURELEM_MS = 15 * 60000;
    S.szerverMs = function () {
        try {
            if (window.Game && typeof Game.getServerTime === 'function') {
                var t = Number(Game.getServerTime()) * 1000;
                if (isFinite(t) && t > 0) return t;
            }
        } catch (e) { }
        return Date.now();
    };
    S.jatekNap = function () {
        var d = new Date(S.szerverMs() - S.VALTAS_MS - S.TURELEM_MS);
        return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
    };
    S.eloMent = function () {
        try { localStorage.setItem(S.eloKulcs(), JSON.stringify(S.elo)); } catch (e) { }
    };
    S.eloBetolt = function () {
        var ures = { xp: {}, sz: {}, p: {}, biztos: {} };
        try {
            var v = JSON.parse(localStorage.getItem(S.eloKulcs()) || 'null');
            if (v && typeof v === 'object') {
                var jo = function (x) { return typeof x === 'number' && isFinite(x); };
                Object.keys(v.xp || {}).forEach(function (k) {
                    var r = v.xp[k];
                    if (Array.isArray(r) && jo(r[0]) && jo(r[1]) && r[0] <= r[1]) ures.xp[k] = [r[0], r[1]];
                });
                ['sz', 'p'].forEach(function (t) {
                    Object.keys(v[t] || {}).forEach(function (k) {
                        var l = (Array.isArray(v[t][k]) ? v[t][k] : []).filter(function (q) { return Array.isArray(q) && jo(q[0]) && jo(q[1]); })
                            .map(function (q) { var sav = jo(q[3]) && jo(q[4]) && q[3] <= q[4]; return t === 'p' ? [q[0], q[1], q[2] && sav ? 1 : 0].concat(sav ? [q[3], q[4]] : []) : [q[0], q[1], q[2] ? 1 : 0]; });
                        if (l.length) ures[t][k] = l.sort(function (a, b) { return a[0] - b[0]; });
                    });
                });
                Object.keys(v.biztos || {}).forEach(function (k) { if (v.biztos[k] === true) ures.biztos[k] = true; });
            }
        } catch (e) { }
        S.elo = ures;
    };
    S.eloAlap = function (jobId) {
        var jl = window.JobList && JobList.getJobById(jobId);
        if (!jl || typeof jl.calcJobPoints !== 'function') return null;
        var ja = MR.jobAdat(jobId);
        if (!ja) return null;
        var mp = jl.calcJobPoints(), e = MR.pontosErtek(MR.rajtamIdk(), ja.skills, jobId);
        return { mp: mp, alap: mp - e.lp, ruha: e, job: ja };
    };
    S.eloPont = function (tar, jobId, mp, v, biztos) {
        var l = (tar[jobId] || []).slice(), b = biztos ? 1 : 0;
        var ellent = function (q) { return Math.abs(q[0] - mp) < 0.5 || (q[0] < mp && q[1] > v + 0.5) || (q[0] > mp && q[1] < v - 0.5); };
        if (!b && l.some(function (q) { return q[2] && ellent(q); })) return;
        l = l.filter(function (q) { return !ellent(q); });
        l.push([mp, v, b]);
        l.sort(function (x, y) { return x[0] - y[0]; });
        while (l.length > 16) {
            var mi = 1, md = Infinity;
            for (var i = 1; i < l.length - 1; i++) { var d = l[i + 1][0] - l[i - 1][0]; if (d < md) { md = d; mi = i; } }
            l.splice(mi, 1);
        }
        tar[jobId] = l;
    };
    S.eloGorbe = function (l, mp) {
        if (!l || !l.length) return null;
        for (var i = 0; i < l.length; i++) if (Math.abs(l[i][0] - mp) < 0.5) return { v: l[i][1], jel: '' };
        if (mp < l[0][0]) return { v: l[0][1], jel: '≤' };
        var u = l[l.length - 1];
        if (mp > u[0]) return { v: u[1], jel: '≥' };
        for (var k = 0; k < l.length - 1; k++) {
            var a = l[k], b = l[k + 1];
            if (a[0] < mp && mp < b[0]) return { v: a[1] + (b[1] - a[1]) * (mp - a[0]) / (b[0] - a[0]), jel: '≈' };
        }
        return null;
    };
    S.szerKeplet = function (l, mp, malus) {
        if (!l || !l.length || !(malus >= 0)) return S.eloGorbe(l, mp);
        for (var i = 0; i < l.length; i++) if (Math.abs(l[i][0] - mp) < 0.5) return { v: l[i][1], jel: '' };
        var jo = l.filter(function (q) { return q[0] > malus + 0.5 && q[1] > 0; });
        if (!jo.length || !(mp > malus)) return S.eloGorbe(l, mp);
        var c = 0;
        jo.forEach(function (q) { c += q[1] / Math.pow(q[0] - malus, 0.2); });
        c /= jo.length;
        return { v: c * Math.pow(mp - malus, 0.2), jel: '≈' };
    };
    S.eloJobb = function (o, r, c) {
        if (!r) return true;
        var a = o.k[c], b = r.k[c];
        if (a == null && b == null) return o.k.mp > r.k.mp;
        if (a == null) return false;
        if (b == null) return true;
        return a > b || (a == b && o.k.mp > r.k.mp);
    };
    S.eloTeljes = { fut: false, tal: {}, szint: null, kesz: 0, ossz: 0, mp: 0, ido: null, db: 0 };
    S.eloTar = { jel: null, adat: {} };
    S.eloTeljesErvenyes = function () {
        return Object.keys(S.eloTeljes.tal).length > 0;
    };
    S.ruhatarKulcs = function () { return S.kulcs() + ':ruhatar'; };
    S.ruhatarMent = function () {
        try { localStorage.setItem(S.ruhatarKulcs(), JSON.stringify({ tal: S.eloTeljes.tal })); } catch (e) { }
    };
    S.megvan = function (idk) {
        if (!window.Bag || typeof Bag.getItemCount !== 'function') return true;
        var rajta = MR.rajtamIdk();
        return idk.every(function (id) {
            if (rajta.indexOf(id) >= 0) return true;
            try { return Bag.getItemCount(id) > 0; } catch (e) { return true; }
        });
    };
    S.eloHatterFut = false;
    var HELYNEV = { head: 'fej', neck: 'nyak', body: 'felsőtest', right_arm: 'jobb kéz', left_arm: 'bal kéz', belt: 'öv', foot: 'lábbeli', animal: 'állat', yield: 'termék', pants: 'nadrág' };
    S.eloCserek = function (regi, uj) {
        var nev = function (t) {
            var n = t ? Number(t.item_level) || 0 : 0;
            return t ? esc(t.name) + (n > 0 ? ' (+' + n + ')' : '') : '(üres)';
        };
        var hely = function (idk) {
            var o = {};
            idk.forEach(function (id) { var t = ItemManager.get(id); if (t) o[t.type] = t; });
            return o;
        };
        var a = hely(regi || []), b = hely(uj);
        var ki = [];
        HELYEK.forEach(function (k) {
            var x = a[k], y = b[k];
            if (!y || (x && x.item_id == y.item_id)) return;
            ki.push(esc(HELYNEV[k] || k) + ': ' + nev(x) + ' → ' + nev(y));
        });
        return ki;
    };
    var TEXTURA = ":host{--tw-border:url(\"data:image/png;base64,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\");--tw-title:url(\"data:image/png;base64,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\");--tw-tab:url(\"data:image/png;base64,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\");--tw-tab-active:url(\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAAhCAMAAACfkYLTAAABelBMVEXn1rXi0K/n1rXn1r3v3sHn1r3i0K/n1rXi0K/n1r3v2rni0K8AAADn1rXv3sHn1rXi0K/v3sHv3sHn1r3nzrXv3sHi0K/i0K/nzrXv3sHn1r3v3sHv2rn55cTv2rnnzrXn1rXeyKfe0rne0rnn1r3nzrXn1r3eyKfn1rUAAADXxaPnzrUAAADv2rnnzrX55cTXxaPnzrXeyKfe0rnv2rneyKcAAABmX03eyKfv2rkmIROvoYP55cQAAAAAAAAAAABKKSHXxaPnzrXCrnzeyKfv3sFSMSFKIRhKKRjn1r355cTv2rlaOSFaOSlKIRBCGBBKMRhjOSljRDNCIRhSOSlSKRze0rlSMSlaMSFaMSlpTjbn1rVONSXHtozi0K9SMRhjQilCIRDLu5peOTFCORhCMSGZimyIckxnUiVCQjGunXM3Lx+Qfl6Mf2tCOTF3ZU9NQSRSRi9fWDsmIRNyXjoUEAhmX005OSFCQjmvoYNaRCtCOSU5OS1KORgAFaIwAAAAAXRSTlMAQObYZgAAAAFiS0dEAIgFHUgAAAAJcEhZcwAACxMAAAsTAQCanBgAAAAHdElNRQfcBwYJKxK0e0KWAAAL4ElEQVRo3u1ZW28bxxl1XMN+KSAgjm3koRBqGEYAN35K0EtQYEkqM6OYY8W7HpFchuoutyUtijZteSOHivvfe843s5R4kyjHafuQzxa5O7fv7JnvtsNrP/74FnL000+v3lNeibx/P7s5PKwa5PvVvKB1rumS/veHFL/s4avq5moqfk18AdLhT4fn8B1WSl69OqKArnek6+01kbdHR+9+fnMyOTk5hpwEOebtya8tkw+e+T/C9+b1mzevX78GXRPo/5sQeIS2yXAweDkeD8fDlyJjCj7Dnfz/mDJ4CX0DfA8+TMV/Bx/lpeCcyYsXL8rjY0/XcPhOCPz36enxeDSdjsbjwWA0wtVg5P/xmsKbwexmGmREYfPIX1KmHPeNSPj6Zq5/NJs9Db3rVIQFVqjYBF8FYzZZnkyGXIj/HL7VUooMAl2HfyeBL9JyMu3Xeo3RaFimcZpmNrZWKdXEn20qa+PCdlQlbX7EQzTbOFY2TpsxZk2GwzR7ZtXCOMisnzJJ0zLGHPzHhR+wRkVQtKxCbYBvJpiMrpT9frKyJT6KNGvbbH7xeXyhbcK2skRr/GaSFinMblgOG56u0fGfSGBJ/vb7jcY4hgBcoQql8yB7eZLkWiW8pOQG3/leGieJ08meMyZx1mZQ0oyc3lsct7c36weKkgqcMkYbXmDAWhXVAssq9i7Fl/geCifnuWW/ksl5ctrEIKMTs4B/Hl/HPgttaRbjv23ZAh/PSzDYELp6vcZECHxxPO7tH/R6A6yCubFTWimjdQJkiUiutZEbNkp77oaZ5iCjc5sJgOFpZJbHnesvsatiO07nCt/2QhVhgRUqkkvxyY2/xWTc2Yg0ymQ0lt/nxuHGkagL8KUpPDKF2cFd/B/ofZ6WA6EL0h8Lgf8se7Xdfm9Ee6c/KIVlKeFBBBpYTbQxJvfPleiytGCQty6LVQbTz/hU+cK4c/0AE2eCD89lUzgSdv8iFSAGZKxScRk+UOxvuQ+8dgoXMhn9qTWJoZlFc4sv4rNVW1xk4A4UFgV91NMlBL78vWThUW1/v9cbNnXSAUJQyI3Rojs8igfLuzzwkru4hBdrl2gr0TA+tSSE/Vp9r/JIWTXfDzfABmN74Dpt2J8RrOtVBDtcVrERPmHOqI5mr36as+FK+NCWZvDaAhE2LmKxv4I8/jAlXb1+v9/zBP5rdLDfa/RKrJimziFwq8iIcfjH0yYSoILR6AAdfpEWGOwMrDbLbNZ0CmYQGOHeL/cj/DP6I8goa+CdgcJ1KoQXfiyq2AQfFEfWGI43GABzox1ujo9kZpZtMemlB6eewWJCusBgrT/wFjjc32k0GiUsWdKSJYH0L9GVA74SrMb5/dV+681Th/1ygNhUogkz3CX9cK2ijTajmgjKDlvVWa8imA4ShF5UsQE+GzFQ0mtBoIuYfkHN5viQ39HWdthkUpJ6AoXKMek6R+DrERhtNFIowF5YowpLgM74IAMfEoCJrnwqWAd2GQhYNcBsgzld2s9dlrY0Vq2iaJmLVIjpJIz1CyqQE5hcLsKnRG+7IzSzuopscRV8xrXRjPInMiCQScTHQMTFl6QLRlireQIn+zUSWtJ8mYe5ojEdH6DgK6bKeTOf4neORzO2aEI7qDbikSq6uB8QFWqG9j/oJHCHQrXUogpaUbUETceyy6xRcQE+ZAlHGlQE9px1HHUlfOiQstGqoggh0BtgORH7owl6Aqfi0v0Y1RXzMGMAHgszEXKp1lmJCnPhGG5lpIqReIHCVDzSouWpW98Pj41h4S0pt5EQomhZRVXBhCVgN61knYpL8DmS8+H4HFaH8WmpxuNJ5cJpOm5ICoF4AndQFKK0Lu1pq7AS3w02xTAf6chhuVXhWCpRE+GfK2Cr0KBs0YnC9iaRGAEMJ9KRjRwCdvBYkKZaCCutVmeVijMrqlQo1VqvYmN8ylwdn5Vq3yLjnKoQAVHRpCQQdJG/2sgTOKJJgkCMzjDbMPwCecc6zQdYGY6lkmApCpUucUzvyEDOV2iRi3Toj+geCWsj77F4ID4jdLhVKsTdvBVtpGJDfDTH9fjcanySc5EUlGRhlNPMJbTAIekif4HAXkP+TVjwWG4oQiehYRewvlGrwnGLtkGQiB8am4b01QKsKJfiHr6D/hZ21/BVSawjosfSNbSLmAZYri+r8O4kVrSZis3w0RxX4fORUYqjZXwdebNV8an4rexfIdl4SLpAX602FQJHDSmrJ7F/ReczKOZyXkcRN3kpHMOtVLWd2lsC9xNBGuq1k8hCKGIVTEY+IcnqTJoSs1eomLkbxm2kYmN8eiU+Rj5LV5/Hx8XAhU2lsIbxSaUND7ZSSQ+Fr1qtHwj0KaWHKMkXQEjL8vDCyVGHLCbhmJcRvrxNSfqTNnEG3OhQpzm5pTdxBWuqvMd45SmrYvayisrdFEvlRRU+zS6p+CX4GBnNEj7OdHRd+a+yImOBbYvMegonpIthsHfiLVBe6/pjEljYjoy1kiSVlUgVHrsp7w1OtRk2Kiqs8gBD5SXbKP1O7BhZXZ8BpC8xrFcxe0lF5W6OJa3hkhLUZP0qzS6o+CX4JDLibwGfcE/2fEipzgjkhYWSCl87tf7JUWWBzMpj+jjEJ2vh0PnDNV9r4qbgY0mdaK14Oap4G2kdfIWwXejPUMuz38buqalyq4d2llOWVXh3WwpqPj+ENLuo4kPwVVU1I2MwwTN8kruFfhol7ZvvGEjBtpnxLLIUvmr96dHbGYFomhThXS8UPBYWgm3NrLwgil9Zpmnl2MZjC3EeG7e1j0/UrelDc/0IIP69LAnDpPjyMXtZhY9Yy0FNfDek2UUVV8a3uqo+wycHOc5JAWGCu0dKjn/jtG1VKRaHEDj42WfhvhA6/cHnGUk5s1MIHuQAVztBHuA2wHYypiWasuaRakIn5PkGN08z/9v5/riMnT8eCW9eSZVTVqhIgo8u1cBOVxa5QsUm+HjIFfCtqapn+PwxhUccXnF4Aox4rrJOoptDqQFBYHgTwSVz8qiUcofHh/4gJ4v9gRhe8CQVMDNVbZmKMyevApIGgbBIjQ/WKpvrV9qWZYUm4ZYmIeKsVEEnXVEDU4W3yNUqLsWHJaW+kwOD1VX1GT5UOdVZbVLtKbaHVQrT8qghBFJ8IX1Q24GMhulz689t/B+L7nKIp+Mhay748FZdxuWwTHmIa3NBhGoBcST/vvRv6SY6Pd+PvdXZ0OX57IzFn9/paI0Kv98LNfDlKi7DJy/W2k9eXVWfw5fIyWt1VptI5gGrMdgv03g88i6MLNITAr/9dne3e3DQ740mz1v8gQYfcKtMfkvB3zNfVzOcxHFoA0DWom4PrmMYMvK95mmS7+2hzmou9MOLU/464n/qkN9B4IhrVJwfY86S8qUqLsWXg+IweVVVvYSPUWev+uEFDoZQIgeD5WA6lZAHq+tP/0wCv/vOM3iw0xvAJiZvMIpPNpHfpIaTmD9UocRBa1r9eMW2Zso6HaVRO0uZDEo5vHiWpfP9DPHDeP73so5dp2LFmI1UfGx8Bf21Ofvtj6erdJly3Ojv7BwcgL7aTr02/SYQKBK+vp3dPel2u0+edA/4TYK73fo+vg7ks447ko7luGK9Xj/gGI464HDpqO34W2l+4mfzsttdp+Kz+5+IXIfcgPzhxlVUfDx89e4urKpbxzL4kpt9aZG+OibX67u7n8oP659//nB3nsDdXf/N0fJoooIL1/chgkzuBCCh+JsKIKGiFUFWemazPUAsACjrVHgC79+//jsIKTxTgeFrVXxsfF1PnBfQuIv5+KvzEh8kECM8gXc+ncnnXh4+xAdu/7q1tfXVV198EVTIjnArg8gO8+Lu4y+2Hj++9/XX9yhb+Lt7948id2Xu3SB1bxkAeJGKTz757Pp1EHgDBM6p8PhWqvjY+HbP2PM2xw2oe/6eVBfdh9eW5c6dL7+8U4m0fHn7lsjNm/7z5s17f8HH9vZNL9vb19aIdGPKrZth7vb29q1bt7HemYoHD8DgFVScwxdUXGHyFjHchjwAjbdvr8eHIVuPHj3aevBA8HmZnwy59pv8Jv8P8h/jVxJh2fiYegAAAABJRU5ErkJggg==\");--tw-controls:url(\"data:image/png;base64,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\");--tw-table:url(\"data:image/png;base64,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\");--tw-thead:url(\"data:image/jpeg;base64,/9j/4AAQSkZJRgABAQIAHAAcAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wgARCAA4ApQDAREAAhEBAxEB/8QAGgAAAwEBAQEAAAAAAAAAAAAAAgMEAAEFBv/EABkBAQEBAQEBAAAAAAAAAAAAAAABAgMFBv/aAAwDAQACEAMQAAABP5z2wkXavpUY0YrIwNG4brzUbOsp6WYnpcxGCI9LcPRzkhGtTmpAcUk+smsdvN8UzSoUVltyKCjTLiXeCMCETizgejY5iVlSmNxl5gCa6kFNSjSg9QoMyoa3xZptJ5lzI3M1SCy1db9JyvM1abWjxqgXSQcvSwVoQF0JRDcLGDQgDVXhVefLF3UQ+BBqk2stJczbHqCKMMVASylaMGsChCqOMcBNHVZKoczqahABhWTEirAbIcMK1SNVwESkdvmtyog4005vNszK0SKz0pnT0TuSWKM23DlTE+qJTMtHMtGXPTkjh9zicWNJg2qkPXMiVTC1BJ26BGawrzGgChG5APBAuDNNsOrOFBhWYbMIDOA0qp6QC0Q0MbdLKGcLxrlQ6RUCIUmxPSY8NvBy1TbJDApbAZ1ZgvW6Qc0hsrke5gdtAOSlKrzWMbgFFAreQFalBsVoWoIIoVakqzBGgBoJXSRjGFTcwSmMhZrKSqYwswqpKmvTGXgJlvlAFl5prCKgItkCjHRzo7KmK5HyVFUycMCOwQubUUsrTrHKfMvGwI2u2LQYK9JTGRzDQqwI0TNoUqmbCaektjShkynXM00BDMui0U3owVolEyC4BsBYlpQZm1NCPCBZQqacTrHU/SRkmiiXrfJkZBp6Uw/OvQPUzlhQwBNo0Uk5mYxqENSw7kAegALhAQIBgR+nTh07lw2iXRGaIzUcZQGyHAZENjBrO2Oa1J9SgqzkRJG6IGmUBRK6I3kAQihIiWraYqgNRBLXaRb8p15iZPUxlZWWZlBTqGDefTsCQWwGThVDilhwxVk4ImpRW3ScM5FAR02ZzoPOzw4vRNUCMItlN2YbfM8bfNGEpkbVgNzi/EUT6sq6zBzWJ7PO2VYGhZ1t4bz2o0YOiqaqSFWgp//EACUQAAIBAwUBAQEAAwEAAAAAAAECAAMEEQUSExQVISIjECQxMv/aAAgBAQABBQLpbi1i8Nq+Lm2e4rLYsD0WhsakFrUE4qgi0arQ21Q0ukxIs2x0mgsWMS2qTqMJ0jt6lTjFg0NiQzWLbxb1CBbOWe0qz+iItAmVbWsStlUz1qghpVVhoVRDaVzOvWE6tWNaVjFtbiJQrA/2WVBXaDnzyXMU3Bn+wYaNaEXGCLok9pZi6h7Qg7MJuBEN0QRXMCV1KcwANUTkrTnrzmuc7rgzNxCtwQ1K4MalcQW9bBoVhEo1YlKoIeSAVGnDUM4Kght3j2TmGzbD2NTFS0qQaexbq1EnTZp0XgtROI0yy5nB8606mYtn9NmRGsmlPT8ynp8axZmbTWg0/EXT/vQ/YsP10BOmROhDZNBYfUtFwLD8dMBHsdxexVmFArSfT2dui2xbMw2BLebiGxBh09SBpX1tNBh02Lpyynpnx7D75uXGntyDTsgWE87LjTZ5gnn7D5UOlLG0pSF0hTG0qHSgW88Q6WKj+f8Ary1M8vAGm4j6eINPyo03Ktpyg9BJ0lI6mZTtBl7UCU7dWAshDZqClutNRbU1ht8TglWgMtbTrw0JxYJGR1SZUYFsbYz/ABXgqRKn2pW3QPiC5Bgu1jXOWa7gr5guJzEMK+H54LrE7bCG8+djdBXE7GQKmJUuDlq7CC5wr3eD2v5LdTujIud0a5wTdgA3mI1yRDcZiMBO1+OwGgrK0dlY8ipDciVrzMS7/p3CZ2d07rA9mG8xBfnPfnbMN4QwvGV+8SRexL/I7zZN2Z3MHtM0a7O/nacuYbghUuGj18xK/wCBeYIuWFRbjEWvOYmc2Y1Qk7szO6b/AKTB8C1AB+s/owUyQtHcvEQAuIVMei0RHWIrCcLw20FsVi27CdUl+vmcJCm3nEwnBhhQyVBMFJlhQmk1IkvQLNwEJ1VBel+ADCjNBSxGXcuzM423bG3GkRBSZlFvgcLQ0myadXOxjBTJgp/0Ft/RbUgdRlnWJBt49mxnVcTrOZ1WNQ0TjgJnXJdaGVFr8NowjWpgtDt6uVNs2eFpwkw2zmddgWosJTo1DBQJjW7mcTicDTgJHXwHoYdrcw27CGi0IaHcRkiJj/CYi7ZgYCLlLdROsogtVA4FwbcGLQGOHE+B9ggXLf8AmDAn/RxZnVzOJctbholIBDQCzYpgpKtM0PhtwQlv96n56wzwLlrVTOHbBRALUF206GyPRXBtxtZA0akpTg2wUMwUBvp0VacKzhVoaaR6NMwIuOAQ00gpLlqdOcKk8aZWkggUQfCypNyxtkKK0NFZxLvOMYTawRoAuEKzcqn+ZjFFj1lWZEqbY5WNgxtuGwGxiGCviG4OKd0YtxFvCIl9FvcQXcF3De7o93hhqBnf+m5wxvfz3szvkN6OIuokRdVYz1Mk6k270/nrERtWYT1SS2qtTQarG1cw6oxntT28H2IdaYw6tuC6uZ6p2jVmh1M7TqOC+onC6k9Ok2pZg1QhBqxz6xE9ZsnViB6zT0oNUxG1NjO8zK185qenW3d4mVdQ2t6O5DenHoZqd/Ea/gvXqTuMJ3TG1BkFTUGE9E4Oo4QagZ6TiNqLmC+ZUbUYl60F+8F6xHeYzttGuyG7J3GvGuACLyqgN9ViX9TL6hUi31QwajUEp6qwPr4I1YGetTI9ZINVQT0qcOqU4+pKYb7MOotFvnnfeJesCt/mduG5M7AMa4Ahu0E7ce4JnbqRqzGb2BFV8Gs8Fw+OeoZ2qgnYeG9YRb/MF5BcEw3O2d3EF7mNfttOoOIL6osF+8GoNDqNQSnqc9AMF1LEbV22tqNQz09qC9WpUGoYnq/Rq2JU1iVtXLBNWxPWJh1Qq/qEyrqTMG1FxDqFQT0mEOosJ6WYb5hUN7gi/aG/qz0XIOpOZ6lQSteMKYvqs71SG4qvP//EABsRAQEBAAMBAQAAAAAAAAAAAAAREgEQMCBA/9oACAEDAQE/AZWUZ+8MIiJ+Hlz9xO4iIiIiIiInrE8cs93q+MRE/TE7iIiIiIiIntE8avXHzfy5ZRETxq/nqqqr3V6ndXwq/lqqqr45Z/PllllllEZZRERlnueNVVVVX4qqvxE/PVa5XleV5+eEZZ+YiIifjqqqqvd6qqvemvWqq/eWV4XheF46nzV+aqqq+Wo014ZZZZZZZZZZZZZZ7ifrqqvxVVVabbbbbVWm22222mlf/8QAHBEBAQEBAQADAQAAAAAAAAAAABESIBABMEAh/9oACAECAQE/AbGmmmlVVVppppppVVVVVVVVVVVVVVe6vtX28aXmqqqqqqqqq00000158+1VVVaaaVpppVVWlVVVVVVVVVVVttttttVbbVW222221VttttVVVVVVVVV/FEROYiM/XlnnLPMRE9iMsssojLLLKIyyyyyyiIiIifiq81VX66vNXmqq+1VVppVaaaaVWmmmmmmmmmlVprr5/vVVVXyIiIn11VXmr7VVfaqqqqqqqqqqqqqr9dX2oicZZZZYZREREZZYYZZZZYYYYYYYYYYYYYYZZYYYYZZZZZZZZZZZZZZZZZZZZZZYYYYYYZZZZZZRESsssss+xP3fPc8yyyyyyyyyywyyywwyyywywwwyyyyyyyyyz5//xAA5EAABAgMDCQQJBQEBAAAAAAAAARECITEQEjIDIjNBUWFxkZKBoaKxEyBygrLB0eHwI0JSYuLx0v/aAAgBAQAGPwLNuuXoop7VUxJPev0L8eUidkwxLMf0kS+1GpjXqUllPEppPEaTxDX15iZONYYoEW80c/kJOCf9U+hWHjdT6GKHkn/kxQ9KfQ0niLt/xGLvEhv5qUmRRONfp/b7Glb3hc4VL6LORAt5N5FAkTXlvEP6kexi7k4sNc40sTe0LdykXMb0i4qk8oqe8aVeo0r8VqY+/wCw9/8AORjVPeNKvUabxKXY8qs9V5SeVf3ojSr1KL+tE3txE8otf5KPf7XNKvUppoutTTL1qaaLqUllo+pSeUi6lNJF1KaSLmppIn9o0kTrvJZSLqHvR9RLKRc1M7LL1KSy3iU0sXUppouoVssvUTyy9RpF6jSL1KY+8nELnGMxuV/OVmoqg15C6uUzate+xi7yveYofzsGvIMq5vE/bYxv9byP4pZqJ2KyDiObjXRxvIbW/IYW9zHhSYk1YkiqvtGFlehdvIkqF286kKXs4w3vkfeypXtF2WTHrZwM6gxsGcRCZ5mbZ8jWbfkMpiE2l0evyKy1MI7qVHsd5juKNtsmp2FaCM7EO7aYiRWY1iuSp6iSF41Ntu+xG1W6txWxNVm0TebzaOeyXsQ/ZYiUPIRu08y8kJTgp/FDyHYdaWSsvOVKm81CqnImZqTLsUzYbScJtGTqIWF3GaU7TOEZUEutyJwqhhl3n2sxDEh6q4qWcNpdWh2Gsm1nadlq2rxMNvyNipbIvFKjxcjgcbHONk5oPDPYM37XJF0VWoKrVGuupCuozXSYs/3EL1UuJCrO4kKHmb+JxKFBRc0dBFJElVjOGiqTrY6WOijiI1S73m2ya2b7JYtZKpvKkvU3CJbOxFhslUbkLOypi9TXallChxEs2SOBvGsSxm1m4aRQRzOke6w3eZoqwtvlY6qcB7opsKSsZTiKkyckQRYbYE1CXZ8bIidbNwl7UVHWdl7UXncdZWajNm4wqfuOwWKypnHyFSlkxrc5UmOSiQkb/VmaraiVt+5evWL/AFIs3tFkzHYUNg2or2PZsNjm0QfkKq3eZnTbYVmMhedCvSJ8id03LqHkOimxeJtKiwvZxIkRTOimojr3iZwqrYw3M1WYmUzoouG0eW+Ymz+IsMKopDGuUduwXOVUdzNQSKL9pR9pnRJzKy3EhqwsJqNqjuycSa8RLMQiLELOpimazGTKjuxstn5jejXhI0a9w/o4k5C1Xghhi5CJPkNEtOH0MUuBpBvSIaQ0sIv6kHcaSHuEzvIxeRiK/CSi8jSI/YY4X4wmLvhNInhMSL0mKHwj3kf2kMTbnQ/4P9CvkV8ifyFivd6ElTnCYvhMXwiK/wAI15O4xeRLKI3GAnFC/umP4REvQ+E0iL0mJPCM/kbVHf8AORi8j/hiTi6ELxQtxGvIXfmgl1brbxIdlNUybQJriM2JlfmLORpKDQRT7CGXZIm+6hXO4fYiSra5DGvuPz6H+f8AJib89ka8l1f6/wCSeUn7P2IoViRZ1kPe8ivwn/C6y8kMMXcP6GJ+MJkbr5S9DOklNGvcaOLuH9Eqn//EACUQAQACAgIBBAMBAQEAAAAAAAEAESExQVFhcYGh0ZGxwfDh8f/aAAgBAQABPyHwA6tp8anIPcv8/wBc1KmDUB7CpTrAL+P33LqsGn18QBxk3a/yFUqHbr+JTKk8Iz+JTbtXI3+QnY209fiPI3WxXdDUut7jhbxwzRiqbNP4nL5a74S306Y74Lpa2/hBtMnVp/kosmrVb1+pWwJKXNWnrGs1V83WBDWKMF4+PmZxcbEzUUNVLgHjEUwtOS/+RxJb1XPxKgK6L16VuZUG3nN1Wq3XMqbatWhntNy2lobtrzZ1GVKZbnX5lwMxdXX81OxIKqnniFLZ7r4FEEKCnGX1F+VexHovsS63JeVyaWYHlzNbI9GX7qYuNHb6gPtvf/OZ0DFv2VyVMGxgU1X8bmakRePpl8bnFVfE6Dzf14iWiFaz2nrV8vM0q42G/qK1sPx/ieneX58TIHNn0/SPcaH6dRBC2tE7JvO43u19f2jo1ZYVn48QWFj3+pc6V3Sx8RVbtGB16xoHLXB9coKyVrDefSNkTfP49SsrQXfH8Rp26q39RzRTq2PiN2D3fUqdu8vqLut6rjox4NdQEpet/qXLX8v1Kle8bX6lFNmi9v1KXB7pz+yCCw1JQLM+P+S1hRezGfxCW8uuP5OZFYzX8mLpet1Fttcb2/yXsbaz1+Jftkrf6lWhFw5Zs29tfqYqGelteDHg/Ep/Z+oAnxAFcc1MqX7JnrOMmoVeWc3T1GN7dsZhyeGo6cc2/PRFstHwO8zNhEcl6hXDXinEVqNO4eaLTzk/HUyDwGf7DsE8HX5lw04c3zEKlPGuZe81d9YPRmKnFGefmWsFs4XHeu5ejjmqxfUVtOdHrzGwCnWXEJ5f84uVuz01w8dStUOtXHq9w8uzu3t7mSMvgoSXCXcKr08e0EOU0LR5+H5m9QR5vftGOW3AYqYzlosYGqG76+hKyD6XMHSa6uOvKjVTFsFW801C1FOAefWIFUs5zgg3eq1TinuaVzruZTDxCVuUE7qZ2RFxWpsUukXv6lTsw5Q5lXKU8vHcpWbcYvX8hMburvgHqVqgVpdx6stuMTuBdXbVHUxY3cFVEXRwC/NTcmw5WhmEqZihR9cNvCUd5fardVp7ld2fWr/LBuXfIQLLAq6v+w2KPjeCZVpvI3GhtOM3j0iiZY3fBN7xu2XthyE3PXOELwrziM6bzRmFpYN075YbQu2ssM3kjYLuVpWnj1BXLrOeYdA9RqVWru4d3Y1m3ZUsU5ysM3+x3wzqFlNWYose6LhOSy5mviHV2MX1APAkNJhtDxrTitwQ3dalYowMeiGYLcktuedRLSUul6IIGFKzLAvGXqqgmoJAo6cSzZgZM5lhLfIXpmdxQjLzcqUcbMmdyr0vF/JFFLQNgSjBO3zGt4SvOCVYPxhCAN5UCIBbm4eHC3XqWGqPnzMtQs9MesFuquVko8zkt8EMaay1MDVOrhltumVw2vRLuRg7lioV5W8x/VyvmXSXW71UE2jwbllARtj3oq3e/YmSLcy9MOdzXF4lOcDTWous0+LP3GFgU2vM3MluV/3zC47vv3cCqzjm7s7lkLIb1Vy5cdlY+Z3Y4X9RMwKtdb9pc4MtFmiIrfc3jA3rxlnc2q3Vx36YSuPWVDutaJY+HNEwIvtmpaJDeYwDjGKjFKt07+ZiBhxGPWHg16QTi/C5j0abu7zMSoW87zMG0DrHJWvhK2glR7nV4l271HXV+1S/A34gL1W39JSv2mRTfljZlp7hO93iGLG9UAUKDfpL2HeXMc2PyypRAeS25vUJ0Mcou8TgRHPOZzjgfMFXYYI40xeTxLoLBVcLKMJvzKBHmOJjdj9ZZsq28QWA8JGPPDruG4nQ5hOAZtumGrL7seZuezcqSXPOglSFRle0lXslXrGvYc7xFFZKvvMFq7HNeIiunrUuXDv4nMpdeJsKDjPMuVoTG+IQzA8xFo3Ua2RLw9TtZXfiErRm2VKlPWGYW2rI7tXjsjVzVdZipStl1uO8ud44jVRgurl3Y7DxMWBfniF2xRklZgwHO2l9IsKwXV1uV5RXjM3JTrDuXer88y4Wqu/WZgUXGUtSvTKarS8Ec3QX4mAGjL5mpeiXoF5UO5QWNHBiUUb44ZhbFZeoZEunNxtKpR28QDYxpII2A6XuMagYJYLS762SmlFTmXtrbxYKvs2xsDiqqYg4V+Yagqu5gKtDDLn/ALLXqGHf5EuarMKBzh1MWZ7TNSeKhioZWtBDqEqF03NaHlmv3zDDxfHGZmTKM+YRlUc1eyIds5sxqU5vAcczNoC36zWBn4hRsGtd35hBpAtmYFqbG3MtgDGfoiFUWaDcLaOePSXttjkOISotNcbJcljNov66iRmWHznAkD8w7UTRXbBKJ4KtQx2BwreXplKzVnqvpqVVAN5zbO4dTFwlswHAyjstq6MEV0G9j1DIoNeaj2EsQvdS7hUyF31WC47k28HiFB06yyl6QrvzCYtNFudesttljo4mR5OoIXzqIwu1CBw4IypcE4GZ+buicGBu4Ao9WVaBMxl6OXiA98+1wt0UDP8A7KFIVbnmAU7Gq68wF3ZvXMri3wzAxqq9DHwSqre5qxdXhIWqGClxknSyOWyisVllMV6ytaNXr9RJttlXitZl+tCYAlUKHkODxHbJfLZhjapcDe4UJw75jrlEbqVNHfpLuyw63M1Gpca1xEB2rcRcVCrreG4z1TX/AOJuIO0hDbj9TNS1grMxFSic5QroxzC6N4VlXGnTyysmrjUcZhzwDHPk5+syxazOYxlk5wxWynwu5VDglTDxcGr4hl0O+XNTMFs3xiWts47xLSN2a/tR2q36r/MtqDVX3m9rpT36i3dHWqISyBkBtZXhk3abhgEF7ccetzE2jgeupbJYvAmJZcpjzOf1F2CocDgiFgTOaPaYezjazGbeJx/veXURnrnzAYmc2NVKAsvVXzMONu11uc710+Ywybg5jl6DBXHmVIheRxN7LcI0wxbyvFQqpddmJSaebz6TMWELw0vjMW1ZzbVRt7fJVwngNVrP/e3cHrJKq6+LP5MriTniv97xpVq0B/q94YluVhvUGo3rwDyeZcxMt0p+yanUzmz0l1bWxnxFpdtzvDEBXbU5SvuEUC7bpsJTsi1ya+4WZjDBhxK2tbyS9HHJWq3NSgj5So68+sNeed7YAxU8sMZU7/2YyVrJtuvRI5u6Mt37xjQ3vFMJRwjEV+8eQfePMemOHes1uXWu6j1VvtOyXMWj+U/kpYw4q5JZ5B/v+ZhgOtH9RsUfb9Q2oW5UtH4jdV40XNdhua9+9H6hNqvsDHxMmKs118RoWvqV9Qj0qwZ+IjblxUlSsBq/rDQDGv8ASOrDX+9QzYPLj6lxslOM/wATDYPv9YVX3H1jpui3R9UHqo1skrh7Ly96iQMdap+kdbcvGnUct06G4lqg68eXtJVy0IMDXV8Ri6XzbnOJeOsQRH+7mjQ8zxoBpx+6Y7Sruv8AxE9Iff6TxTscPGowbP8Aupm0S27u/wAzE5PXF8S1B+qNNs9GVSzZLLKpWdMTZd9wTDo39I6UC6F+sbwra0/yCeBL0ZZcNATIJn8fbHzNF3u/6jZWkfHOtRu6LpON6xuPk5aus/ENQU6cZK2tda0wFVeHE19CE7Nd4/yU2866NX0r3hZtlYox8QTkF2tH5x1HoCpui+O8kF7KC11PxmNUGOcee+J1RVMmj1L59IzlvrHM/D8MUKsF0hb8QWAQd19Y5V0rqr/Tm8QbxS3Ggj2tw89HLf8AqcADxY2j/eWVmOpfM8NZmRClw39YcS7nH+EvcnbWPxC5X1p1/iDtG1yZzkDiSRlYVKpvJ8mpeoP3k+MvOJbbmz6n/9oADAMBAAIAAwAAABA+Jbbb/wCl/wC7aYFoCMpshZLabaa71v8A/vtJbb/rLvL6BYE1/wD60ktJuOwmSaW2wzeS7P7ZiXsggy/ffaxv+yWMDgg9f/AtfEtWhTgNGVp2/wBtv8tzUjafT/8A/JvDQwQ0bHm5Qdi0/wAL6T/YloFva3ewja35uRNvMtNlNLdpsl+3tmbp/Xc7BVPABkAtIEhANFLz/tf8gNBtloMW02SDVL+WUlslsG0gFNIyyxtFols2QFOZv723/wBf/toSAoJSTfxO5P8AIQQ29t/803CQ9/8AyfENt/ks/t2vAbJ5pvP/xAAfEQADAAMBAAMBAQAAAAAAAAAAAREQICEwMUBQQWH/2gAIAQMBAT8QeApOiEIQhNwIQhCE82qEr1hCiiE9wACEITWEITPCZSEthOYN0XBCEIQhS6hCHDhw541FRSawhBBCewACEIQmsIQmSEykJLYSYfyIuDY2UusZHp0hMxkZRWLN4whH+JgQjyTCMj1IyTCVeg2NlLrERZ4cITMRFu5CHDn5oAAEyeb6gdKXUKXQpV8DfSlKUpSoTEylKirDIdOnRtihWf4Rn+i6qIxfxkhBIS+h+8P4LrfAdS4XxApd6UTE9whDhMiJZ/mEIJCWSEEhL6H6wWrKUu5Ze4FllFEZHkjIyMjIyMjIyEITxQilKXJBBSlwgjUoIGg+vQg3/8QAHBEBAQEAAgMBAAAAAAAAAAAAABEBECEgMEBQ/9oACAECAQE/EOLjmNxCeTctylKENy3KUpS13PJCEpQjkxzxhERERKeZTx0hc5hKIifKAAf12TU1k9LXz66Wtam7bpa1rabtSlKWtSuTNs9vwOlLWpS1rWtfxh/+RE1NTUXziNxufGfRET0hERPyvwwwAzfDpG43ET4f4jp16siJ9P8AmGEI935smt6Tml8lLvn/AFeKqrq6q6pSlKurq6pSrqlKUur84AAAVVVVVdXV3kibx2eG0iJ+P7/ngAGR+SICAEDwjfA4nvOnXpuLi4uMY3yZjMabjejfhfrnjhjhjnsmB//EACUQAQACAQIFBAMAAAAAAAAAAAEAESExQTBAUWBxIFBhgRCx8f/aAAgBAQABPxAFypC1I4flRQ8xd5UqyVynSCrCUBFwEPpQmgbc3WPdvTHHn+d8/Zd7/wB/l/vW6Xf39NSb/pu5l/h/+837v/7se9v/AP6z/wD63YP/AP6P/wCv+vvzvw3H/wC2d/8Aodn+r/8Ayz32lv8AHnvL/v8A/wA3v/Q//Dvc27+9Z97+v/8A7755zeS7P/7/ANN91czxzPd9Pt//AMW8Vc/9d5OFh3u+3/8AM7/5ePPqva6+7f8ADvu/bU27+/4/s/6v+f8A6/8A8/o/v/8AP35fy+7/AL42/wD9jn9Pf/d/9CET65GlLXYS5plRbL/JcBmxXyjWJWUd7CT7+/3+3337+f8A/wD33/y//T//AP8A+/8A/wD9n9/+399w/wDVe/Lvyc+nv37evy1n81/3S/y5/vd+9f8A4/y/uX/P8/1//l//AL++7/8Ah9/y/wDf/wD/AP8An/7f6v8AF/8A6/8A9+9X/wD/APs//wC/+P8A/a/W/f6/8/8Ab/8AL/5v/j//APfL5/8AxRb/AL69/K+3z3//AP8A/wD+/wD/AP8A/wD/ALw/g31ZaJGSm7iOQsA2uGeb8tIsrdl/+Xf/AOq/P/H9fe5/v5u/1/w//wDz/d79r/339t/77l//AA/9Xr/1n/3r8/v3e/6L/wCn9/L/AB+19f8A/hf+zeP/AM/993Kf/wD/AP8A/bv7/wDv/dP/AP8Ae7/p/v0/833v7hn+N+v97/8Ad/a/P99dv+P8/wDYt+76N/u/v/8A/Z+3/f8AR/z/APuezIFHWaU1V6D+pSFFdxZBpYN3ss//AJ/9/wD/AFf/AC+9N7/f/v8A6f8Ab/5/79/lv51/t/f/AOXv77/+Pnvf1/8Ak/79zv8A/H+2/j9n/f8An/8A3uv+n/8A/wCu/wBPxf8Af/35v/N/n/8Av+u7331//X/t/wDf/wD8/wCfaX/l/wA/9/8APxv+/wDf/f8A4f7/AP8AP9v/AJd/f+//AB+7fyf+k/8Afev/AH0xKYOk9CnWVt1hQbEg6VrATREybvPOXffj/j/9/b173/2//wD/AOt9v+//APf3/wDn/wC/+7/2vX53Zr1P/jvVf/8Af2d/v3/6cr/OK3v7fr/6/wD3e+tf3uf7bn/1/o17293/AP1cQ/8AG5+tv5+N/Dnr73+v6/8Ab5vw/wCe38d/Rva5z7zH1PlH/t/d/wDvtv39v+b5/X/5v/8Af/v5/v8Af3H3/wA/v1/ZO7OY6WXg5VxyDeq/EcBauy19uwp/9+X/AH9Z/wD/AO+4v/8Aa+7P/vfr/wD/AOX/AC//AB9+fx//AH+Zvqn/APv/AAf/AP3/AL/9+/8A/v8AT7++/wBP/wCn9Pv/APxv+/8Ay/8AIf8A5/P/AL+H/wB//wD/AM/7Hfe//f8A3P8AY7f/APt939+2/wD8r7/fn+u//Wv89vuu/wD/AP8A/wD/AP8Ay/8A/wDo/wCvetd/jVf+/wDv9f8A5L/++/j79/DuPn6/7/8A7NVZxIwMMA3PIqDSEyLFFtNMKqdB0c5rTRZJWDtbM+n37ftz/wDfN+77X7vv8v8A7/6n/p389Gne/Zz97/O6yqt793/TP/vf/wD/APrnO98v+3/dP9DrvqvnP+/v99//AP5y3/385v8Atf8A/wA//afnf/8A/b++/wD9vf8Aff8At88+jfv6z/b8xyb+vV4d57/3fpv77f5/vv8An/XnzX/e+/33v+Rr/wD+Xv2v/uf7zf1w3t/+8E3v039/v/8AuieY9+ye6XLZ/wD7c160w/8A/9k=\");--tw-button:url(\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALUAAAAkCAMAAAD4t4t9AAACFlBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA5FAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABEHgIAAAAAAAAAAAAAAAAAAAAAAAAjCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtCAAAAAAAAAAAAAAlEQkAAAAAAAAAAAAAAAAAAAA5FAAAAAAAAAAAAAA5IAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABOLxEAAAAAAAAAAABFJQgAAAAAAABBKxkAAAAAAAAAAAAhAAAAAAAAAAAAAABEHgIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABYOxo5IAxYOxoAAAAAAABBKxlBKxlYOxoAAABsTDIAAAAAAABcQi1sTDIAAAAAAAAAAABcQi1sTDIAAAAAAAAAAABBKxk5IAxcQi0AAAAAAAAAAAAAAAAsHQsAAABYOxoAAAAAAABFJQiHYD0AAAAAAAAAAAAAAAAAAABYOxoAAAAAAAAAAAAAAAAAAAAAAAAtCABFJQgjCAAhAAA2CACCUhpUGgBFEQA5FABvQw9EHgIYAABaKwJlMgVsTDJcQi2HYD0ICAAIAAAYDAQsHQs5IAyXb0wlEQlYOxq2kGYQCAAAAABBKxkQAAAQDAhOLxEOS2r/AAAAknRSTlMPPy5TfrWDhMUNDgqAh4X+KwFVLVkFWAN/KIb+j4kiVgS6/ooIVAkMILc+ABnEvP6Xb8L+STMRfDz9VyWI+QZywz19uSyMjTH+rzqB/iYL9hVPOP62bY79uAdAQRwbE1K9Evb++hBa+ff3avlcJPT+v3g2+vZQMF716P5CbrA0/kzyk7v99q1wRF9z13dbFCG0GipFEDIAAAobSURBVHhe1I/JThtBEIabWGI0HtmyHdnGI3mRjBdhX4xYDkQgTiiOEpEjS7YDSCzJJcmFA5BIOfES3T37ZsMbpqhuexxZkYAL8Gmqqqu6q+of0snW1pvv1CR5DiRVbT5fzHZINq99+VApZV48A15m3ra7B81alhS17cr53uWnRiPxRGjkcrlqtQp+StLPpZmt9sdmkeRXKv1Cby5V1pXZx0HRU3paoECmpPVUuV6vl6GqTGpSQOPcxunM15Uame8uF75RynyKcI7uNnDX5S7HEuQidbHGuYsXsgWg4mYE54E8xRURxjmWpJcFuQdXyw2AEIX4jNKr44X9HaK1d3vfKbN9yhijNzfYhbomCdBhCAK5k3KxbEofgGH0S9g0ycTcQJicLVwMF2JAFqrzL87or9+HJY201pZWfzDfsywPDD/Ptj3bcWwwZzAAmwIeAPY/eCNuh6BZ19eWAOtxg2OLmeincBwZ5FCpCyczxl/3lltELb1X/nAamWOiyDTM0ApDwwQMw5AOgswAfGaOugxBaMREdwBH3AeDc/55ta8SNZN4dUQH5tAEhgDqfhCo4f/tw/jioZiM+otvNglJZhKpk79Ul8+K7cYRxvMH7CQQJjghYCYhMN4FzAV7dYMDDiTBkGyCIX4ALxzIIpussvEmT9Dd0pH6dLfm3JGOIqEZjd4wv68kPPfW0Wm1WlLVV1VfV7fmaYdMk4XcEFzXPuSQ1xB2c3KsqkIIdfIp+S25uksxxZhSiM7FGCve7ANvZ5TlwB1f5nNpStclfz6dS0kxhBiwkXMIWUb5YRcTa37L+7z2eQhhGNZhXWgPFvTjfP/Je78V6g9++s/L3K8Bu66ONK6pXUxNecylaZvWGQakbgumu/PpdOq687lpS+kSV2dQFf5dUze8AEgJNxDdPp9toGmRum260taRd9tS1Q2SYmnxvjZf8CBX0acIggQWfMuTwE/Lujws95c3n7/3fVD/8Te//tf9ZRkIDFKIRzmXrcNWKgpRcVXESo29cpaculSSYDXlDW5IDJqho9ft/QJu2tKkQlOKslI6dPPY8WynrpxmbCNodUqKG3ncwD05N8UwXcP1OuyyDFSlj98H9fd+/rs/3Qv1FKpAnjnw08+Y2r74r7zwxaeudBudhGai4vjFxDm54CBU1ksMAK0GBoCEWvBoCqBS04G+TvKhitLiWlc5rgXxq1epa5Ll2qLrwopkfqLty1zrHxdQ/2hH/cs/32s2Zgc7E7aNq9uMu7d3DKItrDEGFIK1rqNDKpjTJGW3cnnFXU7MgKpqCySJrWtTa5GjHwFZC2PidcaTIl+SJgdW8PWrjOWAKSlAeeAUqlzZnMpi93LgXuYX1H8H9TKMXrkRmaJgBf53Fe/WIM5owx+iZ/b26CuObcFsLU+R5PqgDNe6BJUAKgRcNPTJnzQQVunAEZmQvGJeVvJ8zbRIFDeEN09WsY0dQv6C+ge/+NXlAupJ+i1BCDiJ+02sUYE3fvMRzhtk4e18Ut+GWthTjMZdp5umpVb6G1DbK/hR6He6MBWoNDpASny94+nMtQb47yh0fwpIzrbI2ALy/HS5vKCeQa1CFSXmq/Vv/ooJYBRVOHqya42A7iAQ6sFJZOZXROmOf2rQVmBL3RodGmVJdC8NLnbbFv2hEju3X3gC4CKhQegzJvRaHAPIhZlQr8vyPM/vop5GL3q4aJIQv93uDhTdEGZlmD9XaqRdUaNwq14ALnK2wsFZUlpXKzV6TydGOLpuNvVerUzdyChBl3mGNW44pjBNirQRm1j3D8+Xd1BfhmH3Uyj9C7910JUYal+iuAh/jMC1s9mjxICYePOMF2IrhVbDi9qm6EgJDolYohEzMVLgFNeQElrECxcEgp4Kd2UFPAf6inOPvIv6oso3erNu6VHKtu32lcXdGmwXurVxCJ7yo5Nc1JD3M9EGK/uE0+wN+Zv/fVfHxXsxx8roPJfNUzzI4DwzYeb5dfQyLVYq1HSgM5FeDfWKLKBeDfVbvGYbCEM0SSy2JsrrzY0y6NUcEhVkh4RjsosjO31Ob85AtcUwnWdjrS/ietwLt3hv4LV2mQGvPJC91ykeqRVwSZAozIaa/yIx1G9Vvsss1KLGd6xWWG/uDFkdiZ5MzBuMsMImjlQ1oM0ycABtcaVbyklSFIVsa5BQspQmo7tPIPVylpCDOfrXU3TjyEEGOOZ5nJA4jhOczuuQRRArIkL9ssrYPkTpSfGo8vI13FYrJzGmbBvYZnEBglrEvIguMQYfizNodS4tA+pukUiFIUosEq0F3Su4qu0ic7qtsqsyEyZuGvcxxEP2HfYV9JLlYXhBzYou1Cs5tzyhITuHzpp6jVYt4amjZJF2BadsRNc3zDGdbaFriGSkzmmJ9nu8C9iLbTLkImCcP3utA8AvKnG1+piJ7manWgR5cmlLkHrEpxERcMF+F7Xtnj76DwwZqDKrJFdZcQZ3dSfGgBqxQqaOMBZj8lEDOYDearWT01AZ0darIbBNkkQ5bkVy9sEF8bWy0GQXufwyIlwBWQyJhxB0Pqm00gwmB6+1e7Kd6jdP117j+dhdh/xos1dxiZUKlEyH7DTRAQeTNkXVoziN8krx0QbTRcbNU55rY9s6CBIolg6pYINXId6B92PGUg62Wageg5LMIyQ9BomoSqSHSZQ26R+enuaP2anaV8Hvn66PPcFWvZwq2+TiQFBA0CJt5kyf88TN3tJBdMjuFngm0hncFsVM+Zm0ixHw6AvOTipDdni3ThZ5PRoyElZsBlSscg0j9lVH8A4B1EI79IfwSfk5XwX2BfaP7doT7BwOAQ+2WNE/zVPgcGHI07SudgvBlRymNUxhp1+8jpsfVWglxhk/RpEXLWE66pluV24MQaP69J3Gp1HH11P2g6bdsK4KigQ0Ay4sA2OKspoHYr1t+gKzr91/z0/sXiV7ZRxEb9R++y2aesByHTQllI8JoR6JbZjE8saJ1sfRJILrOgLC/NcfDwNgQAHvTHegA7DF1F4/vQ4T2cVKz+CxqkjsBHQL9/Py/PDw/+rMXaWBKAjDBmIRtREVN424IOqqLFt4WRAUkkIsvBASiJbiA6iFF6KV4A2vbzCzRTS/cGDfUGc42UNiZ5V8LFv8M5wZznbfAnSSjwtiFkpHMK2mAYMBA4AZxgAsyNso4AwiqYAhMJPNKIMFAMYBhWF7ZQR3YPu0rADSAV1GD2u2APZPz+bE4mweAwbktIn6GSdaJBUb9P0P3DFdubM7LtJBMtCRkJNKBJNib7t2PizG7OLS6pQUeqNgJiXRF6UQUlCGXlZChokFG3YBzdlKOH2IQdr+uwbRl5YzYOe0xyrM9sunVvFcReM7B2InG9fRje8Hgz1CNSj7YRje+uV6taMQ1IP3u+g+tzQtJrj48PhU8rx8j+CNtPmz0tpz7SU3VZgU6/76NlaJc33AQlzZKn4MTYz25x+OH25uCt91h1joAAAAAElFTkSuQmCC\");--tw-button-middle:url(\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABIAAAAkCAYAAACE7WrnAAAEuUlEQVR4XuWVS28jRRDHyz09mfH4MXbiTIZEiWJlg9g3sKsFJMSBx40LaE8IiQtw3W+AECcOHLjxBZA4IXFA+w0QaA8rWMECyi7ZTeSs47zszHg8D8+Yf417hBVpL9wQLf1U3V1d/66u6bbp/9kM0ASOYgFUnxZQ+urW22cdEiyBlgo0+oMBO5Krz58PH2/vHaHPDIEAJbZnhSRoI9BVQjVQBtSw7QgmgK8Puwc6ncOhx0JMabNZnhVaV6x4SeLUdN2GLRZEGJ9izNk8AY/BXyHJmFipYRKFU5E6eA5sgFXgqDlLCYVgGIbU42zANthS2ZGEo1jVImD+U1wXLntGKAZ91R8BDxyrekXiGfQQbDQ4aEpjxaQm5uZVnRZcYKLfgGVc+DZMqr/Syqm+uSaEvLZMtHNM1tp8vnN1MKKaXZ6KzjWFXTG0SlEjMAGx1bTmF+zKodp4Hnhy5bxNzZPA4COsri9WYWtHg2E1OAnqCGDBotimEgoOul4F/hr8ZQiaWK8JTNIwSs1fdxLj+9t75u6jgzklyoEGAiwGfZ7PNwQmYvI+RHT4NcJZqU20Cd55q0mfvHdRfH1zmX4EOxj7qEEKm142aQT7BPW4C/vtDZM+R/8DcB2+urCml0IIk7TuiMSDh5neiYnRBhhXLEGTmqBqlXRfyy+fjrFur5pafqO9TCw5QoqXL+j06prQ2o7gvnZuQ2gIFrxIq+IIQUb7vYxSn6h7SBr6LCYW52KtMc54XS4oUTByIo8W3ZqGswp8JXHRtbivkWq85rctj9bGmcaZQlzrIRmnKeRik0rxSUbyzi8Dai8JQmAewA1fgoqWfwzQbmnw12hFva3iwbIfJSB546rNIvzliJS9vxPRei1lYc60EM8F8JVmN5mwXW/rJcm7M3p9o/CXktOHdH+f6BFuKmpBB/EchIMJhPNAd/VKqWHbYsG+K1Rmmix2cOtELIDxBMLphSWiI9NAbWK6uGnQflih7a0uoT7jytYPGULGIC0Zcxk2SyWp1t29l+KIGXbNIMZppwTt1667cno01GXJ5YzEH392s55HLJYC2t7PMvrs3WW69Ya9CXsTfAq+wfjORy/qHdgA4xSXlC/lGHYf8z/D/x3mvwAfov8S5pry3k971JcidWpewhlAPa02zeTCmpUgQ54zpgX3QvbjYyTW9M2NkVnEc/BPJET43Ml2QLkQrkK06BohRDgwghWwBLEYJsZ9QrA36vw+GOFbxHaZ47xYolhUoTjCjQ3wDAL1ugNk5qOvg0kPPQc/MLjxp9g0eNCjIa+DyNDXKKK9LBbd3ZAe7mQhRDiDEQugkCziI9D3fRpkIQ0g5mMzny2ezrDuiBFE8qypZU4kobmtPPAUDADvOoCIwT7eAI+SkDkfve8n8oR8v4/xKQUhx5z6J+FEVt0qa2VK5JjBwspQWKLX9TnYKpfLVEtKsZdOvMhPj4jKx73d0fHM5hN57dKzpFrxQ24XtaFLeeomoH6QRDBD0AOHzDg66hdvrnT7y49ppjnF/xpoAfvM35EPOHgfPAa7QDCl91+/TLNNiThKqDojVGR0BA6QTUcaC2nD0vOM6CmtrjK7BF5QXAHnwAL9iyZBWWHQf6r9DcrwOuw9367OAAAAAElFTkSuQmCC\");--tw-paper-tile:url(\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iMTI4MCIgaGVpZ2h0PSI2MDAiPjxkZWZzPjxnIGlkPSJ0aWxlIj48c3ZnIHdpZHRoPSI2NDAiIGhlaWdodD0iMzAwIiB2aWV3Qm94PSI0MCA2MCA2NDAgMzAwIj48aW1hZ2Ugd2lkdGg9IjcyMSIgaGVpZ2h0PSI0MjAiIHhsaW5rOmhyZWY9ImRhdGE6aW1hZ2UvanBlZztiYXNlNjQsLzlqLzRBQVFTa1pKUmdBQkFRRUFTQUJJQUFELzJ3QkRBQW9IQndnSEJnb0lDQWdMQ2dvTERoZ1FEZzBORGgwVkZoRVlJeDhsSkNJZklpRW1LemN2SmlrMEtTRWlNRUV4TkRrN1BqNCtKUzVFU1VNOFNEYzlQanYvMndCREFRb0xDdzRORGh3UUVCdzdLQ0lvT3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096czdPenM3T3pzN096di93Z0FSQ0FHa0F0RURBU0lBQWhFQkF4RUIvOFFBR2dBQUF3RUJBUUVBQUFBQUFBQUFBQUFBQUFFQ0F3WUVCZi9FQUJjQkFRRUJBUUFBQUFBQUFBQUFBQUFBQUFBQkF3TC8yZ0FNQXdFQUFoQURFQUFBQWVaNmJtdW13MSt2YXZQdXFSZVc1a2J6MUpZek5pU291UnhaYkdrcVJVckZHaUlLQXVhTG1vcWlTRU5BMVpBMk5waW01QWFCcGpFQ2k1Qk1CcWpNcFJWVFZEQ2tKaXVXaXVXV2xWQXdKWUpDSElTMUxrVjUzQW1xY3RRbWlWVFNsOFBHZGZ5T25QemhtK1gwT201bnE4ZGZvV25uMVFGamFvVnBraVJhVEdnQmpKblZtVHRFTUNRSW1oSmFrS2FkQXdtZ0VEaENDNEpLcUJhUkthSk5XcFlEUW13a2JCb0dDR2hGa3NHTUtnclF6RW96UzZHUVdwQ2lGR2lnTlZBV2todUtVU3pqNS9NZE55dWsrZVViNC9XKzc4UDd1RzMxNlR6cnBGbFRVMHdCRkJuU0NxUWFDWXdRNUVLU1lHQTNJaXBBNmhscE1Za05vRk5RcXBBMHdtNW9hb0lLQUJrdFRGdVdNRlRFQTBEWUFKZ3FRaWdndVNWWVEyeUNrU3FVcVlBTUFZUm50a3Z5UGlmZCtKM1BuQ05zL1Iwbks5VG4xOWR4V2ZXaExUUVRvQ2hBRXEwQ2RFM0FhcUtRUWhLbExKU1FFeG9RMHFHMDZKcFFuRkR6dVJVMHFFRGJTVXhrc1lJU29ZSUdNUURUUk1WVUFKdWhDWU1ZczdRcHNKS1FrMHFuU1lUWUpYSklOVFBYT1g1UE9kSnltblBsTXpmTDM5UHpQU1k2ZllxYno2YzI3RTBoNlphQ0FLU2t1V2lpV0lVbWhGSVZBTWtGU29GcEFxUU5xU2liSWJaSlFHZTBFVzNFelpTS1FCSXhBbU1sa3kwTjJBMlNBTUFHZ2JLcE5sa0t5V0dJSkdTVVJJTUdBb3RMTkloVGFsK1Z5dlZjdnBQbGdiNCszcHVXNmJIWDdkNGFaOTd1WGVXQVoySUtpak1wb3AweUxtcHRLalNUSzBpNUVNbGxXbVhMVkJVeEJhSnBvQk10d3dSSlFnYmxsSUNWVURRRGFaSkpHbFJkTVRwQWtLVENwWlRSVklReHlDWVNxVXBPa0VYR2tTcm1oWE1TeFNxWE12aDQvc3VKMDU4WWpmUDNkTnpQUzQ2ZlR1YXk3MHZLdXVka2tsd3JJcVdyb3FoREl6MlJGd3hLcVFsaG10SWpWb29UazBxS0lZRkRaRHFRYUNKdk9BVFc3bXJBQVVVRXE0R01FV0V1a0RkV1FXR1pySW1VS3BvQUtTWUljd2s1bHRKaVZJWk5BcVJDcFN6TlJ6ZkR4L1ZjcnBQbmdiNWUzb2ViNkxIVDdaNWZSajNzbEhVOURnc05mUHZTbHFMZURQU1pUVzhLQXZOR2s1cXZUT1JKcVpzMWZsbzJ2TFFweXlVd0xsMVNsSnBMVXFnbmxiSGJONWxtczVzMElvYVJZRWhkUlVVQ3RwelNVUTZKcFJRa055eHBxZ1NoeUpVZ2lnSUVLcXFHVTVZSVVxejF4NXZ5ZVc2ZmxkT2ZHSTN5OS9RYzMxR092cDlNN1o5cGFYWVZWV2ViVzBUT2daQlFtbU5NTTNRWmxVZWRlaEdWM2FaVnFWRnRraklrcEEyQXdvQkdaYzhxYWRSRm9rR1cwNmNDUXBVRG14eFVsV2dTZFVpa1NGUkxvb20wU0JCbnFsekt6aTBVSmdUYVkwNUJOU3psdGh6MTgvaytzNC9UbnhnYjVlbnJPVTZ2THY2R3MxbDNUVldhTlBxSnpaSmNHYkhDYlFKeXRKTkJPRm9XaVp0MEtvZGJLYkpDUnpjUVhMRzA2VGxna0ZKaG1yUkphQmtqaTVSc29LVkV6WVVJcDFMR0NBbHhSRlZTbGphQlRVUVN4WmJVVTg2R0FDcVpRRkJuY3pyNS9FOXp4R25QaUdiNWV6cU9WNmZIVDZ1bVd1ZmRDTE5hejA2aVlrMGxNaEZyTk5wTTFLbzBFeldreXl5cVlOSnBCT3MwRTB4WjJDZElxV0NRaVJnMmtJYUdtQ0dFMHhGU0tzbWh0TVUxSTNORFJRbFNBQUdnQUFtb0FwU3BWSW0zQUowbFNpVTU1c3hXYzY4bkhkYnlHblBqRWI1ZW5wdWM2ZkxUNm1pZU9sQ3JybGE1M1lxQ3dxUWJ6c3RKaWxzS2tDYWt0S2dUQlZRTlZOaUtpRXdWeTJLZ0pta1NEQk1FTUUwMHBOa2c2UXdITkZ4U0dnSkxrcHBpRXdhQVRReVdySXRCT1I1M0VVSlN1cENoTXpUbm16bnBNdnl1UzYzbGRlZkNNMno5ZlU4cDF1T24xYW1zdXhsZFFHN0pCZ0FGVFZqVFFWbmRBQ0pxcFpMa2xxeTBPd0JEbHBaYlVqYXUxelNTWjBTNWpVQWtOb3NCT0c0b2JsMHhBcWlpa0EybUEwTnd4cG9RQUlBcVFZZ3FXaERJa2Nxd0lhRUthSllqU09iODdrZXc0elRueUNOOC9SMkhKZFpscDlYU0x5Nml0Sm9yTzdKYWtzbGhjVlpRQ1NERzVZRFE1YUZwblpiaXFZNUNhVU9LQnRWUWdHZ0ptNGhKelRBbEJpS2dFd29BQk1LQUZTQ3BiRTJnUWhweURpNGFDMEVSU0N3QUFhaUcxS3dDVmN5d211Yjg3aWUyNDNYbnhETnMvVjFITGRibjM5alhPOCt0SmpReXBoTTZCbFRRM04yRGJTVlVxRXNxYUJScG1sVWdvVmxEZFFVaVNnbG9nWUFCVXhjUUpsb21EUUkzTktBaGdJTUJvWU1CVWdhRUNBY3VSdE9CTktBckcwU3RwMFRSSkl4Uk5RbFV5ekdtY2ZINWJxdVQwbmpBMno5SFljajEyZmYyc3Q2ejZ5c2tZNUkyeTBoSk1kUmZVYlFKVkpBd2RUUXBxUmlvb1FtbFoxVktrSk5FdE9LVFFrU09XeVFWVkxrWXFCcWhNUlFnSExHMERCRHFXQ2FFREpWVEsyZ2FFQXdUSFlBQTBRMGhRQ0dpWlpqVEtQbGNoMS9KYWMrTURiajFkWnlYWFo5L2NJeXo2OU1WUUVURnlxVUhLVmNYMUd3c1V0U3pVTXBnUzJ4VW1pbWtKeTExSmRqUUVzSXBFMGtFQWdKcEJJcXNHRlN4T2FHTkN0TUV3Qk1HbU9XRXNCSm9rRkxRbWpBcFVnWW5BTkFnQnk1UkNsU3ZPUGo4bDJISGFjK1FEYlBidWVKN2JMVDZGUldmZWhLU2FLVlBLeHBsanVhc29SWWswQ3RTeU1Dd3BERVFCSlFveG9JQUpaU0VJVEJFaUhNQTNRMkRWSW1tQ2FDaWFvUVEwTVRHSmlBUUpWSUpzUUVESFFGQ0dnQWhUVWlFYzJrcFdvZWZOODNCOTF4R25Qa0EzejM3UGpPeHk3K3BwbGVYYmFhMUZSWTZHRGJzZDU2MlFXckRPODFvWWt0Z3hnSmdnb2x0QU1JSEFWRktDRUJBME1rdENWQUF3Q2dUUWxhRTB3cEFBQXdFbUFBSlVFakJBRGFCdWFDYWtBSVV1WldCQ204NVNXcGZuOFYyM0U2YytZRGZMZnNPUjZiTFQ2M295OU9XZ0NSTkZPNG9xbGRubjJic1puUXBkRVVBM0xzb21oTkE2UU1LSkdpSTB6QUJXbUloZ2t3cE5BTUVtQlVzYUFZTVFBRENhRURsZ0lHbUNhQUhJS2tBd0dNRTBJVGhSYWxTRkRsektTNGw4WEVkanlPblBrQTN6MzZybGVxejcrNHBySHZRVEFBblhMYXk3bXVvWjZJbTA2R2toTmhuU2NKdDFOQURhUXBNYWFxTTdtV1FBQUFRSmlMVFEzSU5BRlN4c2t0SmdJcWdJUUlhRU1tZ0JpRXdHZ0FFd0c1WTB3UTBUTkhObFVvbWFVc1JlZlBYeXVUNnJsTnMvT0J0bnYxdko5YmxwOVhXTHkwdVdJbk5MR2sxWlZSWFhOVm5yVFVzVTNJMkNKVm11alRSb2t0RFFwTUVRRVVsa0pHTkRFd0JGQUNZVWhrRG14QWhnaW1GQ0ZEa1E1dUJ0b0FBRXhvWUFEUUEwd0hJQ1lsVXlpYzhqTzVsenoxejU2K1p5WFg4anJ4NVFOODkrdzQzc011L3I2UVphV21pYVFVNWQ1b1IxSzB5czBjMVFOSkZLaHBnb0dVQUtwQ3FobzAwU21MRWF3SnpheTB3UURBQlVoTUJYSWxPUVpMS1JtYUtoWWJCQUpTWUthbFJnQXFRYUJpQmd4SUFCSzBPRk5MbE1Ybk9sbmNjWDUvRzloeHUzR0lHK1cvVWN4MVdlbjNhSGpvcHJNcVVGTWk4M2VPM1UwSUIzblk2a05HaXhwVVNNRURKUUE0azFCQ2FZU3d5dElhRU5wcTNJbEpBT1dOcGdOQWdHNUMwMEFBbklVVEswUzBwT1NpV055eGdBQUFnYlJLbkpEa0lVYVo4OVJscGx6Zms4djFQTGI4ZVlEYkxick9TNnpQVDcybVdtT2l6dVNBcEZOS3g2WnZxYVZJUFRORnVLTmlHVTVkak1nMk05Q1p1U2N0UUxRQ2FSSnlTNWFzUU9XQ2FZd0FZeE5BMEFJQmdpbkxHbklKb1NLRTFRRFJOQURBWTBJRU1tb0JDaUNBQ1ZUY2MzUEhmRG0vSzVYcStTMzR4QTJ5MjZqbFB2Y2Q5YS9tM2pwNzgvSWoyVjRMVDFMeUhVOXo4SWZRUEFKN3ErZFZ2MGp3QjlDL2wwZlJmemtuMEQ1OUgwSytXejZNK0VQYS9uaDlGL05ENlM4RW50WHowZlJQQUh1cndNOXg0UTkwK09UNkI0R2U1K0ZudGZnWjdUNTdQZXZGSjczNEE5NjhMTnRmRUh1UENqM3Y1N3M5MWVCbjBGNFE5NjhTUGMvbmtmUVBudGZmSGprK2d2RUh0UENqM1A1OVMrNDhEajNUNDVsOVdPSG41dms1ZjdIeE44NEExNFBjRWV5dzQ3UUFNRVFBbUEwQk5BVUFOQVVnUVFLTUFBUUFCQU1BbEFBQzBBZ0FDQlNnQUJBQlJBQUNOQURBU0FBQVlVQURBQkFEQUFJQUFBQkFEQVFDa2dHWUw1UEVIWElCMVAvL0VBQ3dRQUFFQ0JBVUVBZ0lEQVFFQUFBQUFBQUVBRVFJUUV5QURCQ0V3TVJJelFFRUZVQ00wSWpKZ0pCVC8yZ0FJQVFFQUFRVUN3Vmt3K0doc3UwL2ZyU1hFaFpvaGM3YkhxWEcyYkJQMTRBbjd1elhZeFJvc0ZaSCtuRXduUk9rUE15RU5BeVpNbVpIV1RKdEplN1hsenQ2M3NtbWJmWGdjeUUydnp2NitNTkZseXl5WXNkcGpiWkFMbmFFbVFGcnpmY05yM0N4MDZkUE4wNmRPblRwNU9ubTZ6dXVGbUM0VURBWk5xRTJ2ZTVreWE1dkJmeW5zZlllMG9yTWE0V0lRWVdXRXNsRm9MblR1dmRnMndqTVdlcGxQWTY2a0wzSGlzbTNTczJXdzhUaFlFUVdUR2x6cm03aTgydHUrOXMzQ1lQbEZab2ZqeFlnenJBMVdSN1V4SnBpNTk3alpLRnc4TVhIWUs5ek15czMyTVhRT3NHSmw4ZWZ4VEd3YkNnWlBKOW84WEc3MzYrb1BHZC9XeFl0RmdMSS8wZWVzdlVPNE56aVhzcmlZbHJieFkrMGZMSWRaM3NZN3NzdVdXU242RW5VTVQyT25UeUVuVHk5VDEyUjRodDlQNFhPMW5nK0RtQzRXQ3NrMU1URWlFTkxDaHd2ZXExUmNwckhlWW0wenB0bmJLSGpGRGF6WWZMNG8wV0U2eWZhZFE3WE1pdFcxc0JLZWVxQXRLRW1tTHhzdmFQSFBOMmE3R0k3TEFXVUFvdG9FNkJud0U2RXVRZ2lVNmhlUlhDMEthVG9UZlY1aE5KcitVTkxXM1drUEl6Ui9CaS8xV0FXV1Q3Y2h3OW5LOWl6MmluMWw2bjdteUUzUXZLOUJEWUhqZXR3ck45bkdPaXdWa3Y2aVRyMmloeWpNUExnVDlMcTBzRzI5cldQZUQ0cHVlNHl6djYrTndzTHFXU2NRQ1BWNWV3aU5CeTZPc3VvcDExNmRTNms2RVFsMUYrb0tvRjFoRFZFNkNKeUkzUUtjWHV0VjY5RlBJemVRa0VWNmtKZ29wMDZkUE43emJ6TnJTb3VNNzJNWHFsZ0xLajhjTUljQkJOcUUyZ0Vtc1pOSmwweTFYVENqaGdMbzE2VXk2WEhRRTFyVEFuNmtKbmdjTmNKQ1JRdGFUSmswallVMjdGeG05Y0RHYnBXRXNwMlliQk16UFBUYTBtY01qSnRSWWRkb0loQzBXbmI5WEZOY0xSZEZ4ajY0T0p3c09KbGxQMXdKaWZ1WlFSRnpTZFJJTzBnWG43azhuOEJ5aDVBTExxMmlzY2ZpamllRllTeW5ZaHU5ek11Ym5rT1BUSnBEUkErTSs4TnhwUHRZL2F4T0ZncktkbUZGQ1FrOW51MWswdmZDZWJCTm9udWI2WTcrT2Z3NHY5VmhMSmRtRXJreUY0WE5qTmExdlAwaDJTZWtiaFJXYlA4QXo0bkN3eXkrUEw0ZTE3czkzY3BwTW1rM21uYTkrQVpaNHRsc1NLV0NzaDIwVjYyQW5rTHdXWHQ3dmYwQjU4Zk85akZsZ2xaRS9oQ09xRzRKTmVPZGtXSDdITi9yNHAwV0VzajJFMjY2RXh1SDdqTmRqRTRXR3NoK3Vua0wvYy9mbmpiZnpjMTJJM1pZU3lHdUF5QVJoWEV5aFAzUFQ3RStQbXkyWHhPRmhGbDhjYlcxNVVRMEVLYmVhVG9lWVBQTXMvRTJEaW1XRXZqZXlCcVYxU2RGQ3h0OGZlRlo3c1luQ3czWHhmWWZXUHFlRWFUaHNHdy8rQ01zOSt2RzhzSmZHdU1CZzVZeWFVVUxpRU50anhQZmx0NGJvNnJQRDhHSndzSXI0ekVIUzY0UmtKRXJtOG8ydEprZnYva0krbkF4VExEWHgwQUdDbzRtSTFFaVZBN2JicDlCci9nczdCMTRFZkNnZFpUVEx5ZVJDYmZIK0N4dFlJM2xockxIOFBJRWpMMXdoL2ppc1grc2NvRms0bnl3a1puWUNQMmI2K0ptRDA0VVhDZ0t5ZjZvNUp0RmpvVEtmWC9DK3N4Mm96b29HV1JQL1BGRWhyRHNQL0lXRkNaM0Q5dm1OTUtJQmxockpQRmhDSFVTTnpJd3kxZEdGTm9MTmRvL2Nac3RnWW5DZ1h4eC9GRW5hNFdQcmEyeTFoKzFNaXM5cGdSeWdMTDR6dEVybVQyRGl4dkNQZ2lYdjZJb3JQZnJ4bDVRTDQ5di9PaGI3bTloUSt0SGtGRlp2OWVPV0dzaDJCdGV3bmt6Z0R4QjlpVVZtZXhId29Ga1AxOXB0ZU5odkFid251SGllNW1SV1o3TVhDaEsrT0w1YTBwMDhndUVGN20xanB2b0craHpoYkFpTW9GOFpGL0cwM2o3Ri9IS2RaNkpzQ09XR3ZqUitLOGxBc2hQaVl0OXByWGE4ekd5UHBpaXM1Mkk1UUw0M3N6Tm52Mko4ekRybWZxeHB4RFViSSt2S0t6bllqbEN2ak96TTJoRG1UaWI2QlF6SzFXdHJQY2ZGZnppaXM3K3ZFWlFMNDJMOGFlN3BRQVJzZENUb0ZPblRwMENBRTZkT25UMk9qYWZDaU1hQkxQNVJVU3pzZjRZcFFsbGtZaENxcmlycFVDcWhWUXF5cWg2b1ZVS3NBYW9WVUtzcXdWWUt1cTZyQlZnampoREdDckJWbFdWWUtzRldDcmhWZ3E2cmhWZ3F5cmhWd3F3VlpWZ3F3VlVLc0ZXVllLc0ZXQ3JCVmdxd1ZZS3NGV0NyQlZncXdWWUtzRldDckJWUXF5ckJWZ3F3VllLc0ZXQ3JCVmdxd1ZZS3NGV0NyaFZWV0NyQlZncXdWY0tzRlhDckJWZ3F3UnhsRmpMTng5VUpNOE1rQVJ4S3BFcWtTcVJLcEV1dUpkY1M2NGwxbGRjU3FSS3BFdXVKVklsVWlWV0pWSWtNU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJbFVpVlNKVklsVWlWU0pWSWxVaVZTSlZJa1k0bEdYbi84UUFHaEVCQVFFQkFRRUJBQUFBQUFBQUFBQUFBbEFRQVFBUk1QL2FBQWdCQXdFQlB3RXpGaGhmUHlXY21MRE1XR1lzTXhZWml3ekZobDg4c014WVppd3pGaG1MRE1XR1lzNU1XY21MRE1XR1lzTXhZWml3ekZobVBETWVHWThQWmYzeTdRLy94QUFkRVFBQ0F3RUJBUUVCQUFBQUFBQUFBQUFDRUFBRFVCRUJNU0V3LzlvQUNBRUNBUUUvQVR6QVI0UFoyZG5mNEFpekFSNWxhUE1CSG1BanpBUjVmc0JIbCt5dEhtVm84eXRIbUFqekFSNWxhTE1CRm1Wb3N3RWVaV2p6SzBlWldqeksvaVBNcVZtWlVqeksvaVA1bVZmRWZrNU9UazVpY25KeWNsZm40dmN6eGYvRUFDb1FBQUFFQlFNRkFBRUZBQUFBQUFBQUFBQUJBakVRRVNBaFlEQkFjVUZRVVdHQlVoSXljb0toLzlvQUNBRUJBQVkvQXVnTFdlSHVocWJDL2ZWY0RwRXk4SHJIQzJEcTkwS1BwaTl1aDBKTXNYVUxRWUdnM0xGNWRURFJVcjMydWZiSitJTkErZGVXaExZUzdnY1dtRHRLK0xtR01vcUxyUEZ6b1dyRjUrRGowSDNWZkNsOERwQ3hUQlcxTFFiVHVMZDlWd0xwbHMyd2RmRkI4NHV1TGhYT0xtSGhZS00vTmI2UnhrWTlSc0hZTjMwNUM4by9ZTlQrM1ZtWU93dC9zR2hZKytxb0xaeXdNd3JpaE8ybVdBcTRvVHNieHRnYXVLQzJ0aGZBVmNVZmNJbWV1dWhYT0xtT3NWYzdpWGZ6b2JyaTZxQ3hkZkVXQll1dmdOSDdpNnFGbGkvSjBIemk2bzJCei9LRnNWVklYaWY4dG5iQkZVS1I0T2NMNHJMOHFQMWZsRzlGOFFWNm9SeFMrSkhRampGem9UaTZqOVVKbHNKWU9yaWhPTHE0bzlUeGRWQitqRmhmRlRvVnppNWg0dDF4ZFU2Q3hkWEZDY1hWeFI5eGRYRkNrK0R4ZVhrNkRQeWVMblIvYlZuaFNxUHVoYkQxQm9tbWQ1Nk0rNFdGOTZaZWFEUHlIcmVodys5ZlVlRHhmUmZaOFVFSEQ2RGh3OEhEaHc0Y1BGNE9IRGh3NGNPSEQwT0hEaHc4WGk0Y09IZzlEaHc0Y09IRGh3NGNPSERodzRjT0hEaHc0Y09IZzhIRGg2di94QUFvRUFBQ0FnTUFBZ01BQWdNQkFRRUJBQUFBQVJFaEVERkJVV0VnY1lHUm9UQ3gwY0hoOFBILzJnQUlBUUVBQVQ4aFZQOEE2SGFVUzlFVitpUXlLRm82TlVUZUZXSEpvbVVxNlMyU20vOEFRcllkYUVMcnRtZ3BmQk9Cd29KbC9RNjZkRC9RdUFsQitqWTEvSS9LTTMrR3hSSkFsWkF4RGZvZzBGYXJoQzJWQndSQnc2VnNuUXFYNkpFVWJ5YUlRUnpDSmlqY01qeCs0Y1llSG9ra2J5bkJ1TVNkR2ZaL2JDbHYrRmhaNVA0U3VBZ3RTTFVuOENBN1FtMjNFZElZMHhhR3RNUndmM0pzS3dTTjZGdTJFUzYvK0U2cEcwekltMlBvODNBMTBWRUNoQ20rbWphK2gwanB0RFd6Z2Y4QUFrbExuWkhCS2ZzalpNY0pqaEU5Tk10ZXlHT0VZMUZEVXNhL2dsMUR3NElMK3k1cy9vNVl4eUR3ZUtGcnlhTnFZTmkwYkdMWHJEOURaUE1maVJrcFBBazVISjZPN05Hc01jeWhvK2doaTAvckNtdGp0NmJhTHFoWDZGQkNnMGhxaDA5ZjNsakZIMzlsRmNOYU5JZHpSc0oyeDBnVmFHcFdJWFJibmhQOEUxaWJKZEh2M2hBeDBPVVNTZVRHNUpudWhCUDBOOUV4djBTU1BWRXdzT0grQy9zWlIwU3czaDA4RGRhT0hCTWQ0U1NUa2gra0NTYm9ZOU5IdU5KOENreCtiSUVvMnlid21odENRMkpvdzkyZnhIc2hDSWpaRjRLOUQwSmRHTWxDRHI5eHY5eEJKbjA0VXcxSlpvM05raDZQMDNvUkpQbEd4Ymthb2doK0JvMVEzQkVrSGdjRVRWM2hzbGVjUVJpSGlCaVU0NXNtRmpna1FTUDdKd21pdUUrQmlaME1rYkd5U2NaK0REME5BZmdwUi9wUHdSai9BSUp0NHorUEpNbkVpWklTYkR1Q0dvWlpKTm5vTDZKeHcvOEFSMHZSUkpFNk5MeVFWa0M5a1IwZmRRaS9Jc0o0VE8wVDVHSlFUWTlaT0MxTEpQRFEwM29pSElsSktSQWZ0SElORXlPa0lkZG9aSG9WTTJ4NjJiSG8zb2lScCtKTkVEVU9UUVNiR2w0STZSSkNlRjdFb2VFZXNOVGpYZHNJcGIraFhnUVYwS2NDM0E1UlpCR0c0MnorUmZvS2ZBNGFOTFlqN0pXN0U1UjZJSko4RTRSSXZZclB6OXcvMlgwV3VrNHQ0WFNmUktRM1JFOFpvZHc0NlJZVkhORUVReEVlQ0MyeHI3Z2l2SitHaGpESFpRSWJ4dzJvSXpBeVBKS2gvd0RoQjlrV2FPNDB6L3d0ZktwdkczVFE1VSt3bG9wZjJWbDh5WXNUL2dUc2FoRU5qWXlIMW5SOU1hTmhLU0YvSnpQdVNEcWhzU1J1RVRDOGk4ajM2OGtRSThrMVR5MjBpU3RNOVlKSVZPTTlvYndvY3lMRWpYdkN3dkpSQ2s1aFFiR1h3VG81d2tjMWhQWkVFZUNLT2tJcmhETjBvMkxoa1dkR2p3RW9IckJmNnlkcTU1SkhrUG95UjhyYVkxSWxwQ1JRUnBDdlpDSmcyUkFnaHVDRW5PcEhkZEtZWkxleHN6L3dZbkVPNUpFeE1jVEVFaWVpMUZaZUd6UnhSV0VrMW82TnVEd1JLUDVDd2NEVkQxU0hlRXVzYmhuSkV4dUdKZGdaQkJOME4wS2hJYll5Umo5RFBRdWNMZU5Fd3laVWpmaFNkTzRma1lrTzhGR3hPaVQrMGVKelNHc09reEowVndROTZIYlg2V2tNU2IxQTd4bzRTL0ExTkRrbW9JOGNIL0JON05CTnpvbTMvUkJNWVg5bjRSTitCcWhmUXJKOEQraGZ3SUVjUERTS0tpSy85SWt4TFpGUkJFSVhvcVNTSmptRytqd3U2Tm9kY0pJL2tmOEEvYzBGaFdqN0ZOa2tDV09FYkl4OWpHZEg5Q3ZjRnliMGhya0VHeEQ2VmZCcGFiYVNPakMydEVmWTNCMGlWSXZZMDJPZGpnalE3N0pSU1JzZjlDblQySjM2Rzhrd3JITGtTYkNsUFk0ZEJWc2JibnlUY0UvUTB6NzJhRVBlaFVqZTQraCtoR3IyYkZiZU5jb3JhUTdHVWhNbnBCT0dTU28zaHl4R214Rkd6NkdQNkVVZWlhSG9XcEVMTWVoNkhSSjNXRXAyTW1SQlIwc1k4TWxFQjR6RTZNTFAvUXFlN1lvSitSUmxJckVsamVQR3lxcVRvU2FiL3BwS1lvVzlIQlE0Um9XNW4rUk5hUTVycFk2K2h6TkV1SWdkOW9VS2NPVkQxREdra1QwUS9ZcWI4RWl0d2JGaHJwMG9SUUsxaTRFWDlESUhKN0ovc3FVRXVrMkk0UHdleFA4QUJhbzF3Mk5DMGg3VjQwaVI0ZEtzUHdmVExUSExleDE4R2JJZ0t2OEFwaGlwV1FkNkpSWTA5d253Nk1na1R1RGtpZDNRdjdCcCtCb2M3R3A2ZkJxRnVtSmI0SlBvMUhObmlEYndUMW0vSjJVV21ScUtRVldML3dCR2lteUdHSE1scGlUMGlHV1BVRDNvMnRrd1dndWQ0NFVxSWtXaUlzOW1nM0lremhNbW1HWG9XNEhWRVltaDdvNlhzNUx3MFJXSXd4TzRST0tKaDQ2TWsvdHh0UmhKNkhrbDladzRhMGNlU3lHZXlaZERhRGQrVDZmb3pnYVRXaEwwQ1RKdjM2R2Jpc1gvQU1NVFVkRlNTeTFZMWlVUTVOdW9YMlgwU2diQmVrakhQazlrTkNQY2o5TTZXOE9GUW1lQlZ2SFNCb2RDSTROQ1ExUDRSVXNoOVBXRjk0Y290b1VVTk5GaUxQVUVEM2hxc1AxaDdvZ1ZNNk5XUDNockR4QThWSGtLMG1KUTZhdDJrcERwY09qRmJRblJLTzZsa3dnaUdzK3hLMkp3UkwzUW85QnVObEZJbStoTDh5Ylh0QzlxWjJVTnJUSHNjd2hJV29QMFNsYkZZV3FaZjJOdzlIa1FnandTUFpRaGl4WXFsTEdLSVY0YncxeVJhR2FGczRRUm9nOUVVUjVJT0RGclBCamsySWtiNlR0b25Fa2srUm5kNDRYaHJDQ1kzQ2lDZUdQeUhoVXlHUk1pU0JYdHNYMk1vR1VoUXY4QXBBU1NlaCtpVGVocWhhRDdHMSttNEYvQWRMeUxvVDZvMnRFc2FuZ2lpR04rQk9YMmlYSW5ZMVZqVmJGczRKdUJ2ckVqS0xaUDhFeWlGRVdmUXRZTml0WTRlc25CR2tiUXNhUDBlRWl6cHdZeWVZYlE2R2cvZ1FueUNTK0NzS0pIdjRhU2ZaNU1TMEp3anhkcitsUTU4QmJraFgyU29FL3VRaXhMYTZOQ2FmOEFTQTBDbHBqUXE2SjYyaVRrMFc4alNySVhMSWlUMmh6SHZ5SlR5cVE2RUpMeVZTclFxdHg2SGg0UXVXakdzNDJma25RdUpZNmhnbWh0RGhpZUU0NktTWWdoTFRET0tLYVFxMldRcmV4dGVTL1NVcDhscmdiayt4YlRISVdwRS8wZU5qSmdUTUdnL0lWTmtHYkRkYkpVN0hvVDdKUTRHMGlmWTJob0s4bWhQd1Rab05Ka1NLMVBFazVieFcrMVE3S2Y5V0lkSXBwYllVYmFGZlloY2RFNlppZjJPRGZSYk1DL0dHaU9FRmlQQlFwaUI3YUhPSE5vYWY0eHJ0SWtsSG84RStCS3JKNEZGMG9zaDVTTkVWWFVKRHN0bDdleVBJMHRRS0NCU0ZWbFlLOG5CcVRGaW90c2hZNENLcVFrazFvbXlWQTlqMUFsV05QSkxGc2daSW9naEFsai9jUzdHcUVSQ0tkUU1RanMyUnpXSW9nZE1VTWVOWWJOdENmaEtFWS9RaG91a1FSMFNsQzg0UnVTUFJKSENPaXR0R3VDWnVqVHY4STlpWHNpeHk2UFMreHBNRXJTc2RyaVpNY1ZrbWpuN0l4OUZSVkNYaEMrb0YwSnNtVGdrL0pGWVd5RDlHbStHeUMzMktzUEZGK2kzcytpVDdOTkNSN0ZJcTROblJJNk5Ub1VvZ1FKWFdPQzBLUktSd1F5Qm9aMm1hQzdPRjRJUFE1Sk5uTXJxR29lUjl1Rkp0b2kyZVNac2lLTnF5andteVdIYXNTaGpYOFl0QW1GWHNXSmh3YVBIUndiYUZRbW1Yb1NXMlJRNklwbHdWcnJLbVNkNk42SklnZEhWbTJ4Yk5ONFkvVmk4SVl2UndZN1I2T245QzNocXRrMnRFdW9UZW5oYUdJUTBKa3ppQjBjb1RKdk9zTWZuSDRXSlE0TzFYbkQvc3VDZGZIaHFJVmZZbUNXOFE4RHdEUzJPWHdTaENFOEt3dGpWbWkxb1RUc2pySDRXNmdUaFFGMGZHMk5WUDhBQVNablNGVFZtbXlJMjlGRWlXOFhJNFJDYUdsb1M0SmNnOUxPdWpjaSs4TTZSNHhGa0xFRWZnaUV4WWFFdGk4Q09QRWpkQ0QwUVdlc095YUhyTHFDRFBzMkhaQ3pyREhvZmsvdGlIT0dTMk1hV3lVb2w1UDAwV0tjRTVkamVUVXNVeWJJS1Q5aWtVYmNrTWFqYW1OSnZMb3RCMlVkYzBkQ1FoSnB3TGdzdDhFUFp6MkppQ0w5RFhCVVBRc2ZwSXRaUTlDVTBJanFJYVFrZElzNE9QSk5raVIrajJzTFpOd1RKM0V4UjBuQ0JiRzM0SXFTTzdJV0dTT3pSSXh0a1gzaGxEQ3Q2VWovQUxURUUwTFp6RjhFdzlZV0xiWWpJR29INVZpVXUwZWdnaUIxN05zaCtrTzU4aitpbmFQOUgwcEVKckNwRGNHNElJaCtEeVNtUHdNWWxpYlBlTzRnZ1hnMElzVXJDeEExZWhVNndvRmVFUndlOGVoa0tEWXhiZFdOc2F4d1VIRGFnakxvYUdNUVJMZ3JWazhlTTM5SFFMM0ZzWXA3aVdKMFBlRm9rb05rT0RoRkU5RGIwUW9pU0tHbXJraWhDMkd3bFdpMnhRUWxLakpLeEdqc0hhd3hqeE5mRkNYQ1Bqb1dveE4vQitpUWtUaFdpZURoZlpzZHcycEhhdGZCd2NLT3huZzlqNWcwZER0YUpGcFB2RzJoWmxLVWZZbHJ3eEJJNlIvSW5jRHhNRHRsa1NPRE9CcE1YdGtOZXhiR29KbENFRTBJTjB4MFdvOEZ6SnZZMEhReGpWQ1JIUi9RMUtFdC9EZUUreGhZMlJoaVZ5VFZEME1WNGhSWWtwektoQk1Jb2NDZyt6Z2svSWl5VU1hU0pKSmpFOEc2UFE5akhSTi9laWNXc0lXeG42RDMyVVFKQ0ZQU01JMjhLRHB3c1pLSkVxdjRJTk1oYjZhME1GZU9IckRpVGZDRzJoUVd3eG9zalNLK09xOFlXeWZoM0dzUENHaGV5Ukg2TTRkeFB3Nklad1pOa1RtUmpzWXhpUlROQ25naytCWXU2eEtmMGRVaFN0NGs1QjNOQ2ljVmljUkE0MlNXWlIyelE5aVM4QytqOEYwaGJORUtTRVNMb2xRbFdJeEUwTmV4L1h4NmV4ZXgyVEdXVGxNUjZJd3RuZldHL2hQdzVlR2JXSDhaeDR3OUYxRkg0NFo4a052VWJvV3hKTURFZUZZMGxZbWlSZVM5RGh5eERZU2xGTldhb1JvYmxVVEl0MnhPVXljUEV5anBVR2hXS3N2UXNQUGNkR2JQRWVjem5nOUNkZkFrYVBSQ3c4STdteEhNb2RFNG5ER3gvd0JqMVdDYlpIRXVFNFBEQ1loSk5EUWtocEd2ckplTUViWWlJYUxrWGttWGhxaVkvUnVoYjBJVTU0Y0xpaFNXM1lpY0liT0RIaHFNSmVjZEk4Q0djTHpId1NqRVo5ZHdReXpXUGZ3WWo2K2ZCb2hKanMvSmsxaE1IdW1rMVpySEIzd29GU3hyaWh5Vmp0SXFKc1IwZ2F4TUNkNGFuVEVyR21TRWxEOGxFU0VtZXlNVm9pY0liK0xFUGFHTFpKMFR4d1dZakNNTENRdC9CNGV4RUNKSnlzY3pBa1JtS3dkS1NKU1ZJa21VWSt5Ukh6M09qbWhvRWpwVXo3R21ob1Ewb2FaYklGWVFzeldoMTlIMWovUXpiSk5xaGFLNDNoNngrRWl0RWZCNndqYnpPRmlTL2g5RWl4T1pPWTVoMmJ5L2lzOStQQnM1WjRDZEJmSlBIaElSK1JMUTR3RlpORjFuL3dCUS9iRnNmc1pwN2tsTkROSWs5NFF6U3dseG10YUVrd0xGY0lGVE40V1hub3ZSSThOakg0TklUUDB1VHVlNGtUd243eXRTYkVMS1dKT1lqREhtQkdzVDhIT0ZoRzlIK3g2UlhSZm1FYklBdXNLdzFab0gwTjI5bjBNajBKUWJqUkl4Q3hGNFkyK0NlaUtZVmZ3Tnc3eE1INXZFQ0U4UGVHTVdHVFpURFFrTVRHU1cyYnh6NUxZMG1RUVF5SkVzMFFPOE5DR2R3L2ozNXNjRXlWOVFOaldxRmF3Z1k1M2dVbkNGYVdIaEprdHNhaHVDbVVKN0hva1FzTGVDU0pRNG1SK1pPU1JLS0VPUkoraUVTUmhmQm5SWWVPb2tUOGtuY3JNME1RNXgwOW5SL0NUcEVrVUllR1Q4K21zOCtPeHFpRkFtVHRvUklzZTdnZUgydzJ0SmRHVjlKcGdRa1QzaFBxeEpRbEd4NVdXY05QSGo1RWlEYlFkOTQyaTFSQ2dTRTdOL0N2OEFFM0RKZmduNE1SQXZtdmkvZzJUVkN2NEptOGNJR1BDeE1ESG85aXNpTDJ4UlRnV0pJbE9wSVVHaEUwTjdnUk01Z1dXUVFLdUZmaFA4RFVjd3pZejh3dlB3WXNQTFdIaHZ3SjRqTFh5VCtDcHY0ZHc4b2pDMExFZkJ2RFpJamVHTmxINVFrTGM0U1VXWG9PQWJ5SjNUR2FwQ25SVlJMa2FWbEVPU1lzbVNlQzBMSzM4WUlFaUNQaDNDSHZFNGVzUFlsQkFrTFp6Q1dOZXlhK0MwUEUramh6RXlYODFoSGZnOE84WGh1UnZCdjREWE9hK0ZCS0lFb0lTb3hJem1oSnBrWVdKSVR3VFRQSW5pQlZtTCtFWmZ4ZWpmQjBUV0dSamVibjRNWkJ2RGpFWVdPQ05PTXdiSmJXeGl3dm5QdzFqdERvYlRHcFJJZk1xTHgrbmdyWEJ3bGV4TEUwZHdUeEZGSFpCbEZObmd5Q1VmV040aWZqR1VQRHdtVDhZSW9qRUdzVFlvR0lqS1JCT09tdDQ0Y3g5NFNzZUdMSytYUGkvNk5td2lqOWlUakNOczBrS0R4YjlDUU5vU2hRUGVFVE9oWGhXSm15YW9rc3QyUTIwTVRJc0ZZOExDSUlzZ2VFTmZDQjFSUG9XR0pVUWEwTk1YZ1RzcjROTEwwTDJhTmxRT010UHlhNlhscWpXdmhlYnd5OEk1alF6K2JDbE0xVVhESVVwR21LQ3dvbkNRaEswemdwZW1IVHVoN0JNU3lSTVdJMExDZndvVzNpU002Y3REWndtamV4WjVoSEJlWG5ReWhuTThKSitHbGlQOFBNUEQwSjdURzBhWTlESkQ2SVpYTllvOXNKMGorUW5RN0Y0d2s4RWpsWWNBczhQd2ZRaExoRGswZCtDdFB3UWk5alg3OGRrTHlTVVJGaWVaL1JNUjNFbDU1OEp4Uk9iRmhmTGYrSkI2bkJuN2NHdVBPZ1pOa3pKb29WSStCa1B5YUpFeVVTaHBONU9pVGVGWGNUWldZcktJelpPZVpXaGxQUXhMTTNRL3MwckVpU2JMTzVoWVpQd1o5SHI0VGxNUlB4MzhHSWFHNU5KaVU2eEh3UlVoYVJlaU8rbERTTzRqeVpKSWh3TjRrZUZJeWFsZEZpRFZDMWhrMlNNV1dONFlzS3lDamhYZ2hsSVc4cmVGV2ZHRmV5TU00TFl4NFNiTm5NOStNWTRUaVNzY3hzZERWckNMaFRDSVJyRUQrMDNnbW96TjRWOEhvVG9rcnF5YlVsbVJJNmhBVEFuT0U1ZWhFNGFFeEN3eHVjdk1FVFZIQmljRXJEM2o2RWQrTlNUQ09Za1loNlBRa1JCcEU1ZnhqSERSYkk1bHJERVBZa2lONkZFNncvUWsvc0xlaEtNTnN1Y0wrQmFKVUNjMmhJOXYwVWRGSis4VFk5RWlSQ0hhY0tXL1FoL0ZqV0dOREhvMHpzL01mUkpjbXNMNkZvMmNKclpKUE1aTk1VemhubUx6aldJK0R2NEpZNEkzZUVKV2M3NTRIaWNHeHY4QVJMMXpQdXhGNUlLT05zWDErRXNsVEE1blJGaktDSGc5VFpwZjRLZUxON050OEVFajZ3NE1VdC9GRTRlSFpBMWVKa2o0UFVwQzBKVVA0WG1NcmdqeGptVWhML0ZzZ2ZvNGZwekRjWTFsK2hqb2VyRXRpVmQvYzdGdVNDZFVSUWtOaTJLbmhOZUNmQzJMNk45aURuME1OenBpZGRGQWpXT2tKdVlHdmVIOEpFeGs1ZGxwNGJFOGV5RG1heWlOK3hRUDBmWm9XSGlTSlpvYndlT2ZKYStQUGtoaitqeUhTU2JuYWxtMENQS0dFZlE2Ry9adEhvNFFTTFo4RzFZMDRaRGpZclJJaWZCN0NoSW1SSnlkR3BFSGxKQjNEa2JOekZrRW9lNUp3UXowME1UaENibkMwYkZsQm9uRWtubzRRZEc2UDBzbjRSUitrMy9qZVc2RlNLSGo2aUp6clZvZE5ZWDBiZnNLemFIWitDZUQvd0JpR2ZHQkduTURhLzZUQzhNYVQySG9sd0pIakpoRGc1WkloTms1ZmdYR0ZRazB6MGFHTm5NUUk5bGlaOUVZdlhNUkE4czNqNkZoWmV4L0RlRjVPRVJvUytVRlluemhyREdJZG9lWWhLMWg0NUkxNmk0bXlhbzJyd2hiT2VUME54c1dtemhMS2ZncDl3TnlPVWxleXNEVFpvYmtpS0pjUk5mN0pucWlTVU1mMk9nOUc4eU1qdUo2VE9HbEk2WGttcCtFay9EWTRpOE54cENIS0pKeTd3anBHSStUR3hXOGNIOFlrYUtZc3Rka2kyV0dFOFJKa3FOaVNMMk8xUTNlSFJGZXphU1JwSXphRkVjS1FsN0lVcElUWkM4UWlDVllKem9ocy84QTFIZzhBbFBwQWJHb2l2YkVsRGVhL3NhU1NSaTBVRTZKTjVUdkgxalR4SlA2VXliSmtsb1dmZmdqdXVqOGlmQkpPRTFpY3lTSmlHMWhWalJLSldKb1dHelVaUnNRcHR0Q0h5RXJkc1I0S0V2WEJMNmV3VTJ4cjVKSkVrbExVVFIwRDhoa2p3S0VpR3RXTkdKMnVIbFpBMmpiVHM3MFJlb2dTK1J6SGlhUGNld2cweUhXTHlEOHcxUWdYbElpSGs5aDdEM0ZHeUE5d3ZJTHpIdlBjVmJMOW51UGNlNDkyQkowcUM4aDdzYUhrOWd2SWV3OXg3ajNIdXhHN292TWU0OWcvSUpaMlhiSDVqM0h1UFllNDloN3ozRDh3anlLallqM1dSSm1NbVFzRjdqMkhzUGNQekh1RzE3THB5QTl3Z0xLV1p3M3ZQWU9NTHppbncxK1dEenRtQitROWg3QmZBYmFzZTg5bUY3RDNmRmJaZWZHOXg3RDNZemcvd0E0SklMYlliQmY0TnNOdG41TUQyWndjZzloQzJQbEx6Ly8yZ0FNQXdFQUFnQURBQUFBRU5oTnlrT0w5L0h3NDE4MEQ4NCttdEZiaW01MzQ3dHZxYjJZWDJXclc0ZjdtbTg2WWJiWkhMb3VHREdQdC96VGJYK3g5TjRqbDRvVHNvbnRoQTdyRXBnVThYR1lBVkk4MkVvc1VFc25JK0lhZWJWZGFNV2FXZVNjNThhZEdiZkxoMlEvVHJvdzRRTUVqRTh1ckFVRUF5Zmk4djAwZHFsVVBBVzAycENGdjdUYVN3Mnp3Nkh4dGROckFBY1dZYUdUdWptQjc2WVJCUmI4QkVBMU1EVFlRdFlxaGhzc2VxS0s2U3pENGtBMG5CN25LSHp4Tjg2M3ZqUHM5Mmp2TmJucHowaitrdDlUelhieVp0T3RNN3ZvenFWYVgyOGxFa0ZNeFV5ZWI5K2dpdjBNbm1EQUlEa1pNVGFtTkU0a0VHQmZIak1sMDh4NEwyNzBpTE40UjcycjZWZms1QlNudmRhNEYzSC9BUE1CZkNVZTFZbjRmODlJajNxSUpJMFQ5cExHMkhlUFBCeU1uclhnOEZzczVDQi9oQTloZTJwSlYrWmdJV1A5SCtWT2VCY3pOOXFTR3VmVGhoYWhCU0hzcnB5eVI1RHdCY0RxNXpaOUpMSTVnZ3hZS0RraFc0elgza0huRjRYR3ZvYkxQeHdoQ0YzQlNrR1ZLeHR5V1BiNDVBNVdLR1YxTGtpMWhiYVVQUk9KMGxzSXRPa0VWd2dRK1F3bHduWC9BT3V4aUxFeTZyaFFTQ0pHY3BlaWVaRmc3UUZBcUt4N0xGSnBzdmlPU3BSaDFkamN5RjQrdU9Bbis5SmRGM2JyMzM3Wm16VHgxUkg5ZXpEVnB0aDlXMjZCRFFPUmxIaUJ3aXd5Z3BPZUhOZFR1Z3lYamJTM1J2ckIvUThGWWszei9MakQ5UkxTRm1vYkVSVVZHK1FXNnc3TGRxK2w2MXFiRjJWZk9iYk5SWlZoUHJqSG43eG1LaXloOXZZOEVoUCtFQ1NyMEh0eDZkaUdQWCtCQVhNdkx6TjVzb0NMU2ErUzl4cWJsaEwzSm9NVjcvbUNIUSs1SkIxNnUwUkpRUlJNQTRGM2RrVW1pSUthYTIvOUZMOUlVejllTW1lK3VEeUVVeGlwQXh0eFJabHZsb3R0RnAxSTdIN3Z2VEN6RGo1OTVwMW5XL0hHSy9QUXZFdWlWQ2lHdHhsbnl1UmNUclJSRHQvYTdXMmpxZkgvQUJVWlFTend1NDNUdnRDY3cyNHNqTmNhK2JvMXdVNncvd0NzOGUrZGR2d0s5c2tOdTl1Z1pZSG9Qc0kvL3dDMFRTNmh3Y2doMFRPM0hQWFByUFBmaFRMdlAwK0ZnUjU3L1ZjdjI1MERKNEsrT3NrRUQzckUxMU5OTGluanFESytPU3lxdHZQUGlFRlhRb1p2UDZOY3NmVTd1K2tNSWNueEp0eUpkRDc0c2s2eUhmQ0hEdkgzOVYzVC9FTlJQb1JSOUN1VE9aay9rNG94K3RGcS9lejdEQW9nanJzSGJaRlRqNVlSRkhieW9FazhBcEx5ZThHbmd6WVJVYnh5cmdFbzdwbm84bUc4cG5LVnh5b2VXT2FxdXR4WlZ2S3lhdG85aDlSQTloaGYraStDaUNEZStEZmpqamVmZmVpZmllakQvakRqZkQvL0FINHczdy9uWUhnUC84UUFIeEVBQXdBREFRRUJBUUVCQUFBQUFBQUFBQUVSRUNBd01VQlFJVUZSLzlvQUNBRURBUUUvRUN4OTN6ZUowUWp4ai9nZkdFeWxyQ0VJUWhDRUlRaENFd2hDRUlRaEJJL2xQSGxiVFo4N2xhVXBTbEtVcGNYS3liK0lmeDNXNjNTbEx1aHluaEQ1VEsydnpvOFBOajdVZk40dlJDUEdQOGpIc3Q0VFNFNXduRkNQR0g4dzBUU0M2M0x4ZmdRai9lUEFtTmx6ZEg4VDF1RUxaY1ZTNnY3bGhhekhwY1hEZ3VyMW5SQ3ovd0FqSHhlaSt0QzBXUGpTNzM2Rm90bDBldDBYU2w3clFmNUN3dDE0ZXZwTnI4Nnd0RjRtR1BDSHd2eFBxVFI1cFJsKzljZC9pcmhzYjVMNkZoQzMyUHYvQURsT2FFSTk3WG1kWmw3VG9oQ3o5NVkveFVJV1hzZVhpRCttOFVJUjZ4N0hoai9HUWoxaURLaWpZMlVwU2xLaTRxTG1vcUtVL21ibWxLVXBTbHhTbEtVb21RV2VGK1k4Zi8vRUFCOFJBQU1CQUFJREFRRUJBQUFBQUFBQUFBQUJFUkFnTVRCQVVDRkJVZi9hQUFnQkFnRUJQeEFvWEorb2k1L1M4bUxIajMvb1hGY3FVdTBwU2xLVXBTbEtVcFM4UXBSTXBTaloreW45aTQzMVZ5aENFNXM2WW5ZdkJjbm9yaE5heVpPREVJZG1MaXZCT0UyWk9jMkVJVFZreG44YlF1VDlSYi9lYkZqeDhOQzVQTzhmS1krVUlRaE9MMml4NHo5NTFlTFhpWS9CQ1kvSTE0THJ4MVhDa0piT0NIa0pxeGtFc1hsWjFpeGpPaCt1RlpDVHlMakNjWjRweGZCUWhjb1R6VDBXTWV1ckVMYnIxWlBkWXpyaS9na0x3UWs5NTQ5OVJJZ3ZJL2JZOWYySmNWOE40enJ4dlY4Smp4blRhNElYR2ZBWk0ybVhVTFo0MzZqSGpHL1huVVhCQ3gvQVl4alA3enFMZ2lGK0N4akdkYzY4RUlmd21NWTl1dkJDRVg0TEdNWjB6cHFGa1F2Z01ZeGpFL0huWGd0V05pNUwyR01ZK2RMaE5wZkRmVFl4ajBvaWloTUlRakl5TWpJeU1qSXlNaklSa1pHUmtaQ01qSVJrWkNFSVFoQ01qSVJrWlJRMkc1RDZCLy9FQUNjUUFRQURBUUFDQWdJQ0FnTUJBUUFBQUFFQUVTRXhRVkZoY1lHUkVLR3h3ZEhoOFBFZy85b0FDQUVCQUFFL0VPb2grQkJndzVLMjRYd1VGdVRtYStJSnd5N1E3eHJ4RnF4NWdIdE9HYTlpR1VYbmlhUFJ2ektUdlBVclBaeHJJTzhHNk5QV0tPRkYxYkdnQ3M0eVZWVUM5Qjc4d1dqRHEzeEMzUUN1WXNRd292djNGWW9CZUpWU3B0UURzS1cxNEhiZ0ZyQkkrZnhDTHNiMkZOblJ1NFNlYSt2ajFLV0ZnYXhGMHBPUUFhUlMzTkVOSGtwcEJvVHgwdC9VWEtCdDJtS21yTFVkM1VEUW5Uc0tLcWpmYm1uYmZUc3BTZ3EvMUNVMjM1SllLcTN4RzRBTnJyRW85Zk1MWmdXRERnTjgvTVFDa211RjVueEZSanQrWXUzZXlxUm42aFFXNy8xRkZQcWJVb2dUcEFNejJJQzQ4Z3ZJTm0welR5TTQ4ZytXSTFqenlUUkFQdVdjYWRsVzBMVHpDKzJ2dnpGRE5jL2MwYlVvUk9kanV3M3hVc0pRM3J6S0x1c0lxWFZWNGx0SjBxV0c4bWhubnNzYU1YWUw4VENtZnVWS2JWZW9pazIrd1JQeHlPaWdwaXFPWEZYdUsyNE1SeUg0UVlWSzNHZVlnMVBtZ25WVGhTbzdBRnZ0QjF3dkN1dzZMdTNrT2hpY2xyRkYrSmVsZGRZa1d3Qzl6M09BSFo2dVlhVUhxQUZQeGNzcmgrWUFLM0JkYmI4bFgrNEVMMCs0b2lyVjBIL3Z1ZG9zOXdiTmFkUEVwRnkrK0xmRXRkc00zMUE1VVZ0OEo0QlVRUVJwSFZBR3ErMzM5d0tlMnVTOHFWZlh0VGh4bzZmMUhSRFJsTnFwOXh1cGE4cFJTOFpVRkczcDlUcUVEOVhBanFVOFZHZFQrVUJmaExEV0I2elJoTmxMRmx1RkJmVCtvM2VSR3JhMlZZbEMvd0JSQSs1VldMN3V5aHhmeE1wS2dHQ1RrSDJmMUxkcjBvbURSY0JIVTl3QVM2NXdKaWpLbk82UzlsVFVINFFCZUJMR3NPemlvYStZS29lZkJGVUxOOHNOVXVCV1JBUWpUYWxtOWZsRzZPTlFVRGk0ZVZvVkg1VmhYSlZpdkhmbWRJaW54S2ZLRkRRYTlUazZiaUJnL2lWYVZ0eDgxeVdCQndoWEY0ZDhRVUZ0K2Q1RjRlMzZnRll0dklWbEJtV0FZU3dGNXUxRkZGclRaYjBtUVlPZVlackI2ZnVWT2htOFgvRjdBL01PdXpBZko1bWxBYTdPTmVXa3dUaDFoNXhWOHl3SkFMNVgxTUR3L3BBcTN4Nmx0VjZsQ3N5VW9VR3BpbWg3RmhLdytvZ0FGYmtQa3Y4QXpBRUxxdlB1ZU1OamV5Y1BjQTBOMXp4UEllZHprdTBSUjIvRUxEajRxSlhpMzVsbWduZldPU2hWVlEyQktlVG56TFFlc2JXQURoQlRRejBCYm5tTmwzZm1jbXZxSGlzOTNBaSs0S21yZ3c5dmJnbTBPOElBb29hOFJLU0RLbFVuNllOaDZRRGpYcEJYZ1B4S1dIWWxYRklha0ZXRzNQa3YzTW9ieDdGZFZqNlQzUS9LV0JYd3FVbG1FTGR1bDhzeFBsL2NFMjl1QTBUSG1HY0Y4UHVYZ2NmaUh3Z0lybitwaFJLRjY5NUxGbFl6Tkt3TzNLSGd5NHRQRXVIQ2hIVy9YWlVhTVBHeDZjRW9zcTQwTHpDTFA2VFFMZ0FMdmZjMGJMNlZMSFdvZzBWZDlqYjZNYk9ubitvTnBVMVRTcFFLYXU5Z3A0cDlta01DRjgzL0FBdE5hOEgvQURFaEdydDZwa3NISUpCKzBvOElkQ0tWVXNQRXJrWU5RVlJVeWRnODVPTFVDVUFkK1ljblI1NWx4V20vY2RQcERTMTh4clEzVDF5ZUN2QkI1YmR6d0FjalIxUFI5UVZMTzcySXQwWjd1ZEZZNUg0Y3k1YU81ZllacFk4d29Hc2NLaVNuZmlLWmdML1U3UmZiR3B5L2ozQlhTVW0vRUZYb3grSmRxYk1pcEFyZk1SNHZZT3FkMldmS0tXVi9jRkhrZjRsQkR4MlVWK2ZETUh0Z2tCZHZ4QVZOMVh4TitMK3BZVmxQQ290SDM3aWozSU40RDh5eTZwL0VVNUxYNDlxUnF1M25xNXlhd2g5YVFhVzJsWmNGRitEOVI3cDU1Y2ZWWnhIWTljZWlwWU90WStXV20wNTh5dllpNFhVUVg1WHpMV0EvY1dOS2pGU0NEMlQ1SkgzZHlLckxWN25kZUJlK1prVzBFQ240ZUluRFMvaU5qSG5pQ05xdnFlMTMvVU5ZYTVoRGRwV3lpdWo4eXlBTmtTOFBmOVM3L3dBUzhxQVpFUWpWYkJRMkNhK29TL3B2NHlRQzFmQ1d1cW5JQkhmSjdpTFRudU1JTmwvUGlaVUhDR1cxNDZjbDF5bE9SUUlqV2VvSmVmWVJJQTA5cDRSTEM4NHZtRnJ0N3l1VGdCV0ZzZHF5NVJDMlBpcHZ5K0xJZUZiN20xbmg3RnF5UWJ2WHd0OFJDUFIyV2xMRDFrNnBiZlVEeG8rZkVBVytvcUxXUHpBRU41WUV5NDc2N0FqVWoyNHdwUzgrSmVqaDlST0tvVis0NnZVUGNzeGgyNEk4YUR6QW9FSy91Qk0wZUpqZmp6bkk1S2FoU3V2cWlJUXJ0MWNXeENuMS93QnhWalE1eXBkQTFMQWc0Q1p3Z1dWYS9GYktNRjN0eWdlZll3YWQzNzh5am1iRzF1LzVua2dYNXJzc0RiS1h3d3VDYXY4QXFVcFRrb0grNEVYWGVRY28xRThxNzVBTFFxODVOVy9tcFFGTlZIWWJHK0oxMXVCYUdQSlZBc1g1STlGLzRuRStDVVZzZjl4RjVkUzF4YjBTVVcrZlpCVUxjL0RLblZlTGxQYk9FcnBPeXhSM25KK0VyM0NKQUpuN2plbEdhUzNkL011MHArNGhXTEdGOW1Db0RqaUwvUDhBVUpUNEtXay84MUFUZXh0a0x0TDVUUUQvQUxnSU1MVjhncHBxbHVvV2ZGbkQ1aHJYdllJSmZKNFJYOXlsRjRUUGlMUVUrMll4TGFCZmp6TGxmVVR5UHFQYUR2dnhBTEl1V0JlWk9BamZ4TEtOVi9pQ0NyMWpURTdQSEZKNThTNFp6ckUzUUI5OWpnM2d4RkxRcm5xSXhkdFpFYkRRYkNrRzk4TEFYUUNtK29EVTE1b2liaWZsQ3EzWDB3YmJ1NytlU3dOQTl5bEtyOWtIVHZ5UTh2OEFLTE44bjNMbHovcUlhZFBMSzBINGE1SFZpMGM3QkFyaStPWEJwOE8xQTRVTCtJUFp2MFM3cGltdVQydHVQNG5ZUnZDcFMrdGxQaUFRY1Y2bnNmWUdRUWF3ZGcwSjlLdVVVUnUvRXR0UElyZitwN05MZnFaV3Qxd2xYUVI5dmp5NXBodGVvZHBQM0N1SENWVDVkSVViUnM5YktIYnNyaEVzS2FENWlIS3U0Q3FidnhVdFhsWHVJVUg0Z3BubXZkeWhLUm5rSWFEbnFJdHA1R3kzaFA3bFc4TjZ5c0RaN3lBU2w3OFJvYWQ4MVBGMy93QlFxMm5zVE01NWlWYkJ5UFJjSXRQSCs0WExLSHIrSlNCZmtwQThCOTErQ05UYlBjeW9zdDJ1eE1EcDFKYUszYW5EWkNtdzJPUU5YSzl5anB2cnhCUUF3ZVltNmZVVHZ6QXRhSHhFdWp0cTFIUVVHajEySWFMejFBbThQbUtqZkNQWWREekVVME45a1RVNTh5cjEvU0lSU3RscFlvVVdzSXJ0QkFBRFZlcDZWanNOK1FjcjRuUzZRWXNnT2xqdHNIYTZQRmNJQThENmg0Y2NtMmhqMTJJQkp3RlhlRmVJUEF0UlF1aFY4U09tdjY4eEJiN3A4UVp3S01adDl0aTEzSGxYUEMxMTFZaFE0UHFXRDQ5cktUdHoxRnZyVUtMZmZReEg3OVE4RTZkcUQ1WHl4RUx5dkYrWlpOcUNuNGxLTFcvcU5oTHFXQnNjN0E0clBtTjMzTDhRVXFncklDdmlVcmI5M0s2Ulo4eExPdDJjTG9ZMDVjRExHdmM4dXZVTEs1OTNMdTB2a0tnYXA3RlhRcjhURkZ5VmluTHFObms5eWdCNWZ0Z0NlQzlHTTNLOHp4VWExTVNOQ3ExWElpais0THFwbE1BbmtMNzVNQWZ0Z2V1VnJEaWNseWxXOFhWNlFsVkhoTDNQdWlZK3RSL3FWUlkyYlRDTFlwcDdVcXNIejVsWFJ1YUpablFnY3BSZ0t1ZlVBTVVIdWRNK2RnSXhwdjRsa2JpK3NpSUFOZUk2NzdveVdVYTAvcVhnMXB6c0JhZ2ZjUXNCNjh3eGJEMUtBRGIvQUVRZFVNL3RBQ2diOUUzdy9SR2ptY3F1eFhUelpDbU9QZVRVVXRaVjVONFJkRGVXWEc0bS9ETnJOdGErNHRDUnhnbzd2eEw5NjMyWENOK3B1S3BaWUlIMlRiaTJvdE4xaDJJN3JiOHhMQU9kOTNGMGc0YXh6VVM4d2dKcnZ6NWd2QSs4NUV4bEE5MUhYb3ZvdWFkYkNGVkcxYStxSXEwQzlJbmxpN3QzNGphRlh5NTBPdkkvWXZxRU8zdlc0R25pUFVGcVBqVEk0eGxMTHo2OHp6QUp5SmYxRURPMXMrU2oyVFZnZW9IRzYrSWY5S21yMVR4VVM3ajNDK2VodVhLb3M5UFVDdEtIekZEUHg2aThVNllWTFEyMFJzUGZPK0lnVldSdzBvMDBRTFJlL1VWRGJ3cE94YXQvVUFIa3J5V1V1d3JRSTJXK2YxT2xsZk53Mi9COHl0NFlXQnBkSTlmSnl6L1V0ajh4WHpHRENoRjdTUUhYZVZBRkxSdmVzdGFVcXdyc0FzYlhZb2x0dGRJRVhYNHVXcW8rbDZ3QXR5bVhuY05MbWtwMWpSWjErNVlKaStYRnBUNWcwOHZOOFJvS05IWDNQT25wRUxvRHllNTVqZy91SzdGczZGTHczc2JYVVA4QWFWQVU3aVFBUkd2Y2VOZGZtYlhLcHlOaFFMNmZNZXdLNllhaDU0cUlDdWpIWlFGVmtBZ0FudU5XbkVYVEJ3RGJjUUtoZCtLRHNRUVcwODl2eEIydXE3RmpjREs5eTlCWUc4eUFRQVdYY3FMVmpDM1FBUFVyTXIxbUhvKzJlYkRzQUJSS3V2a2lXR0ZzY1lnTUhoUUV0UnMxMkFvdytwUnBNOHJnVkZGdDB3S0dpVlpodnRpQmRmREtWeXlzZ0EyT2VvRk0rQzRVRmVFU3NGRVJaMWFqZW5YODhsUlFYTUx5SU5YNjdCSlo1dG5tVzlXaEVMb2FldXhlMjJzaURwdzdCaGRqNUp0VUxLOXd0Z2ZMWWxBQVZSVWFXQ3czUEVGV0c1MkVmNUxsclNMNEhNL00wQW41aVZGY3kyQ0E2SDl6QkVDRDd2OEE2akFyK1Y3L0FBRFViOVFXb29XOXcvOEFzVERtZkVOUjBZRVNqdmlHMVZyM1o2VnpiYWdKWWdMcnlob2piRjZPZGcwdXpJQnhvK0VDR3JXOWRDZEdGbXl6ZG5RN0xHZzBjdWZSbktsTnYwTElwQ1B4RmVhV1llR0xVQ01OaTVTcUFlMktvQzdQTTB3SUJWNjE0Y2c0TkFTcVV2UDdpRWEremV4dWtKWFNWQkNyOXg2VjhsTlgwZk1RNFh4NGxPTGZ1QXNZZk1FUjYxTE1XMU9qb2ZFQ0tVUHFFc3I5eWcydmdJSjU4ZW85SjdnU3gycTlCSDRScXl6cnlwVGpsZk1iR3Q3d2xQaytXZjNYSmczUGlCUEpYcUpLZFBwbHV1L0pOTkducWNZZWNuQlYzTmp4ZUh4RklCWDJoWUIvVXVxRzNzQlpjdnhEeGNxWExhOGdzZmJCZTF5SG5haTAxVjk0ZGxFMmo2bGpqUFZSSTFvY2pYdHI4VFVyMUhCOE02Sys3dVVIUEg2Z0J0eDVVeWlYM3NiclZoZTFHdktWWkdxTm1rUXZmM0wzaEhLVWlIM0VxTTF5WGdXaWJYeC91VWdSUjVteCtLZk1FeFFRc2pBdXFzMnJqekJwYXIxQVZ2RnlvdEprQlRWNUJ0dFZLSHlFY3ErL0VzVGxuekxLOXpKUTEraVVac1hYRG42aFpmbzl6QzZ2di9uNGg1RHRWQTZOOWx0QkVkQkQxckErSlVXczhuZm1Wd1E4cUdYMzkxS253RFRVS0I1WEQ0LzVqQVFkeVhMUkxiZTNHQUQwM3o3Z3lhdkNBSGtjL1V3Q2grNEFwZmRURVdGZHFOQm9CZ0xHbC9FS2xiWEJoamNmTXRnenRSV3dOdC9xSjA4ZTRORytmaU1Cb2cyVzhmQ1FvNzVmSk1BTHZ4TmlxVjRZQ2xxeEI0YkFnV3QxNmpac2ZTQzI3M2wxTEExUWZVc3hhdm16UUFDMTRsa0N0OHBhbFZkL3FKU1lIcUJkSytvQkNwbktpVW9LWDJjajBMdnNnSzFwdHlzT2FLUG1JbTFUbVFlVDd1WFk5T3c4c2lYbHVlNWpBTEtsTktQaUxkMVkzQzBUVTh5MTI5bnJkeENpNVRSckx2dlpxOFZCNEZoQjd1dTlsV0RWVkEwOHY5U3BzQjlUVDNMckh4Nmx0OHVHc1hMOVJwRDE4UkdLOHQrSXd6WXJIdy9nbUI4RzRBbzNKOU41TENnTnZ2aUZxbFhNd1hXQWpUT1QyZlg2bGpMblhjOFI1M3g2Z2wxbzc5VEJEV0RhcHI5dzBDbVVFOFJEbWk3dDdMbHE5VUhKaXA4RGxSVlFkcXJaMFdnd0ttMEpYaEkxME4rRlpGRmRHTndxVm95bUtXbHM5YkFGcUR4QUJqcGwrSmdBSGdSQmc4UUE4bmtGR1dMQWVIV0JacWc5UVdCdXU5bDNqamVGUUdnenk1RGpoR3lYaVkxTFFXQjhlcHFYZnZZT2h2ZkRIWGcrNTdnbnNnMkdBNFN1RnV2TEY0cmVzc0FSWGc5UnNBN3N4KzJPeHR0czJmNml0WWZjTEN6VHRWQlg0ZUNmQlZac1lVdmVWRVUrQ1oxWGZFQlFHajFGckdPaGpVNWZOZkVGZ011QktFcjFFRHBxQ1RIUWcwR1ZjQUR6dllMS0RrQncwMXoyUnA3VkZVSlQ2bUdWMDdOT0RuSlFzL2dqaFZVOUppdm52eE9IMy9VclExYXltMHR2MUtsVzB1UjViWHhCeGVMalJ0WGt3WFI5UkdpRDVTM093MW1NRHpGNE15OER4YzJDN0dFSWVWMi9NcVdXajVsQVAySU9rdHJzUHNSWTFTZlVGYUsrZmlNS2VlWTRMVjh2RVdJWTl4b0tJc0lxTjc4UldBS2VtVVhNUDZscFZDbWZLQTBrRlVSUUNxM0QzVThDWHZYZ2lJbmowWEhRbzlmY1ZLVTlucVgyRksyVTF1TjlsT3l3OGovVVNncEVxbzkyNENJV3RFcWcwUGt1VUJ3UFhJZ2hvK1kzRHlRV0hvOWtwUXQ5a1FZdFBtYzcwakFxazhlNEdWdVpVRDNVMi9VUlh2ZkVTRnUrSWhmbjVpbGdVK29VYjhLbUNGNTR5Qm9VSDFHbDVaTExLL0VzQldIek9GVzJKWWpsOFpZV0gyeERhd2ZFZUdBTFR2cVZXQXBqUlNpSmtEd3dPU25rS0htNVFTdWNnOUZmdWFYUm00ais1c3RkamE4UEFrd2c2UU5EMzU5UnpIdGVJOUh5ZUpWcFRudUJwQUhtNHV0cnoxT1ZuUE04cng1WkM2UHhjVHdPZTVTaXIyQUFSbHowZVhibWg5MUtwV3NnV3lwUy9tS08vdVVyOCtaVkd5a0RxRXVpcXJQNDhVUHhjdHB2SjQ1a0VQS2dkaTJyNGJFMHl2S2gwRFhsOFI3V2lYRWl5aDhTenJCcGNBQWQ3VXRnVStleENpL0dxbGpaS2NDc2dlbXUxQm9DK1l3V0JpcUdFcUZsNlNvc3F0eU1TNWJGN0JOUlE1RkxsYk0vK3dLc2RHemtSTUZWNVpZQUFRb0ltd2FQeHlkeDFtdXdvQUJFTUJaMXVVbDJ5dThpWEFzTWJpV1U5VlVVTlBFeGREMjRaZVBoaWZYUDB5Z0FyU1dWcDc3bDhLRDhlWS9RK0tnYXZrdldPZTRncGo3bDFGbnFKZXRIcXBWTmM4TVcxSzlFU3FSKzhnZDhrMDBXbnNzTFUrdk1QbDdsd1czc3NLOGo3UG9xTjFBenNMTnZqK3BUcmZWeDMwKy9VQXF5WEFBUFdWVUhYd2dhUEdSb3Foc3BiWkNBQnVCbGVXTmlIekRLWmZ1NVNoTzlpVjIxOVR1NzMzNGxnMnBUM3lWbEMvaVcvd0JqczhyY05tZGZHNnhmbEkxTVNJV3RYMldML3FWankvekRMQmZ6TzMzZHVvbHUzRzJyT1M4ODNFaXhZVEFmeVNub0ZIdTVzSXBaUHVyZ2lVbmpoeVVpd3Vyci9Nc2JvcnNSdXFTNGVKaXBRL0NBZGhSOHhGQ2kwTitwMFVYejZRVXpMZVBtTUt4OGNnYThiL3VYRUd2bU9Zd1NxakVkWWJ2bU4wVWZwMlhGcXdjWEdJcEIzcENnUW9lYmpvS3Q4Y2xONjN3cDJORVZVS3E3djVqWVduYkw4UVRvMWVtTU5JTjliMktQWnZ6QWRYT01aeWgra3NGQ0s3NmxLRm9nUG85M0FVTkZKNG5nUWNCNDh5aDkvRUd6dlhJUW8rZk1iV3A0NzZob2RPa2NyVmZic1JzZDh1eXpBMTZQRWFncW9ORkxyNmlxbmwyV3dNcVhLZ1AxRWFPbll0R2tkcFZrUURINWk4OWY1bHBzMmwyK096ZStaZWovQUZLMDM2cUd4cytiamJYRDVpdE1hbkxDMGJibVZ5QXJYTDFnaVBpTFRVdDh3VnRmTy9NS0RYUGJ0ekRyZGtWSFdxNWMxU2ZuSUxYdTRERkxxdVJ0TTYwMU9RTC9BREd4enJrc05QSCs1WTZGTlhIRFhicllJMm5ld0xLZGlWL0pyVVdIVEpZaHY5eHQ1bjNFZHV2eDRnY0ZHUEZGZWRqRGthdnRnQnBhOWMvZ1VkZmdNRFNteTYwVVJrcWpSbjZoS3piZG5qT0VvRjBqeW80S3FqYWNxSlBYeEFMQ05mVXFKQUk5MkdpZy9xRUJWMTI1UVZSNnlBcVdmQ0VybzlmVXNIQ2VQTEc2a28xNDdjSDZkUG1WVVNyc1UyVUZvb21ZN2FSZXNscFFHdDJQMUZMNUZQckx3SWtHMk9xMCtYYWlxcjVLdm54RUF2UTNoRmxUU0tZUGliQ1J1VitwZ0xhbGwrSUttd3l2ek9zYmZxS3gzUFhKY3J0UUtjc2lsRFo5UVVsbElpbEZ2K3A0c2J4UWdUV2UxalVpMGxDTWZaRVVMTDljbHphTmNxTDhKTFdlSGlhclBPUUJzcGZxRnh2MGlSUkZlSDFPQUY4bCtKVERZZHlOcHFuaUt4dTZneGFzN01RdFhpYktLeGFXWTgrSWpBaU1zYmIvQUlsUFI5UWdGVWVtRHFpTWFpMTJybXFnQXRYN2xBSXN3R0twd0hFaFRQMmpRQy9VdFQvMVFBQkFmTEswRCsvaU1kOFByc0tuaStXelhlZTE0aVVxN0RkZzFZdHZQbVV0dmRoVnZucjRoeHQ4RTl3U3ErY2xEZG5zcFdsVDdsQzYwT3dzWGVNd2J1L3VBTjkvMUZUcTRlSmJZUGlHTVBuTThBbE1kMnhwNW5aMXFkeEJzUENNQnVQTDRnS2tyeGN1TGdhUkhUbXBVNnNzN0tRQStiNURXNG5uUTB4T09UQ2VIK0dOVzNjMGhrMjM1dnRTeDhFYlNCRWFMNmlEU3crUFVKb0JQSG1PVzhBcDlRU3JNb3IxR3RhSUwvNURoVWJTSHBLaGswcThnRFVtMzNNMm1MaXRRV1FMZmRITDBEdWYvSWxuQnhIaE1sS3ZuM0hwYUJ4T3dPeHNmcUJMMjZPL0VERzBRVXgrNWVMZFlOcFJSQXEwODlSOEtoSUMyTUs0UzY3S0MzeDQ3TGpBSHIzRURhcVVHR3hEMEZhY2xhQVAxRDI3OU10b0w3bGpmSjBHVFZBeFBFVGg5cmN3TjIrTUlXU3QyMi9QcUtYcmx4Z1ZoQkUxM3RrVU50Wkw1YUV3TDJtRENzLzNIQVp1UzN6Yk9hRWlPcmdoYnM2VEFoU2ZFVlFaNHlObEorUGNMRVk4MzZocDczd3k1SFQvQUZEb0xpaUdzNWNBVU1QbVZYUmErWVVIYjlSQVpYUEJEMHVudTdLaWx5bEplTCtpVmpoWHFVWk9lQ0x5OG56UnBaWXZ4REpSbDMvTWVnYzhmeHM0dmdJcTk3citiZ0ZYVmJBaXgxZkgxRER3L1hZU2lDZlVhcUFjWkZXQjQvY04xeEJZTlV3MHA0Nzl3Q1dLMlh5YlZqd3dFb3Z5WEJvVUF0V2ZNUjBzK2E4eE9LK0tpcmJWZFl5NU5FbzJYTHJhMUd5N2RsUzhOYzFsbmc4d0k0ZDJrQzJtZUhZbFl2N1I3cjZQaVpyUXl1aXZKeUI0YzI1VEZsbVN5NVNmM0cxTFZ6dktMNG1oYlQ1SUJmTC9BQkRhdGFQVWNDUE96d3RGK0liVlh5OXdiV1dvd0luNmRocFdmbUZIRUxqcFA4eTdGdTk4U3kzVnRpTkEwcTVZUGxDdDNWSE1saUhON0VncjhwWnZzbktUWUdSRGg1L2NWdU5nV3ZmaVVXVGJ4OXhxeC9ETFJXakxsd0FDdStTS1BEdmlVcm9xUnhlVUd6U3FZbXRnVHZuQ1dDM2s4QW14dTYyVk9jNUd4cGNHcTZFMERYWTVaTlAxTEZGdE9TbUZ6NGcyK2tuUjVYK29sdGFhWUEyd3h2N09FYkxlU3pDL2NkZmtpQWZjWkJiVmtJNnRXK21wZXEwYThuWitZcXY2aGNJdFVEcjl4TFFOeHdDSG0yQnhhZVR6RGFlSGFncGhtWGZpSTN6NWxIWlZjZ282WGZxWXRsZjM5enpqZEtUL0FITFVpcDZTT3dBMDFZajVQNFRSeXEyejNCQjNMNHhPaTdPejVMeUhncUYxaENQbCtvbGIxOHpkYUhjamtBNFEwWWhDTkcvUHpCQWNCWVF0citMZ3FlMk5Rc0t0UGNFMk5XOWlXeitwbm5UNmhiMy9BQkZWYjEvVEU5dWU1UXhpWDV0ZnJrSHB4OXdZY0h5UWdmNk9SMGVGaEhPdk1SS0xWUzRCNHJZVXFwcUZsQ3ZjVjZGSlFpR3JpVFJkRXZEWlkyaDdqV1FZOHhOY0xLMWltaXZtRy83bmdmRVZYL1VDb1dCY3FxWGU4alVjeC9NQzZGdnhDaW9YVGdmTWMrZnNqcFZxSDlSU2o1N2NDdE5ndUNCbnFiZHgxcjlNcERHNVliSExnc3BleGRSMnVWT1phanpGK1F4aUtGNkR5eW1oOHM2dUJwOG4rSlpmcHlXbEhZM1dOZVpoaDl6MWNVTGVDVXRSZHhseDZQR1FnS2g1S2x6SnU5ZkUwWjRjUEdzekRVZEIxN1BFV3N1dm1QU01sRHpyRjhQN2xuQXdnYU41TEFWdm1JNDNPRUo1RDZqSWNmbnhFR3ZEbWRaVmw1blNacFRaUnFvalF5b1MydkQyVkhGV2RoSzdRbytabkJLZGdTQ1hkNjhtVU5YTk9zclRST05ISURvM2RjNUd5Z0QrMHNTdDIwOFJ4VFhsK29CVitmRTJqbVFvTk4rYWhVNkIyL01SaW40blFmbHVCWFNGbUZIbGdZaTdYaUxRMG9lNEtLMHJLR3ZPMTRsU3VoWXJkVlVGWi9jUUtkSHpEOUVDL05rZWtWNjFLOU9mTXhDOU9RVmN4NGxndk1sRW81RGJZOTZRMHJsTXZHMmk4bS9rZXhsdU9rdUNOMzg5ZzBoL1VLci9BSWkzZkVaQjhUMnExRmk4bDBzeFA3Z2hwOGVZV3VvRktLVkVEUVNWK0hpTkEwNUZiQ2tLOHhDeDQrWjVHN0hBbCtvTlhRcVhQajZua2ZNY3ZFUkhEOHhwTnY4QTVtQ05NKzM2bmdqb2pmOEE0c21GeTEydjR1clZaTnpvS1YrWUpjK1lFUTBWS0cxUDNIcWVFWWFSYytmRXNSTFpHb3hYSitCVHZxWG1lSlNjRlBuMUZLMVg0akxxcUR6QUdWMUxhalN6dGVZMlZ5bHA3bGc4RlNyQ3BNZ0ZJNlJSUjBONUxXWGpYR0FXdzNVc283NlI4empXeGxTcEUyMTVpbEduMlIrZ0RPRml6L0VLRGNwZlQvRUdmQjdoZEQ1OFNnRGg3U3lxM2ZxRnJjb21NTndRYUlGTjhaY1JkdzFvNTZsbzZ4TE4vQ2NVT3pDMUh6TGZINWxVbEhqek9sZWt2WXVvWU9zdlpVS1RucVd0d3VPQWlNUTRoOHg5a3VwVzJXUUtyZm5JVnF2bzh5clF5L01MWFZQek9sWFRPRlFyUjRSejQ5c0JZWDhTM0R6Y3ZsQUxqbmRSQ3kvTVNnR09RU25pb29IUlBGeldSby80bnRidmhBRndEN093cDgzUmhRWC9BUEpwUmRwRjYwT3l1VzhtbnhGcDhSVmR5SkZZWXU4U00zLzFVU1EyaC9DbXErNmppR3diZHNnMktWY3Z6RTBEQXh3bzJIUitVUXJjWVVIYnFhcFpzL0hpWVczT3lnMnV4UDAyUVFLNjhxTkNQcWlvbkQxVXVObi9BQ2xSWUt5Z29WdldZSzkvbUlBOGpQSFRvemEyN2VIeExXZ1MyRU5tYjRtMjJoNGplY093ZHNWSHVadjFJMUZWY1JYNElFdm5zYXhmT3dkaTZyMUFtVmU1TUo0Zk1GTGQ5eWpRZnFCVS9TNG15dmY3bWo1WmhuNmxINEo0NnNxNy93QlJLYkJoUHNuZVo1QzZnN1NtSzVleGJUR29qVGJQaUw4TGtRQ2pmeFBKMlg5ZmNTMTRsUDJSMWtUVDlwaUFTakN4ZlJNRnNRbm1ya0Y0Si96RWFzUExpYVZBWGVOeHE5YXcyMHZKWmpvVFJuWjBXWDdsQklhdHE2OFNuekE0TGtCeGNpaFZkZkVLL3dEZXhCc2RJcXJ4Zm1IQXhXa2FTMGkzbHhIaDU1TEM5OVN5elpla1ZxVjlrTTBNN2ZmNHNiOXBEeW1ZdnpJMFRsRHNzVlRYb1BNc0doOUVMcUZ0TkZRTWpzUUJyYTllWXIwZG10ZGxFOXpsUlVDcnJmRTZxdFBFTmxTNkFTRkF1NnhTVU5kbW5COFNyVHlSVHFjQklESWd2Y2xVYTFKU2dTdk5SWGxyMTJVNERYdVZCYlBxWUlmRnkwNDJJVzNVZkViNTRUa1ZWcjlRS1d2d1E0RmpSc3ErNWQ0V0VSYjVrcWZjRjA1ZitKcHN2Nmd0NGE1R0dqZFl4U3FuYmVEUGo5UVdXNUNIVy9jWGZ4T0ZFcnhXRW9zWGhQajA0c0tHZVkvQXNLQ3A1WExnang2ZXBZb05mOFJWTzE3WVZWYStwNFJEWlJ2YkloV3o2bDBVK1piVnk0bEFkK29xTDJLK2llQmVRdnZJanl1dG5ralhoaUlVZXV6QnF4R09ZL2lvcldsTDVoUkhWYytaYmg0WUpXRlhMWGJpVjhqKzU2b2g0Z3ZYOHhqUzQ3U3dnbUZMaFZtVHlseEpZdFV0VzF4K3B3MVk2UFBtSWFORFQ1anNOclIrV0VkWW9yUEZRc2M0eVdCRi9NNmM1TFBFQVBjRmpkYitwaWEvZmlEVTZleGx2RVNDKzlZb3RIdjdoc0tHbnc5Z1F0RWVmY05WdCtZYUt1bkxsclhFS2dCcTY3Q3BySGFnNkVwdWVKZ0YyRHo3bFhkaTBGb1N6L2dsWHY4QW96UHVlSnhWbEhEektBQXQzVThKU3ZNYWhYN1BjMVdnbEcrcjR6cTJWcytSbjl3dHlteUd1bEUrOWxGck9RQUw1VXNFWGxxbUpYeE83RFkzUzFoTVFSdDNFbGU5Z1V6ZlVVYWVFT28xWWhBNUFjQ09tMmZFTkdzV0poZ1N6OFNpdGdnOFdCZ0ZENWdNZk1vZ25tNGVXM1VTV3daWTVqNmppL3BDMjlveTNiWWdYTFg3alEzVHhPVjNCZEI5enFIMUY3WmtzbGVGL3FVeFZmTVZOSmNmTDFrdXowaW5oc1dEMUExUitHSnQrcGdPMmYzRXIvazkvd0FJNGRpSzBCNUdwN1l6NWFLWHNyWXByNTVGVXF3OHMyNGZpSHNVWEtlK0lLTWhlakVBbms5TVV4VUZCVFpjdEZwNDVFQXRjOEVOS0t2K0k0c09Oa09CdCs1VGFGbCtaMEJTRzFBRVVlVFhEWUxyeVI4RmEvMUJmRDVaVlU3WEl2TDdCZVBQWU4ydStHNVRUdWNuUlRheTdXVUYyK3dvVFZlNHVydmZFVGlySWhmdEpVY2NtRlVsZWZjV0ZiVWIrTCs1ZHMvY0s0eWd5ZWNsWldRUVZ5M1dEdllxODJLNWVUQ2c4eXB0MFV3MFdRNzNzUGxDbXIvTVNxR25tNGNLN0FuSDhSblg5U3gxc0NYL0FJaUt6MXNRVWRlcGxvNzZpTFoyK3p5Mk9QdUQvTXUxV0h4R25JZmhYSXZDN05wWktxeGN1NWV3dG9sRVBLaTJ3MDdIZzl6M1dXVDhuWjFjOGJXb0xhN1V1TkdZRStTQ3dIRCtGNFBzc1ZGRFJyN2dtaXg5L0VFdWNwYWpEN1pBQUh6NVlXeU5jS3NnNkxnNjVuSTFaZTVBNjhrU1ZzTUF4dnpGRG5QY3NyUDNLK0Y3RVMvS1FzOEIwdUtkS011V1JjcnhEUSsvQkVMV29KVkdrcDh3ZU9WK29Rd0I1KzQvUW9nRmJyMU1HSTNVcFlpTUtQSkZMSmI2SlRkbHppalJXTXlCK1pRS2VUSzdIeU4rNDZGc1RZTloyWFBoWG1KRE1lNDh1YnY5UXpPTUhzUThtcGhpOWVNYW1LQ0F3Yk9BSkxPU3d5b3FDbHE1ZXlqc3ZLOCs1YWxOekJPU2xaQzBvWEJEc3UyM0phbTVjRk1RcXZxQUR2bVdDMUx2dklwaDRnQzZOaHZqa1Zwc3BsdDNlMTVsMEFQd3h2RG9kaGF2NTVGZmdoejVnQTVjMDA0N1BXeTI2NFBZbExRaEVPZVRQdVZybjFFd1ZzVGdmL0p2QnlVNlZxR0ZuR0kvd1BQMjR2c0gwYk8yb2NHNGhEUTc3aThsbng3ampXMGYzQ25yY0ZFdjYrb3lKcWpzUmU4aUhTWU5YTTRaZHdMR3pndHRTMU5WQlI4RVVOVFBFd0FGZkVReU9URG5tQ08zOXdXYkpCRkViT1hLYlN2VUlCdTNzb05HM0VHdDg1QlhtNm1YajJMby91S0tOTGphalRYWlpTalBMNm1OblBNTkt2ZmN1OUdxbm5XM3NWVzdGamJFNzZZbFkwc3VueDlSMzBnaGhyN2d2V3N1NTZpb0cxaGpkaEtYZUp3SHpQUHpHZ2x3WHkvZ2hxTGQ4cWFhbUtFYW1RNlJtMEwzN2xOSzloQlJ5WHdtVEV4TUZIU0ZWbU1WT1AzRnR1ODlFb21YYzBvUWJ1NVlrMFhSWXhiYjVtOWVHNFZZSHFPSGZ6QlphZkgzTU9YZkkwNktIOVRXb0tpMzRtVnkxZ3NzaVZUakZndy9KenNDTVV0OGpxY1B2K0M3OUowZHB2OEFjWUY5UEU5VHV2M0FRNFBJVFVjTGdrcXFweW9CSWQ3OEVQV1BoY1kvbVpTa3VLSEpiYXpsUjNYb2lHTGR5aGV5akNyNTh6SktvREc0TTZkL1VFTmxlSlZMbmRnYVhuWWhvRzhFYXFlWFpZOWpveE9GZDdDT2hBc0tHSnZ2SlRaTytDQTJVUjlTeDVQcVVHTk1wU3NJS0FDQXExN0ZUUW10OXdMcTVUL3lsbnh5ZGNxSis1WSsvRUJyekF2RTI2cnZaV2lyOHgwMHBneHZ2aUs5cVlkZndSZmhZWldlWmRwTTJYZnlzcSttK29ENWxENmJncnBUQThnZUNOelIxZmd6RXR5c2xTMnUrSlZzNWMwVVM4UGMwUEsvRXJTaDJmaHBnVjV6L0VUVFd5eDIvVVJxaDNzR2pTWFQvaU9yRGVReHRsK0kvZ3VWQ2ZoNFI4eGtOQVhzWlo1cVAzQVcrZndZV1grWVRjc2djdEc1bE52YWdVam01QjFVRGhSY1VpUXZ5c2dFeFNBOFcrSlI0R3RKazZGeEJ4ckFWVlFESkVDUUZxb05GWFI4eHFRZmxuY3NkcmErcFRMUm4vQys0QTducU5BM3oxQU5aWTZ4UTBjbHhyODVPaTZDSUQ4bzJ0OGtydm5JRktmVEd5aHVvZCtwMXlKYlJjWEl0NGthOTNIQmxlWExlWGsybDVjUm4rb2xZenJJWDB5eGduNWdEYURMZVRPMzJJc2FDYWV1UkhRanIyb0tpZVg4U2pUTjJJWDZPeHJZdkR3eXN1NHR1dDlRVHhFdm9FdDM5Unhrb1AxT3F1S3UvVXZqRHl0TnppNy9BRkx1aGFsOEVxanR4TER4VVFNRTh6NVI3OWRpV0RYTmx2TGUzUEpUWXl4NWpvMU12QWZNR2dWWHovQXQvWVNBVW9ua2ZCRWI0T0VxMlVvYzhNVU5FME5xTm5YZjZpSEcrNFY1c0lrdTJBT2wzRVFIbm1JVm9sQ2dkdmY5UUZuaDhSS0loVnhENWdkanRmbDVnRmpvcTVxRmVPeEZxakJOR1M4UG1VL3FLOFB4Y0ZtelRzRDU0dzdybnFGWThSQW1sdjZsaFFHejZpbHFrSlpkTEJIcUFnYjVoMTJYWENwclZiR3Iza3JxTmtDeUpTc3g1R2lOUzlzN0VhVWg3aC9jeDJZSlMrYllYVmtkRHpOc0FjN0ZEUkJxc3FtZE81NmcyWDVPd2JjU21JdDN4RnZINXVLdFV3UEtvYUxGYnpmcVBnRlR4WHFjTHFMSjMvVTVMRVBSQlNuc2VWQUM0MzJvZzJxby9tQUZaY2RpS3MxRFVBRDBSTFRBc3VaSHZRQlhqalpLQlJLOEhQNDBMSDJTemdOSGh3aGNLd3dmaytDR2hYV3JwR2djT1Y3aHRKeDl4Z0lQN21VUXZyNEpwRE0yRExjT3dkVUZwei9pVTFyZkVBbmZFcWd1SmZicGxOMkpiUkJYeWVrTWtLaExDZ20rNVpRTmo1Z1dwQmZtTkgzRmkvaUNVcHBnKzM4eEtTOUs1RXZKaWwvVWNiVWkyOS83bW00NzQ0K1lBODFNTTRVc0Vhc1JsRTFzaUw2bjRLNUtIMTl4NXhzS1UvdU50SUtaWUV1MHpKclNpZzc1dVZiZDE4UkFNSjUrcFpiNHVhVVJlME11dDh4WFpEeVdZVEQ3bXR2OVFxcUUrcG15eDE3NGw3ZG5KUXZ5UjlKZG8zVENuSDdnZ3haWGlVYWMyQTIrQ0pRN2JjNDdBNURoR1g0anFvbk5oaDdqcDl3ZmhCNWVTM0lneGl1RFp5eGVMK2lXN0RRbG1kSlhoNTRmd2hqT3hQUStDSzZBUHFNdjBsSVVheklRTG5tSWV5R01xUlUrWlNkQXcrWVdSNGhaZ0F2YmlBQnUvZnVKVE9UYnB3bG5YSW03T2tscEI4RFV3VlZmTWJwaXp5d1d6clF1Qms3blpncjIvWFlOOHRnSnFMaWk3NGhMWDA3RlhjbHZOSUFWZlo4bkprb05aWHpPaW9xd0xsQ0RseWtSUytRUUxyNGhyNmdCOVJOTUpkaXozTExCQjArSUFLZ04xNmhRSWxpakt0cDJVVVZIbVFCOVRXRFNBMG4zRUQ4UGlVU2p4SDNaRGx5YVNydnpVcnpLR3UyOWdOenM2ZnFBK0s4ekE1RUEzRlpjR0EvdVUyQ1FwY2dEMlZveTdEVVdvNldTL2ZpYmNQdkRrQ20ySmJSb3FNb0o0S2xqSlJpaVdmeVFCYjlmd3hWVEYzN2p3ai84bnBVOCs0c1MzNmxjZThoYkQ5TE5nZUltZjNLV05wQUZkZk1MQUJ5YW0ycFlRdW9lL3dDb3IxNjdLZHZrQVh6NUpVNFA4eGdlQTRSUXl5VkJYZkVickcvbjFLaG1mV3dEZnRkc1dqSTFXWThnQnc3NWpwVjNzZEJXUXpMbDJJeS9IdWJLVWptdVFlU2Q3VmZFVGNXamZjVlBCVHNiY1RzeXBGa2NXRVc2SDVubXpaZHRPZW9QM0RFcllxbko0Y0pxaWFYcEFBcXAwK2ZVcE5maUF0UUZxVWZkRXRvc2czejh3dXluSmJndzhrMmREMU1VOXkwQTZOVDQ4eGZOUzJiTHFZUU9iSEQxc0s4c05BSmRJdUdxWjh4SGI1UFQxTXZKZjdocHZJbU1MczlnTkZ2NWxOS3V1N0cxbEhMTzNGb3prL01RYW8rSmVBcGIrRENWTFdkSGlFYUtZSzl3TDdlUmlDK1ZBbDhlVUxCVThpaXcrUFVacitVVnQrUFU2Z1NuRVRZN05sTmFiOFMxQXVwVldVT3VYa3B6S3AvcVZhVnAyaVVTaFpxNXdFeDQzazhqU213QUxmR3hzRWRZSlVmdHFPaXFaVU51d0NnNUErUlVxMzhRTnQvRVMyNGdiZUhtRjk4VHkreUx2TmpacUdSVlB1WlJaRXBVbDgrcFRmeEdhdFV5QzkvU0tBYVpZN2N0RVkxdmxpVmh6VTdQWS91V3JlenRQVCtLTDkvRXFodUZMWHFYdThsRGtGY3JQRVJsS1hBdE41TFY4eTd6ejRqZ3hBcExZbVVTdkRUeEVhL1pCemFDZVQxSDZsbk9FRHA2U2xlN0VlR1dyNGc4djRxZFRqM1l1N0c3L3dCUkNFOXdnVjdtTmQ5UWhwamY1cy82anNEYlBQOEFBdXJnZzdOYi9PeElLamNBTjBwN2g2ZThpdXlIdVdyc0R3U2dGVlVZRjJQMUtkWFBQYmd5MTV5SjlWRzFFM0lHN0RuMUJMdmlhRnE3bUFZT2R5QVRDdmh3alcyNkdiUEl4OEVhMGU5bG0rTGx2ZjFMTldEOE1HYnN3dXJCa0NtMzhUaXpHdkV0VTJ2aVcrSnJ6VEZuYmhzcFVhb2ZNcDVmMU1HVVUzQUhHR2RTQzFTMzNFdXFoUTA5OFFKWTRNQ2dYK3BUejI5bHQ3ZnhLcEY1OHh0OHRUekwybzRvREVIL0FERzF1NWhrNjk3QllOZ3pVdlplZk1zRjduZm1MZk4vVWQ3QWE3QVZFR2hGekpScEJLUE1NZW9HVFBNRzk4RW9INW41bEVlcFhmVUExeVdmaUxEN21hMUsrTFUvcURRSUgrTEg2bFJCQkpvK0lMdFh4SUNVaFA4QUVBcDA1S1NrdnI4d0NrMjlXTG9OK1BNck43cnhjb1BtZERKUWNoVnFxK0lkTkI4Ui9HOFE2SG1QWVAzUE12M0tVMGMyTlZUZHUxVTBhVXp4VVBTTDVSamh5M3RWRzZERzRnalFUd1h5Vk1BWWVEeUFjSWk4Q1lEZGdaYkgyT3hiQnVhMnY2Z29ic1YrWTZEY1cyMXlkYTNGWFc4aWFBWk9HWlUxZGVIS2xvYU5pR2p5eDIrWjRnWFVSNjVLdmtwVDNFSHoyTkdyVXc2TmZVZGRzWjgzRXM3MlZ4MzNPQ1h5djNBWmpaV25JYlM1Z1hseksvUElOTWQ5UlhZN2M4Wkx3b2pyVEVMb21ubFZET09UNWZpVnhPYzJwL3VMYmZrbi9qTVA0dUNHejZjbDN6WmdHRmVOZS9UTGEzZXdGMXl5QkRUVHl2OEFISFEvTWN5bFI3NUdKV2pVR2wxMklzTjh5eXJybklJcEsrcFNuSG1HQ3FneDJhZkd5bGFRWEpRSzR4MWQrcGlyUDNLR2prNkpNdnhDQnNpUGF0T1V4VmNyUGNJRTFmY3hwZlVQakNBczJreTdZSU9RdDJZMnFsWjhRb2RJZlVCTnJzZlRMdCs0WitlUlV2Wkxwbjlwd0NkTW5pNExQY3QzOXlxMTVLUUlsVmhCYjJOcGo4U3JLeXZNRnFwdDVDNnU3K0lQaW9jOXlsYWNoNVlGZG1lNGhaNStJQUhObWxzVWZVR3JDSjllWW1OOGl1aG9ya0IxbnlObFVOd1BSQkRHTkR4YzRnbzFsSG1VV0FYTDhmbUhjNUNoZDdHTm0zSEhKMGlwZXhYeCs0bmdrc3JEWDNQVDhwUmVWaEZjcis1WUh4WkZVQUorR283dFkvbitDTjJZUEZaSDVOd3lqdVg5eWllbmg2bEYrYjh4N3lJY2ZiS3ZpS3JLdjdsdWhyTzNaS2VFb1piY0VqRE5uLzFFd1NycFI3bDBJQ1dYNW1QRU9WT21vWGVSby94RXpkZ2I2aVBxVnRIbWNSdXV6aGNEVFpCWFkrcm1SZ3RWTGRxbzJzcS9VdjMwbGpZSFp4dTdaZkE4K1llZDRlb3B0MkZkWjU1emt4OXdBRkxkNlExLzdqK2c4UUpWOHptaHlJUnQ4U2p1Y25ubVMyN3NQaUErZk11NVpzeGRuN1psNWRTMEZRUkt1ekcxY2lsZzhRS3Q1VGtxNjgzNWw0K0VIZlAvQUJBc2gvM0JmWnJ0WCtaUlQxRjZsbjRsL1A0bkh1NGMxWlMzcytPekxyMURsUmFWN0xQeEN6eDlTeTBqek4rb2F0NkNlRitHTFpWNWtZb0UyczdrQWRhSGorRE1YK1lsYW9vRDl4UXpWOE9tSFlBN25ZVmp4T214ZG85d0pya0hyd21CNGZKRGxkZzU1TWNwcTMzQ0ltQjJMYTNST2Q3QlVmOEF5TmhjRG54S1ZBdXRpeDZXRlNwWUxOcnhGang4VDFtM1d4V1RQWElMYmdFbnpGUzNEekJSWFdWVHhxZkk5NU90NThRYzU5U2twS3VOSEpRU01SMHNvUFIrSm9wdjlTbWdENmlwcHV5YUgzQkY3RDZJZ3dxQUViYkxrcG5pNWhXZVFEdnhHdWR1VXI3OVRqTnJzb29EKzRac1Y4TUtsNEh4TXBSbHhScHlXS2RnOUtpTldhUWRvYWpISUI2MTVxVmg4eGFTN0lJOGl0ajhRNkJCWmNGOVFWQzY3QlJtdmp4S1c5bWJyWVFlZmNTM3ZpZnBSMktnbHN3V25tVnE3cUszZWZ1eUVLVS9mOEVWSHpMMTV5dmNTb2I5TUlBdXM1S085MzNBQzJDekNiK29oYSt4dFN2Nmo0Yzl3aEdBSTg4U2t4MWxncUVDM1ZzU1VvTlNHa1hVWUxyblk5NzA1S2pDcW1qc1E3SHAvVUc5N0s0cG45cTJGaHNHd05aNDNzU3Y5VHZ6VVhnL2R3YllmaUtiZmp4RGhObE8zeVY0aDdZZ1d3OVRRdE94YnczVUtXTHlZclcrcC9TUCtJS0hQekVLYWw3QXZiMkllOGptSFdXdWlVdkg2WnExN0pTcUtpb0phZStKcWdhZ0FtL3pBVnJveE95aDZ5WXI1aWtvZ241amhzZmZialliaEZ6TmdMbWxucU5rS2Z0Z1VWQnB6ekJEM0RYNFkzV0ZzM3JzTk9WUGxzVlB4RnIvQURQTU04eGhYaDlSOGlhYkY2YmZJMm13dnlUbnc1L2JDRFZjL2l0NytxbU8raFJUNGlpaVB1QWFGY2pROHIrNEFWNjRRVmpzYkQwekF0Zk1hQmtSL3dCeW5oTG90eDlSa1BtL3FiTmNZQmRoT3pQa1FRRVY4UmIxenhBcTMrcFJhTThUd0Vpb2hiL3RLdjRQaVV6elVwWVlkMWlDVkVwcW9WV3V5NWJ5Z0hhK0VIMlZING03MUl2TmpRUzZsMUZydng0bHJBTCtmRUNuejZZYWNmRTk5Wkd1d1JiTCs1M3VvcVJJdGVZdFdyczY3QkNkbW16SmRaTlRIOXdIN1MydE4vaXhYWEkwNS9jczg5bDlYRWVESm84djNGMUJ4aG9pRzBXdm1WKzRxeno3aGQzY3F5VlpWZk1OVS96QXpaUjVXeFE4VG1ubWRvcU5HeC9PeHVVb1oySUQxcmtBTnFBTzJrS0FidkNCRFhUdnpLOU94eS9NcDhHdlg4RXQrNnJsc25BMTZJaWpvODlqRWVoc0NpbTQwS3IvQUtoM3UvTXZadGU1ZU9lZW9jY05RSzdrT1Y5amNIbVdsSUR6S29QZ2lMVGlnaUZFNnhNNVVBcmZEWVU5OGVaaFpBUmZtQUJEM0VOcXBnNVRsejByOFJmRVZXdVIrSjFsbXhaN1lvMnF1QzFHcXo5eStIekZ5MWk1bUVzV00rb0V2b1g0bUdNcnNzZ0cxNmhtRGZ1TDB2ekROOWU0SlRUN21LUDJoZkl3MXYxT0dUUlh6Rk5DVUN2N2xIdGtQZldDT25Uc1Uxb0dJRFYvbUxPeFNWbDl1Q1h0eE1jY2l0RXhXN09PRmhaZEsyTHluelBMYnNORGNqcWdnUGZNWFdpV0tPQkZUY2JaVXluMUN4ZHlPdjFPUEk0b095eUpHdzNJbGNMdmhFQ3pBajBQZm1EeDROL016UEQxWDhDMjIvRXVGbS9FZitJOWJGaHlVRnNYYTM4UmEwNmtSVDUvMUdnM0ZPMWU4aHdDSzNicUZxTDhUQlNXRUtVM1JMQ3B2aW9LZ0NOSGk2bEE5UUxqUkxnVmJwRTFTcHN0NC91Rk9zZENVL0UxanoyQldFNnp4R3NDUWcyeVhjYjcyTkRVVnVxWXdMbGxKcEd6a3RmSjlvaS9OUldhOGVZK0ZSQVpudWU3WmNCRGEzMUVFcHlORFczS2VGUmR6WnJpWjhRZFZBSDI3TGhGeU84TytaVlhSOTNFdFhBOE1xcUxJTmNWNmxEWWoyWTlGU3h0NGVSV3N0SUJOUDZtdVlqQzJyNGpyZVFYRjVmNmo0Snp6TGZhQmJlakxhc1l0eCs0WDF4WS9FOFJGNjloOS8xQ3VQY3RpOGkyMk9TblhmOEFVVFRzZjhSNjJWVzNuektmbDh4WHgvcmtTNXF2N214ZCttVUNqeEdyYmgzQ1B3Znd4ZG9mY1FGNzJmY3BUbkdJcFJYeEtwcXNqbmlxaGEvZk1CUzNwd2pBK0I1bERYOVM3amtMRkgvMkd2SFhjaUFqZk1iZVVYVVV2Z21ncFBVVkpRSGdJeHBXRFUxR2lLOW9yQnVCUHIxSG81UGk4bEQ5ekoyVXZaNkhaa1QySjRRTTg3RVAxTnd4ejh3YzdFQ3NmSVhaWUIveEZaeUFMVTJGUmZKbGdjbUFIL2NlMWRMTC93Q1VHcmZJUEN2NGdXYTNOQ3BTdi9NN2hVUmNjOHp5UGN5bkxsMWsxeEw4eGZmUDFINy9BQjh4SndUVjlueE1NOFJzalFVMU1IWUxWVG9HRTZ6SmRWV3dhODNBOHZQVWJXcXVvWTEwZ0NHOG0yQ1g1V3k4UEVNZFE5ZjZsWDJ0Z0Y3Y3l2UDNGb3NDTDIzd1FKeitJbGpoNmhEd1ZSWHFIeHkxUmhwT1M0VjRMNm5rUzJOKzRyMVE1OFNvVnlOcFc4eUJ3YnYrb0lSNzZ6UzdiOXdnSllQVVhrV1FEajh5OG9Tdk92YVhLSFE3c0dyVktDL1VxVWpwTEVKeGlPY0lGQitqa2JEUDdsNWFIVTRBMlV2NmdsUzhnaTFWVDVNbXFMbjlER2wzeEFyVUM1bEFkOVhNZko1VXhKbmZQaVYvY2FGTjBNYXg4T1ZNVStlL0V1ekUwNTA3RjZJSElmbGZJSzR6cS9Uekc2Y2pqdklVMGxMVng1aFh1M0dqb2xhMlZVcmJQRXBWNWZxZVIrb2dKUlBYbjFBVXEyK016ZnQ4UjM3OFhIMk1ndHBWU251Y2I4MVBwOFFYejRuay93QVQ0ajZTNWgyQXJQZ05qWktVdmg0anFEVENmSThSUnlTbndpdjZpV2JGRG40aVdycTE4UW5vWEtMUXR0Y3pBTmo3K0lVRmdhL2Y4SDIvaERYNEQyN0s5LzdJVUdKdFFEelM0WFFnS1BtQ3B6ZmNvSHFucEF0WXEvUG1GdmdlTGhOZGUzdUZnSzlYMk5jYlYzS2dXUEFWRVhDWjhSQnU1UzNFc2ZIbU4xaVh6MzZpdVA4QWNBRnNmRXByTWlQdkpkYjRsM28zVWZGanJJTm5zbUhzd0xsRm5ZL0NaSEwrcGRmajRqUUpMRzNmams4RHljYnEyZDFCK3BZWUY4QzF2M0FnNWJ2ZU02SFlnZlV1emYzRTByeEgzZXdFZC9jSGc4bm12Y2RDM1VBRGdRTTEydXBOVlBaWUF4V1JGTDhzQnQ4ZWV5aThPZW8yTytaWWVhaVUyenhmcU80MStacHdsT2JQT1BQY3BXQjd5VzBieWNGOXdZT0w5eTNPdmlBMjhNUkx1MXhhQkI1NVRrcVlKZm1DZWw5ZkVzK2o3anlPaFBYMDJQZGFTRjZSK1NVdXJEYmx2MXBtUXFSL0YvRDNseEhXQVBnbi9VOVdscW9jZ3FJRHdyS2pXWGRqTUpmSjRnamV0OUpWaXVMNDlSRFZMUE1hV2ZBOUVxMFlyMUhONEROZ29FQ2g3aTlwOTBFVkRSNkp1dWdlNHFWZHZZeTg1UGsvaVpkTGpMTWV1a1dPZ3dYV2o2bDIxZmprNm8vTXEvTUs3ZFQ5azZncGtkYkRqUDdocGNKNEVxS3NySGtIQjdLUytSUGI5eTBmSy9NSzlxZXkxK2lkb2Y4QTJhWHQvRWF5eUZIdXdxKzdFRC9tS3U2UTZCdW5XSzNUTTdMWFhVTHEvTDFMUnUrbzdqalVDbERYNHVWWjVONUtITXZ5d09rQ21sdnFVdVdSQ3RKK28vTmNnMjcrNFBTenl5enpzTU9Nb3Z0ekFCMjU2Q3BkNTVscGFmVXRyamNhemQ4VkZQbDl3TnNqc1cxOEJCQUxLWDNGSHJURWcwMkR5VUwvQUZOMVFQTEZlR200QTAxVHlWZ1BBTytZczAvcitCV3lpUUVDK2NNbUY3aGF5cXhYTGl1TUlkRnZKdHJYcVBnSVY0Nk1FcGVlNEZUencrWjJHbmg4eThWTGYxRXRmVFh0U3luS2NpUVZUeWVTQTZYUmtWdUQxRFRaTGNLZ1JhZmZxSUYxeU10ZWZNYU9LYjlSQXB6eXhGM1YvYzFoVjZqcTdxSzBPLzhBTUwwL2NGS0tyMUFSU1hDMlhoL3FXbjE4U2w0WEFBR0pvT0hpNDJNOHlucVdyczBVa1I1SHROQlZXekFEOVRzZE9XeDFVaWZUWWx1d05iaDdqZmlhZmozR21PemdySjFYK29vTGFseTFoZFJxM2wvSkJ2VDh0U3luWmdFWDh3cFNPK29CVHg0bDB2UkZEN2pLM2FYQkd2OEFNS1h2NGlBWVM5NElDbTc4VHd0czdvNUx0aGRJZnVjZmM1M0lLSHg3bXJuaUlXYnZkZzczUEVYVGI4UWJvajZSSzh3RC9DNE1DTFIrWjFmQU9YS1c0aGNWV1VxTW9LeFBXMUt3WG54L0NMbG43cUROL3dBbmdqb2dOVnNLQ2dQVUt1NzZtZzZUM0NpMitabXRDRzFTMzl3MHEwT2pBb2NIL01VV0lPZWo1am1ocXVibFRUVGxrQytUMHhIQzBSYWgzL1U1YUJ4bHFTbitabExIekxGdFMrbEdOS1hLTUk2VkM0a2lEVTNRNHhqcHUrVkRZMSt2aUJUZkkxVjFLMTh3VEtucmY0aEpSU3dhcFd4cjV5VWMvVlJ0Ymo0bEM2Z09YenNYT1B1ZTE2U3RybjFMdGc5b1dlUHFBNVB1TGRaWXVjOHhDODM2aXJ4S05iTHkwdXZpTnJGakhma252clVvQnpleFZ5ZHphOXBBUFRFR2RoUTZqVVU1NDhWN2hRMVZ3MVdMenNRUFZ4QTJOdVhqL0VOREI1bW54S2JmbVVpLzRuTDcrWmVXUFBGVFhMYXVPTnZJdE5qOTV5VUdGeDNiZ1YxTHlCWlVTRlkvRW9OSnRlbzE5eVVXeS9rbFRSNEg5a1ExNGR1LzRYeS9ScVcyN1pMZFlROVlIcjVoWmlXLy9aRWREWFBxQXBwMkFORkgzRVVZRDM2ZytRTjg5eDlBdDhuRWhhdnRSVWtCMmxsRUorVXV4U3ZXbzFvVVY2SlVLdnZpTENIcEM0YmJjcmtXbHRYaUIydmRZdHdlb1YyZThqWndWcFY4UUt0Q3VLOGhsL043aG5sVHlPM3lPLzhBaVV1OFZBVml6MlRLOUQxTFBMbnFXNEpIc3NhbXNCc280bHA0bFFhVitZVlhOOFZFZWpYbGc4R055Q1BBc0YvZnpDdzdLYnUvM0JlbzIzeWVvWGZLSmJWWjlUbmtXK0VmQXlXVVI2bG42SW9MRzJzOFF3dGJKNUtPVFJsWkFKNkdjT2xlb3Q2QkJibFFEZzErSXF1amtBYlFKenF4QjhaQTJRSzh4ZCtJSVBaZVVkOHk3WFpieC9pVWJFZjdJcFZBY2pXQTA5Ukx6OWVvVlhJdGNDb0YvY1NKNys0bEFwWHFOOE1mNmhwNFFuaWd6M3BHby9JYi9oaHlKcnNZK1JNL3hHM3g0K29mYXFmcVVTMnZrYkp4Q2RwZ2dKY0ZMdW9KWE5lOVNITlRXRytQbVdPWGxYSmtFdTlvdi9NU3dmUVp3S3Erd0MwdWVDc2luQjVqc3NJK0xoZ1VSeGw2THJYM0JlMEJ6WmJRb1gxbHBkK3ZtYXUyOHBqU0VhZnFBQmFnejZlSTJWZk9URnBUNEowUXF2RUt1MUExTVBpRGxpVkVYckxGbHlrQjUyMEpHVlRIbXBTblRzWW11U3A2U2xHNi93QnlvaTJzNVVwZzBMd3YxTExDNmh2bEFsaXZoelpadEdRUkFSTEtxOTl5L0pkKzJYYlloOVNoVzFLK3kzdnhMNmM4TXRTMENVWENlUlZQOVJKUUY4RVN4RHhFVWJGVFpWb1ZIMy9tQmU1TEx5R0paZmE4endyc3laZDNVYStqNWdhNzJCeTdxSXU4L3dDSlF4aWlzL3M3TDMxTEtMclBKNVp3aFZiS0ZQTVFaN2lJN3p4VUs2UEVSc3FvQ2xMTnVOekk5aTlqcHY4QUZxVlpGYTMwUlVxeC93QkkwSG5SMjRDMWwxTDh3NmxUMUUxZjd3TldKY1lUelVGQlZQSzlTeEFqMnpJT3ZBeFpzUzN6TlNXUHVKZ0Y5cEt5MEZnS3JMKytSQ0ZmTzVHUzBBOFgyVlRRdDI1ZHh4dnNDRW9HYlFQbHNLcWVGWGV4ZTJBeldYYVRaQldzdjM0aWhpbGpUTDRhZUdhTVllcy9NRStYNWwzS3I4eTdidCs0anJWZk1RVWcrb09kUDMyVzAxR1ZkS1MvVy81aStmNVJ5VFgvQUxSc3VuM2NFVlQ5eGZqK0dHay9BdUs2L3ZIb3NRVXZ2MFQ2SDNHMGV2aVdISDNjMi8wWTVLcDhSTGhOZmovaVhxZHhZcC9hZUd0RWZWL2NwOHc4L0hraDZSQ1c2OGZ1Rk9tTi9FNEJobHpCbmlWdk1vT0g2ajJ1VGhETlNvbVZjL3JMZTU5U2w1L011ZWErNCtqeVhHVFNIdkYrSDdsdkRURXZpSTdiVCtTa3hBbm4wS3Y1UDZYM0dpYVVpQTl6U1hnRkN1UHRSOXFEZGtLVW9JNmxpWC9BS2FtTUMxMy9BRmdkMUl4VVVMazhIK09BL1lmYWhES2Z4Q3p1ZTZsbWYvTW0vd0RGaitBQ3l1UDRCcW5XKy81aktmOEFqUG1UZitBSVAvZy93UDhBelA0Zi9tUWd3clQ1MGFvNWZ3bTdyK0lmL2lBVGZyK1FQbGZ5QVlQblRELzhnQWZ5bzMveERYRk5VTWJvaFFQOGYvL1oiLz48L3N2Zz48L2c+PC9kZWZzPjx1c2UgeGxpbms6aHJlZj0iI3RpbGUiLz48dXNlIHhsaW5rOmhyZWY9IiN0aWxlIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxMjgwIDApIHNjYWxlKC0xIDEpIi8+PHVzZSB4bGluazpocmVmPSIjdGlsZSIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMCA2MDApIHNjYWxlKDEgLTEpIi8+PHVzZSB4bGluazpocmVmPSIjdGlsZSIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTI4MCA2MDApIHNjYWxlKC0xIC0xKSIvPjwvc3ZnPg==\")}";
    var CSS = [
        ':host{all:initial;display:block}',
        '*{box-sizing:border-box}',
        'button{font-family:inherit;color:inherit;font-size:inherit}',
        'button:focus-visible{outline:2px solid #805a24;outline-offset:2px}',
        '.frame{position:relative;display:flex;flex-direction:column;width:740px;max-width:96vw;border-style:solid;border-color:transparent;border-width:27px 14px 13px;' +
            'border-image:var(--tw-border) 35 16 16 16 / 27px 14px 13px stretch;background-color:#e6d8b6;background-image:var(--tw-paper-tile);background-size:1280px 600px;background-repeat:repeat;' +
            'background-clip:padding-box;filter:drop-shadow(0 6px 8px #0007);font:12px/1.35 Arial,Verdana,sans-serif;color:#211b12}',
        '.bar{position:relative;min-height:66px;padding:23px 8px 0;margin:-17px -6px 0;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}',
        '.bar.fog{cursor:grabbing}',
        '.mark{display:flex;justify-content:center;align-items:center;min-height:43px;padding:4px 7px 8px;background:var(--tw-title) center / 100% 100% no-repeat;color:#ffe7b1;' +
            'font:700 26.6667px/1.15 "Times New Roman",serif;text-shadow:0 1px 1px #241008}',
        '.ver{position:absolute;left:7px;top:3px;font:10px Arial,sans-serif;color:#d2c196}',
        '.vez{position:absolute;right:6px;top:1px;display:flex;gap:3px}',
        '.ctl{appearance:none;width:20px;height:20px;border:0;border-radius:50%;padding:0;cursor:pointer;font-size:0;color:transparent;background-color:transparent;' +
            'background-image:var(--tw-controls);background-repeat:no-repeat;background-size:80px 40px}',
        '.ctl.zar{background-position:-60px -20px}',
        '.ctl.mini{background-position:-40px -20px}',
        '.ctl.mindzar{background-position:-20px -20px}',
        '.ctl:hover{filter:brightness(1.2)}',
        '.stage{display:flex;flex-direction:column;padding:0 8px 6px}',
        '.fulsor{display:flex;align-items:flex-end;min-height:35px;margin:0 0 7px;padding:0 0 2px;border-bottom:1px solid #806b45}',
        '.ful{border:solid transparent;border-width:0 9px;background:none;border-image:var(--tw-tab) 0 12 fill / 0 9px stretch;padding:4px 4px 3px;height:23px;line-height:16px;' +
            'font:700 11px Arial,Verdana,sans-serif;color:#c4b392;cursor:pointer;white-space:nowrap}',
        '.ful.akt{border-image-source:var(--tw-tab-active);height:33px;padding:6px 4px 8px;line-height:19px;font-size:13px;color:#e8d9b1}',
        '@media (max-width:700px){.fulsor{flex-wrap:wrap}}',
        '.ful:hover{color:#fff0c5;filter:brightness(1.12)}',
        '.felso{position:relative;z-index:3;margin-bottom:6px}',
        '.lista{height:var(--lista-magas,400px);overflow-y:auto;border:7px solid transparent;border-image:var(--tw-table) 12 / 7px stretch;padding:4px;' +
            'scrollbar-color:#705020 #d7c6a1;scrollbar-width:thin}',
        '.grip{display:flex;align-items:center;justify-content:center;height:15px;flex:0 0 15px;margin:0 8px;border-top:1px solid #a28b5d;cursor:ns-resize;touch-action:none;user-select:none}',
        '.grip span{width:44px;height:5px;background:#826844;border:1px solid #d4c49e}',
        '.grip:focus-visible{outline:2px solid #805a24;outline-offset:-2px}',
        '.sav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px}',
        'label{cursor:pointer}',
        'input[type=text],input[type=number],select{height:22px;border:1px solid #8f7a51;background:#fbf5e6;padding:1px 5px;font:12px Arial,sans-serif;color:#211b12}',
        'input[type=number]{width:48px}',
        '.g{border:4px solid transparent;border-image:var(--tw-button) 6 / 4px stretch;background:#4b321b var(--tw-button-middle) center / auto 100% repeat-x;color:#f5e6c2;' +
            'padding:2px 6px;font:11px/1.2 Arial,Verdana,sans-serif;text-shadow:0 1px #23150c;cursor:pointer;white-space:nowrap}',
        '.g:hover{filter:brightness(1.15)}',
        '.g:disabled{opacity:.45;cursor:default;filter:none}',
        'table{width:100%;border-collapse:collapse;font:inherit;color:inherit}',
        'th{position:sticky;top:-4px;z-index:1;text-align:left;font:700 11px Arial,sans-serif;color:#312417;background:#d9c9a3 var(--tw-thead) center top / auto 56px repeat-x;' +
            'border-bottom:1px solid #8f7a51;padding:5px 4px;white-space:nowrap}',
        'th.r{cursor:pointer}th.r:hover{color:#000}th.sz{text-align:right}th.k{text-align:center}',
        'td{padding:3px 4px;border-bottom:1px solid #ae9d78;vertical-align:middle}',
        'tr:hover td{background:#bba16b22}',
        'td.sz{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
        'td.k{text-align:center}',
        '.nv{display:inline-flex;align-items:center;gap:10px}',
        '.ikw{position:relative;display:inline-block;width:24px;height:24px;flex:0 0 24px}',
        '.ikw .ikon{display:block}',
        '.terk{appearance:none;position:absolute;right:-6px;bottom:-5px;width:15px;height:15px;padding:0;border-radius:50%;background:#fbf5e6;border:1px solid #6b4f2a;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 2px #0006}',
        '.terk:hover{background:#f3dd9c}',
        '.terk svg{width:11px;height:11px;display:block}',
        '.ikon{width:24px;height:24px;flex:0 0 24px;object-fit:contain;display:block}',
        '.ikon.ures{display:inline-block}',
        '.info{font-size:11px;color:#51432d}',
        '.c{display:inline-block;font-size:10px;padding:0 5px;border-radius:7px;border:1px solid;margin-left:4px}',
        '.c.au{background:#fbecc0;color:#6b4e08;border-color:#c9a23a}',
        '.c.ag{background:#e6e8eb;color:#4a5058;border-color:#9aa0a8}',
        '.c.bf{background:#fbe3d6;color:#7a2f12;border-color:#d08a66}',
        '.kapcs{display:inline-flex;border:1px solid #8f7a51;overflow:hidden;margin-right:8px}',
        '.kapcs span{padding:3px 10px;font:12px Arial;background:#eee3c8;color:#51432d;cursor:pointer;border-left:1px solid #8f7a51}',
        '.kapcs span:first-child{border-left:0}.kapcs span.akt{background:#d9c9a3;color:#2f4a1e;font-weight:700}',
        '.ert{display:block;text-align:right;font-variant-numeric:tabular-nums}',
        '.szett{display:block;text-align:right;font-size:10px;color:#6b5634;white-space:nowrap}',
        '.jobb{display:inline-block;margin-left:3px;color:#3e7a2a;font:700 11px/14px Arial;cursor:help;position:relative}',
        '.jobb .bub{display:none;position:absolute;right:0;top:18px;z-index:9;width:290px;padding:7px 9px;background:linear-gradient(145deg,#f9eecb,#eddba9);border:1px solid #a07a3a;border-radius:6px;box-shadow:0 6px 16px #0006;font:400 11.5px/1.45 Arial;color:#2e1c0c;text-align:left;white-space:normal}',
        '.jobb:hover .bub{display:block}.bub b{color:#2f4524}',
        '.zartsor>td,.zartsor .nv>span,.zartsor .info{color:#8f8570}.zartsor .ikon,.zartsor input{opacity:.55}',
        '.becsl{color:#6b4f2a;cursor:help}',
        'td.szb{white-space:nowrap}',
        '.figy{color:#9a2f1a}',
        '.kereso{position:relative;display:inline-block}',
        '.kereso input{width:200px;padding-right:22px}',
        '.torol{position:absolute;right:2px;top:1px;width:20px;height:20px;border:0;background:transparent;color:#6b4f2a;font:700 12px Arial,sans-serif;cursor:pointer;padding:0}',
        '.ajanlo{position:absolute;left:0;top:100%;z-index:7;min-width:260px;margin-top:2px;background:#efe3c6;border:1px solid #8f7a51;box-shadow:0 4px 10px #0005;max-height:260px;overflow:auto}',
        '.ajanlo div{display:flex;align-items:center;min-height:24px;padding:3px 9px;font-size:12.5px;color:#211b12;border-bottom:1px dotted #ae9d7888;cursor:pointer;white-space:nowrap}',
        '.ajanlo div:hover{background:#d8c49a}',
        '.ajanlo .zart{color:#66563b;font-style:italic}',
        '.ikon.kat{cursor:pointer;border-radius:50%}',
        '.ikon.kat:hover{filter:brightness(1.2);box-shadow:0 0 0 2px #c9962f}',
        '.alairas{margin:2px 0 3px;text-align:center;color:#66563b;font:10.5px Arial,sans-serif}',
        '.alairas .sziv{color:#d7473f;font-size:13px;line-height:1;padding:0 2px}'
    ].join('');
    S.reteg = function (el) { return parseInt(getComputedStyle(el).zIndex, 10) || 0; };
    S.panelek = function () {
        var sajat = S.felulet && S.felulet.gazda;
        return [].filter.call(document.querySelectorAll('[id^="smcz-"][id*="-host"], body > div'), function (el) {
            if (el === sajat || el.hidden || el.style.display === 'none') return false;
            return /^smcz-.*-host/.test(el.id) || (!el.firstChild && el.style.position === 'fixed' && el.style.zIndex !== '');
        });
    };
    S.retegMax = function () {
        var max = 100;
        try {
            document.querySelectorAll('[class*="window"],[class*="Window"],[id^="smcz-"][id*="-host"]').forEach(function (el) {
                if ((S.felulet && el === S.felulet.gazda) || el.hidden) return;
                var z = parseInt(getComputedStyle(el).zIndex, 10);
                if (!isNaN(z) && z > max) max = z;
            });
            S.panelek().forEach(function (el) { var z = S.reteg(el); if (z > max && z <= 1000000) max = z; });
        } catch (e) { }
        return max;
    };
    S.elore = function () { S.elolVolt = null; if (S.felulet) S.felulet.gazda.style.zIndex = String(Math.min(S.retegMax() + 1, 2000000)); };
    S.elolVolt = null;
    S.rendNez = function () {
        if (!S.felulet || (S.elolVolt && Date.now() - S.elolVolt.t < 500)) return;
        var g = S.felulet.gazda, en = S.reteg(g);
        S.elolVolt = { t: Date.now(), elol: S.panelek().filter(function (el) {
            var z = S.reteg(el);
            return z > en || (z === en && !!(g.compareDocumentPosition(el) & 4));
        }) };
    };
    S.athelyez = function (ele) {
        var g = S.felulet.gazda, gorg = [];
        S.felulet.gyoker.querySelectorAll('*').forEach(function (el) { if (el.scrollTop || el.scrollLeft) gorg.push([el, el.scrollTop, el.scrollLeft]); });
        g.parentNode.insertBefore(g, ele);
        gorg.forEach(function (x) { x[0].scrollTop = x[1]; x[0].scrollLeft = x[2]; });
    };
    S.rendTart = function (elol) {
        var g = S.felulet.gazda, sz = g.parentNode, elso = null, utolso = null;
        if (!sz) return;
        var utana = function (a, b) { return !!(a.compareDocumentPosition(b) & 4); };
        S.panelek().forEach(function (el) {
            if (el.parentNode !== sz) return;
            if (elol.indexOf(el) >= 0) { if (!elso || utana(el, elso)) elso = el; }
            else if (!utolso || utana(utolso, el)) utolso = el;
        });
        if (elso && utana(elso, g)) S.athelyez(elso);
        else if (utolso && utana(g, utolso) && !(elso && utana(elso, utolso))) S.athelyez(utolso.nextSibling);
    };
    S.hatra = function () {
        if (!S.felulet) return;
        S.rendNez();
        S.felulet.gazda.style.zIndex = '1';
        S.rendTart(S.elolVolt.elol);
    };
    S.allitPoz = function () {
        if (!S.felulet) return;
        var g = S.felulet.gazda, vw = window.innerWidth, vh = window.innerHeight;
        var w = Math.min(740, vw * 0.96), h = S.beall.hely;
        var l = h ? h.x : Math.max(10, (vw - w) / 2), t = h ? h.y : 80;
        l = Math.min(Math.max(0, l), Math.max(0, vw - w));
        t = Math.min(Math.max(0, t), Math.max(0, vh - 300));
        g.style.left = Math.round(l) + 'px';
        g.style.top = Math.round(t) + 'px';
    };
    S.magassagAllit = function (ertek) {
        if (!S.felulet) return 0;
        var gy = S.felulet.gyoker, lista = gy.querySelector('.lista'), frame = gy.querySelector('.frame');
        if (!lista || !frame) return 0;
        var r = frame.getBoundingClientRect();
        var tobbi = r.height - lista.getBoundingClientRect().height;
        var max = Math.max(80, Math.floor(window.innerHeight - r.top - tobbi - 8));
        var min = Math.min(120, max);
        var kert = Number(ertek == null ? S.beall.magas : ertek);
        var h = Math.round(Math.max(min, Math.min(max, isFinite(kert) && kert > 0 ? kert : 400)));
        S.felulet.gazda.style.setProperty('--lista-magas', h + 'px');
        var grip = gy.getElementById('grip');
        if (grip) { grip.setAttribute('aria-valuemin', String(min)); grip.setAttribute('aria-valuemax', String(max)); grip.setAttribute('aria-valuenow', String(h)); }
        return h;
    };
    S.helyMent = function () {
        if (!S.felulet) return;
        var r = S.felulet.gazda.getBoundingClientRect();
        S.beall.hely = { x: Math.round(r.left), y: Math.round(r.top) };
        S.ment();
    };
    S.huz = null;
    S.figyelokKesz = false;
    S.figyelok = function () {
        if (S.figyelokKesz) return;
        S.figyelokKesz = true;
        figyel(document, 'pointerdown', function (e) {
            if (!S.felulet) return;
            var ut = e.composedPath ? e.composedPath() : [];
            if (ut.indexOf(S.felulet.gazda) !== -1) return;
            var nativ = false;
            try { nativ = !!(e.target && e.target.closest && e.target.closest('.tw2gui_window, [class*="tw2gui_window"]')); } catch (x) { nativ = false; }
            if (nativ) { S.rendNez(); setTimeout(S.hatra, 60); }
        }, true);
        var nativDb = -1;
        try {
            new MutationObserver(vedett(function () {
                if (!S.felulet) { nativDb = -1; return; }
                var most = document.querySelectorAll('.tw2gui_window').length;
                if (nativDb >= 0 && most > nativDb) { S.rendNez(); setTimeout(S.hatra, 60); }
                nativDb = most;
            }, 'oldalfigyelő')).observe(document.body, { childList: true, subtree: true });
        } catch (e) { }
        figyel(window, 'pointermove', function (e) {
            var hz = S.huz;
            if (!hz || e.pointerId !== hz.pid || !S.felulet) return;
            if (hz.mit === 'ablak') {
                S.felulet.gazda.style.left = Math.max(0, hz.sx + (e.clientX - hz.ox)) + 'px';
                S.felulet.gazda.style.top = Math.max(0, hz.sy + (e.clientY - hz.oy)) + 'px';
            } else S.magassagAllit(hz.kezdet + e.clientY - hz.oy);
            e.preventDefault();
        }, { passive: false });
        var vege = function (e) {
            var hz = S.huz;
            if (!hz || (e && e.pointerId !== hz.pid)) return;
            S.huz = null;
            if (!S.felulet) return;
            if (hz.mit === 'ablak') {
                var bar = S.felulet.gyoker.querySelector('.bar'); if (bar) bar.classList.remove('fog');
                S.helyMent();
                S.magassagAllit();
            } else {
                S.beall.magas = S.magassagAllit(parseFloat(S.felulet.gazda.style.getPropertyValue('--lista-magas')));
                S.ment();
            }
        };
        figyel(window, 'pointerup', vege);
        figyel(window, 'pointercancel', vege);
        figyel(window, 'resize', function () { if (S.felulet) { S.allitPoz(); S.magassagAllit(); } });
    };
    S.huzKezd = function (e) {
        if (!S.felulet || S.huz || (e.pointerType === 'mouse' && e.button !== 0)) return;
        var t = e.target, gy = S.felulet.gyoker;
        if (!t.closest) return;
        var grip = t.closest('#grip'), bar = t.closest('.bar');
        if (!grip && (!bar || t.closest('.ctl'))) return;
        if (grip) {
            var l = gy.querySelector('.lista');
            S.huz = { mit: 'magas', pid: e.pointerId, oy: e.clientY, kezdet: l ? l.getBoundingClientRect().height : 400 };
        } else {
            var r = S.felulet.gazda.getBoundingClientRect();
            S.huz = { mit: 'ablak', pid: e.pointerId, sx: r.left, sy: r.top, ox: e.clientX, oy: e.clientY };
            bar.classList.add('fog');
        }
        try { (grip || bar).setPointerCapture(e.pointerId); } catch (x) { }
        e.preventDefault();
    };
    S.lathato = function () { return !!(S.felulet && S.felulet.gazda.isConnected && !S.felulet.rejtve); };
    S.savEl = null;
    S.savUid = 'w' + Math.random().toString(36).slice(2, 8);
    S.savKeret = function () { return document.querySelector('#ui_windowbar > div.windowbar_frames'); };
    S.dock = function (mutasd) {
        var d = document.getElementById('ui_windowdock');
        if (!d) return;
        try { if (window.jQuery) { window.jQuery(d)[mutasd ? 'show' : 'hide'](); return; } } catch (e) { }
        if (mutasd) { if (getComputedStyle(d).display === 'none') d.style.display = 'block'; } else d.style.display = 'none';
    };
    S.savFel = function () {
        var k = S.savKeret();
        if (!k || (S.savEl && S.savEl.isConnected)) return;
        var div = document.createElement('div');
        div.className = 'windowframe minimizer4' + S.savUid;
        var cim = document.createElement('div');
        cim.className = 'windowframe_title';
        cim.title = 'Aranyásó';
        cim.textContent = 'Aranyásó';
        figyel(cim, 'click', function () { if (S.lathato()) S.rejt(); else S.mutat(); });
        var jobb = document.createElement('div');
        jobb.className = 'windowframe_right';
        var x = document.createElement('div');
        x.className = 'windowframe_closer';
        figyel(x, 'click', function (e) { e.stopPropagation(); S.bezar(); });
        jobb.appendChild(x);
        div.appendChild(cim);
        div.appendChild(jobb);
        k.appendChild(div);
        S.savEl = div;
        S.dock(true);
    };
    S.savLe = function () {
        if (S.savEl && S.savEl.parentNode) S.savEl.parentNode.removeChild(S.savEl);
        S.savEl = null;
        var k = S.savKeret();
        if (k && !k.children.length) S.dock(false);
    };
    S.savAllapot = function () {
        if (!S.savEl) return;
        var l = S.lathato();
        S.savEl.classList.toggle('focus', l);
        S.savEl.classList.toggle('minimized', !l);
    };
    S.munkaIkon = function (id, x, y) {
        var jl = window.JobList && JobList.getJobById(id);
        var r = jl && jl.shortname;
        var kat = x != null ? ' data-munkaablak="' + id + '" data-x="' + x + '" data-y="' + y + '" title="Munkaablak megnyitása"' : '';
        var ikon = r ? '<img class="ikon' + (kat ? ' kat' : '') + '" loading="lazy" alt=""' + kat + ' src="' + esc(CDN + 'jobs/' + r + '.png') + '">'
            : '<span class="ikon ures' + (kat ? ' kat' : '') + '"' + kat + '></span>';
        if (x == null) return ikon;
        return '<span class="ikw">' + ikon + '<button type="button" class="terk" data-terkep="1" data-x="' + x + '" data-y="' + y + '" title="Mutasd a térképen" aria-label="Mutasd a térképen">' +
            '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1a3.5 3.5 0 0 0-3.5 3.5C2.5 7.3 6 11 6 11s3.5-3.7 3.5-6.5A3.5 3.5 0 0 0 6 1z" fill="#a0301c"/><circle cx="6" cy="4.5" r="1.3" fill="#fbf5e6"/></svg></button></span>';
    };
    S.terkepre = function (x, y) {
        try { GameMap.center(x, y); } catch (e) { uzen('A térkép nem mozdítható oda.', true); }
    };
    S.munkaablak = function (id, x, y) {
        S.hatra();
        var ok = false;
        try {
            if (window.JobWindow && typeof JobWindow.open === 'function') { JobWindow.open(id, x, y); ok = true; }
            else if (GameMap.JobHandler && typeof GameMap.JobHandler.openJob === 'function') { GameMap.JobHandler.openJob(id, { x: x, y: y }); ok = true; }
        } catch (e) { ok = false; }
        if (ok) setTimeout(S.hatra, 0);
        else uzen('A munkaablak nem nyitható meg.', true);
    };
    S.SZORZO_MAX = 1000;
    S.bonusz = { xp: 1, penz: 1 };
    S.pontSzorzo = 1;
    var IDO = ['short', 'middle', 'long'], IDONEV = { short: '15 mp', middle: '10 p', long: '1 ó' };
    var RANG = ['', 'ezüst', 'arany'];
    S.beall = { ful: 'osszes', nezet: 'jelen', ido: 'short', arany: true, ezust: true, csak: false, kiv: [], hely: null, magas: null, mezo: 'tav', irany: 1 };
    S.allapot = { szPont: {} };
    S.keres = '';
    S.ajanlNyit = false;
    S.mert = {};
    S.esemeny = null;
    S.bonuszJelolt = null;
    S.karakterBuff = null;
    S.szettek = null;
    S.szettNap = null;
    S.szettIdo = null;
    S.szettBe = null;
    S.felulet = null;
    S.elo = { xp: {}, sz: {}, p: {}, biztos: {} };
    S.eloV = 0;
    S.kulcs = function () {
        var k = (window.Character && (Character.playerId || Character.name)) || 'ismeretlen';
        return 'smcz-aranyaso:' + location.host + ':' + k;
    };
    S.eloKulcs = function () { return S.kulcs() + ':tanult'; };
    S.ment = function () { try { localStorage.setItem(S.kulcs(), JSON.stringify(S.beall)); } catch (e) { } };
    S.olvas = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
    S.betolt = function () {
        var v = S.olvas(S.kulcs()), b = S.beall, szamE = function (x) { return x != null && isFinite(Number(x)); };
        if (v && typeof v === 'object') {
            b.ful = v.ful === 'kiv' ? 'kiv' : 'osszes';
            b.nezet = v.nezet === 'legjobb' ? 'legjobb' : 'jelen';
            b.ido = IDO.indexOf(v.ido) >= 0 ? v.ido : 'short';
            b.arany = v.arany !== false; b.ezust = v.ezust !== false; b.csak = v.csak === true;
            b.kiv = Array.isArray(v.kiv) ? v.kiv.filter(function (k, i, t) { return /^\d+-\d+-\d+$/.test(String(k)) && t.indexOf(k) === i; }) : [];
            b.hely = v.hely && szamE(v.hely.x) && szamE(v.hely.y) ? { x: Number(v.hely.x), y: Number(v.hely.y) } : null;
            b.magas = szamE(v.magas) && Number(v.magas) > 0 ? Number(v.magas) : null;
            b.mezo = ['nev', 'xp', 'szerencse', 'penz', 'mot', 'tav'].indexOf(v.mezo) >= 0 ? v.mezo : 'tav';
            b.irany = v.irany === -1 ? -1 : 1;
        }
        S.eloBetolt();
        S.ruhatarBetolt();
        S.bonuszMentett();
        if (!S.esemeny) S.esemeny = { xp: 0, penz: 0, pont: 0, szer: 0 };
        S.bonusz = { xp: Math.max(S.bonusz.xp, 1 + S.esemeny.xp / 100), penz: Math.max(S.bonusz.penz, 1 + S.esemeny.penz / 100) };
        S.szettekMentett();
    };
    S.idoAdat = function (k) {
        var d = (window.JobList && JobList.getDurations && JobList.getDurations()) || {}, x = d[k] || {};
        return { mp: Number(x.duration) || { short: 15, middle: 600, long: 3600 }[k], szint: Number(x.requirement) || 0 };
    };
    S.idoKesz = function (k) { return k === 'short' || Character.level >= S.idoAdat(k).szint; };
    S.idoK = function () { return S.idoKesz(S.beall.ido) ? S.beall.ido : 'short'; };
    S.idoI = function () { return IDO.indexOf(S.idoK()); };
    S.kerDb = 0;
    S.tolt = false;
    S.toltJegy = 0;
    S.toltMi = '';
    var MAX_VAR = 60000;
    var szunet = function (fn) { setTimeout(fn, 1000 + Math.floor(Math.random() * 2000)); };
    S.ker = function (indit, kesz) {
        var vege = false, ido;
        var ki = vedett(function (r) { if (vege) return; vege = true; clearTimeout(ido); kesz(r && !r.error ? r : null); }, 'kérés válasza');
        ido = setTimeout(function () { ki(null); }, MAX_VAR);
        S.kerDb++;
        try {
            var x = indit(ki);
            if (x && typeof x.fail === 'function') x.fail(function () { ki(null); });
        } catch (e) { belsoHiba('kérés', e); ki(null); }
    };
    S.terkep = { nap: null, ido: '', lista: [], hiany: 0 };
    S.terkepKulcs = function () { return S.kulcs() + ':terkep'; };
    S.terkepMentett = function () {
        var v = S.olvas(S.terkepKulcs());
        if (!v || v.v !== 1 || !Array.isArray(v.lista)) return;
        var l = v.lista.filter(function (q) { return Array.isArray(q) && q.length === 4 && q.every(function (n) { return isFinite(Number(n)); }); })
            .map(function (q) { return { id: Number(q[0]), x: Number(q[1]), y: Number(q[2]), rang: Number(q[3]) === 2 ? 2 : 1 }; });
        if (l.length) S.terkep = { nap: String(v.nap), ido: String(v.ido || ''), lista: l, hiany: Number(v.hiany) || 0 };
    };
    S.terkepMent = function () {
        var t = S.terkep;
        localStorage.setItem(S.terkepKulcs(), JSON.stringify({ v: 1, nap: t.nap, ido: t.ido, hiany: t.hiany, lista: t.lista.map(function (p) { return [p.id, p.x, p.y, p.rang]; }) }));
    };
    S.helyRang = function (r) {
        var rang = r.is_gold ? 2 : (r.is_silver ? 1 : 0), d = r.durations[r.durations.length - 1] || {};
        if (rang && d.money > 0 && (d.money + (d.featured_money || 0)) / d.money < S.bonusz.penz * 1.25) return 0;
        return rang;
    };
    S.helyMeres = function (id, x, y, r) {
        if (!S.terkepMai() || !(id > 0) || !isFinite(x) || !isFinite(y)) return;
        var rang = S.helyRang(r), l = S.terkep.lista, k = id + '-' + x + '-' + y;
        var volt = l.filter(function (p) { return p.id === id && p.x === x && p.y === y; })[0];
        if ((volt ? volt.rang : 0) === rang) return;
        if (!rang) {
            S.terkep.lista = l.filter(function (p) { return p !== volt; });
            if (S.kivE(k)) { S.beall.kiv = S.beall.kiv.filter(function (q) { return q !== k; }); S.ment(); }
        } else if (volt) volt.rang = rang;
        else l.push({ id: id, x: x, y: y, rang: rang });
        S.helyValt = true;
        try { S.terkepMent(); } catch (e) { }
    };
    S.helyValt = false;
    S.terkepMai = function () { return S.terkep.lista.length > 0 && S.terkep.nap === S.jatekNap(); };
    var BLOKK = 6, ADAG = 300;
    S.terkepOlvas = function (cd, talalt, volt) {
        ['static', 'dynamic'].forEach(function (resz) {
            var r = cd[resz] || {};
            Object.keys(r).forEach(function (s) {
                Object.keys(r[s] || {}).forEach(function (x) {
                    Object.keys(r[s][x] || {}).forEach(function (y) {
                        volt[Math.floor(x / BLOKK) + '-' + Math.floor(y / BLOKK)] = true;
                        if (resz !== 'dynamic') return;
                        var t = r[s][x][y] || {};
                        Object.keys(t).forEach(function (i) {
                            var o = t[i] && t[i][1];
                            if (!o || o.job_id == null || !(o.gold || o.silver)) return;
                            talalt[o.job_id + '-' + o.x + '-' + o.y] = { id: Number(o.job_id), x: Number(o.x), y: Number(o.y), rang: o.gold ? 2 : 1 };
                        });
                    });
                });
            });
        });
    };
    S.terkepBetolt = function (kesz) {
        var nap = S.jatekNap();
        S.toltMi = 'Térkép betöltése...';
        S.ker(function (cb) { return Ajax.get('map', 'get_minimap', {}, cb); }, function (r) {
            var gr = r && r.job_groups, blokk = {};
            if (!gr) { S.hiba = 'A térkép nem töltődött be. A Frissítés gombbal újra próbálhatod.'; kesz(false); return; }
            Object.keys(gr).forEach(function (g) {
                (gr[g] || []).forEach(function (p) {
                    var x = Math.floor(p[0] / GameMap.tileSize / BLOKK), y = Math.floor(p[1] / GameMap.tileSize / BLOKK);
                    blokk[x + '-' + y] = [x * BLOKK, y * BLOKK];
                });
            });
            var talalt = {}, volt = {}, potlas = false;
            var adagol = function (kulcsok) {
                var ki = [];
                for (var i = 0; i < kulcsok.length; i += ADAG) ki.push(kulcsok.slice(i, i + ADAG).map(function (k) { return blokk[k]; }));
                return ki;
            };
            var adagok = adagol(Object.keys(blokk));
            var egy = function () {
                var a = adagok.shift();
                if (!a) {
                    var hiany = Object.keys(blokk).filter(function (k) { return !volt[k]; });
                    if (hiany.length && !potlas) { potlas = true; adagok = adagol(hiany); szunet(egy); return; }
                    var l = Object.keys(talalt).map(function (k) { return talalt[k]; });
                    if (!l.length) { S.hiba = 'A térképen nem jött arany vagy ezüst jelölés. A Frissítés gombbal újra próbálhatod.'; kesz(false); return; }
                    S.terkep = { nap: nap, ido: ora(new Date()).slice(0, 5), lista: l, hiany: hiany.length };
                    try {
                        S.terkepMent();
                    } catch (e) { }
                    S.beall.kiv = S.beall.kiv.filter(function (k) { return !!talalt[k]; });
                    S.ment();
                    kesz(true);
                    return;
                }
                S.ker(function (cb) { return Ajax.get('map', 'get_complete_data', { tiles: JSON.stringify(a) }, cb); }, function (cd) {
                    if (!cd) { S.hiba = 'A térkép egy része nem töltődött be. A Frissítés gombbal újra próbálhatod.'; kesz(false); return; }
                    S.terkepOlvas(cd, talalt, volt);
                    if (adagok.length) szunet(egy); else egy();
                });
            };
            szunet(egy);
        });
    };
    S.mot = { nap: '', m: {}, sor: {}, fix: false };
    S.motJel = 0;
    S.motKulcs = function () { return S.kulcs() + ':motivacio'; };
    S.motMent = function () { try { localStorage.setItem(S.motKulcs(), JSON.stringify(S.mot)); } catch (e) { } };
    S.motBetolt = function () {
        var v = S.olvas(S.motKulcs()), ob = function (x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
        if (!v || typeof v.nap !== 'string') return;
        S.mot = { nap: v.nap, m: {}, sor: ob(v.sor), fix: v.fix === true };
        Object.keys(ob(v.m)).forEach(function (id) { var a = v.m[id]; if (a && isFinite(Number(a.v)) && a.v >= 0 && a.v <= 100) S.mot.m[id] = a; });
    };
    S.motMai = function () { return S.mot.nap === S.jatekNap(); };
    S.motUjNap = function () { if (!S.motMai()) { S.mot.nap = S.jatekNap(); S.mot.m = {}; } };
    S.motAdat = function (id) { return S.motMai() ? S.mot.m[id] || null : null; };
    S.motE = function (id) { var a = S.motAdat(id); return a ? a.v : null; };
    var lepcso = function (m) { return m == null ? 1 : Math.ceil(m / 25) / 4; };
    S.motLep = function (id) { return lepcso(S.motE(id)); };
    var motSzam = function (r) { var m = Math.round(Number(r && r.motivation) * 100); return r && typeof r.motivation === 'number' && m >= 0 && m <= 100 ? m : null; };
    var energia = function (mp) { mp = Number(mp) || 0; return mp >= 3600 ? 12 : (mp >= 600 ? 5 : (mp > 0 ? 1 : 0)); };
    var sorAdat = function (d) { return d && d.job && d.job.id != null ? { id: Number(d.job.id), e: energia(d.duration), v: Number(d.date_done) || 0 } : null; };
    var motVege = function (x, ido) {
        var a = S.motAdat(x.id);
        if (!a) return;
        a.veg += x.e; a.u = ido; a.e = x.e;
        if (S.mot.fix) return;
        var le = Math.min(a.v, x.e);
        a.v -= le; a.le += le;
    };
    S.motSor = function () {
        var q = (window.TaskQueue && TaskQueue.queue) || [], bent = {}, valt = false, ido = Date.now();
        [].forEach.call(q, function (t) {
            var d = t && t.type === 'job' && t.queueId ? sorAdat(t.data) : null, r = d && S.mot.sor[t.queueId];
            if (!d) return;
            bent[t.queueId] = true;
            if (r && Math.abs(r.v - d.v) < 500) return;
            S.mot.sor[t.queueId] = d;
            valt = true;
        });
        Object.keys(S.mot.sor).forEach(function (k) {
            var r = S.mot.sor[k];
            if (bent[k] || Math.abs(r.v - ido) < 5000) return;
            if (r.v < ido && !r.kesz) motVege(r, r.v);
            delete S.mot.sor[k];
            valt = true;
        });
        return valt;
    };
    S.motFrissul = function () { S.motMent(); S.kesobb(); };
    var motAllit = function (id, m, ido) {
        var r = S.mot.m[id], a = { v: m, sz: m, t: ido, le: 0, ny: 0, veg: 0, u: 0, e: 0 };
        if (r && r.sz != null && r.veg > 0) {
            var friss = ido - r.u < 3000 ? r.e : 0;
            if (m === r.sz && r.veg > friss) S.mot.fix = true;
            else if (m === r.sz && !S.mot.fix) { a.veg = r.veg; a.u = r.u; a.e = r.e; a.le = Math.min(m, friss); a.v = m - a.le; }
            else if (m > 0 && m < r.sz) S.mot.fix = false;
        }
        S.mot.m[id] = a;
    };
    S.motValasz = function (szamok) {
        var ido = Date.now();
        S.motUjNap();
        S.motSor();
        Object.keys(S.mot.sor).forEach(function (k) { var r = S.mot.sor[k]; if (r.id in szamok && r.v < ido - 1500) r.kesz = true; });
        Object.keys(szamok).forEach(function (id) { motAllit(id, szamok[id], ido); });
        S.motMent();
    };
    S.motJelzes = function (d) {
        if (!d) { S.motJel = Date.now(); return; }
        var x = sorAdat(d), volt = false;
        if (!x) return;
        S.motSor();
        Object.keys(S.mot.sor).some(function (q) {
            var r = S.mot.sor[q];
            if (r.id !== x.id || r.v !== x.v) return false;
            volt = r.kesz === true;
            r.kesz = true;
            return true;
        });
        if (!volt) motVege(x, Date.now());
        S.motFrissul();
    };
    S.motTargy = function (id) {
        var volt = S.motJel && Date.now() - S.motJel < 2000, t = ItemManager.get(id), n = 0;
        S.motJel = 0;
        if (!volt || !S.motMai()) return;
        [].concat((t && t.usebonus) || []).forEach(function (x) { var m = String(x).match(/^\s*Munka motiváció növelése:\s*\+?(\d+)\s*%/); if (m) n = Number(m[1]); });
        Object.keys(S.mot.m).forEach(function (k) {
            var a = S.mot.m[k], uj = Math.min(100, a.v + n);
            if (a.v < 100 && (!n || typeof t.cooldown !== 'number')) a.q = true;
            a.ny += uj - a.v; a.v = uj; a.sz = null; a.veg = 0;
        });
        S.motFrissul();
    };
    S.ml = null;
    S.mlKulcs = function () { return S.kulcs() + ':munkalista'; };
    S.mlMai = function () { return !!S.ml && S.ml.nap === S.jatekNap(); };
    S.mlMentett = function () {
        var v = S.olvas(S.mlKulcs());
        if (v && typeof v.nap === 'string' && v.jobs && typeof v.jobs === 'object') S.ml = v;
    };
    var harom = function (d, a, b) { return IDO.map(function (k, i) { var x = d && d[i]; return x ? (Number(x[a]) || 0) + (Number(x[b]) || 0) : 0; }); };
    var szerencseE = function (r) { return Array.isArray(r.minMaxItemVal) && isFinite(Number(r.minMaxItemVal[1])) ? Math.round(Number(r.minMaxItemVal[1])) : null; };
    S.mlValasz = function (r) {
        if (!r || r.error || !r.jobs || typeof r.jobs !== 'object') return false;
        S.esemenyFrissit();
        var jobs = {}, mot = {}, db = 0;
        Object.keys(r.jobs).forEach(function (id) {
            var j = r.jobs[id];
            if (!j || !j.durations) return;
            jobs[id] = { mp: Number(j.jobSkillPoints) || 0, xp: harom(j.durations, 'xp', 'featured_xp'), p: harom(j.durations, 'money', 'featured_money'), sz: szerencseE(j), mo: motSzam(j) };
            if (jobs[id].mo != null) mot[id] = jobs[id].mo;
            db++;
        });
        if (!db) return false;
        S.ml = { nap: S.jatekNap(), ev: S.esemenyPont(), ruha: S.ruhaJel(), szj: S.szerJel(), jobs: jobs };
        try { localStorage.setItem(S.mlKulcs(), JSON.stringify(S.ml)); } catch (e) { }
        S.motValasz(mot);
        S.eloMunkalistabol();
        return true;
    };
    S.sajatKeres = false;
    S.mlBetolt = function (kesz) {
        S.toltMi = 'Munkák adatainak betöltése...';
        S.ker(function (cb) {
            S.sajatKeres = true;
            try { return Ajax.remoteCallMode('work', 'index', {}, cb); } finally { S.sajatKeres = false; }
        }, function (r) {
            var ok = S.mlValasz(r);
            if (!ok) S.hiba = 'A munkák adatai nem töltődtek be. A Frissítés gombbal újra próbálhatod.';
            kesz(ok);
        });
    };
    S.szettValasz = function (r) {
        if (!r || r.error || !Array.isArray(r.data)) return false;
        S.szettek = r.data.slice();
        S.szettNap = S.jatekNap();
        S.szettIdo = Date.now();
        S.szettekMent();
        return true;
    };
    S.szettKell = function () {
        return S.beall.nezet === 'legjobb' && !S.szettMai();
    };
    S.szettMai = function () {
        if (S.szettNativ()) { S.szettAtvesz(); return true; }
        return S.szettNap === S.jatekNap();
    };
    S.szettBetolt = function (kesz) {
        S.toltMi = 'Mentett szettek betöltése...';
        S.ker(function (cb) {
            S.sajatKeres = true;
            try { return Ajax.remoteCallMode('inventory', 'show_equip', {}, cb); } finally { S.sajatKeres = false; }
        }, function (r) {
            var ok = S.szettValasz(r);
            if (!ok) S.hiba = 'A mentett szettek nem töltődtek be. A Felszerelés kezelő megnyitása is betölti őket.';
            kesz(ok);
        });
    };
    S.betoltSor = function (eroltet) {
        if (S.foglalt()) { S.betoltVar = true; return; }
        if (S.tolt) return;
        var lep = [], jegy = ++S.toltJegy;
        if (eroltet || !S.terkepMai()) lep.push(S.terkepBetolt);
        if (eroltet || !S.mlMai()) lep.push(S.mlBetolt);
        if (S.szettKell()) lep.push(S.szettBetolt);
        if (!lep.length) return;
        S.tolt = true;
        S.hiba = '';
        var kov = function () {
            if (jegy !== S.toltJegy) return;
            if (!lep.length || !S.felulet) { S.tolt = false; S.toltMi = ''; S.frissit(); if (S.felulet && S.szettKell() && !S.hiba) S.betoltSor(false); return; }
            lep.shift()(function (ok) {
                if (!ok) lep = [];
                S.frissit();
                if (lep.length) szunet(kov); else kov();
            });
            S.frissit();
        };
        kov();
    };
    S.oltozes = null;
    S.betoltVar = false;
    var OLTOZ_MS = 15000;
    S.foglalt = function () { return !!(S.oltozes || S.felv); };
    S.sorGond = function (idk) {
        var k = MR.kotesekEpitese(MR.rajtamIdk()), v = k.length ? MR.legkisebbTobblet(idk, k) : null;
        return v && v.tobblet < 0 ? 'A sorban lévő munkához (' + esc(v.munka.nev) + ') ebben a ruhában nem lenne elég munkapontod (' + szam(v.munka.nehezseg + v.tobblet) + ', kell ' + szam(v.munka.nehezseg) + ').' : '';
    };
    S.oltoztet = function (eid, gyors, kesz) {
        if (S.oltozes || (S.felv && !kesz)) return;
        if (S.tolt) { uzen('Várj egy kicsit, a betöltés még tart.'); return; }
        var sz = (S.szettLista() || []).filter(function (q) { return String(q.equip_manager_id) === String(eid); })[0], E = window.EquipManager;
        var ids = sz ? S.szettTargyak(sz) : [];
        if (!ids.length || !E || typeof E.switchEquip !== 'function') { uzen('Ez a szett már nincs meg a játékban.', true); S.frissit(); return; }
        if (S.rajtaVan(ids)) { uzen('Már rajtad van: ' + esc(sz.name)); S.frissit(); return; }
        var gond = S.sorGond(MR.teljesOsszeallitas(ids));
        if (gond) { uzen(gond, true); return; }
        var o = S.oltozes = { ids: ids, nev: sz.name, gyors: gyors, kesz: kesz, ruha: S.ruhaJel(), lista: null };
        if (!Array.isArray(E.list) && Array.isArray(S.szettek)) { o.lista = { volt: E.list }; E.list = S.szettBe = S.szettek.slice(); }
        o.ido = setTimeout(function () { S.oltozVege(true); }, OLTOZ_MS);
        S.kerDb++;
        S.frissit();
        try { E.switchEquip(sz.equip_manager_id); } catch (e) { belsoHiba('szettváltás', e); S.oltozVege(true); }
    };
    S.oltozVege = function (lejart) {
        var o = S.oltozes;
        if (!o) return;
        var jo = S.rajtaVan(o.ids);
        if (!jo && !lejart && S.ugyanazARuha(o.ruha, S.ruhaJel())) return;
        S.oltozes = null;
        clearTimeout(o.ido);
        if (o.lista && EquipManager.list === S.szettBe) { EquipManager.list = o.lista.volt; S.szettBe = null; }
        if (!jo) uzen('A szettváltás (' + esc(o.nev) + ') ' + (lejart ? 'nem fejeződött be.' : 'mást adott rád, mint ami itt szerepel.') + ' Ha a szettet más eszközön módosítottad vagy törölted, nyisd meg egyszer a Felszerelés kezelőt.', true);
        else if (o.gyors) uzen('Felvetted a leggyorsabb szettedet: ' + esc(o.nev));
        S.frissit();
        if (o.kesz) { o.kesz(jo); return; }
        S.potolBetolt();
    };
    S.potolBetolt = function () { if (S.betoltVar) { S.betoltVar = false; if (S.lathato()) S.betoltSor(false); } };
    S.felv = null;
    S.bub = null;
    S.mentTipp = false;
    var DARAB_MS = [600, 1200];
    var helyenkent = function (idk) { var o = {}; idk.forEach(function (id) { var t = ItemManager.get(id); if (t) o[t.type] = id; }); return o; };
    S.elter = function (honnan, hova) { var a = helyenkent(honnan), b = helyenkent(hova); return Object.keys(b).filter(function (k) { return a[k] != b[k]; }); };
    S.felvTerv = function (idk) {
        if (!S.megvan(idk)) return { hiba: 'Ennek a ruhának egy darabja már nincs nálad. A Teljes ruhatár gomb újraszámolja.' };
        var rajta = MR.rajtamIdk(), n = S.elter(rajta, idk).length, l = [{ szett: null, db: n, keres: n }], gond = S.sorGond(idk);
        if (gond) return { hiba: gond };
        if (!n) return { szett: null, db: 0, keres: 0 };
        (S.szettLista() || []).forEach(function (sz) {
            var ids = S.szettTargyak(sz);
            if (!ids.length || S.rajtaVan(ids) || !S.megvan(ids)) return;
            var ruha = MR.teljesOsszeallitas(ids), db = S.elter(ruha, idk).length;
            if (1 + db < n) l.push({ szett: sz, db: db, keres: 1 + db, ruha: ruha });
        });
        l.sort(function (a, b) { return a.keres - b.keres; });
        var k = MR.kotesekEpitese(rajta);
        if (!k.length) return l[0];
        for (var i = 0; i < l.length; i++) if (!l[i].szett ? MR.biztonsagosSorrend(idk, k).ok : !S.sorGond(l[i].ruha) && S.sorrendJo(l[i].ruha, idk, k)) return l[i];
        return { hiba: 'Nem lehet úgy átöltözni, hogy közben végig meglegyen a munkapont a sorban lévő munkához.' };
    };
    S.sorrendJo = function (honnan, hova, k) {
        var a = helyenkent(honnan), b = helyenkent(hova), hatra = S.elter(honnan, hova);
        while (hatra.length) {
            var jo = null;
            hatra.forEach(function (h) {
                var p = Object.assign({}, a); p[h] = b[h];
                var t = MR.legkisebbTobblet(Object.keys(p).map(function (x) { return p[x]; }), k).tobblet;
                if (!jo || t > jo.t) jo = { h: h, t: t, p: p };
            });
            if (jo.t < 0) return false;
            a = jo.p;
            hatra.splice(hatra.indexOf(jo.h), 1);
        }
        return true;
    };
    S.felvetel = function (idk) {
        if (S.foglalt()) return;
        if (S.tolt) { uzen('Várj egy kicsit, a betöltés még tart.'); return; }
        var t = S.felvTerv(idk);
        if (t.hiba) { uzen(t.hiba, true); return; }
        if (!t.keres) { S.bub = null; uzen('Ez a ruha már rajtad van.'); S.frissit(); return; }
        var f = S.felv = { ossz: t.keres, n: 0, mi: '', all: false, ido: null, idk: idk, fel: [], le: [], valasz: null };
        if (!t.szett) { S.felvDarabok(); if (S.felv) S.frissit(); return; }
        f.mi = t.szett.name;
        S.oltoztet(t.szett.equip_manager_id, false, function (jo) {
            if (!jo) { S.felvVege(true); return; }
            f.n++;
            S.felvSzunet(S.felvDarabok);
        });
        if (!S.oltozes && S.felv === f && !f.n) S.felvVege(true);
    };
    S.felvSzunet = function (kov) {
        var f = S.felv;
        if (!f) return;
        if (f.all || f.n >= f.ossz) { S.felvVege(); return; }
        f.ido = setTimeout(function () { f.ido = null; if (S.felv === f) kov(); }, DARAB_MS[0] + Math.floor(Math.random() * (DARAB_MS[1] - DARAB_MS[0])));
        S.listaFrissit();
    };
    S.felvDarabok = function () {
        var f = S.felv, cel = helyenkent(f.idk), hatra = S.elter(MR.rajtamIdk(), f.idk), k = MR.kotesekEpitese(MR.rajtamIdk());
        if (k.length) {
            var b = MR.biztonsagosSorrend(f.idk, k);
            if (!b.ok) { S.felvVege('a sorban lévő munkához közben nem lenne elég munkapontod'); return; }
            hatra = b.sorrend;
        }
        f.ossz = f.n + hatra.length;
        var egy = function () {
            var h = hatra.shift(), id = cel[h], t = ItemManager.get(id), most = Wear.wear[h], hiba = '';
            if (!h) { S.felvVege(); return; }
            f.mi = t.name;
            S.listaFrissit();
            S.ker(function (cb) {
                return Ajax.remoteCall('inventory', 'carry', { item_id: id, last_inv_id: Bag.getLastInvId() }, function (r) {
                    if (r && r.error) hiba = typeof r.error === 'string' ? r.error : String(r.msg || '');
                    cb(r);
                });
            }, function (r) {
                if (S.felv !== f) return;
                if (!r) { S.felvVege(t.name + (hiba ? ': ' + hiba : ' felvételére nem jött jó válasz')); return; }
                f.valasz = r; f.fel.push(t); f.n++;
                if (most && most.obj) f.le.push(most.obj);
                S.felvSzunet(egy);
            });
        };
        egy();
    };
    S.felvVege = function (gond) {
        var f = S.felv;
        if (!f) return;
        clearTimeout(f.ido);
        S.felv = null;
        S.bub = null;
        if (f.valasz) MR.lezarasAlkalmaz(f.valasz, f.fel, f.le);
        if (gond && gond !== true) uzen('Az öltözés leállt (' + f.n + ' / ' + f.ossz + '): ' + esc(gond), true);
        else if (!gond && f.n < f.ossz) uzen('Az öltözés megállítva: ' + f.n + ' / ' + f.ossz + '.');
        else if (!gond) {
            uzen('Felvetted a jobb ruhát.' + (f.fel.length > 1 && !S.mentTipp ? ' Ha elmented a Felszerelés kezelőben, legközelebb egy lépésben átöltözöl.' : ''));
            if (f.fel.length > 1) S.mentTipp = true;
        }
        S.frissit();
        S.potolBetolt();
    };
    S.felvAll = function () {
        var f = S.felv;
        if (!f) return;
        f.all = true;
        if (f.ido) S.felvVege(); else S.listaFrissit();
    };
    S.sebesseg = function (idk) {
        var ex = function (d) { return new west.item.BonusExtractor({ level: Character.level }, d); }, ride = 0, ms = 0, szaz = 0, szettek = {};
        var bonusz = function (x, b) {
            ride += Number((x.getAffectedSkills(b) || {}).ride) || 0;
            var kar = b.type === 'character', t = kar ? b.bonus : b;
            if (!t || (t.type !== 'speed' && t.type !== 'ms')) return;
            var v = Number(kar ? x.getCharacterItemValue(b) : x.getValue(b)) || 0;
            if (x.keyDescMapping && t.type in x.keyDescMapping) v = Math.round(100 * v);
            if (t.type === 'speed') szaz += v; else ms += v;
        };
        idk.forEach(function (id) {
            var d = ItemManager.get(id);
            if (!d) return;
            if (d.set) (szettek[d.set] = szettek[d.set] || []).push(id);
            if (d.usebonus || d.action || JobList.dropsItem(d.item_id)) return;
            if (d.speed) ms += Math.round(1 / d.speed * 100 - 100);
            var b = d.bonus || {}, x = ex(d.getItemLevel());
            Object.keys(b.attributes || {}).forEach(function (a) { if (CharacterSkills.getSkillKeys4Attribute(a).indexOf('ride') >= 0) ride += Number(b.attributes[a]) || 0; });
            ride += Number((b.skills || {}).ride) || 0;
            (b.item || []).forEach(function (q) { bonusz(x, q); });
        });
        Object.keys(szettek).forEach(function (k) {
            var l = west.storage.ItemSetManager.get(k), x = ex();
            if (l) (new west.item.ItemSet({ key: k, items: szettek[k], bonus: l.bonus }).getMergedStages() || []).forEach(function (q) { bonusz(x, q); });
        });
        return Math.round((100 + ride + ms + (Number(CharacterSkills.getSkill('ride').points) || 0)) * (1 + szaz / 100));
    };
    S.gyorsSzett = function () {
        var leg = null, most = S.sebesseg(MR.rajtamIdk());
        (S.szettLista() || []).forEach(function (sz) {
            var ids = S.szettTargyak(sz);
            if (!ids.length) return;
            var v = S.sebesseg(MR.teljesOsszeallitas(ids)), rajta = S.rajtaVan(ids);
            if (!leg || v > leg.v || (v === leg.v && rajta && !leg.rajta)) leg = { sz: sz, v: v, rajta: rajta };
        });
        if (leg) leg.most = leg.rajta || leg.v <= most;
        return leg;
    };
    S.gyorsra = function () {
        if (S.foglalt()) return;
        if (S.tolt) { uzen('Várj egy kicsit, a betöltés még tart.'); return; }
        var valt = function () {
            var g = S.gyorsSzett();
            if (!g) uzen('Nincs mentett szetted.');
            else if (g.rajta) uzen('Már a leggyorsabb szetted van rajtad: ' + esc(g.sz.name));
            else if (g.most) uzen('A mentett szettjeid között nincs gyorsabb a mostani ruhádnál.');
            else S.oltoztet(g.sz.equip_manager_id, true);
        };
        if (S.szettMai()) { valt(); return; }
        S.tolt = true;
        S.hiba = '';
        S.szettBetolt(function (ok) {
            if (!ok || !S.felulet) { S.tolt = false; S.toltMi = ''; S.frissit(); return; }
            S.toltMi = 'Öltözés...';
            S.frissit();
            szunet(function () { S.tolt = false; S.toltMi = ''; S.frissit(); if (S.felulet) valt(); });
        });
        S.frissit();
    };
    S.gyorsCim = function () {
        if (!S.szettLista() || S.tolt) return 'A leggyorsabb mentett szetted felvétele';
        var g = S.gyorsSzett();
        return !g ? 'Nincs mentett szetted' : g.rajta ? 'A leggyorsabb szetted van rajtad: ' + g.sz.name : g.most ? 'A mostani ruhádnál nincs gyorsabb mentett szetted' : 'A leggyorsabb szetted felvétele: ' + g.sz.name;
    };
    S.hallgat = function () {
        if (!window.Ajax || typeof Ajax.remoteCallMode !== 'function' || S.hallgatKesz) return;
        S.hallgatKesz = true;
        var eredeti = Ajax.remoteCallMode;
        var uj = function (modul, akcio, param, cb) {
            var fn = null;
            if (typeof cb === 'function' && !S.sajatKeres) {
                if (modul === 'job' && akcio === 'job' && param) fn = function (r) { S.ablakValasz(param, r); };
                else if (modul === 'work' && akcio === 'index') fn = S.mlValasz;
                else if (modul === 'inventory' && akcio === 'show_equip') fn = S.szettValasz;
            }
            if (!fn) return eredeti.apply(this, arguments);
            var a = Array.prototype.slice.call(arguments);
            a[3] = function (r) {
                try { fn(r); S.kesobb(); } catch (e) { belsoHiba('válasz olvasása', e); }
                return cb.apply(this, arguments);
            };
            return eredeti.apply(this, a);
        };
        Object.keys(eredeti).forEach(function (k) { if (!(k in uj)) uj[k] = eredeti[k]; });
        bekotott.add(uj);
        Ajax.remoteCallMode = uj;
    };
    S.ablakValasz = function (p, r) {
        if (!r || r.error || !Array.isArray(r.durations) || !r.durations[0]) return;
        var id = Number(p.jobId), d = r.durations, mp = Number(r.jobSkillPoints), sz = szerencseE(r), mo = motSzam(r), egy = {};
        if (id > 0 && mo != null) { egy[id] = mo; S.motValasz(egy); }
        S.esemenyFrissit();
        if (id > 0 && isFinite(mp)) S.allapot.szPont[id] = { p: mp, ruha: S.ruhaJel(), ev: S.esemenyPont() };
        S.mert[id + '-' + Number(p.x) + '-' + Number(p.y)] = { xp: harom(d, 'xp', 'featured_xp'), p: harom(d, 'money', 'featured_money'), sz: sz, ruha: S.ruhaJel(), jel: S.szorzoJel(), lep: lepcso(mo) };
        S.helyMeres(id, Number(p.x), Number(p.y), r);
        var jl = JobList.getJobById(id), h = jl ? S.pontHanyados(mp, jl.calcJobPoints(), S.viseltFix(id)) : null;
        if (h) S.pontSzorzoAllit([h]);
        var hely = r.is_gold ? 2 : r.is_silver ? 1.5 : 0, egyutt = S.mert[id + '-' + Number(p.x) + '-' + Number(p.y)];
        S.eloMeres(id, harom(d, 'xp'), harom(d, 'money'), sz, true, mp, false, mo, hely ? { m: hely, xp: S.bonusz.xp === 1 ? egyutt.xp : [], p: S.bonusz.penz === 1 ? egyutt.p : [] } : null);
        if (lepcso(mo) === 1 && !r.is_gold && !r.is_silver && d[0].xp > 0 && d[0].money > 0) S.bonuszJelolj(id, (d[0].xp + (d[0].featured_xp || 0)) / d[0].xp, (d[0].money + (d[0].featured_money || 0)) / d[0].money);
    };
    S.kesobbIdo = null;
    S.kesobb = function () {
        if (!S.lathato() || S.kesobbIdo) return;
        S.kesobbIdo = setTimeout(function () { S.kesobbIdo = null; if (S.helyValt) { S.helyValt = false; S.frissit(); } else S.listaFrissit(); }, 300);
    };
    S.szorzoJel = function () { var k = S.karakterBuff || {}; return [S.bonusz.xp, S.bonusz.penz, S.pontSzorzo, k.xp, k.penz, k.szer].join('/'); };
    S.nyitott = function (id) {
        var jl = window.JobList && JobList.getJobById(id);
        if (!jl) return false;
        if (S.kliensNyitott(jl)) return true;
        var n = Number(jl.malus), most = S.ruhaJel(), ev = S.esemenyPont(), sp = S.allapot.szPont[id], m = S.ml && S.ml.jobs[id];
        if (sp && sp.ev === ev && S.ugyanazARuha(sp.ruha, most)) return sp.p > n;
        if (m && S.ml.ev === ev && S.ugyanazARuha(S.ml.ruha, most)) return m.mp > n;
        return ev > 0 && S.szerverPontBecsul(jl.calcJobPoints(), S.viseltFix(id)) > n;
    };
    var alapSav = function (egesz, f, hely, m) {
        var a = (egesz - 1) / f, b = egesz / f;
        if (hely > 0) {
            var a2 = Math.max(a, (hely - 1) / (f * m)), b2 = Math.min(b, hely / (f * m));
            if (a2 * (1 + 1e-6) < b2) { a = a2; b = b2; }
        }
        return [a * (1 + 1e-9) + 1e-9, b * (1 - 1e-9)];
    };
    var kozosSav = function (r, q) { var a = Math.max(r[0], q[0]), b = Math.min(r[1], q[1]); return a <= b ? [a, b] : null; };
    S.penzPont = function (k, mp, sav, biztos) {
        var regi = (S.elo.p[k] || []).filter(function (q) { return Math.abs(q[0] - mp) < 0.5; })[0], kozos = regi && regi.length > 4 ? kozosSav([regi[3], regi[4]], sav) : null;
        if (kozos) { sav = kozos; biztos = biztos || !!regi[2]; }
        var v = (sav[0] + sav[1]) / 2;
        S.eloPont(S.elo.p, k, mp, v, biztos);
        S.elo.p[k].forEach(function (q) { if (q[0] === mp && q[1] === v && q.length === 3) q.push(sav[0], sav[1]); });
    };
    S.eloMeres = function (jobId, xp, penz, szerencse, biztos, mpSzerver, nemMent, mot, ossz) {
        var lep = lepcso(mot), szel = mot === 50 || mot === 25;
        var a = S.eloAlap(jobId);
        if (!a) return;
        var mp = isFinite(Number(mpSzerver)) && mpSzerver > 0 ? Number(mpSzerver) : S.szerverPontBecsul(a.mp, a.ruha.fix);
        var f = MR.tapasztalatResz(MR.fokozat(mp, a.job.nehezseg)) * (1 + a.ruha.exp + S.kbXp()) * lep;
        IDO.forEach(function (n, i) {
            var k = jobId + ':' + i;
            if (xp[i] > 0 && f > 0 && !(szel && S.elo.xp[k])) {
                var uj = alapSav(xp[i], f, ossz && ossz.xp[i], ossz && ossz.m), r = S.elo.xp[k], kozos = r && kozosSav(r, uj);
                if (kozos) S.elo.xp[k] = kozos;
                else if (!r || biztos || !S.elo.biztos[k]) S.elo.xp[k] = uj;
                if (biztos) S.elo.biztos[k] = true;
            }
            if (penz[i] > 0 && lep > 0 && !(szel && (S.elo.p[k] || []).length)) S.penzPont(k, mp, alapSav(penz[i], (1 + a.ruha.penz + S.kbPenz()) * lep, ossz && ossz.p[i], ossz && ossz.m), biztos);
        });
        if (szerencse > 0) S.eloPont(S.elo.sz, jobId, mp, szerencse, biztos);
        Object.keys(S.eloTar.adat).forEach(function (k) { if (k.split(':')[0] == String(jobId)) delete S.eloTar.adat[k]; });
        S.eloV++;
        if (!nemMent) S.eloMent();
    };
    S.szerJel = function () { return [(S.esemeny ? S.esemeny.szer : 0) + (S.karakterBuff ? S.karakterBuff.szer : 0), S.bonusz.xp].join('/'); };
    S.szerVissza = function () {
        if (!S.ml || !S.ml.jobs || (S.ml.szj ? S.ml.szj !== S.szerJel() : S.ml.ev !== S.esemenyPont())) return;
        var volt = false;
        Object.keys(S.ml.jobs).forEach(function (id) {
            var j = S.ml.jobs[id], jl;
            if (S.elo.sz[id] || !(j.sz > 0) || !(j.mp > 0)) return;
            jl = JobList.getJobById(id);
            if (!jl || !(j.mp > Number(jl.malus) || Character.level >= jl.level)) return;
            S.eloPont(S.elo.sz, id, j.mp, j.sz, false);
            volt = true;
        });
        if (!volt) return;
        S.eloTar = { jel: null, adat: {} };
        S.eloV++;
        S.eloMent();
    };
    var esemenyAlap = S.esemenyFrissit;
    S.esemenyFrissit = function () { var v = esemenyAlap(); S.szerVissza(); return v; };
    S.eloMunkalistabol = function () {
        var jobs = S.ml.jobs, h = [];
        Object.keys(jobs).forEach(function (id) {
            try {
                var jl = JobList.getJobById(id), q = jl && S.pontHanyados(jobs[id].mp, jl.calcJobPoints(), S.viseltFix(id));
                if (q) h.push(q);
            } catch (e) { }
        });
        S.pontSzorzoAllit(h);
        Object.keys(jobs).forEach(function (id) {
            try { if (S.nyitott(id)) S.eloMeres(Number(id), jobs[id].xp, jobs[id].p, jobs[id].sz, false, jobs[id].mp || null, true, jobs[id].mo); } catch (e) { }
        });
        S.eloMent();
        S.eloTar = { jel: null, adat: {} };
    };
    S.penzKeplet = function (l, mp, kell) {
        if (!l || !l.length) return null;
        for (var i = 0; i < l.length; i++) if (Math.abs(l[i][0] - mp) < 0.5) return { v: l[i][1], jel: '' };
        var jo = l.filter(function (q) { return q[0] > kell && q[1] > 0; });
        if (!jo.length || !(mp > kell)) return S.eloGorbe(l, mp);
        var c = 0;
        jo.forEach(function (q) { c += q[1] / Math.pow(q[0] - kell, 0.05); });
        return { v: c / jo.length * Math.pow(mp - kell, 0.05), jel: '≈' };
    };
    S.eloJosol = function (jobId, idk, rang, a, i, lep) {
        var e = MR.pontosErtek(idk, a.job.skills, jobId), mp = S.szerverPontBecsul(a.alap + e.lp, e.fix), kulcs = jobId + ':' + i;
        var ki = { mp: mp, lehet: !a.job.mpKell || mp >= a.job.nehezseg, xp: null, xpJel: '', sz: null, szJel: '', p: null, pJel: '' };
        var m = rang == 2 ? 2 : (rang == 1 ? 1.5 : 1);
        if (lep == null) lep = 1;
        var x = S.elo.xp[kulcs];
        if (x) {
            var f = MR.tapasztalatResz(MR.fokozat(mp, a.job.nehezseg)) * (1 + e.exp + S.kbXp()) * lep;
            var t = function (alap) { return Math.ceil(alap * f * m - 1e-9); };
            var lo = t(x[0]), hi = t(x[1]);
            ki.xp = Math.round(t((x[0] + x[1]) / 2) * S.bonusz.xp);
            ki.xpJel = hi - lo > (S.bonusz.xp > 1 ? 0 : 1) ? '≈' : '';
        } else if (lep === 0) ki.xp = 0;
        var g = S.szerKeplet(S.elo.sz[jobId], mp, a.job.nehezseg - 1);
        if (g) { ki.sz = Math.round(g.v); ki.szJel = g.jel; }
        var gp = S.penzKeplet(S.elo.p[kulcs], mp, a.job.nehezseg);
        if (gp) {
            ki.p = Math.round(Math.ceil(gp.v * (1 + e.penz + S.kbPenz()) * lep * m - 1e-9) * S.bonusz.penz);
            ki.pJel = lep === 0 ? '' : gp.jel || S.bonusz.penz > 1 ? '≈' : '';
        } else if (lep === 0) ki.p = 0;
        return ki;
    };
    S.jelTar = { jel: null, adat: {} };
    S.jelenErtek = function (e, i) {
        var most = S.ruhaJel(), m = S.mert[e.k], lep = S.motLep(e.id);
        if (m && m.lep === lep && m.jel === S.szorzoJel() && S.ugyanazARuha(m.ruha, most)) return { xp: m.xp[i], xpJel: '', sz: m.sz, szJel: '', p: m.p[i], pJel: '' };
        var jel = JSON.stringify(most) + S.szorzoJel() + S.eloV + '/' + Character.level;
        if (S.jelTar.jel !== jel) S.jelTar = { jel: jel, adat: {} };
        var k = S.eloHely(e.id, e.rang, i);
        if (!(k in S.jelTar.adat)) {
            var a = S.eloAlap(e.id);
            S.jelTar.adat[k] = a ? S.eloJosol(e.id, MR.rajtamIdk(), e.rang, a, i, lep) : null;
        }
        return S.jelTar.adat[k];
    };
    S.eloHely = function (id, rang, i) { return id + ':' + rang + ':' + i + ':' + S.motLep(id); };
    S.eloJel = function () {
        return [Character.level, S.szorzoJel(), S.eloTeljes.db, JSON.stringify(S.ruhaJel()), S.szettJel()].join('#');
    };
    S.eloMunka = function (jobId, rang, i) {
        var a = S.eloAlap(jobId), lep = S.motLep(jobId), leg = a && S.eloValaszt(jobId, rang, i, a);
        if (!leg || lep === 1) return leg || null;
        [leg, leg.fel].forEach(function (l) { ['xp', 'sz', 'p'].forEach(function (c) { if (l[c]) l[c] = Object.assign({}, l[c], { k: S.eloJosol(jobId, l[c].idk, rang, a, i, lep) }); }); });
        if (lep === 0) { if (leg.xp) delete leg.fel.xp; if (leg.p) delete leg.fel.p; }
        return leg;
    };
    S.eloValaszt = function (jobId, rang, i, a) {
        var leg = { xp: null, sz: null, p: null, lehet: false, fel: {} };
        (S.szettLista() || []).forEach(function (sz) {
            var ids = S.szettTargyak(sz);
            if (!ids.length) return;
            var idk = MR.teljesOsszeallitas(ids), k = S.eloJosol(jobId, idk, rang, a, i);
            if (!k.lehet) return;
            leg.lehet = true;
            var o = { szett: sz, idk: idk, k: k };
            ['xp', 'sz', 'p'].forEach(function (c) { if (S.eloJobb(o, leg[c], c)) leg[c] = o; });
        });
        if (S.nyitott(jobId)) {
            var rajta = MR.rajtamIdk(), m = { most: true, idk: rajta, k: S.eloJosol(jobId, rajta, rang, a, i) };
            leg.lehet = true;
            ['xp', 'sz', 'p'].forEach(function (c) { if (S.eloJobb(m, leg[c], c)) leg[c] = m; });
        }
        var t = S.eloTeljesErvenyes() ? S.eloTeljes.tal[jobId] : null;
        if (!t) return leg;
        var jel = ['xp', 'sz', 'p'].filter(function (c) { return t[c] && S.megvan(t[c]); }).map(function (c) { return { c: c, idk: t[c], k: S.eloJosol(jobId, t[c], rang, a, i) }; })
            .filter(function (o) { return o.k.lehet; });
        jel.forEach(function (o) {
            var r = leg[o.c];
            if (o.c === 'p') return;
            if (!r || (o.c == 'xp' ? (o.k.xp != null && r.k.xp != null && o.k.xp > r.k.xp) : (o.k.mp > r.k.mp + 0.5))) leg.fel[o.c] = o;
        });
        var pj = null;
        jel.forEach(function (o) { if (o.k.p != null && (!pj || o.k.p > pj.k.p)) pj = o; });
        if (pj && (!leg.p || (leg.p.k.p != null && pj.k.p >= leg.p.k.p + 1))) leg.fel.p = pj;
        return leg;
    };
    S.eloHatterFut = false;
    S.eloHatter = function (lista) {
        if (S.eloHatterFut) return;
        S.eloHatterFut = true;
        var jel = S.eloTar.jel, n = 0;
        MR.memoKezd();
        var vege = function () { S.eloHatterFut = false; MR.memoVege(); S.listaFrissit(); };
        var lepes = function () {
            if (S.eloTar.jel !== jel) { vege(); return; }
            var t0 = Date.now();
            while (n < lista.length && Date.now() - t0 < 30) {
                var x = lista[n++], k = S.eloHely(x.id, x.rang, x.i);
                if (k in S.eloTar.adat) continue;
                try { S.eloTar.adat[k] = S.eloMunka(x.id, x.rang, x.i); } catch (e) { S.eloTar.adat[k] = null; }
            }
            if (n < lista.length) setTimeout(lepes, 15); else vege();
        };
        setTimeout(lepes, 0);
    };
    S.ruhatarBetolt = function () {
        var v = S.olvas(S.ruhatarKulcs()), tal = {};
        var jo = function (l) { return Array.isArray(l) && l.length > 0 && l.every(function (x) { return isFinite(Number(x)); }) ? l.map(Number) : null; };
        if (v && v.tal && typeof v.tal === 'object') Object.keys(v.tal).forEach(function (k) {
            tal[k] = {};
            ['xp', 'sz', 'p'].forEach(function (c) { var l = jo(v.tal[k] && v.tal[k][c]); if (l) tal[k][c] = l; });
        });
        S.eloTeljes.tal = tal;
        S.eloTeljes.db++;
    };
    S.eloTeljesIndit = function () {
        var T = S.eloTeljes, lat = {};
        if (T.fut) return;
        var idk = S.lista().map(function (e) { return e.id; }).filter(function (id) { if (lat[id]) return false; lat[id] = true; return true; });
        if (!idk.length) return;
        T.fut = true; T.kesz = 0; T.ossz = idk.length;
        var n = 0, rajz = Date.now();
        MR.memoKezd();
        var lepes = function () {
            var t0 = Date.now();
            while (n < idk.length && Date.now() - t0 < 30) {
                var id = idk[n++];
                try {
                    var a = S.eloAlap(id);
                    if (a) {
                        var r = {}, cs = MR.celSzett(a.job, a.alap, 'exp');
                        if (cs && cs.idk) r.xp = cs.idk;
                        cs = MR.celSzett(a.job, a.alap, 'penz');
                        if (cs && cs.idk) r.p = cs.idk;
                        try {
                            var nb = west.item.Calculator.getBestSet(a.job.skills, id);
                            if (nb && nb.getItems) r.sz = MR.teljesOsszeallitas(nb.getItems());
                        } catch (e) { }
                        T.tal[id] = r;
                    }
                } catch (e) { }
                T.kesz = n;
            }
            if (n < idk.length) {
                if (Date.now() - rajz > 700) { rajz = Date.now(); S.ruhatarSor(); }
                setTimeout(lepes, 90);
                return;
            }
            MR.memoVege();
            T.fut = false; T.db++;
            S.ruhatarMent();
            S.frissit();
        };
        S.frissit();
        setTimeout(lepes, 0);
    };
    S.kivE = function (k) { return S.beall.kiv.indexOf(k) >= 0; };
    S.db = function () { var d = { ossz: 0, arany: 0, ezust: 0 }; S.terkep.lista.forEach(function (p) { d.ossz++; if (p.rang == 2) d.arany++; else d.ezust++; }); return d; };
    S.helyek = function () {
        var b = S.beall, kiv = b.ful === 'kiv', mind = !b.arany && !b.ezust;
        return S.terkep.lista.filter(function (p) { return kiv ? S.kivE(p.id + '-' + p.x + '-' + p.y) : (mind || (p.rang == 2 ? b.arany : b.ezust)); });
    };
    S.ajanlatok = function () {
        var sz = S.sima(S.keres).trim(), lat = {}, ki = [];
        if (!sz) return ki;
        S.helyek().forEach(function (p) {
            if (lat[p.id]) return;
            var jl = JobList.getJobById(p.id);
            if (!jl || S.sima(jl.name).indexOf(sz) < 0) return;
            lat[p.id] = true;
            ki.push({ nev: jl.name, zart: !S.nyitott(p.id) });
        });
        ki.sort(function (a, b) { return (a.zart - b.zart) || a.nev.localeCompare(b.nev, 'hu'); });
        return ki.slice(0, 8);
    };
    S.ajanloHTML = function () {
        if (!S.ajanlNyit || S.beall.ful === 'kiv' || !S.keres) return '';
        var a = S.ajanlatok();
        if (!a.length) return '<div class="ajanlo"><div class="zart nincs">nincs ilyen nevű munka a listában</div></div>';
        return '<div class="ajanlo">' + a.map(function (x) {
            return '<div data-ajanl="' + esc(x.nev) + '"' + (x.zart ? ' class="zart"' : '') + '>' + esc(x.nev) + (x.zart ? ' (zárt)' : '') + '</div>';
        }).join('') + '</div>';
    };
    S.ljMost = function (e, i) {
        var lj = e.lj, rajta = MR.rajtamIdk().slice().sort().join();
        var az = function (o) { return !!o && (o.most || o.idk.slice().sort().join() === rajta); };
        if (!lj || e.zart || !['xp', 'sz', 'p'].some(function (c) { return az(lj[c]); })) return lj;
        var je = S.jelenErtek(e, i), uj = Object.assign({}, lj);
        if (!je) return lj;
        ['xp', 'sz', 'p'].forEach(function (c) { if (az(lj[c])) uj[c] = Object.assign({}, lj[c], { k: Object.assign({}, lj[c].k, je) }); });
        return uj;
    };
    S.lista = function () {
        var b = S.beall, kiv = b.ful === 'kiv', sz = kiv ? '' : S.sima(S.keres).trim(), leg = b.nezet === 'legjobb', i = S.idoI(), hatra = [];
        var jel = leg ? S.eloJel() : null, nyit = {};
        if (leg && S.eloTar.jel !== jel) S.eloTar = { jel: jel, adat: {} };
        var sor = [];
        S.helyek().forEach(function (p) {
            var k = p.id + '-' + p.x + '-' + p.y, jl = JobList.getJobById(p.id);
            if (!jl) return;
            if (!kiv && sz && S.sima(jl.name).indexOf(sz) < 0) return;
            if (!(p.id in nyit)) nyit[p.id] = S.nyitott(p.id);
            if (!kiv && b.csak && !nyit[p.id]) return;
            var e = { k: k, id: p.id, x: p.x, y: p.y, rang: p.rang, nev: jl.name, zart: !nyit[p.id], tav: S.tav(Character.position, p), mot: S.motE(p.id) };
            if (leg) {
                e.lj = S.eloTar.adat[S.eloHely(p.id, p.rang, i)];
                if (e.lj === undefined) hatra.push({ id: p.id, rang: p.rang, i: i });
                e.lj = S.ljMost(e, i);
                var o = e.lj || {}, ert = function (c) { var q = o[c] || (o.fel && o.fel[c]); return q ? q.k[c] : null; };
                e.xp = ert('xp'); e.szerencse = ert('sz'); e.penz = ert('p');
            } else {
                e.je = e.zart ? null : S.jelenErtek(e, i);
                e.xp = e.je ? e.je.xp : null; e.szerencse = e.je ? e.je.sz : null; e.penz = e.je ? e.je.p : null;
            }
            sor.push(e);
        });
        if (hatra.length && S.lathato()) S.eloHatter(hatra);
        var m = b.mezo, ir = b.irany;
        sor.sort(function (a, c) {
            var x = a[m], y = c[m];
            if (x == null || y == null) return x == null && y == null ? a.tav - c.tav : (x == null ? 1 : -1);
            if (m === 'nev') return x.localeCompare(y, 'hu') * ir || a.tav - c.tav;
            return (x - y) * ir || a.tav - c.tav;
        });
        return sor;
    };
    var JELCIM = { '≈': 'számolt érték', '≥': 'legalább ennyi', '≤': 'legfeljebb ennyi' };
    var jelHTML = function (j) { return j ? '<span class="becsl" title="' + (JELCIM[j] || '') + '">' + j + ' </span>' : ''; };
    var ertekHTML = function (v) { return v == null ? '<span class="info" title="ehhez a munkához még nincs adat: a munkaablak megnyitása vagy a Frissítés gomb ad">?</span>' : szam(v); };
    var OSZLOP = [['xp', 'xp', 'XP', 'tapasztalatra', ' XP'], ['p', 'penz', '$', 'pénzre', ' $'], ['sz', 'szerencse', 'Szerencse', 'szerencsére', '']];
    var LEPSZOVEG = { 1: 'teljes XP és $', 0.75: 'háromnegyed XP és $', 0.5: 'fele XP és $', 0.25: 'negyed XP és $', 0: 'nem jár XP, $ és tárgy' };
    var motCella = function (id) {
        var a = S.motAdat(id);
        if (!a) return '<td class="sz mot"><span class="info" title="még nincs adat: a munkaablak megnyitása vagy a Frissítés gomb ad">?</span></td>';
        var l = lepcso(a.v), c = 'Motiváció: ' + a.v + '%, ' + LEPSZOVEG[l] + '. ';
        c += a.sz != null ? 'A szerver száma ' + ora(new Date(a.t)) + '-kor: ' + a.sz + '%' : 'Számolt érték';
        c += (a.le ? ', azóta -' + a.le + '%' : '') + (a.ny ? ', motivációs tárgytól +' + a.ny + '%' : '') + '.';
        if (a.q) c += ' A használt tárgyak száma nem ismert, a munkaablak pontosítja.';
        return '<td class="sz mot" title="' + esc(c) + '">' + jelHTML(a.q ? '≈' : '') + a.v + '%<span class="motsav ' + (l === 1 ? 'zo' : (l > 0.25 ? 'sa' : 'pi')) + '"><span style="width:' + a.v + '%"></span></span></td>';
    };
    var szettNev = function (sz) {
        var id = sz.equip_manager_id, nev = esc(S.szettRovid(sz.name));
        if (!(id in S.rajtaTar)) S.rajtaTar[id] = S.rajtaVan(S.szettTargyak(sz));
        if (S.rajtaTar[id]) return '<span class="szett rajta" title="' + esc(sz.name) + ': ez van rajtad">✓ ' + nev + '</span>';
        return '<span class="szett valt' + (S.foglalt() ? ' tilt' : '') + '" role="button" data-tett="oltoz" data-e="' + esc(id) + '" title="' + esc(sz.name) + ': kattintásra felveszed"><span>' + nev + '</span></span>';
    };
    S.rajtaTar = {};
    var tervHTML = function (idk) {
        var t = S.felvTerv(idk);
        if (t.hiba) return '<span class="felv baj2">' + t.hiba + '</span>';
        if (!t.keres) return '<span class="felv">Ez a ruha már rajtad van.</span>';
        S.bub.idk = idk;
        return '<span class="felv"><button type="button" class="g" data-tett="felvesz"' + (S.foglalt() || S.tolt ? ' disabled' : '') + '>Felveszem</button><span class="info">' +
            (t.szett ? esc(t.szett.name) + (t.db ? ' szett, majd ' + t.db + ' darab' : ' szett') : t.db + ' darab') + ' (' + t.keres + ' kérés)</span></span>';
    };
    var cella = function (e, o) {
        var c = o[0];
        if (S.beall.nezet !== 'legjobb') return '<td class="sz">' + (e.je ? jelHTML(e.je[c + 'Jel']) + ertekHTML(e.je[c]) : '<span class="info" title="a mostani ruhádban zárt">-</span>') + '</td>';
        var ny = !!S.bub && S.bub.k === e.k && S.bub.c === c, fut = ny && !!S.felv;
        if (e.lj === undefined && !fut) return '<td class="sz"><span class="info">számol...</span></td>';
        var r = e.lj && e.lj[c], f = e.lj && e.lj.fel && e.lj.fel[c], a = r || f;
        if (!a && !fut) return '<td class="sz"><span class="info" title="egyik mentett szetteddel sem végezhető el">-</span></td>';
        var h = '<td class="szb"><span class="ert">' + (a ? jelHTML(a.k[c + 'Jel']) + ertekHTML(a.k[c]) : '');
        var ny2 = '<span class="jobb' + (ny ? ' nyit' : '') + '"><span class="nyil" role="button" data-tett="bub" data-k="' + e.k + '" data-c="' + c + '" title="kattintásra nyitva marad">▲</span><span class="bub">';
        if (fut) {
            h += ny2 + '<b>' + (S.felv.all ? 'Megállítás...' : 'Öltözés: ' + Math.min(S.felv.n + 1, S.felv.ossz) + ' / ' + S.felv.ossz) + '</b><br>' + esc(S.felv.mi) +
                '<span class="halad"><span style="width:' + Math.round(100 * S.felv.n / Math.max(1, S.felv.ossz)) + '%"></span></span>' +
                '<button type="button" class="g" data-tett="megall"' + (S.felv.all ? ' disabled' : '') + '>Megállítás</button></span></span>';
        } else if (f) {
            var cs = S.eloCserek(r ? r.idk : MR.rajtamIdk(), f.idk), tobb = r && f.k[c] != null && r.k[c] != null ? f.k[c] - r.k[c] : null;
            h += ny2 + '<b>Jobb ruha ' + o[3] + (tobb > 0 ? ': +' + szam(tobb) + o[4] : (f.k[c] != null ? ': ' + szam(f.k[c]) + o[4] : '')) + '</b>' +
                (r ? (r.most ? ' a mostani ruhádhoz képest' : ' a legjobb mentett szettedhez (' + esc(r.szett.name) + ') képest') : ', egyik mentett szettedben sem végezhető el') + ', ' + cs.length + ' darab cseréjével:<br>' +
                cs.map(function (x) { return '• ' + x; }).join('<br>') + (ny ? tervHTML(f.idk) : '') + '</span></span>';
        }
        return h + '</span>' + (r && r.most ? '<span class="szett" title="a rajtad lévő ruha jobb, mint a mentett szettjeid">mostani ruha</span>' : r ? szettNev(r.szett) : '<span class="szett">teljes ruhatár</span>') + '</td>';
    };
    S.listaHTML = function () {
        var b = S.beall, kiv = b.ful === 'kiv';
        if (!S.terkep.lista.length) return '<p class="info">' + (S.tolt ? esc(S.toltMi) : 'Még nincs betöltött lista. Nyomd meg a Frissítés gombot.') + '</p>';
        S.esemenyFrissit();
        S.rajtaTar = {};
        if (S.motSor()) S.motMent();
        var l = S.lista(), leg = b.nezet === 'legjobb', i = S.idoK();
        var fej = function (m, cim, jobb) { return '<th class="r' + (jobb ? ' sz' : '') + '" data-rend="' + m + '">' + cim + (b.mezo === m ? (b.irany > 0 ? ' ▲' : ' ▼') : '') + '</th>'; };
        var h = '<table><tr>' + fej('nev', 'Munka') + OSZLOP.map(function (o) { return fej(o[1], o[2], true); }).join('') + fej('mot', 'Motiváció', true) + fej('tav', 'Útidő', true) + '<th></th></tr>';
        l.forEach(function (e) {
            var adat = ' data-k="' + e.k + '"', be = S.kivE(e.k);
            h += '<tr' + (e.zart && !leg ? ' class="zartsor"' : '') + '><td><span class="nv"><button type="button" class="csil' + (be ? ' be' : '') + '" data-tett="kiv"' + adat + ' title="' + (be ? 'levétel a Kiválasztott fülről' : 'felvétel a Kiválasztott fülre') + '">' + (be ? '★' : '☆') + '</button>' +
                S.munkaIkon(e.id, e.x, e.y) + '<span>' + esc(e.nev) + '<span class="c ' + (e.rang == 2 ? 'au" title="arany hely: kétszeres XP és $, amíg a játékosok közösen el nem fogyasztják; a munkaablak megnyitása mutatja, hogy megvan-e még' : 'ag" title="ezüst hely: másfélszeres XP és $') + '">' + RANG[e.rang] + '</span>' +
                (e.zart ? '<span class="c bf" title="a mostani ruhádban nem végezhető el">zárt</span>' : '') + '</span></span></td>' + OSZLOP.map(function (o) { return cella(e, o); }).join('') + motCella(e.id) +
                '<td class="sz">' + esc(idoSzoveg(Math.floor(e.tav))) + '</td><td class="sz"><button type="button" class="g" data-tett="kezd"' + adat + (e.zart ? ' disabled title="a mostani ruhádban nem végezhető el"' : ' title="' + IDONEV[i] + (leg ? ', a mostani ruhádban indul' : '') + '"') + '>Kezdés</button></td></tr>';
        });
        h += '</table>';
        if (!l.length) h += '<p class="info">' + (kiv ? 'Még nincs kiválasztott munka. Az Összes fülön a sor elején lévő csillaggal veheted fel.' : 'Nincs a szűrésnek megfelelő munka.') + '</p>';
        if (leg && !S.szettLista()) h += '<p class="info figy">' + (S.tolt ? 'A mentett szettek betöltése...' : 'A mentett szettek listája nincs betöltve: a Felszerelés kezelő megnyitása is betölti.') + '</p>';
        h += '<p class="info">' + (leg ? 'Legjobb ruhával: oszloponként a legjobb mentett szetted, vagy a mostani ruhád, ha az jobb. A szett nevére kattintva felveszed. A Kezdés a mostani ruhádban indít. ▲ = a teljes ruhatárból jobb ruha is összerakható: mutass rá, vagy kattints a felvételhez. ' : 'A rajtad lévő ruhával számol. ') +
            'Az XP és a $ a mostani motivációddal értendő. ≈ = számolt, ≥ / ≤ = legalább / legfeljebb, ? = még nincs adat; a kerekítés miatt 1 egység eltérés lehet, a munkaablak megnyitása pontosítja.' +
            (S.terkep.hiany ? ' A térkép ' + S.terkep.hiany + ' része nem jött meg.' : '') + '</p>';
        return h;
    };
    S.ruhatarSzoveg = function () {
        var T = S.eloTeljes;
        return T.fut ? 'keresés: ' + T.kesz + ' / ' + T.ossz + ' munka...' : 'a ▲ jelekhez, a böngészőben számol' + (S.szettLista() ? ' · mentett szettek: ' + S.szettLista().length + S.szettIdoSzoveg() : '');
    };
    S.ruhatarSor = function () { var e = S.felulet && S.felulet.gyoker.querySelector('#ruhatar'); if (e) e.textContent = S.ruhatarSzoveg(); };
    S.felsoHTML = function () {
        var b = S.beall, d = S.db(), kiv = b.ful === 'kiv', leg = b.nezet === 'legjobb', i = S.idoK(), h = '';
        if (!kiv) h += '<div class="sav"><span class="kereso"><input type="text" placeholder="Munka neve" data-keres="1" autocomplete="off" value="' + esc(S.keres) + '"><button type="button" class="torol" data-tett="torol" title="Törlés"' + (S.keres ? '' : ' hidden') + '>×</button><span id="ajanlo">' + S.ajanloHTML() + '</span></span>' +
            '<label><input type="checkbox" data-pipa="arany"' + (b.arany ? ' checked' : '') + '> Arany (' + d.arany + ')</label><label><input type="checkbox" data-pipa="ezust"' + (b.ezust ? ' checked' : '') + '> Ezüst (' + d.ezust + ')</label>' +
            '<label><input type="checkbox" data-pipa="csak"' + (b.csak ? ' checked' : '') + '> Csak amit most el tudok végezni</label></div>';
        h += '<div class="sav"><span class="kapcs"><span data-tett="nezet" data-n="jelen"' + (leg ? '' : ' class="akt"') + '>Jelenlegi ruhával</span><span data-tett="nezet" data-n="legjobb"' + (leg ? ' class="akt"' : '') + '>Legjobb ruhával</span></span>' +
            (leg ? '<button type="button" class="g" data-tett="teljes"' + (S.eloTeljes.fut ? ' disabled' : '') + '>Teljes ruhatár</button><span class="info" id="ruhatar">' + esc(S.ruhatarSzoveg()) + '</span>' : '') + '</div>';
        h += '<div class="sav"><span class="kapcs">' + IDO.map(function (k) {
            var ok = S.idoKesz(k);
            return '<span data-tett="ido" data-n="' + k + '" class="' + (k === i ? 'akt' : '') + (ok ? '' : ' tilt') + '"' + (ok ? '' : ' title="' + S.idoAdat(k).szint + '. szinttől választható"') + '>' + IDONEV[k] + '</span>';
        }).join('') + '</span><span class="info">ennyi időre szól az XP és a $, és ennyire indít a Kezdés</span>' +
            (kiv ? '<button type="button" class="g jobbra" data-tett="urit"' + (b.kiv.length ? '' : ' disabled') + '>Kiválasztottak ürítése</button>' :
                '<span class="info jobbra">' + (S.tolt ? esc(S.toltMi) : (S.terkep.lista.length ? (S.terkepMai() ? 'Mai' : 'Tegnapi') + ' lista: ' + esc(S.terkep.ido) + '-kor betöltve' : '')) + '</span>' +
                '<button type="button" class="g" data-tett="frissit"' + (S.tolt || S.foglalt() ? ' disabled' : '') + ' title="újra lekéri a térképet és a munkák adatait (kb. 4 kérés)">Frissítés</button>') + '</div>';
        if (S.hiba) h += '<div class="info figy">' + esc(S.hiba) + '</div>';
        return h;
    };
    S.listaFrissit = function () {
        if (!S.lathato()) return;
        var l = S.felulet.gyoker.querySelector('.lista');
        if (l) l.innerHTML = S.listaHTML();
        S.ajanloRajz();
    };
    S.ajanloRajz = function () { var a = S.felulet && S.felulet.gyoker.querySelector('#ajanlo'); if (a) a.innerHTML = S.ajanloHTML(); };
    S.ajanloZar = function () { S.ajanlNyit = false; S.ajanloRajz(); };
    S.frissit = function () {
        if (!S.lathato()) return;
        var gy = S.felulet.gyoker, stage = gy.getElementById('stage'), b = S.beall, d = S.db();
        var h = '<div class="fulsor">' + [['osszes', 'Összes (' + d.ossz + ')'], ['kiv', 'Kiválasztott (' + b.kiv.length + ')']].map(function (f) {
            return '<button type="button" class="ful' + (b.ful === f[0] ? ' akt' : '') + '" data-ful="' + f[0] + '">' + f[1] + '</button>';
        }).join('') + '</div><div class="felso">' + S.felsoHTML() + '</div><div class="lista">' + S.listaHTML() + '</div>';
        var regi = stage.querySelector('.lista'), gorget = regi && S.felulet.ful === b.ful ? regi.scrollTop : 0;
        var mezo = gy.activeElement && gy.activeElement.dataset && gy.activeElement.dataset.keres ? gy.activeElement.selectionStart : null;
        stage.innerHTML = h;
        S.felulet.ful = b.ful;
        gy.querySelector('.villam').classList.toggle('var', !!(S.tolt || S.foglalt()));
        if (gorget) stage.querySelector('.lista').scrollTop = gorget;
        S.magassagAllit();
        var uj = mezo != null && stage.querySelector('[data-keres]');
        if (uj) { uj.focus(); uj.setSelectionRange(mezo, mezo); }
    };
    S.hely = function (k) { var p = String(k).split('-').map(Number); return { id: p[0], x: p[1], y: p[2] }; };
    S.kezd = function (k, ev) {
        var p = S.hely(k), d = S.idoAdat(S.idoK());
        if (S.foglalt()) { uzen('Várj egy kicsit, az öltözés még tart.'); return; }
        if (!p.id || !S.nyitott(p.id)) return;
        var kesz = JobWindow.startJob(p.id, p.x, p.y, d.mp), jl = JobList.getJobById(p.id);
        try { if (typeof kesz === 'function' && jl && jl.shortname) kesz(ev, $('<img alt="" />').attr('src', CDN + 'jobs/' + jl.shortname + '.png')); } catch (e) { }
    };
    S.bubZar = function () {
        S.bub = null;
        var e = S.felulet && S.felulet.gyoker.querySelector('.jobb.nyit');
        if (e) e.classList.remove('nyit');
    };
    S.kattint = function (e) {
        var t = e.target.closest ? e.target : null, el;
        if (!t) return;
        if ((el = t.closest('[data-terkep]'))) { S.terkepre(Number(el.dataset.x), Number(el.dataset.y)); return; }
        if ((el = t.closest('[data-munkaablak]'))) { S.munkaablak(Number(el.dataset.munkaablak), Number(el.dataset.x), Number(el.dataset.y)); return; }
        el = t.closest('[data-ful],[data-tett],[data-rend],[data-ajanl]');
        if (S.ajanlNyit && !t.closest('.kereso')) S.ajanloZar();
        if (S.bub && !S.felv && !t.closest('.jobb')) S.bubZar();
        if (!el || el.disabled) return;
        var d = el.dataset, b = S.beall;
        if (d.ajanl) { S.keres = d.ajanl; S.ajanlNyit = false; S.frissit(); return; }
        if (d.ful) { b.ful = d.ful; S.ment(); S.frissit(); return; }
        if (d.rend) {
            if (b.mezo === d.rend) b.irany = -b.irany; else { b.mezo = d.rend; b.irany = d.rend === 'nev' || d.rend === 'tav' ? 1 : -1; }
            S.ment(); S.listaFrissit(); return;
        }
        switch (d.tett) {
            case 'bezar': S.bezar(); break;
            case 'mini': S.rejt(); break;
            case 'mindzar': try { wman.closeAll(); } catch (x) { } S.bezar(); break;
            case 'torol': S.keres = ''; S.ajanlNyit = false; S.frissit(); break;
            case 'frissit': if (!S.foglalt()) S.betoltSor(true); break;
            case 'bub': if (S.felv) break; S.bub = S.bub && S.bub.k === d.k && S.bub.c === d.c ? null : { k: d.k, c: d.c }; S.listaFrissit(); break;
            case 'felvesz': if (S.bub && S.bub.idk) S.felvetel(S.bub.idk); break;
            case 'megall': S.felvAll(); break;
            case 'oltoz': S.oltoztet(d.e, false); break;
            case 'gyors': S.gyorsra(); break;
            case 'kezd': S.kezd(d.k, e); break;
            case 'kiv': if (S.kivE(d.k)) b.kiv = b.kiv.filter(function (k) { return k !== d.k; }); else b.kiv.push(d.k); S.ment(); S.frissit(); break;
            case 'urit': b.kiv = []; S.ment(); S.frissit(); break;
            case 'ido': if (S.idoKesz(d.n)) { b.ido = d.n; S.ment(); S.frissit(); } break;
            case 'nezet': if (b.nezet !== d.n) { b.nezet = d.n === 'legjobb' ? 'legjobb' : 'jelen'; S.ment(); S.frissit(); S.betoltSor(false); } break;
            case 'teljes': S.eloTeljesIndit(); break;
        }
    };
    S.valtozik = function (e) {
        var p = e.target.dataset && e.target.dataset.pipa;
        if (!p) return;
        S.beall[p] = e.target.checked;
        S.ment();
        S.listaFrissit();
    };
    S.gepel = function (e) {
        if (!e.target.dataset || !e.target.dataset.keres) return;
        S.keres = e.target.value; S.ajanlNyit = true;
        var t = S.felulet.gyoker.querySelector('.kereso .torol');
        if (t) t.hidden = !S.keres;
        clearTimeout(S.gepelIdo);
        S.gepelIdo = setTimeout(S.listaFrissit, 150);
    };
    S.rejt = function () {
        if (!S.felulet) return;
        S.huz = null;
        S.felulet.rejtve = true;
        S.felulet.gazda.style.display = 'none';
        try { S.savFel(); S.savAllapot(); } catch (e) { }
    };
    S.mutat = function () {
        if (!S.felulet) return;
        S.felulet.rejtve = false;
        S.felulet.gazda.style.display = '';
        S.allitPoz(); S.elore();
        try { S.savFel(); S.savAllapot(); } catch (e) { }
        S.betoltSor(false);
        S.frissit();
    };
    S.bezar = function () {
        S.huz = null;
        S.felvAll();
        if (!S.felv) S.bub = null;
        try { S.savLe(); } catch (e) { }
        if (S.felulet && S.felulet.gazda.parentNode) S.felulet.gazda.parentNode.removeChild(S.felulet.gazda);
        S.felulet = null;
    };
    S.mindZarKesz = false;
    S.mindZarFigyel = function () {
        if (S.mindZarKesz) return;
        S.mindZarKesz = true;
        figyel(document, 'click', function (e) {
            if (S.lathato() && e.target && e.target.closest && e.target.closest('.tw2gui_window_buttons_closeall')) S.bezar();
        }, true);
        if (!window.wman || typeof wman.closeAll !== 'function') return;
        var eredeti = wman.closeAll;
        wman.closeAll = function () {
            var v = eredeti.apply(this, arguments);
            if (S.felulet) S.bezar();
            return v;
        };
    };
    S.megnyit = function () {
        if (S.felulet && S.felulet.gazda.isConnected) { if (S.felulet.rejtve) S.mutat(); else S.bezar(); return; }
        S.szettHallgat();
        S.figyelok();
        S.mindZarFigyel();
        var gazda = document.createElement('div');
        gazda.id = 'smcz-aranyaso-host';
        gazda.style.cssText = 'position:fixed;left:80px;top:80px;z-index:20';
        document.body.appendChild(gazda);
        var gyoker = gazda.attachShadow({ mode: 'closed' });
        S.felulet = { gazda: gazda, gyoker: gyoker, ful: null, rejtve: false };
        gyoker.innerHTML = '<style>' + TEXTURA + CSS + CSS2 + '</style><div class="frame"><div class="bar"><span class="ver">' + esc(VERZIO) + '</span>' +
            '<div class="vez"><button type="button" class="ctl mindzar" data-tett="mindzar" title="Az összes nyitott ablak bezárása" aria-label="Az összes nyitott ablak bezárása"></button>' +
            '<button type="button" class="ctl mini" data-tett="mini" title="Tálcára küldés" aria-label="Tálcára küldés"></button>' +
            '<button type="button" class="ctl zar" data-tett="bezar" title="Bezárás" aria-label="Bezárás"></button></div><div class="mark">Aranyásó<button type="button" class="villam" data-tett="gyors" aria-label="A leggyorsabb mentett szetted felvétele"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#f0c86e" d="M9.5 1 3 9h4l-1.5 6L13 7H9z"/></svg></button></div></div><div class="stage" id="stage"></div>' +
            '<div class="alairas"><a href="https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/" target="_blank" rel="noopener" aria-label="Crafted with heart by smcZ">Crafted with <span class="sziv" aria-hidden="true">♥</span> by smcZ</a></div>' +
            '<div class="grip" id="grip" role="separator" aria-label="Ablak magassága" aria-orientation="horizontal" tabindex="0" title="Húzd fel vagy le az ablak magasságának állításához"><span></span></div></div>';
        ['keydown', 'keyup', 'keypress'].forEach(function (t) { figyel(gazda, t, function (e) { e.stopPropagation(); }); });
        figyel(gazda, 'pointerdown', S.elore, true);
        figyel(gyoker, 'pointerdown', function (e) { if (!e.target.closest || !e.target.closest('.villam')) S.huzKezd(e); });
        figyel(gyoker.querySelector('.villam'), 'pointerenter', function (e) { e.currentTarget.title = S.gyorsCim(); });
        figyel(gyoker, 'click', S.kattint);
        figyel(gyoker, 'change', S.valtozik);
        figyel(gyoker, 'input', S.gepel);
        figyel(gyoker, 'keydown', function (e) {
            if (e.target.dataset && e.target.dataset.keres) {
                if (e.key === 'Enter') { S.keres = e.target.value; S.ajanlNyit = false; S.listaFrissit(); }
                if (e.key === 'Escape') S.ajanloZar();
                return;
            }
            if (e.target.id !== 'grip' || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
            S.beall.magas = S.magassagAllit(gyoker.querySelector('.lista').getBoundingClientRect().height + (e.key === 'ArrowUp' ? -20 : 20));
            S.ment(); e.preventDefault();
        });
        S.allitPoz(); S.elore();
        try { S.savFel(); S.savAllapot(); } catch (e) { }
        S.betoltSor(false);
        S.frissit();
    };
    var CSS2 = '.mark{position:relative}.villam{appearance:none;position:absolute;right:8px;top:50%;width:30px;height:30px;margin-top:-15px;padding:5px;border:1px solid #b8863b;border-radius:4px;background:#54391a;cursor:pointer}.villam:hover{background:#6b4a22}.villam.var{opacity:.5;cursor:default}.villam svg{display:block;width:18px;height:18px}' +
        '.jobb{cursor:pointer}.nyil{display:inline-block;padding:0 3px;border:1px solid transparent;border-radius:3px}.nyil:hover,.jobb.nyit .nyil{border-color:#3e7a2a}.jobb .bub{cursor:default}.jobb.nyit .bub{display:block;z-index:10}.bub b{font-weight:700}' +
        '.felv{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}.felv.baj2{color:#9a2f1a}.halad{display:block;height:6px;margin:7px 0;background:#d8c49a;border-radius:3px;overflow:hidden}.halad span{display:block;height:6px;background:#3e7a2a}' +
        '.szett.valt{width:fit-content;margin-left:auto;padding:2px 0 3px 6px;cursor:pointer}.szett.valt span{border-bottom:1px dotted #6b5634}.szett.valt:hover{color:#211b12}.szett.valt.tilt{opacity:.5;cursor:default}.szett.rajta{color:#2f5a1e;font-weight:700}' +
        '.ajanlo{position:absolute;left:0;top:100%;z-index:7;min-width:260px;margin-top:2px;background:#efe3c6;border:1px solid #8f7a51;box-shadow:0 4px 10px #0005;max-height:260px;overflow:auto}.ajanlo div{display:flex;align-items:center;min-height:24px;padding:3px 9px;font-size:12.5px;color:#211b12;border-bottom:1px dotted #ae9d7888;cursor:pointer;white-space:nowrap}.ajanlo div:hover{background:#d8c49a}.ajanlo .zart{color:#66563b;font-style:italic}.ajanlo .nincs{cursor:default}' +
        '.csil{appearance:none;border:0;background:none;padding:0;width:20px;font:20px/20px Arial,sans-serif;text-align:center;color:#8f7a51;cursor:pointer}.csil:hover{color:#6b4e08}.csil.be{color:#c9962f;text-shadow:0 0 1px #5a3a08}' +
        '.mot{padding-left:10px;padding-right:8px}.motsav{display:block;height:4px;margin-top:2px;background:#cdb98c}.motsav span{display:block;height:4px}.motsav.zo span{background:#3e7a2a}.motsav.sa span{background:#b8860b}.motsav.pi span{background:#b3261e}' +
        '.nv{gap:8px}.kapcs span.tilt{opacity:.45;cursor:default}.jobbra{margin-left:auto}.kapcs{margin-right:0}.alairas a{color:inherit;text-decoration:none}.alairas a:hover{text-decoration:underline}' +
        '@media (max-width:700px){.nv{gap:5px}td,th{padding-left:2px;padding-right:2px}}' +
        '@media (max-width:600px){.lista table,.lista tbody{display:block}.lista tr{display:grid;grid-template-columns:1fr 1fr 1fr .85fr 1.1fr;align-items:center;border-bottom:1px solid #b39b6a}' +
        '.lista td,.lista th{border:0;padding:3px 4px;min-width:0}.lista td:first-child,.lista th:first-child{grid-area:1/1/2/5}.lista td:last-child,.lista th:last-child{grid-area:1/5/2/6}.lista th{position:static;align-self:stretch;font-size:10px;padding-left:1px;padding-right:3px}.lista tr{position:relative}.lista tr:first-child{position:sticky;top:-4px;z-index:2}.jobb{position:static}.jobb .bub{left:4px;right:4px;top:100%;width:auto}}';
    S.menuIkon = function () {
        var lap = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAZCAMAAABEio12AAABIFBMVEWpiFihfVCjdEiSc0qaakGRaDqHaUSRYTiHYTeJWjOEWDR+XTl7WDRwWTeBUSt4Uix5Syh0Ui9zUCxzSyhrTzZpTilpSixcTi9dSixyRyRxRCBrRihrRBxqQx5iRixjQyhkRiJkQiFsPyBlPyBgPyhgPhxnOhdhOCBaRytZRClbQCVTPyJaPCdbOxtRPCJbOR9WOSJSOCBLOCNeMhZWMhZTMxdPMxxOMRxOLhlKMRpKLxtEMhxKLR9JLRFBLRpUKRRNKQ9IKxVIKBZCKhhCKBM+KRdKJBFAJBNDIBJBHA02LBY2JxI3JBQ1IxE2IRAsIRE3HhE3Gw8wHhAsHA4lHA0zFwksFwslFwkoEQkdDwcZEwoQDgYPCAcOAQEFAQMBAQLddyQzAAAD50lEQVR42lXU13qCSBQA4LGhUUGNBEUiotFYIkUMNlBRMViwgYpgyfu/xQ5xL3b/mW8umHO+ORwKiOdRrtv8Kr/V0AwncBWeEPb2cbXpx8toq9MQ6280Sje/uK8G3THsnWF0QRw4v4/H3/yF/pbbw/ElowDPZOqZbD2TqUHPJYMDDBT29yvkXl3HsR0Xut5u97sImIMIQzLZLJ59QzM4HPVarV7HAUDvrnM+ny6nrblam+ulrp1tc+feAbqr1TME8Ua9ofEUhKJ0NoPXZAACD/dowyDTNEZzY2Pvz9bZMncOGtiJbKOSr9eyqdQrnm3SDZqpMMwXCk8xNvOZsdBN6HQ42db8dDqYdjR2posNqsCUG41yucCzA7iUy00uCtKX03A4/Fmu13NNm0z6M2n4XehtTZDYS2Se+Gjw1Y8SRSYTZJQkX9LFlg8gjqJ2RsNZt9vr9SYeiWF7iu5HjkzulWJy+Xz+/Q+ViCRzyYofpqjDvqQ8dTseaTzkhhHEKVE58jX1H+l8LklGQMAeC/3BYNDtevESxKpSgZ8GA+d8nCyV8vlcjiSTEIa95zDsMwQiltpi+J8n9Ykix6ovZpFpjPz8n3CYbPtA+H7o89JPT+IbTEVSf5ZLVW2TnxJAbup7gvzMkUkskiBL7XG7/YmFsSQAwat5OZ1gb83NWpv0OxJbKarxmOjz3xbLhb5cr+Zy37uYh7k5v//dB5IPc3/Ybw+HJXzw08mk1+u0JHVyR3LX7lQdT7XhUPpm2cpHiUwn29XqHQHMwzC0qaLMZqN/rVbw1Fu1+FBafKUMNT2CwHHieDG9VUHgfjEtffFnuTx4FidNuiKB370+VcZPz+609XbOQQDialV5qGw2W28ahq7rsr5kzz7ErWIffPGvU20WjjZf/G6n9z5ArVtjZTLVNU2becUpZgvnidrtJb1LfTSL3n2wPO+V1qei0ZeI8wKQ6+5kbWbzFl2AvNLjr2SUtgnkMVoYXb5JhMLhiCca9AdBZE+AwEWk6SqBE+Ws2KQJRoynXimKwmOBCxFCXoKBSDRGxGNIhPP5g+EwEogBxBJpYdKscz1jOjeMmSzPZdGU1xhyJmJxPoXiBZGWlK5A1assPW0JGFj9XuEXbB0N/awNZhrMMrbb1c6VtF/3cjkZ6wF7aAktXpAmnXFPFo8S8Bt3E/43rK1myvJIljuc3O2Ix43gH932fVGZD760At1sCBTOFPGMPRKA32ffjvbR3rmO5ThH9+IeXee+QQpBn+la1nZpHFzTOi6s825lX+5KqAii4WQLx8X5Zsa14Sv4Eg6FA1jCD0Jwg/c2tnOuWnpuBLGUH4T+AXBx72wd68iIAAAAAElFTkSuQmCC';
        var kep = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25"><path d="M4.5 10.5C8 5.5 15 4 20.5 7.5" fill="none" stroke="#e9dcc0" stroke-width="2.6" stroke-linecap="round"/><path d="M12 6.5L8 20.5" stroke="#b98a4a" stroke-width="2.4" stroke-linecap="round"/><path d="M13 20.5l1.6-4 3.4-1.4 3.2 2.2.3 3.2z" fill="#f2c230" stroke="#8a6207" stroke-width=".9" stroke-linejoin="round"/></svg>');
        $('#ui_menubar').append($('<div class="ui_menucontainer" />').append($('<div class="menulink" title="Aranyásó" />').css({ backgroundImage: 'url("' + kep + '"), url("' + lap + '")', backgroundPosition: '0 0, 0 0', backgroundRepeat: 'no-repeat' }).on('click', vedett(S.megnyit, 'menü')).on('mouseenter', function () { $(this).css('background-position', '0 0, -25px 0'); }).on('mouseleave', function () { $(this).css('background-position', '0 0, 0 0'); })).append('<div class="menucontainer_bottom" />'));
    };
    $(function () {
        try {
            S.betolt(); S.terkepMentett(); S.mlMentett(); S.motBetolt(); S.menuIkon(); S.hallgat();
            EventHandler.listen('wear_changed', vedett(function () { S.oltozVege(false); }, 'öltözés'));
            EventHandler.listen('jobmotivation_change', vedett(function (d) { S.motJelzes(d); }, 'motiváció'));
            EventHandler.listen('item_used', vedett(function (id) { S.motTargy(id); }, 'motiváció'));
            EventHandler.listen('taskqueue-updated', vedett(function () { if (S.motSor()) S.motFrissul(); }, 'motiváció'));
            figyel(window, 'pagehide', function () { if (S.motSor()) S.motMent(); });
            ['position_change', 'wear_changed', 'character_level_up'].forEach(function (n) { EventHandler.listen(n, vedett(function () { S.kesobb(); }, 'esemény')); });
        } catch (e) { belsoHiba('indulás', e); }
    });
})();
