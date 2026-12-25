// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.5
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
    "Munkaruha-választó: új Pénz gomb a munkaablakban, a $ sor végén. Felveszi azt a ruhát, amelyben a munka a legtöbb pénzt hozza. Zárt munkánál is ott van, és olyan ruhát választ, amelyik ki is nyitja a munkát."
];
/* MINDENT BELE VALTOZASOK VEGE */
