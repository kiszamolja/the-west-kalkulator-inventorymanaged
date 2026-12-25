// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.4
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
    "Új kapcsoló: Gyorsasági szett gomb (a Munkaruha-választó alatt). A portré melletti oszlopban egy gomb felveszi a kiválasztott mentett szettet, újra megnyomva visszaadja a korábbi ruhádat.",
    "Bandita-javítás: a visszaszámláló a valódi időt mutatja, már nem ugrik vissza 20 másodpercet, és a bandita akkor nyílik meg, amikor kiírja."
];
/* MINDENT BELE VALTOZASOK VEGE */
