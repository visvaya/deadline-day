# Image sources: club crests, competition logos and flags

**Decision of 2026-12-23.** The game shows real club crests from `public/crests/`, competition logos from
`public/competitions/` and country flags from `public/flags/`. Every file belongs to its owner and is
**not covered by this repository's licence** (AGPL-3.0-only); the names, crests and marks are used for
identification only. The files were downloaded from Wikipedia and Wikimedia Commons on 2026-12-23, and
the table below records for each one the local path, the Wikipedia file page and the
licence mark shown there then. Where the mark is "Fair use" the file is non-free and stays limited to
identification in the game. For the Ekstraklasa logo the file page says both "PD" and non-free; it is
treated as non-free.

`public/crests/list/` holds reduced, sharpened copies of the league crests for the club list, made from the
files below by `pnpm crests:thumbnails`.

The five PNG crests are **scaled down to at most 128 px** on the longer side: the game draws them at 36 px
at most, and the originals (up to 2500 px) made the club list download several hundred kilobytes.

The Ekstraklasa league logo (`public/competitions/ekstraklasa.svg`, from
`File:PKO_ESA_tąo_tonalne_rgb.svg`) was **cropped to remove the title sponsor**: only the league mark is
served, never the sponsor's name or logo.

The three UEFA competition logos are **cropped to the emblem** (by `viewBox`): the wordmark is unreadable at
text size and the competition name is already written beside the mark.

