// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.7.2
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
    "Hiányzó XP: új „15 mp-es munkák” fül a Tapasztalat ablakban. Naponta és az elmúlt 7 napra összesítve mutatja a munkák számát, az XP-t, a pénzt és a talált tárgyakat az értékükkel. A tárgy ikonjára kattintva másolhatod az azonosítóját. A számolás a frissítéstől indul.",
    "Jó tudni: a „15 mp-es munkák” számai eszközönként tárolódnak. Ha egy nap több eszközről is játszol, mindegyik csak a rajta befejeződött munkákat mutatja, a kettő nem adódik össze."
];
/* MINDENT BELE VALTOZASOK VEGE */
