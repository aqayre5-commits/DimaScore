# Competition rail logo audit

All 48 competition rows were compared with the production badge at 22 CSS px at 2× device pixel ratio. Local rail vectors come from [Football Logos](https://football-logos.cc/) and retain their embedded attribution. They have valid view boxes and no raster or external image references. The overrides apply to the compact rail and drawer.

## Local vectors

| ID  | Competition                   | Local file and source                                                                                                                                                       |
| --- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200 | Botola Pro                    | [`200.svg`](../../../public/competitions/rail/200.svg) · [Football Logos](https://football-logos.cc/morocco/botola-pro/)                                                    |
| 39  | Premier League                | [`39.svg`](../../../public/competitions/rail/39.svg) · [Football Logos](https://football-logos.cc/england/english-premier-league/) · Lion cropped from the supplied SVG     |
| 140 | La Liga                       | [`140.svg`](../../../public/competitions/rail/140.svg) · [Football Logos](https://football-logos.cc/spain/la-liga/)                                                         |
| 307 | Saudi Pro League              | [`307.svg`](../../../public/competitions/rail/307.svg) · [Football Logos](https://football-logos.cc/saudi-arabia/saudi-professional-league/)                                |
| 12  | CAF Champions League          | [`12.svg`](../../../public/competitions/rail/12.svg) · [Football Logos](https://football-logos.cc/tournaments/caf-champions-league/) · Trophy cropped from the supplied SVG |
| 2   | UEFA Champions League         | [`2.svg`](../../../public/competitions/rail/2.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-champions-league/)                                         |
| 186 | Algerian Ligue 1              | [`186.svg`](../../../public/competitions/rail/186.svg) · [Football Logos](https://football-logos.cc/algeria/ligue-1/)                                                       |
| 233 | Egyptian Premier League       | [`233.svg`](../../../public/competitions/rail/233.svg) · [Football Logos](https://football-logos.cc/egypt/egyptian-premier-league/)                                         |
| 202 | Tunisian Ligue 1              | [`202.svg`](../../../public/competitions/rail/202.svg) · [Football Logos](https://football-logos.cc/tunisia/ligue-1/)                                                       |
| 61  | Ligue 1                       | [`61.svg`](../../../public/competitions/rail/61.svg) · [Football Logos](https://football-logos.cc/france/ligue-1/)                                                          |
| 78  | Bundesliga                    | [`78.svg`](../../../public/competitions/rail/78.svg) · [Football Logos](https://football-logos.cc/germany/bundesliga/)                                                      |
| 135 | Serie A                       | [`135.svg`](../../../public/competitions/rail/135.svg) · [Football Logos](https://football-logos.cc/italy/serie-a/)                                                         |
| 201 | Botola Pro 2                  | [`201.svg`](../../../public/competitions/rail/201.svg) · [Football Logos](https://football-logos.cc/morocco/botola-pro-2/)                                                  |
| 203 | Süper Lig                     | [`203.svg`](../../../public/competitions/rail/203.svg) · [Football Logos](https://football-logos.cc/turkey/super-lig/)                                                      |
| 45  | FA Cup                        | [`45.svg`](../../../public/competitions/rail/45.svg) · [Football Logos](https://football-logos.cc/england/emirates-fa-cup/)                                                 |
| 143 | Copa del Rey                  | [`143.svg`](../../../public/competitions/rail/143.svg) · [Football Logos](https://football-logos.cc/spain/copa-del-rey/)                                                    |
| 3   | UEFA Europa League            | [`3.svg`](../../../public/competitions/rail/3.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-europa-league/)                                            |
| 848 | UEFA Conference League        | [`848.svg`](../../../public/competitions/rail/848.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-conference-league/)                                    |
| 15  | FIFA Club World Cup           | [`15.svg`](../../../public/competitions/rail/15.svg) · [Football Logos](https://football-logos.cc/tournaments/fifa-club-world-cup/)                                         |
| 4   | UEFA EURO                     | [`4.svg`](../../../public/competitions/rail/4.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-euro-2024/) · UEFA EURO 2024                               |
| 9   | Copa América                  | [`9.svg`](../../../public/competitions/rail/9.svg) · [Football Logos](https://football-logos.cc/tournaments/conmebol-copa-america-2024/) · Copa América 2024                |
| 5   | UEFA Nations League           | [`5.svg`](../../../public/competitions/rail/5.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-nations-league/)                                           |
| 525 | UEFA Women’s Champions League | [`525.svg`](../../../public/competitions/rail/525.svg) · [Football Logos](https://football-logos.cc/tournaments/uefa-womens-champions-league/)                              |

EURO and Copa América use the 2024 vectors from the same [pinned public mirror](https://github.com/JoseArroyave/football-logos/tree/5ab11fed47427b3003f4b276554491fe683387b1/logos/tournaments) referenced in the handover. Both rail destinations currently have 2024 tournament data.

## Existing marks and unresolved SVGs

[Football Logos](https://football-logos.cc/tournaments/caf-confederation-cup/) lists the exact CAF Confederation Cup SVG. Its download control and public preview returned HTTP 403. The open rail uses [light](../../../public/competitions/rail/20-light.png) and [dark](../../../public/competitions/rail/20-dark.png) trophy crops of CAF’s [black](https://www.cafonline.com/media/pu3bhdfo/logo-confederation-cup-black-potrait.png) and [colour](https://www.cafonline.com/media/pujml0r4/logo-confederation-cup-color-potrait.png?width=200) PNGs. CAF links both variants from its [competition page](https://www.cafonline.com/caf-confederation-cup/). The crops were checked at 22 px on both themes.

| ID   | Competition                           | Decision                                                                                                                                                                                             |
| ---- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 822  | Moroccan Throne Cup                   | Existing red and green Throne Cup badge. No exact SVG listed in the publisher’s Morocco catalogue. [Football Logos Morocco catalogue](https://football-logos.cc/morocco/)                            |
| 301  | UAE Pro League                        | Existing current UAE Pro League logo. The supplied vector uses a different league identity from the current provider mark.                                                                           |
| 6    | Africa Cup of Nations                 | Existing compact trophy. The bundled 2025 wordmark is too fine at rail size.                                                                                                                         |
| 1    | FIFA World Cup                        | Existing 2026 compact emblem.                                                                                                                                                                        |
| 922  | Women’s Africa Cup of Nations         | Existing WAFCON trophy. No matching edition-specific SVG located.                                                                                                                                    |
| 8    | FIFA Women’s World Cup                | Generic provider mark. The supplied 2027 SVG is a different edition from this destination’s 2023 data.                                                                                               |
| 538  | U-20 Africa Cup of Nations            | Generic CAF mark. No matching U-20 SVG located.                                                                                                                                                      |
| 973  | U-17 Africa Cup of Nations            | Existing CAF mark. The [official Morocco 2026 logo](https://www.cafonline.com/caf-u-17-africa-cup-of-nations/) is edition specific. The rail destination moves between editions.                        |
| 1015 | U-23 Africa Cup of Nations            | Generic CAF mark. No matching U-23 SVG located.                                                                                                                                                      |
| 490  | FIFA U-20 World Cup                   | Generic World Cup mark. No matching U-20 SVG located.                                                                                                                                                |
| 587  | FIFA U-17 World Cup                   | Generic World Cup mark. No matching U-17 SVG located.                                                                                                                                                |
| 480  | Men’s Olympic Tournament              | Existing Olympic football pictogram. No matching men’s event SVG located.                                                                                                                            |
| 524  | Women’s Olympic Tournament            | Existing Olympic football pictogram. No matching women’s event SVG located.                                                                                                                          |
| 950  | FIFA U-17 Women’s World Cup           | Generic World Cup mark. No matching women’s U-17 SVG located.                                                                                                                                        |
| 920  | FIFA U-20 Women’s World Cup           | Generic World Cup mark. No matching women’s U-20 SVG located.                                                                                                                                        |
| 29   | FIFA World Cup African qualifiers     | CAF federation mark. No matching African qualifiers SVG located.                                                                                                                                     |
| 36   | Africa Cup of Nations qualifiers      | Existing AFCON qualifying badge. No matching SVG located.                                                                                                                                            |
| 953  | U-23 Africa Cup of Nations qualifiers | Generic CAF mark. No matching U-23 qualifiers SVG located.                                                                                                                                           |
| 960  | UEFA EURO qualifiers                  | Existing EURO 2024 mark. The verified European Qualifiers SVG download is blocked with HTTP 403. [Football Logos qualifiers page](https://football-logos.cc/tournaments/uefa-european-qualifiers/)   |
| 44   | Women’s Super League                  | Existing Women’s Super League crest. No matching SVG located.                                                                                                                                        |
| 142  | Liga F                                | Existing Liga F wordmark. No matching SVG located.                                                                                                                                                   |
| 82   | Frauen-Bundesliga                     | Existing Frauen-Bundesliga crest. No matching SVG located.                                                                                                                                           |
| 139  | Serie A Women                         | Existing Serie A Women crest. No matching SVG located.                                                                                                                                               |
| 1191 | UEFA Women’s Europa Cup               | Existing competition trophy. The verified Women’s Europa Cup SVG download is blocked with HTTP 403. [Football Logos competition page](https://football-logos.cc/tournaments/uefa-womens-europa-cup/) |

## Club fixture marks

The reference uses 13 already-sourced club vectors and one fallback. The flagged club is 1º de Agosto (team 4913, Angola). Its verified SVG download was blocked with HTTP 403, so the fixture retains its existing club crest. [Football Logos club page](https://football-logos.cc/angola/primeiro-de-agosto/)
