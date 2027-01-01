// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.8.1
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
    "Fegyverbe!: a saját osztályjeleink kikerültek a térképről, a játék saját jelei látszanak.",
    "Fegyverbe!: a Statisztika alján név szerint látszik, ki nem érkezett meg a harcba.",
    "Fegyverbe!: a követett játékosok a csillag oszlopának fejlécével felülre vagy alulra tehetők.",
    "A frissítési ablakban a hosszú lista görgethető, a gombok mindig látszanak."
];
/* MINDENT BELE VALTOZASOK VEGE */
