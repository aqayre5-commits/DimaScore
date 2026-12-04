# DimaScore crest and flag audit

The 4 December 2026 audit read 2,175 team records and checked all 2,147 distinct provider crest URLs. Before the changes, the shared renderer displayed 1,515 raster marks from 1,506 distinct files. Of those files, 1,455 measured 150 px or less on their longest side. It also displayed 80 generic fallbacks, 58 SVG crests and 522 country flags.

The replacement SVGs were matched by club and country and checked for scalable artwork and a valid render. Geometry comparisons used the original provider raster where available. Current artwork was checked against the club or competition where the design had changed. Missing viewBoxes were added only when the source dimensions established the coordinates and the rendered artwork matched.

## Confirmed identity corrections

- **Newcastle United** (`34`). Superseded coat of arms. [Identity reference](https://www.newcastleunited.com/en/news/introducing-our-new-club-crest) · [Replacement SVG](https://resources.premierleague.com/premierleague25/badges/4.svg)
- **Aston Villa** (`66`). Obsolete AVFC/PREPARED shield. [Identity reference](https://www.avfc.co.uk/news/2023/october/02/aston-villa-football-club-seeks-further-fan-input-into-its-forthcoming-crest-redesign-process/) · [Replacement SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Aston_Villa.svg)
- **Girona** (`547`). Superseded crowned badge. [Identity reference](https://www.gironafc.cat/es/noticias/el-girona-fc-presenta-el-nuevo-escudo-ante-la-aficion) · [Replacement SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Girona.svg)
- **Seattle Sounders** (`1595`). Superseded Seattle Sounders crest. [Identity reference](https://www.soundersfc.com/news/sounders-fc-unveils-brand-evolution-officially-releasing-updated-crest-colors-an) · [Replacement SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Seattle_Sounders_FC.svg)
- **Northampton ON Chenecks** (`8884`). Provider camera placeholder. [Identity reference](https://onchenecks.com/club/on-chenecks/) · [Replacement SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Northampton_ON_Chenecks.svg)
- **UTS Rabat** (`14806`). Superseded green and yellow badge. [Identity reference](https://touargaclub.ma/) · [Replacement SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Union_Touarga_Sport_Rabat.svg)

The Newcastle United SVG comes from the Premier League. Football Logos catalogues the October 2026 crest, but its downloadable SVG returned HTTP 403. The CAF Confederation Cup rail uses CAF’s own trophy artwork in light and dark variants for the same reason. Moroccan Throne Cup’s existing badge is competition-specific. [Newcastle catalogue](https://football-logos.cc/england/newcastle/) · [Competition rail audit](left-rail/logo-audit.md)

The CAF Champions League entrant recorded as 15 de Agosto (19116) has Paraguay’s country code in the provider data. CAF identifies the entrant as Equatoguinean. Angola’s 1º de Agosto (4913) is a separate club. Its Football Logos download also returned HTTP 403. [CAF match report](https://www.cafonline.com/caf-champions-league/news/simba-sc-cruise-into-totalenergies-caf-champions-league-group-stage-with-emphatic-9-1-aggregate-victory/) · [Angola’s 1º de Agosto catalogue](https://football-logos.cc/angola/primeiro-de-agosto/)

## National-team flags

National team pages, match cards, tables and rankings use country flags. The display resolver applies verified country identities to 135 provider records with incomplete or incorrect national metadata. It corrects cases including South Sudan, Macao, Senegal U20, Kosovo U21, and Singapore U19. These overrides apply to rendering and leave stored provider IDs and routes intact. [AFC Macao match report](https://www.the-afc.com/en/national/asian_qualifiers/news/asian_qualifiers_macau_1-0_sri_lanka.html)

The flag audit checked 213 provider files for valid vector artwork. Four local SVGs address incorrect artwork, a cropped design or a more specific territorial flag.

| Flag | Change | Reference |
| --- | --- | --- |
| Bonaire | Replaced the generic Netherlands tricolour with the Bonaire flag | [SVG](https://purecatamphetamine.github.io/country-flag-icons/3x2/BQ-BO.svg) · [Official reference](https://repository.officiele-overheidspublicaties.nl/cvdr/CVDR812/2/html/CVDR812_2.html) |
| Martinique | Replaced the French tricolour with the regional flag | [SVG](https://raw.githubusercontent.com/lipis/flag-icons/v7.3.2/flags/4x3/mq.svg) · [Official reference](https://martinique.tribunal-administratif.fr/decisions-de-justice/dernieres-decisions/le-tribunal-annule-la-deliberation-adoptant-l-hymne-ansanm-comme-hymne-de-la-martinique) |
| Bosnia and Herzegovina | Restored the full 2:1 design and its blue fly stripe | [SVG](https://flagcdn.com/ba.svg) · [Official reference](https://www.parlament.ba/law/DownloadDocument?langTag=hr&lawDocumentId=39682910-7bc4-4b7e-a326-5d6c59109acd) |
| New Caledonia | Used the distinct territorial flag recognised alongside the French flag | [SVG](https://flagcdn.com/nc.svg) · [Official reference](https://www.oceaniafootball.com/archives-373/) |

## Installed club SVGs

Football Logos supplied the club artwork through its attributed archive except for Newcastle United as noted above. The register preserves each exact SVG source. [Football Logos](https://football-logos.cc/) · [Pinned archive](https://github.com/JoseArroyave/football-logos/tree/5ab11fed47427b3003f4b276554491fe683387b1/logos)

| Team | ID | Original source | Replacement |
| --- | ---: | --- | --- |
| Aberdeen | 252 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Aberdeen.svg) |
| Abia Warriors | 5171 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/Abia_Warriors.svg) |
| AC Milan | 489 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Milan.svg) |
| AEK Athens FC | 575 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/greece/AEK_Athens.svg) |
| AEK Larnaca | 614 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/cyprus/AEK_Larnaca.svg) |
| AF Elbasani | 20406 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/albania/AF_Elbasani.svg) |
| AFC Emley | 11936 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Emley_AFC.svg) |
| AFC Fylde | 1839 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/AFC_Fylde.svg) |
| AFC Stoneham | 8672 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/AFC_Stoneham.svg) |
| AFC Totton | 7612 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/AFC_Totton.svg) |
| AFC Wimbledon | 1333 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/AFC_Wimbledon.svg) |
| Ajax | 194 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/Ajax.svg) |
| Ajman | 2879 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Ajman_Club.svg) |
| Aktobe | 4563 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/kazakhstan/Aktobe.svg) |
| Al Ahly | 1577 | 113 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Al_Ahly_SC.svg) |
| Al Ain | 2865 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Al_Ain_FC.svg) |
| Al Diriyah | 26738 | 112 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Diriyah_Club.svg) |
| Al Ittihad | 1572 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Al_Ittihad_Alexandria_Club.svg) |
| Al Khaleej Saihat | 2928 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Khaleej.svg) |
| Al Kholood | 10509 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al-Kholood.svg) |
| AL Masry | 1031 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Al-Masry_SC.svg) |
| Al Najma | 2992 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Najma.svg) |
| Al Okhdood | 2977 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Okhdood.svg) |
| Al Riyadh | 10511 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Riyadh.svg) |
| Al Shabab | 2940 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Shabab.svg) |
| Al Taawon | 2936 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Taawoun.svg) |
| Al Wahda FC | 2875 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Al_Wahda_FC.svg) |
| Al-Ahli Jeddah | 2929 | 132 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Ahli.svg) |
| Al-Dhafra | 2873 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Al_Dhafra_FC.svg) |
| Al-Ettifaq | 2934 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Ettifaq.svg) |
| Al-Faisaly FC | 2930 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al-Faisaly_FC.svg) |
| Al-Fateh | 2931 | 74 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Fateh.svg) |
| Al-Fayha | 2944 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Fayha.svg) |
| Al-Hilal Saudi FC | 2932 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Hilal.svg) |
| Al-Ittihad FC | 2938 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Ittihad.svg) |
| Al-Jazira | 2871 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Al_Jazira_Club.svg) |
| Al-Nassr | 2939 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Nassr.svg) |
| Al-Qadisiyah FC | 2933 | 71 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Al_Qadsiah.svg) |
| Al-Wasl FC | 2872 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Al_Wasl_FC.svg) |
| Alanyaspor | 996 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Alanyaspor.svg) |
| Alashkert | 582 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/armenia/Alashkert.svg) |
| Alaves | 542 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Deportivo_Alav%C3%A9s.svg) |
| Albacete | 722 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Albacete.svg) |
| Alcoyano | 9686 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Alcoyano.svg) |
| Aldershot Town | 1818 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Aldershot_Town.svg) |
| Alfreton Town | 4677 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Alfreton_Town.svg) |
| Almeria | 723 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Almer%C3%ADa.svg) |
| Altrincham | 4700 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Altrincham_FC.svg) |
| Aluminij | 4358 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Aluminij.svg) |
| Alvechurch | 7692 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Alvechurch.svg) |
| Amorebieta | 9380 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Amorebieta.svg) |
| Angers | 77 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Angers.svg) |
| Anstey Nomads | 8681 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Anstey_Nomads.svg) |
| Antalyaspor | 1005 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Antalyaspor.svg) |
| Antequera | 9742 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Antequera.svg) |
| Apollon Limassol | 602 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/cyprus/Apollon_Limassol.svg) |
| Ararat-Armenia | 3683 | 145 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/armenia/Ararat-Armenia.svg) |
| Arosa | 9605 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Arosa_SC.svg) |
| Arsenal | 42 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Arsenal.svg) |
| AS Marsa | 10368 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Avenir_Sportif_de_La_Marsa.svg) |
| AS Roma | 497 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/AS_Roma.svg) |
| AS Soliman | 6253 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/AS_Soliman.svg) |
| Asante Kotoko | 6411 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ghana/Asante_Kotoko.svg) |
| Ascot United | 8685 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ascot_United_FC.svg) |
| Ashton United | 7693 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ashton_United.svg) |
| ASO Chlef | 931 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/ASO_Chlef.svg) |
| Aston Villa | 66 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Aston_Villa.svg) |
| Atalanta | 499 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Atalanta.svg) |
| Atert Bissen | 15847 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/luxembourg/FC_Atert_Bissen.svg) |
| Atletico Madrid | 530 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Atletico_Madrid.svg) |
| Atlético Baleares | 9381 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Atl%C3%A9tico_Baleares.svg) |
| Atlético Paso | 9791 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Atl%C3%A9tico_Paso.svg) |
| Auckland City | 2537 | 107 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/new-zealand/Auckland_City_FC.svg) |
| Auda | 4135 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/latvia/Auda.svg) |
| Auxerre | 108 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Auxerre.svg) |
| Avro | 8690 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Avro_FC.svg) |
| AZ Alkmaar | 201 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/AZ_Alkmaar.svg) |
| Bala Town | 352 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/Bala_Town_FC.svg) |
| Bamber Bridge | 7695 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bamber_Bridge.svg) |
| Banga | 3858 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/lithuania/Banga.svg) |
| Baniyas SC | 2877 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Baniyas_Club.svg) |
| Baník Ostrava | 3713 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/czech-republic/Ban%C3%ADk_Ostrava.svg) |
| Barakaldo | 5251 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Barakaldo.svg) |
| Barcelona | 529 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Barcelona.svg) |
| Barnet | 1369 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Barnet.svg) |
| Barnsley | 747 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Barnsley.svg) |
| Barrow | 1819 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Barrow_AFC.svg) |
| Bate Borisov | 388 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/belarus/BATE_Borisov.svg) |
| Bath City | 8657 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bath_City.svg) |
| Bayer Leverkusen | 168 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Bayer_Leverkusen.svg) |
| Bayern München | 157 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Bayern_Munich.svg) |
| Başakşehir | 564 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Ba%C5%9Fak%C5%9Fehir.svg) |
| Bedford Town | 7616 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bedford_Town.svg) |
| Beitar Jerusalem | 657 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/israel/Beitar_Jerusalem.svg) |
| Benfica | 211 | 152 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/portugal/Benfica.svg) |
| Berkhamsted | 7214 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Berkhamsted.svg) |
| Beşiktaş | 549 | 91 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Be%C5%9Fikta%C5%9F.svg) |
| Bibiani Gold Stars | 17993 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ghana/Bibiani_Gold_Stars.svg) |
| Biggleswade Town | 7700 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Biggleswade_Town.svg) |
| Billericay Town | 4678 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Billericay_Town.svg) |
| Bishop Auckland | 8708 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bishop_Auckland.svg) |
| Blackpool | 1356 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Blackpool.svg) |
| Blyth Spartans | 8650 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Blyth_Spartans.svg) |
| Boca Juniors | 451 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/argentina/Boca_Juniors.svg) |
| Bologna | 500 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Bologna.svg) |
| Boreham Wood | 1830 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Boreham_Wood.svg) |
| Borussia Dortmund | 165 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Borussia_Dortmund.svg) |
| Borussia Mönchengladbach | 163 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Borussia_M%C3%B6nchengladbach.svg) |
| Boston United | 8146 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Boston_United.svg) |
| Botev Plovdiv | 634 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/bulgaria/Botev_Plovdiv.svg) |
| Bournemouth | 35 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bournemouth.svg) |
| Brackley Town | 4701 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Brackley_Town.svg) |
| Bracknell Town | 7619 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bracknell_Town.svg) |
| Brann | 319 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/norway/Brann.svg) |
| Bravo | 4359 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Bravo.svg) |
| Breidablik | 276 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/iceland/Breidablik.svg) |
| Brentford | 55 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Brentford.svg) |
| Brentwood Town | 7216 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Brentwood_Town.svg) |
| Brighton | 51 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Brighton.svg) |
| Bristol Rovers | 1334 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bristol_Rovers.svg) |
| Bromley | 1832 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bromley.svg) |
| Burgos | 9580 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Burgos_CF.svg) |
| Burnley | 44 | 131 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Burnley.svg) |
| Bury | 1344 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bury.svg) |
| Bury Town | 7622 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Bury_Town.svg) |
| Buxton | 7706 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Buxton.svg) |
| Cadiz | 724 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/C%C3%A1diz_CF.svg) |
| Caernarfon Town | 356 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/Caernarfon_Town.svg) |
| Cagliari | 490 | 124 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Cagliari.svg) |
| Carshalton Athletic | 7707 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Carshalton_Athletic.svg) |
| Castellón | 5254 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Castell%C3%B3n.svg) |
| CD Coria | 9827 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Coria.svg) |
| Celje | 4360 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Celje.svg) |
| Celtic | 247 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Celtic.svg) |
| Ceramica Cleopatra | 14651 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Ceramica_Cleopatra_FC.svg) |
| CF Pachuca | 2292 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/mexico/Pachuca.svg) |
| Chatham Town | 8737 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chatham_Town.svg) |
| Chelmsford City | 4689 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chelmsford_City.svg) |
| Chelsea | 49 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chelsea.svg) |
| Chesham United | 4702 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chesham_United.svg) |
| Cheshunt | 7708 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Cheshunt.svg) |
| Chester | 1820 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chester_FC.svg) |
| Chesterfield | 1345 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chesterfield.svg) |
| Chichester City | 7628 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chichester_City.svg) |
| Chippenham Town | 8147 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chippenham_Town.svg) |
| Chorley | 4679 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Chorley.svg) |
| Cieza | 20277 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Cieza.svg) |
| Ciudad de Lucena | 9756 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Ciudad_de_Lucena.svg) |
| Cliftonville FC | 2266 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/northern-ireland/Cliftonville.svg) |
| Club Africain | 988 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Club_Africain.svg) |
| Club Tijuana | 2280 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/mexico/Club_Tijuana.svg) |
| CODM Meknès | 22218 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/COD_Meknès.svg) |
| Coleraine FC | 669 | 111 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/northern-ireland/Coleraine.svg) |
| Concord Rangers | 8658 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Concord_Rangers.svg) |
| Cordoba | 713 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/C%C3%B3rdoba.svg) |
| Coruxo | 9385 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Coruxo.svg) |
| Corvinul Hunedoara | 20034 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/romania/Corvinul_Hunedoara.svg) |
| Coventry | 1346 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Coventry_City.svg) |
| CR Belouizdad | 904 | 104 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/CR_Belouizdad.svg) |
| Crawley Town | 1362 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Crawley_Town.svg) |
| Cray Wanderers | 7711 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Cray_Wanderers.svg) |
| Cremonese | 520 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Cremonese.svg) |
| Crowborough Athletic | 8760 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Crowborough_Athletic.svg) |
| Crusaders FC | 697 | 177 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/northern-ireland/Crusaders.svg) |
| Crystal Palace | 52 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Crystal_Palace.svg) |
| CS Constantine | 911 | 151 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/CS_Constantine.svg) |
| CS Hammam-Lif | 1191 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/CS_Hammam-Lif.svg) |
| CS Sfaxien | 983 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/CS_Sfaxien.svg) |
| CSKA 1948 | 1426 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/bulgaria/CSKA_1948.svg) |
| CSKA Sofia | 853 | 124 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/bulgaria/CSKA-Sofia.svg) |
| Dagenham & Redbridge | 1821 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Dagenham_%26_Redbridge.svg) |
| Damac | 2956 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Damac.svg) |
| Dartford | 4690 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Dartford.svg) |
| DC United | 1615 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/DC_United.svg) |
| Deportiva Minera | 9811 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Deportiva_Minera.svg) |
| Deportivo La Coruna | 544 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Deportivo_La_Coru%C3%B1a.svg) |
| Difaa EL Jadida | 964 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Difaâ_Hassani_El_Jadidi.svg) |
| Dila | 3499 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/georgia/Dila.svg) |
| Dinamo Batumi | 705 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/georgia/Dinamo_Batumi.svg) |
| Dinamo Brest | 386 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/belarus/Dinamo_Brest.svg) |
| Dinamo Minsk | 394 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/belarus/Dinamo-Minsk.svg) |
| Dinamo Tbilisi | 2262 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/georgia/Dinamo_Tbilisi.svg) |
| Don Benito | 5259 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Don_Benito.svg) |
| Drita | 14281 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/kosovo/Drita.svg) |
| Dulwich Hamlet | 8149 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Dulwich_Hamlet.svg) |
| Durban City | 24757 | 165 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Durban_City_FC.svg) |
| Dynamo Kyiv | 572 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ukraine/Dynamo_Kyiv.svg) |
| East Grinstead Town | 7224 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/East_Grinstead_Town.svg) |
| Eastbourne Borough | 4704 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Eastbourne_Borough.svg) |
| Eastleigh | 1822 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Eastleigh.svg) |
| Ebbsfleet United | 1840 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ebbsfleet_United.svg) |
| Eibar | 545 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Eibar.svg) |
| Eintracht Frankfurt | 169 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Eintracht_Frankfurt.svg) |
| El Geish | 1039 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Tala%27ea_El_Gaish_SC.svg) |
| El Gouna FC | 1574 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/El_Gouna_FC.svg) |
| El Kanemi Warriors | 5175 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/El-Kanemi_Warriors.svg) |
| El Mokawloon | 1575 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Al_Mokawloon_Al_Arab_SC.svg) |
| Elche | 797 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Elche.svg) |
| Eldense | 9692 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Eldense.svg) |
| Enfield Town | 7714 | 143 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Enfield_Town.svg) |
| Enppi | 1037 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/ENPPI_SC.svg) |
| Erzurumspor FK | 1009 | 131 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/erzurumspor.svg) |
| ES Metlaoui | 984 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/%C3%89toile_Sportive_de_M%C3%A9tlaoui.svg) |
| ES Sahel | 990 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/%C3%89toile_Sportive_du_Sahel.svg) |
| ES Setif | 905 | 118 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/ES_S%C3%A9tif.svg) |
| ES Tunis | 980 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Esp%C3%A9rance_Sportive_de_Tunis.svg) |
| ES Zarzis | 989 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/ES_Zarzis.svg) |
| Espanyol | 540 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Espanyol.svg) |
| Everton | 45 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Everton.svg) |
| Exeter City | 1364 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Exeter_City.svg) |
| Farnborough | 7715 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Farnborough.svg) |
| Farnham Town | 8783 | 127 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Farnham_Town.svg) |
| Fatih Karagümrük | 3589 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Fatih_Karag%C3%BCmr%C3%BCk.svg) |
| FC Andorra | 8157 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/FC_Andorra.svg) |
| FC Augsburg | 170 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Augsburg.svg) |
| FC Cartagena | 5262 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/FC_Cartagena.svg) |
| FC Halifax Town | 1841 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/FC_Halifax_Town.svg) |
| FC Lugano | 606 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/switzerland/Lugano.svg) |
| FC Nordsjaelland | 398 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/denmark/FC_Nordsj%C3%A6lland.svg) |
| FC Porto | 212 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/portugal/FC_Porto.svg) |
| FC Schalke 04 | 174 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Schalke_04.svg) |
| FC ST. Gallen | 1011 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/switzerland/St._Gallen.svg) |
| FC St. Pauli | 186 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/St_Pauli.svg) |
| FC Thun | 1012 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/switzerland/Thun.svg) |
| FC Urartu | 2276 | 117 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/armenia/Urartu.svg) |
| Fehérvár FC | 610 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/hungary/Feh%C3%A9rv%C3%A1r.svg) |
| Fenerbahçe | 611 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Fenerbah%C3%A7e.svg) |
| Feyenoord | 209 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/Feyenoord.svg) |
| Fiorentina | 502 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Fiorentina.svg) |
| FK Crvena Zvezda | 598 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/serbia/Crvena_Zvezda.svg) |
| FK Jablonec | 1122 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/czech-republic/Jablonec.svg) |
| FK Košice | 10534 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovakia/Ko%C5%A1ice.svg) |
| FK Liepaja | 661 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/latvia/Liep%C4%81ja.svg) |
| FK Zalgiris Vilnius | 586 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/lithuania/%C5%BDalgiris_Vilnius.svg) |
| Flackwell Heath | 8785 | 119 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Flackwell_Heath.svg) |
| Flamengo | 127 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/brazil/Flamengo.svg) |
| Fleetwood Town | 1336 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Fleetwood_Town.svg) |
| Fluminense | 124 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/brazil/Fluminense.svg) |
| Fredrikstad | 2149 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/norway/Fredrikstad.svg) |
| Frosinone | 512 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Frosinone_Calcio.svg) |
| Fulham | 36 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Fulham.svg) |
| FUS Rabat | 977 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Fath_Union_Sports_Rabat.svg) |
| Future FC | 16431 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Modern_Sport_FC.svg) |
| Gainsborough Trinity | 4691 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Gainsborough_Trinity.svg) |
| Gais | 2170 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/sweden/GAIS.svg) |
| Galatasaray | 645 | 118 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Galatasaray.svg) |
| Gangwon FC | 2746 | 147 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-korea/Gangwon_FC.svg) |
| Gateshead | 1823 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Gateshead_FC.svg) |
| Genoa | 495 | 113 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Genoa.svg) |
| Ghazl El Mehalla | 13819 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Ghazl_El_Mahalla.svg) |
| Gillingham | 1347 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Gillingham.svg) |
| Gimnástica Segoviana | 9387 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Gimn%C3%A1stica_Segoviana.svg) |
| Girona | 547 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Girona.svg) |
| GKS Katowice | 3484 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/poland/GKS_Katowice.svg) |
| GO Ahead Eagles | 410 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/Go_Ahead_Eagles.svg) |
| GOR Mahia | 2467 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/kenya/Gor_Mahia_FC.svg) |
| Gosport Borough | 7717 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Gosport_Borough.svg) |
| Granada CF | 715 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Granada.svg) |
| Guijuelo | 9388 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Guijuelo.svg) |
| Guiseley AFC | 1824 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Guiseley_AFC.svg) |
| Halesowen Town | 7644 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Halesowen_Town.svg) |
| Hamburger SV | 175 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Hamburger_SV.svg) |
| Hamrun Spartans | 4626 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/malta/Hamrun_Spartans.svg) |
| Hanwell Town | 7645 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hanwell_Town.svg) |
| Hapoel Tel Aviv | 4501 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/israel/Hapoel_Tel_Aviv.svg) |
| Harborough Town | 8812 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Harborough_Town.svg) |
| Harrogate Town | 1842 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Harrogate_Town.svg) |
| Hashtag United | 14411 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hashtag_United.svg) |
| Hassania Agadir | 973 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Hassania_Agadir.svg) |
| Hatta SC | 2869 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Hatta.svg) |
| Haverfordwest County AFC | 2194 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/Haverfordwest_County.svg) |
| Hayes & Yeading United | 7720 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hayes_%26_Yeading_United.svg) |
| Hebburn Town | 8822 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hebburn_Town.svg) |
| Hednesford Town | 7721 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hednesford_Town_FC.svg) |
| Hellas Verona | 504 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Hellas_Verona.svg) |
| Hemel Hempstead Town | 8660 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hemel_Hempstead_Town.svg) |
| Hereford | 4692 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hereford_FC.svg) |
| Hibernian | 249 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Hibernian.svg) |
| Hitchin Town | 4682 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hitchin_Town.svg) |
| HJK Helsinki | 649 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/finland/HJK_Helsinki.svg) |
| Horsham | 7723 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Horsham.svg) |
| Huesca | 726 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Huesca.svg) |
| Hull City | 64 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hull_City.svg) |
| Hyde United | 4694 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Hyde_United.svg) |
| IFK Goteborg | 366 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/sweden/IFK_G%C3%B6teborg.svg) |
| Ilkeston Town | 7236 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ilkeston_Town.svg) |
| Ilves | 1163 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/finland/Ilves.svg) |
| Inter | 505 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Inter.svg) |
| Inter Miami | 9568 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Inter_Miami_CF.svg) |
| Inter Turku | 1164 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/finland/Inter_Turku.svg) |
| Ipswich | 57 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ipswich.svg) |
| Ismaily SC | 1030 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Ismaily_SC.svg) |
| Ittihad Tanger | 974 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/IR_Tanger.svg) |
| Jeunesse Sportive Omrane | 18284 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Jeunesse_Sportive_d%27El_Omrane.svg) |
| JS Kabylie | 918 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/JS_Kabylie.svg) |
| JS Saoura | 914 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/JS_Saoura.svg) |
| Kaizer Chiefs | 2691 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Kaizer_Chiefs.svg) |
| Kasımpaşa | 1004 | 173 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Kas%C4%B1mpa%C5%9Fa.svg) |
| Kauno Žalgiris | 3872 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/lithuania/Kauno_%C5%BDalgiris.svg) |
| Kawkab Marrakech | 971 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Kawkab_of_Marrakech.svg) |
| Kayserispor | 1001 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Kayserispor.svg) |
| Kettering Town | 8654 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Kettering_Town.svg) |
| Khenchela | 10752 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/USM_Khenchela.svg) |
| Kidderminster Harriers | 4695 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Kidderminster_Harriers.svg) |
| Kilmarnock | 250 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Kilmarnock.svg) |
| King's Lynn Town | 8655 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/King%27s_Lynn_Town.svg) |
| Kocaelispor | 7411 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Kocaelispor.svg) |
| Konyaspor | 607 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Konyaspor.svg) |
| Koper | 4374 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Koper.svg) |
| KuPS | 1165 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/finland/KuPS.svg) |
| Kwara United | 5185 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/Kwara_United.svg) |
| La Fiorita | 2249 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/san-marino/La_Fiorita.svg) |
| Lancaster City | 7726 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Lancaster_City.svg) |
| Larne | 5354 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/northern-ireland/Larne.svg) |
| Las Palmas | 534 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Las_Palmas.svg) |
| Las Vegas Lights | 3998 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Las_Vegas_Lights_FC.svg) |
| Lazio | 487 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Lazio.svg) |
| Le Havre | 111 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Le_Havre_AC.svg) |
| Le Mans | 1298 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Le_Mans_FC.svg) |
| Leamington | 8656 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leamington.svg) |
| Leatherhead | 4696 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leatherhead.svg) |
| Lecce | 867 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Lecce.svg) |
| Leeds | 63 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leeds_United.svg) |
| Leganes | 537 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Legan%C3%A9s.svg) |
| Legia Warszawa | 339 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/poland/Legia_Warszawa.svg) |
| Leicester | 46 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leicester.svg) |
| Leighton Town | 8846 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leighton_Town.svg) |
| Leiston | 7727 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leiston.svg) |
| Levante | 539 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Levante.svg) |
| Levski Sofia | 646 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/bulgaria/Levski_Sofia.svg) |
| Lewes | 7728 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Lewes.svg) |
| Leyton Orient | 1373 | 156 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Leyton_Orient.svg) |
| Lille | 79 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Lille.svg) |
| Lillestrom | 321 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/norway/Lillestr%C3%B8m.svg) |
| Lincoln Red Imps FC | 667 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/gibraltar/Lincoln_Red_Imps.svg) |
| Linfield | 583 | 148 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/northern-ireland/Linfield.svg) |
| Liverpool | 40 | 78 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Liverpool_FC.svg) |
| LNZ Cherkasy | 17161 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ukraine/LNZ_Cherkasy.svg) |
| Lorient | 97 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Lorient_FC.svg) |
| Los Angeles Galaxy | 1605 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Los_Angeles_Galaxy.svg) |
| Ludogorets | 566 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/bulgaria/Ludogorets.svg) |
| Maccabi Tel Aviv | 604 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/israel/Maccabi_Tel-Aviv.svg) |
| Maghreb Fès | 3453 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Maghreb_of_Fez.svg) |
| Malaga | 535 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/M%C3%A1laga.svg) |
| Mallorca | 798 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Mallorca.svg) |
| Malvern Town | 8870 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Malvern_Town.svg) |
| Mamelodi Sundowns | 2699 | 178 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Mamelodi_Sundowns.svg) |
| Manchester City | 50 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Manchester_City.svg) |
| Manchester United | 33 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Manchester_United.svg) |
| Manresa | 9675 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Manresa.svg) |
| Mansfield Town | 1374 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Mansfield_Town.svg) |
| Margate | 7730 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Margate.svg) |
| Maribor | 552 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Maribor.svg) |
| Marine | 7656 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Marine.svg) |
| Marseille | 81 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Marseille.svg) |
| Masr | 7520 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/ZED_FC.svg) |
| MB Rouisset | 10777 | 115 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/MB_Rouissat.svg) |
| MC Alger | 906 | 101 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/MC_Alger.svg) |
| MC Oran | 907 | 125 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/MC_Oran.svg) |
| Medeama | 12255 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ghana/Medeama_SC.svg) |
| Merthyr Town | 7732 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/Merthyr_Town.svg) |
| Metz | 112 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/FC_Metz.svg) |
| Mijas Las Lagunas | 22569 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Mijas-Las_Lagunas.svg) |
| Minnesota United FC | 1612 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Minnesota_United_FC.svg) |
| Mirandes | 799 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Mirand%C3%A9s.svg) |
| ML Vitebsk | 7808 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/belarus/ML_Vitebsk.svg) |
| Monterrey | 2282 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/mexico/Monterrey.svg) |
| Monza | 1579 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Monza.svg) |
| Morecambe | 1375 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Morecambe.svg) |
| Motherwell | 256 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Motherwell.svg) |
| Nantes | 83 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Nantes.svg) |
| Napoli | 492 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Napoli.svg) |
| Needham Market | 7735 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Needham_Market.svg) |
| Neman | 387 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/belarus/Neman.svg) |
| NEOM | 10513 | 137 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/saudi-arabia/Neom_SC.svg) |
| Newcastle United | 34 | 149 × 150 PNG | [SVG](https://resources.premierleague.com/premierleague25/badges/4.svg) |
| Nice | 84 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Nice.svg) |
| Northampton ON Chenecks | 8884 | Generic camera placeholder | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Northampton_ON_Chenecks.svg) |
| Northwich Victoria | 8885 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Northwich_Victoria.svg) |
| Nottingham Forest | 65 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Nottingham_Forest.svg) |
| Notts County | 1376 | 113 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Notts_County.svg) |
| Novi Pazar | 2643 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/serbia/FK_Novi_Pazar.svg) |
| Numancia | 717 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Numancia.svg) |
| Olimpija Ljubljana | 677 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovenia/Olimpija_Ljubljana_%281945%E2%80%932005%29.svg) |
| Olympic El Qanah | 13822 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/El_Qanah_FC.svg) |
| Olympique Akbou | 10780 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/Olympique_Akbou.svg) |
| Olympique Béja | 10625 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Olympique_B%C3%A9ja.svg) |
| Olympique Dcheïra | 3454 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Olympique_Dcheira.svg) |
| Ordabasy | 692 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/kazakhstan/Ordabasy.svg) |
| Orlando Pirates | 2700 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Orlando_Pirates.svg) |
| Osasuna | 727 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Osasuna.svg) |
| Oviedo | 718 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Oviedo.svg) |
| Oxford City | 4684 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Oxford_City.svg) |
| Oxford United | 1338 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Oxford_United.svg) |
| Pafos | 3403 | 115 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/cyprus/Pafos.svg) |
| Paide | 3528 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/estonia/Paide.svg) |
| Pakhtakor | 4220 | 121 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uzbekistan/Pakhtakor.svg) |
| Palmeiras | 121 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/brazil/Palmeiras.svg) |
| Panathinaikos | 617 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/greece/Panathinaikos.svg) |
| Panevėžys | 3874 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/lithuania/Panev%C4%97%C5%BEys.svg) |
| PAOK | 619 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/greece/PAOK.svg) |
| Paradou AC | 915 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/Paradou_AC.svg) |
| Paris FC | 114 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Paris_FC.svg) |
| Paris Saint Germain | 85 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Paris_Saint-Germain_%28PSG%29.svg) |
| Parma | 523 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Parma.svg) |
| Partizani | 708 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/albania/Partizani.svg) |
| Penybont | 2191 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/Penybont.svg) |
| Peterborough Sports | 7737 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Peterborough_Sports.svg) |
| Petrojet | 1041 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Petrojet_FC.svg) |
| Peña Sport | 9406 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Pe%C3%B1a_Sport.svg) |
| Pharco | 15736 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Pharco_FC.svg) |
| Pisa | 801 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Pisa.svg) |
| Plymouth Parkway | 8899 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Plymouth_Parkway.svg) |
| Poblense | 5273 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Poblense.svg) |
| Ponferradina | 4907 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Ponferradina.svg) |
| Pontevedra | 9407 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Pontevedra_CF.svg) |
| Poole Town | 7738 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Poole_Town.svg) |
| Port Vale | 1351 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Port_Vale_FC.svg) |
| Portugalete | 9408 | 150 × 150 JPEG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Portugalete.svg) |
| Progrès Sakiet Eddaïer | 13358 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/PS_Sakiet_Eddaier.svg) |
| PSV Eindhoven | 197 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/PSV_Eindhoven.svg) |
| Pyramids FC | 1036 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Pyramids_FC.svg) |
| Qarabag | 556 | 118 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/azerbaijan/Qaraba%C4%9F.svg) |
| Racing Club Warwick | 8904 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Racing_Club_Warwick.svg) |
| Racing Santander | 4665 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Racing_Santander.svg) |
| Radcliffe | 7740 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Radcliffe.svg) |
| Raja Casablanca | 976 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Raja_Casablanca.svg) |
| Raków Częstochowa | 3491 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/poland/Rak%C3%B3w_Cz%C4%99stochowa.svg) |
| Rangers | 257 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/Rangers.svg) |
| Rapid Vienna | 781 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/austria/Rapid_Vienna.svg) |
| Rayo Majadahonda | 861 | 150 × 241 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Rayo_Majadahonda.svg) |
| Rayo Vallecano | 728 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Rayo_Vallecano.svg) |
| RB Leipzig | 173 | 200 × 103 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/RB_Leipzig.svg) |
| Reading | 53 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Reading.svg) |
| Real Bedford | 21712 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Real_Bedford.svg) |
| Real Betis | 543 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Real_Betis.svg) |
| Real Jaén | 5274 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Real_Ja%C3%A9n_CF.svg) |
| Real Madrid | 541 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Real_Madrid.svg) |
| Real Sociedad | 548 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Real_Sociedad.svg) |
| Real Unión | 9586 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Real_Uni%C3%B3n.svg) |
| Redcar Athletic | 16994 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Redcar_Athletic.svg) |
| Remo Stars | 5191 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/Remo_Stars.svg) |
| Renaissance Berkane | 962 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/RS_Berkane.svg) |
| Rennes | 94 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Rennes.svg) |
| Riga | 10124 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/latvia/Riga.svg) |
| River Plate | 435 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/argentina/River_Plate.svg) |
| Rivers United | 5192 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/Rivers_United.svg) |
| Rochdale | 1339 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Rochdale.svg) |
| Romford | 7248 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Romford_FC.svg) |
| Royston Town | 7742 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Royston_Town.svg) |
| RSD Alcalá | 9714 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/RSD_Alcal%C3%A1.svg) |
| Rushall Olympic | 7743 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Rushall_Olympic.svg) |
| Sabadell | 9593 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Sabadell.svg) |
| Samartex | 20022 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/ghana/Samartex.svg) |
| Samsunspor | 3603 | 121 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Samsunspor.svg) |
| Santa Clara | 227 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/portugal/Santa_Clara.svg) |
| Sassuolo | 488 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Sassuolo.svg) |
| SC Braga | 217 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/portugal/SC_Braga.svg) |
| SC Freiburg | 160 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Freiburg.svg) |
| SC Paderborn 07 | 185 | 219 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/SC_Paderborn.svg) |
| Scarborough Athletic | 7745 | 131 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Scarborough_Athletic.svg) |
| Seattle Sounders | 1595 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/usa/Seattle_Sounders_FC.svg) |
| Sekhukhune United | 15537 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Sekhukhune_United.svg) |
| Servette FC | 2184 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/switzerland/Servette.svg) |
| Shabab Al Ahli Dubai | 2870 | 220 × 231 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Shabab_Al_Ahli_Dubai_FC.svg) |
| Shamrock Rovers | 652 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/republic-of-ireland/Shamrock_Rovers.svg) |
| Sharjah FC | 2874 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/uae/Sharjah_FC.svg) |
| Sheffield Wednesday | 74 | 128 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Sheffield_Wednesday.svg) |
| Shelbourne | 3854 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/republic-of-ireland/Shelbourne.svg) |
| Shkendija | 609 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/north-macedonia/Shk%C3%ABndija.svg) |
| Sholing | 7668 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Sholing_FC.svg) |
| Shooting Stars | 5504 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/nigeria/Shooting_Stars.svg) |
| Sigma Olomouc | 2250 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/czech-republic/Sigma_Olomouc.svg) |
| Sileks | 4331 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/north-macedonia/Sileks.svg) |
| Simba | 6432 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tanzania/Simba_SC.svg) |
| Sittingbourne | 7250 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Sittingbourne.svg) |
| Slask Wroclaw | 337 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/poland/%C5%9Al%C4%85sk_Wroc%C5%82aw.svg) |
| Slough Town | 4685 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Slough_Town.svg) |
| Slovan Bratislava | 656 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovakia/Slovan_Bratislava.svg) |
| Smouha SC | 1044 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Smouha_SC.svg) |
| Solihull Moors | 1834 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Solihull_Moors.svg) |
| South Shields | 7746 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/South_Shields.svg) |
| Spaeri | 14864 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/georgia/FC_Spaeri.svg) |
| Spalding United | 7671 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Spalding_United.svg) |
| Spartak Trnava | 1120 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovakia/Spartak_Trnava.svg) |
| Spennymoor Town | 4707 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Spennymoor_Town.svg) |
| Sporting Gijon | 731 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Sporting_Gij%C3%B3n.svg) |
| St Albans City | 4708 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/St_Albans_City.svg) |
| ST Mirren | 251 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/scotland/St._Mirren.svg) |
| Stade Tunisien | 991 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Stade_Tunisien.svg) |
| Stamford | 4709 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stamford_AFC.svg) |
| Stanway Rovers | 8950 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stanway_Rovers.svg) |
| Stellenbosch | 4905 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/south-africa/Stellenbosch_FC.svg) |
| Stevenage | 1368 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stevenage.svg) |
| Stjarnan | 275 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/iceland/Stjarnan.svg) |
| Stockport County | 4686 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stockport_County.svg) |
| Stockton Town | 8953 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stockton_Town.svg) |
| Stotfold | 8955 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Stotfold.svg) |
| Struga | 4346 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/north-macedonia/Struga.svg) |
| Sturm Graz | 637 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/austria/Sturm_Graz.svg) |
| Sunderland | 746 | 180 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Sunderland.svg) |
| SV Elversberg | 1660 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/SV_Elversberg.svg) |
| Swindon Town | 1353 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Swindon_Town.svg) |
| Tamworth | 7752 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Tamworth.svg) |
| Taunton Town | 4711 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Taunton_Town.svg) |
| Tenerife | 719 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Tenerife.svg) |
| Thame United | 7675 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Thame_United.svg) |
| The New Saints | 354 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/wales/The_New_Saints.svg) |
| Three Bridges | 7676 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Three_Bridges.svg) |
| Tikveš | 4348 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/north-macedonia/Tikves.svg) |
| Tirana | 694 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/albania/Tirana.svg) |
| Torino | 503 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Torino.svg) |
| Torpedo Kutaisi | 685 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/georgia/Torpedo_Kutaisi.svg) |
| Tottenham | 47 | 82 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Tottenham.svg) |
| Toulouse | 96 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/france/Toulouse.svg) |
| Trabzonspor | 998 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/Trabzonspor.svg) |
| Tre Fiori | 2260 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/san-marino/Tre_Fiori.svg) |
| Tre Penne | 700 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/san-marino/Tre_Penne.svg) |
| Tromso | 325 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/norway/Troms%C3%B8.svg) |
| Truro City | 4699 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Truro_City.svg) |
| Tudelano | 5279 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/CD_Tudelano.svg) |
| Twente | 415 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/netherlands/Twente.svg) |
| UD Logroñés | 5280 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/UD_Logro%C3%B1%C3%A9s.svg) |
| UD Ourense | 9617 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/UD_Ourense.svg) |
| Udinese | 494 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Udinese.svg) |
| UNA Strassen | 2036 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/luxembourg/UNA_Strassen.svg) |
| Union Berlin | 182 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Union_Berlin.svg) |
| Unionistas de Salamanca | 5281 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Unionistas_de_Salamanca_CF.svg) |
| United of Manchester | 7754 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/United_of_Manchester.svg) |
| Universitatea Cluj | 2599 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/romania/Universitatea_Cluj.svg) |
| Universitatea Craiova | 632 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/romania/Universitatea_Craiova.svg) |
| US Ben Guerdane | 986 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/US_Ben_Guerdane.svg) |
| US Biskra | 909 | 152 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/US_Biskra.svg) |
| US Monastirienne | 992 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tunisia/Union_Sportive_Monastirienne.svg) |
| USM Alger | 910 | 109 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/algeria/USM_Alger.svg) |
| UTS Rabat | 14806 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/morocco/Union_Touarga_Sport_Rabat.svg) |
| Uxbridge | 7257 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Uxbridge.svg) |
| Valencia | 532 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Valencia.svg) |
| Venezia | 517 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/italy/Venezia.svg) |
| Vestri | 4165 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/iceland/Vestri.svg) |
| VfB Stuttgart | 172 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/VfB_Stuttgart.svg) |
| Viking | 759 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/norway/Viking_FK.svg) |
| Villarreal | 533 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Villarreal.svg) |
| Virtus | 5308 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/san-marino/Virtus.svg) |
| Vojvodina | 702 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/serbia/FK_Vojvodina.svg) |
| VPS | 650 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/finland/VPS.svg) |
| Wadi Degla | 1046 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Wadi_Degla_SC.svg) |
| Walsall | 1342 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Walsall.svg) |
| Walton & Hersham | 8986 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Walton_%26_Hersham.svg) |
| Ware | 7678 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Ware.svg) |
| Warrington Town | 7756 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Warrington_Town.svg) |
| Wealdstone | 8663 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Wealdstone.svg) |
| Welling United | 8664 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Welling_United.svg) |
| Werder Bremen | 162 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/germany/Werder_Bremen.svg) |
| West Ham | 48 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/West_Ham.svg) |
| Weston-super-Mare | 4687 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Weston_Super_Mare.svg) |
| Whitstable Town | 7680 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Whitstable_Town.svg) |
| Wimborne Town | 7758 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Wimborne_Town.svg) |
| Winslow United | 9004 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Winslow_United.svg) |
| Wisla Krakow | 338 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/poland/Wis%C5%82a_Krak%C3%B3w.svg) |
| Woking | 1836 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Woking_FC.svg) |
| Woodford Town | 9009 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Woodford_Town.svg) |
| Worcester City | 9010 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Worcester_City.svg) |
| Workington | 7265 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Workington_AFC.svg) |
| Worksop Town | 7266 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Worksop_Town.svg) |
| Worthing | 7761 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/england/Worthing.svg) |
| Xerez | 9770 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Xerez_CD.svg) |
| Young Africans | 5370 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/tanzania/Young_Africans.svg) |
| Zamalek SC | 1040 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/egypt/Zamalek_SC.svg) |
| Zamora | 9418 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/Zamora.svg) |
| Zimbru | 4633 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/moldova/Zimbru.svg) |
| Águilas | 9823 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/spain/%C3%81guilas_FC.svg) |
| Çorum FK | 6343 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/turkey/%C3%87orum_FK.svg) |
| Šiauliai | 3870 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/lithuania/%C5%A0iauliai.svg) |
| Železničar Pančevo | 12360 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/serbia/Zeleznicar_Pancevo.svg) |
| Žilina | 3554 | 150 × 150 PNG | [SVG](https://raw.githubusercontent.com/JoseArroyave/football-logos/5ab11fed47427b3003f4b276554491fe683387b1/logos/slovakia/%C5%BDilina.svg) |
