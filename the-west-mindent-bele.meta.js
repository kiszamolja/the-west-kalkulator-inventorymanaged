// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.6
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
    "Új kapcsoló: Szűrés és sorrend a felszerelésben. Tölcsér gomb a táska alján: csak szett, csak nem szett, és a legtöbb darab elöl, bármelyik kategóriában. Amíg be van kapcsolva a szűrés, a tölcsér zöld.",
    "Új kapcsoló: Eladásnál Mind és Mind −1 gomb. A bolti eladás ablakában beírja az összes darabot, vagy egyet meghagy. Az eladást továbbra is az „Igen” gombbal te indítod.",
    "Cset színezés: új színválasztó 137 színnel, a + és − gomb mellett."
];
/* MINDENT BELE VALTOZASOK VEGE */
