// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.8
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
    "Fegyverbe!: új fogaskerék az erődharc ablakban: osztályjelek, kiemelések, követés, játékoskereső.",
    "Fegyverbe!: a Felkészülés a korábbi harcokból mutatja a várható életerőt, fegyvert, sebzést.",
    "Fegyverbe!: a karakterlapon ott az előző kör és az összesítés, a névre kattintva a profil.",
    "Fegyverbe!: az üzenetsáv alapból tömör, a „Részletes” nézet a fogaskeréknél visszakapcsolható.",
    "Fegyverbe!: az egér buborékban a karakter osztálya is látszik.",
    "Gyorsasági szett gomb: kedvenc szett nélkül is működik (arany villám: a leggyorsabb ruhád).",
    "A csomag ikonjai a jobb oldali menüsávban a játék saját ikonjaihoz igazodnak."
];
/* MINDENT BELE VALTOZASOK VEGE */
