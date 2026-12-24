// ==UserScript==
// @name         The West - Mindent bele!
// @namespace    the-west-smcz-csomag
// @version      1.0.3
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
    "Munkaruha-választó: az utazó vásár építési ablakában is megjelenik a ruhagomb, az „Építkezés” gomb mellett, és felveszi a legjobb építkezős ruhát.",
    "Munkaruha-választó: munkapont-esemény idején (például +200%) a munkaablak jól számol, már nem írja ki tévesen, hogy a munka nem elérhető, és a ruhát is ehhez választja.",
    "Térkép: munkapont-esemény idején a munka buborékában a „Munkapont” sor a valódi, eseménnyel együtt számolt értéket mutatja (ha a Munkaruha-választó be van kapcsolva). A lakat ikont a játék rajzolja, ezért az esemény alatt is lakatos maradhat, de a munka ettől még elvégezhető.",
    "Fegyverbe!: a Most fül listái alatt a „+N további” feliratra kattintva lenyílik a teljes lista, a „kevesebb” visszacsukja."
];
/* MINDENT BELE VALTOZASOK VEGE */