| File | Wikipedia file page | Licence mark | Non-free |
| --- | --- | --- | --- |
| `crests/ajax.png` | [File:Logo AFC Ajax (1928-1991, 2025-).png](<https://commons.wikimedia.org/wiki/File:Logo_AFC_Ajax_(1928-1991,_2025-).png>) | Public domain | |
| `crests/arka-gdynia.svg` | [File:Arka Gdynia crest.svg](<https://en.wikipedia.org/wiki/File:Arka_Gdynia_crest.svg>) | Fair use | yes |
| `crests/augsburg.svg` | [File:FC Augsburg logo.svg](<https://en.wikipedia.org/wiki/File:FC_Augsburg_logo.svg>) | Fair use | yes |
| `crests/benfica.svg` | [File:SL Benfica logo.svg](<https://en.wikipedia.org/wiki/File:SL_Benfica_logo.svg>) | Fair use | yes |
| `crests/besiktas.svg` | [File:BesiktasJK-Logo.svg](<https://commons.wikimedia.org/wiki/File:BesiktasJK-Logo.svg>) | Public domain | |
| `crests/bologna.svg` | [File:Bologna F.C. 1909 logo.svg](<https://commons.wikimedia.org/wiki/File:Bologna_F.C._1909_logo.svg>) | Public domain | |
| `crests/borussia-dortmund.svg` | [File:Borussia Dortmund logo.svg](<https://commons.wikimedia.org/wiki/File:Borussia_Dortmund_logo.svg>) | Public domain | |
| `crests/brighton.svg` | [File:Brighton and Hove Albion FC crest.svg](<https://en.wikipedia.org/wiki/File:Brighton_and_Hove_Albion_FC_crest.svg>) | Fair use | yes |
| `crests/cagliari.svg` | [File:Cagliari Calcio 1920.svg](<https://en.wikipedia.org/wiki/File:Cagliari_Calcio_1920.svg>) | Fair use | yes |
| `crests/celtic.svg` | [File:Celtic FC crest.svg](<https://en.wikipedia.org/wiki/File:Celtic_FC_crest.svg>) | Fair use | yes |
| `crests/chrobry-glogow.svg` | [File:Chrobry Głogów crest.svg](<https://en.wikipedia.org/wiki/File:Chrobry_G%C5%82og%C3%B3w_crest.svg>) | Fair use | yes |
| `crests/club-brugge.svg` | [File:Club Brugge KV logo.svg](<https://en.wikipedia.org/wiki/File:Club_Brugge_KV_logo.svg>) | Fair use | yes |
| `crests/cracovia.svg` | [File:Cracovia (football club) logo.svg](<https://en.wikipedia.org/wiki/File:Cracovia_(football_club)_logo.svg>) | Fair use | yes |
| `crests/fc-kobenhavn.svg` | [File:FC Copenhagen logo.svg](<https://en.wikipedia.org/wiki/File:FC_Copenhagen_logo.svg>) | Fair use | yes |
| `crests/feyenoord.svg` | [File:Feyenoord logo since 2024.svg](<https://commons.wikimedia.org/wiki/File:Feyenoord_logo_since_2024.svg>) | Public domain | |
| `crests/genoa.svg` | [File:Genoa CFC crest.svg](<https://en.wikipedia.org/wiki/File:Genoa_CFC_crest.svg>) | Fair use | yes |
| `crests/gks-katowice.svg` | [File:GKS Katowice crest.svg](<https://en.wikipedia.org/wiki/File:GKS_Katowice_crest.svg>) | Fair use | yes |
| `crests/gornik-zabrze.svg` | [File:Górnik Zabrze crest.svg](<https://en.wikipedia.org/wiki/File:G%C3%B3rnik_Zabrze_crest.svg>) | Fair use | yes |
| `crests/jagiellonia-bialystok.svg` | [File:Jagiellonia Białystok logo.svg](<https://en.wikipedia.org/wiki/File:Jagiellonia_Bia%C5%82ystok_logo.svg>) | Fair use | yes |
| `crests/korona-kielce.png` | [File:Korona Kielce crest.png](<https://en.wikipedia.org/wiki/File:Korona_Kielce_crest.png>) | Fair use | yes |
| `crests/krc-genk.svg` | [File:KRC Genk logo.svg](<https://en.wikipedia.org/wiki/File:KRC_Genk_logo.svg>) | Fair use | yes |
| `crests/lecce.svg` | [File:US Lecce crest.svg](<https://en.wikipedia.org/wiki/File:US_Lecce_crest.svg>) | Fair use | yes |
| `crests/lech-poznan.svg` | [File:KKS Lech Poznań.svg](<https://en.wikipedia.org/wiki/File:KKS_Lech_Pozna%C5%84.svg>) | Fair use | yes |
| `crests/lechia-gdansk.svg` | [File:Lechia Gdańsk logo.svg](<https://en.wikipedia.org/wiki/File:Lechia_Gda%C5%84sk_logo.svg>) | Fair use | yes |
| `crests/legia-warszawa.svg` | [File:Legia Warsaw logo.svg](<https://en.wikipedia.org/wiki/File:Legia_Warsaw_logo.svg>) | PD | |
| `crests/lks-lodz.svg` | [File:ŁKS Łódź crest.svg](<https://en.wikipedia.org/wiki/File:%C5%81KS_%C5%81%C3%B3d%C5%BA_crest.svg>) | Fair use | yes |
| `crests/lks-nieciecza.svg` | [File:Bruk-Bet Termalica Nieciecza crest.svg](<https://en.wikipedia.org/wiki/File:Bruk-Bet_Termalica_Nieciecza_crest.svg>) | Fair use | yes |
| `crests/mainz-05.svg` | [File:1. FSV Mainz 05 logo.svg](<https://commons.wikimedia.org/wiki/File:1._FSV_Mainz_05_logo.svg>) | Public domain | |
| `crests/miedz-legnica.png` | [File:Miedź Legnica crest.png](<https://en.wikipedia.org/wiki/File:Mied%C5%BA_Legnica_crest.png>) | Fair use | yes |
| `crests/motor-lublin.svg` | [File:Motor Lublin.svg](<https://en.wikipedia.org/wiki/File:Motor_Lublin.svg>) | Fair use | yes |
| `crests/norwich-city.svg` | [File:Norwich City FC logo.svg](<https://en.wikipedia.org/wiki/File:Norwich_City_FC_logo.svg>) | Fair use | yes |
| `crests/odra-opole.svg` | [File:Odra Opole crest.svg](<https://en.wikipedia.org/wiki/File:Odra_Opole_crest.svg>) | Fair use | yes |
| `crests/piast-gliwice.svg` | [File:GKS Piast Gliwice.svg](<https://en.wikipedia.org/wiki/File:GKS_Piast_Gliwice.svg>) | Fair use | yes |
| `crests/podbeskidzie-bielsko-biala.svg` | [File:TSP logo poprawione.svg](<https://en.wikipedia.org/wiki/File:TSP_logo_poprawione.svg>) | Fair use | yes |
| `crests/pogon-grodzisk-mazowiecki.svg` | [File:Pogoń Grodzisk Mazowiecki crest.svg](<https://en.wikipedia.org/wiki/File:Pogo%C5%84_Grodzisk_Mazowiecki_crest.svg>) | Fair use | yes |
| `crests/pogon-siedlce.svg` | [File:Herb Pogoń.cdr.svg](<https://en.wikipedia.org/wiki/File:Herb_Pogo%C5%84.cdr.svg>) | Fair use | yes |
| `crests/pogon-szczecin.svg` | [File:Pogon Szczecin logo.svg](<https://en.wikipedia.org/wiki/File:Pogon_Szczecin_logo.svg>) | Fair use | yes |
| `crests/polonia-bytom.png` | [File:Polonia Bytom crest.png](<https://en.wikipedia.org/wiki/File:Polonia_Bytom_crest.png>) | Fair use | yes |
| `crests/polonia-warszawa.svg` | [File:Poloniawarszawa1.svg](<https://commons.wikimedia.org/wiki/File:Poloniawarszawa1.svg>) | Public domain | |
| `crests/porto.svg` | [File:FC Porto.svg](<https://en.wikipedia.org/wiki/File:FC_Porto.svg>) | Fair use | yes |
| `crests/psv.svg` | [File:PSV Eindhoven.svg](<https://en.wikipedia.org/wiki/File:PSV_Eindhoven.svg>) | Fair use | yes |
| `crests/puszcza-niepolomice.svg` | [File:Puszcza Niepolomice Herb Full.svg](<https://en.wikipedia.org/wiki/File:Puszcza_Niepolomice_Herb_Full.svg>) | Fair use | yes |
| `crests/radomiak-radom.png` | [File:Herb radomiaka 300dpi.png](<https://commons.wikimedia.org/wiki/File:Herb_radomiaka_300dpi.png>) | Public domain | |
| `crests/rakow-czestochowa.svg` | [File:Rks rakow crest ai.svg](<https://commons.wikimedia.org/wiki/File:Rks_rakow_crest_ai.svg>) | Public domain | |
| `crests/rc-lens.svg` | [File:RC Lens logo.svg](<https://en.wikipedia.org/wiki/File:RC_Lens_logo.svg>) | Fair use | yes |
| `crests/red-bull-salzburg.svg` | [File:FC Red Bull Salzburg logo.svg](<https://en.wikipedia.org/wiki/File:FC_Red_Bull_Salzburg_logo.svg>) | Fair use | yes |
| `crests/ruch-chorzow.svg` | [File:Ruch Chorzów - Herb (2021).svg](<https://commons.wikimedia.org/wiki/File:Ruch_Chorz%C3%B3w_-_Herb_(2021).svg>) | Public domain | |
| `crests/slask-wroclaw.svg` | [File:Śląsk Wrocław logo.svg](<https://en.wikipedia.org/wiki/File:%C5%9Al%C4%85sk_Wroc%C5%82aw_logo.svg>) | Fair use | yes |
| `crests/stade-rennais.svg` | [File:Stade Rennais FC.svg](<https://en.wikipedia.org/wiki/File:Stade_Rennais_FC.svg>) | Fair use | yes |
| `crests/stal-mielec.svg` | [File:FKS-HerbGwiazda-1.svg](<https://en.wikipedia.org/wiki/File:FKS-HerbGwiazda-1.svg>) | Fair use | yes |
| `crests/stal-rzeszow.svg` | [File:Stal Rzeszów crest.svg](<https://en.wikipedia.org/wiki/File:Stal_Rzesz%C3%B3w_crest.svg>) | Fair use | yes |
| `crests/udinese.svg` | [File:Udinese Calcio logo.svg](<https://en.wikipedia.org/wiki/File:Udinese_Calcio_logo.svg>) | Fair use | yes |
| `crests/unia-skierniewice.svg` | [File:Unia Skierniewice logo.svg](<https://en.wikipedia.org/wiki/File:Unia_Skierniewice_logo.svg>) | Fair use | yes |
| `crests/vfl-wolfsburg.svg` | [File:VfL Wolfsburg logo 2026.svg](<https://commons.wikimedia.org/wiki/File:VfL_Wolfsburg_logo_2026.svg>) | Public domain | |
| `crests/warta-poznan.svg` | [File:Warta Poznań crest.svg](<https://en.wikipedia.org/wiki/File:Warta_Pozna%C5%84_crest.svg>) | Fair use | yes |
| `crests/widzew-lodz.svg` | [File:Widzew Lodz.svg](<https://en.wikipedia.org/wiki/File:Widzew_Lodz.svg>) | Fair use | yes |
| `crests/wieczysta-krakow.svg` | [File:Wieczysta Kraków logo.svg](<https://en.wikipedia.org/wiki/File:Wieczysta_Krak%C3%B3w_logo.svg>) | Fair use | yes |
| `crests/wisla-krakow.svg` | [File:Wisła Kraków logo.svg](<https://en.wikipedia.org/wiki/File:Wis%C5%82a_Krak%C3%B3w_logo.svg>) | Fair use | yes |
| `crests/wisla-plock.svg` | [File:Wisła Płock logo.svg](<https://en.wikipedia.org/wiki/File:Wis%C5%82a_P%C5%82ock_logo.svg>) | Fair use | yes |
| `crests/zaglebie-lubin.svg` | [File:Zagłębie Lubin crest.svg](<https://en.wikipedia.org/wiki/File:Zag%C5%82%C4%99bie_Lubin_crest.svg>) | Fair use | yes |
| `competitions/ekstraklasa.svg` | [File:PKO ESA tąo tonalne rgb.svg](<https://en.wikipedia.org/wiki/File:PKO_ESA_t%C4%85o_tonalne_rgb.svg>) | PD | yes |
| `competitions/ucl.svg` | [File:UEFA Champions League.svg](<https://en.wikipedia.org/wiki/File:UEFA_Champions_League.svg>) | PD | |
| `competitions/uel.svg` | [File:UEFA Europa League logo (2024 version).svg](<https://commons.wikimedia.org/wiki/File:UEFA_Europa_League_logo_(2024_version).svg>) | Public domain | |
| `competitions/uecl.svg` | [File:UEFA Conference League full logo (2024 version).svg](<https://commons.wikimedia.org/wiki/File:UEFA_Conference_League_full_logo_(2024_version).svg>) | Public domain | |
| `flags/denmark.svg` | [File:Flag of Denmark.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Denmark.svg>) | Public domain | |
| `flags/turkey.svg` | [File:Flag of Turkey.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Turkey.svg>) | Public domain | |
| `flags/austria.svg` | [File:Flag of Austria.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Austria.svg>) | Public domain | |
| `flags/belgium.svg` | [File:Flag of Belgium.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Belgium.svg>) | Public domain | |
| `flags/scotland.svg` | [File:Flag of Scotland.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Scotland.svg>) | Public domain | |
| `flags/netherlands.svg` | [File:Flag of the Netherlands.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_the_Netherlands.svg>) | Public domain | |
| `flags/portugal.svg` | [File:Flag of Portugal.svg](<https://commons.wikimedia.org/wiki/File:Flag_of_Portugal.svg>) | Public domain | |
| `flags/france.svg` | [File:Flag of France.svg](<https://en.wikipedia.org/wiki/File:Flag_of_France.svg>) | PD | |
| `flags/germany.svg` | [File:Flag of Germany.svg](<https://en.wikipedia.org/wiki/File:Flag_of_Germany.svg>) | PD | |
| `flags/england.svg` | [File:Flag of England.svg](<https://en.wikipedia.org/wiki/File:Flag_of_England.svg>) | Public domain | |
| `flags/italy.svg` | [File:Flag of Italy.svg](<https://en.wikipedia.org/wiki/File:Flag_of_Italy.svg>) | PD | |
