// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.2
// @description  Modulonként kapcsolható kiegészítők a The Westhez: eredmények, piac, ruha, erődharc, cset és sok más.
// @author       smcZ
// @match        https://*.the-west.hu/game.php*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @connect      kiszamolja.github.io
// @noframes
// @run-at       document-idle
// @updateURL    https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-mindent-bele.meta.js
// @downloadURL  https://kiszamolja.github.io/the-west-kalkulator-inventorymanaged/the-west-mindent-bele.user.js
// ==/UserScript==
/* MINDENT BELE VALTOZASOK KEZDETE */
const CS_VALTOZASOK = [
    "Új modul: Gyártóablak. Mind a négy mesterség receptjei egy ablakban, kereséssel és szűrőkkel; gyártás, tanulás és a várakozási idő visszaszámlálása.",
    "Új kapcsoló: TW-Calc és wiki gomb a kalandablakban, a kaland neve mellett.",
    "Cset színezés: szobatípusonként külön beállítás (Város, Kocsma, Szövetség, Suttogás, Erődharc), lila gyors szín, jobban látszik a bekapcsolt gomb.",
    "Cset színezés és Telegram-kivételek: mostantól karakterenként és világonként külön mentődnek. A cset színezését ezért egyszer újra be kell állítani.",
    "Új kapcsoló: Kalandban kért ruha keresése. A „Vedd fel ezt” feltétel elején táska ikon, ha a tárgy nálad van (kattintásra a felszerelés megnyílik, és csak azt az egy tárgyat mutatja), bolt ikon, ha városi boltban kapható.",
    "Felszerelés kezelő: a mentett szettet a nevére kattintva is felveheted."
];
/* MINDENT BELE VALTOZASOK VEGE */
