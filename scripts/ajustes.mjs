// ============================================================================
//  AJUSTES DE RESÚMENES TV
//  Aquí se decide de dónde sale cada liga y se guardan las correcciones a mano.
//  El programa scripts/actualizar.mjs lee este archivo cada hora.
// ============================================================================

// Dirección pública de la web (dominio propio, en Cloudflare)
export const SITIO = "https://resumenestv.com";
export const MARCA = { nombre: "Resúmenes TV", lema: "Todos los resúmenes oficiales, a un clic" };
export const TEMPORADA_DESDE = "2026-08-01";   // vídeos publicados antes de esta fecha se ignoran

// Premier League: vídeo exacto de DAZN Fútbol para cada partido de las jornadas ya revisadas.
// Las jornadas que estén aquí se muestran tal cual; las demás se colocan solas con el calendario.
const VIDEOS_PREMIER = {
    1:["oO77FcBsMYg", "tGoPigATpBU", "n4XUAlk7wlE", "dNqGr_pcsRA", "uvwQozNNlK4", "InMM_yquflM", "jPgRkelbbLk", "0ukcwnR-0sA", "bIZpfELXKug", "A1hMl3NYSKs"],
    2:["TdiTJjuTNRk", "mVf4RPsXpIk", "BQwwwurBWLY", "JY7DUQlhAAY", "Y-NGPOhfaQk", "-UBJLT9YSzA", "MPtGEya61fg", "nRDujxLRX18", "x-kej9Vc8SI", "FdsSEiL1qTM"],
    3:["6rkWzEF7v1Q", "BeoK612RiPs", "PoeH_9cJ3SU", "7LRz-kFmS_U", "_q1PCzGuKQw", "31KI225gnTU", "sAsYUnoe3Zo", "VtGv4hcLDAo", "at1KAQO5NQk", "-0iwoEvAUUo"],
    4:["X2n-3vnsxWk", "X1m5y6eJbdI", "HoWj6EIjC0s", "G3AEwqxEeFg", "y47MMEHdWUs", "F3iQTa-2xsA", "bitVgAUY0YM", "16c3qtEM15c", "T-Bmi7k9J0o", "_3NENYGQQxk"],
    5:["cwotbVAzP0c", "PYrUMUPXroM", "sROVMzbKRx0", "a_ecLgvl8gM", "QFrzKyRQEqM", "v_mq0PtDol0", "shSO0iE5kjc", "nhLbUkc8DZc", "ZmqPejHUgDI", "31W7LBMrC98"],
    6:["QqcjLTRfNy4", "pcrxuadpBms", "UgdN716lL78", "3NpfDihVHEI", "Ja5v_CHxLfA", "W_riATkuzjY", "bygvNp8sQ54", "aRv7Y1CTAXQ", "1aFlLOswNmE", "ZE6RPEVX11s"],
    7:["VLFDeh4z-ys", "4t-ydp6aQMg", "Ogiyk1xFb9A", "URb1USXnjMI", "kFbWdWCHmcE", "9jmDVE8Swmo", "PKTziMDH5Ro", "kEsRRSDKnFA", "yAvjf073yPE", "fgMiY0WdxxA"],
    8:["3peBOIMszlc", "cQLvMY9UAr4", "kItTH3Fx4D8", "eoWQx9jvzDk", "xI-oBiAWv2k", "fUzuiuNLIxw", "lj2GXeU50-4", "492PJgdreZI", "HOONIC-ZIEs", "Y7xrh21uHog"],
    9:["sN7qXk18OYo", "YoPjHUg3Rxk", "9yygQesN4Gc", "5LQEVRwbdSw", "VqQgnSzF40A", "mmGt6tY0IPY", "lZbRZkPB7SE", "tPNovJH3_q0", "eJEv2qE9q1o", "alVnfh17IpA"],
    10:["RlYrao5xkP8", "NlgQMVZY784", "WihWX1u6xDc", "htowSga941k", "7_Gr8rfC9Xo", "fPmqjKYID4U", "Kz8Do6M9aBw", "jE5UWX2YqVQ", "KT5K4HKfl1c", "mQicP-KM-9s"],
    11:["L9oEkxktNAQ", "l4u39x60YjY", "Np0ndIvK3YI", "4plfY7G3-eM", "LG1ZwmyUnKY", "0PJ1QISbHGs", "03emNhDVbgA", "NsRl9Dxh_DI", "m4MmsSzlpX0", "1e1kyKyqol8"],
    12:["QiMj5FzlBHo", "7z0ldXCsSS0", "zIKzZcJCsg8", "RyfJ7g8WQaw", "GeA56KYHE2A", "VfiKtFfiefk", "OkEcpV_p45c", "tRhqYmgFGPM", "xBAZKUNyQzM", "inAPNUD8syc"],
    13:["jlP2OnKmi_o", "L1vlixsUBOc", "qsnA1aYFJdw", "jo9X5FUBDvg", "90S_lKXODFw", "4LWADB421DA", "QCYV1zsQk2c", "QAdLuOCCCFA", "COhLyTOl0hY", "m4onjXA3CWo"],
    14:["0YbYG7Mz7zk", "cj5w-CCj2Nc", "jlOfVYgX7Y4", "ySxJiwYorXs", "hrvg1FGt-TM", "5SHyBTQ1zds", "iTfpepW2-hg", "2uCOAg-64Hg", "flXRfmDqyYY", "DiYDINW6l3A"]
  };

// Calendario de la Premier de respaldo (Flashscore). Solo se usa si football-data.org no responde.
export const CALENDARIO_PREMIER_RESPALDO = {
    1:["Fulham|Chelsea", "Newcastle|Liverpool", "Brighton|Aston Villa", "Manchester City|Bournemouth", "Brentford|Tottenham", "Everton|Crystal Palace", "Ipswich|Sunderland", "Nottingham Forest|Leeds Utd", "Hull|Manchester Utd", "Arsenal|Coventry"],
    2:["Aston Villa|Arsenal", "Manchester Utd|Ipswich", "Chelsea|Brighton", "Leeds Utd|Brentford", "Sunderland|Fulham", "Tottenham|Newcastle", "Bournemouth|Everton", "Coventry|Hull", "Liverpool|Nottingham Forest", "Crystal Palace|Manchester City"],
    3:["Arsenal|Chelsea", "Everton|Manchester Utd", "Hull|Aston Villa", "Brentford|Sunderland", "Brighton|Leeds Utd", "Fulham|Crystal Palace", "Manchester City|Coventry", "Nottingham Forest|Tottenham", "Newcastle|Bournemouth", "Ipswich|Liverpool"],
    4:["Leeds Utd|Newcastle", "Manchester Utd|Manchester City", "Coventry|Brighton", "Sunderland|Arsenal", "Tottenham|Everton", "Aston Villa|Nottingham Forest", "Bournemouth|Brentford", "Chelsea|Hull", "Crystal Palace|Ipswich", "Liverpool|Fulham"],
    5:["Fulham|Manchester Utd", "Bournemouth|Liverpool", "Leeds Utd|Crystal Palace", "Manchester City|Sunderland", "Nottingham Forest|Coventry", "Brighton|Arsenal", "Everton|Ipswich", "Newcastle|Hull", "Tottenham|Aston Villa", "Brentford|Chelsea"],
    6:["Coventry|Newcastle", "Liverpool|Manchester City", "Crystal Palace|Nottingham Forest", "Hull|Everton", "Manchester Utd|Tottenham", "Aston Villa|Brentford", "Chelsea|Bournemouth", "Ipswich|Fulham", "Sunderland|Brighton", "Arsenal|Leeds Utd"],
    7:["Tottenham|Coventry", "Nottingham Forest|Arsenal", "Bournemouth|Sunderland", "Brighton|Crystal Palace", "Leeds Utd|Manchester Utd", "Newcastle|Aston Villa", "Brentford|Liverpool", "Fulham|Hull", "Manchester City|Ipswich", "Everton|Chelsea"],
    8:["Sunderland|Leeds Utd", "Crystal Palace|Newcastle", "Hull|Brentford", "Liverpool|Brighton", "Manchester Utd|Bournemouth", "Chelsea|Tottenham", "Arsenal|Everton", "Coventry|Fulham", "Aston Villa|Manchester City", "Ipswich|Nottingham Forest"],
    9:["Newcastle|Everton", "Liverpool|Arsenal", "Aston Villa|Fulham", "Tottenham|Crystal Palace", "Bournemouth|Leeds Utd", "Brentford|Nottingham Forest", "Coventry|Sunderland", "Hull|Ipswich", "Manchester City|Brighton", "Chelsea|Manchester Utd"],
    10:["Manchester Utd|Aston Villa", "Brighton|Brentford", "Crystal Palace|Liverpool", "Ipswich|Bournemouth", "Sunderland|Chelsea", "Nottingham Forest|Manchester City", "Arsenal|Hull", "Fulham|Newcastle", "Leeds Utd|Tottenham", "Everton|Coventry"],
    11:["Brentford|Everton", "Liverpool|Manchester Utd", "Hull|Brighton", "Newcastle|Arsenal", "Aston Villa|Sunderland", "Bournemouth|Nottingham Forest", "Chelsea|Leeds Utd", "Coventry|Crystal Palace", "Tottenham|Ipswich", "Manchester City|Fulham"],
    12:["Arsenal|Manchester City", "Brighton|Newcastle", "Crystal Palace|Hull", "Fulham|Bournemouth", "Sunderland|Tottenham", "Everton|Liverpool", "Ipswich|Aston Villa", "Leeds Utd|Coventry", "Manchester Utd|Brentford", "Nottingham Forest|Chelsea"],
    13:["Tottenham|Fulham", "Aston Villa|Everton", "Bournemouth|Brighton", "Brentford|Arsenal", "Newcastle|Manchester Utd", "Chelsea|Crystal Palace", "Hull|Nottingham Forest", "Liverpool|Sunderland", "Manchester City|Leeds Utd", "Coventry|Ipswich"],
    14:["Tottenham|Arsenal", "Everton|Fulham", "Newcastle|Sunderland", "Brentford|Manchester City", "Nottingham Forest|Brighton", "Manchester Utd|Coventry", "Aston Villa|Crystal Palace", "Bournemouth|Hull", "Leeds Utd|Ipswich", "Chelsea|Liverpool"]
  };

// Opciones de cada liga:
//   handle        canal de YouTube
//   futbolData    código de la competición en football-data.org (calendario y clasificación)
//   listas        patrón del nombre de las listas por jornada; el número entre paréntesis es la jornada
//   listasDesde   solo listas creadas desde esa fecha
//   lista + subidas + filtro   lee una lista concreta y las últimas subidas, y se queda con los títulos que cumplen filtro
//   porCalendario la jornada sale de cruzar "Local vs Visitante" con el calendario de football-data
//   excluir       fuera los vídeos (o listas) cuyo título lo cumpla
//   jornadaTitulo si el título dice otra jornada, manda el título
//   subidasExtra  además de las listas, mira las últimas subidas del canal y añade los resúmenes con ese título que la liga
//                 se olvidó de meter en su lista (la jornada sale del título, del calendario o de las fechas)
//   soloTitulos   solo vídeos cuyo título cumpla el patrón (p. ej. los "Resumo:" de Portugal)
//   soloPartidos  solo vídeos cuyo título nombra a dos equipos
//   maxMinutos    fuera vídeos más largos (resúmenes de jornada completa)
//   unoPorPartido si hay varios vídeos del mismo partido, se queda el más largo
//   fijos         { jornada: ["id", ...] } esas jornadas usan exactamente esos vídeos
//   forzar        { jornada: ["id", ...] } añade esos vídeos a su jornada y ganan a cualquier otro del mismo partido
//   pais          bandera que se muestra (es, en, it, de, fr, pt)
//   sinVideo      partidos que la liga no publica, para no avisar: "Local|Visitante" ("*" = cualquiera)
//   soloYouTube   la liga no deja ver sus vídeos fuera de YouTube: se abren allí desde el primer clic
//   zonas         colores de la clasificación
// El "id" de un vídeo es lo que va tras "watch?v=" en su enlace de YouTube.
export const LIGAS = [
  { id:"laliga", soloYouTube:true, pais:"es", nombre:"LaLiga", color:"#ff4b44", handle:"@LaLiga", futbolData:"PD",
    listas:/RES[UÚ]MENES\s*J\s*(\d+)\s*\|\s*LALIGA EA SPORTS 2026\/27/i,
    subidasExtra:/\|\s*RESUMEN LALIGA EA SPORTS\s*$/i,
    zonas:{ champions:4, europa:6, descenso:3 } },

  { id:"epl", soloYouTube:true, pais:"en", nombre:"Premier League", color:"#7b3cff", handle:"@DAZNFutbol", futbolData:"PL",
    lista:"PLIjHqOv6WkkKvqweAMpQe2Xwb3nsbXz_o", subidas:300,       // "Highlights ▶︎ Premier League" de DAZN Fútbol
    filtro:/\|\s*Highlights Premier League\s*$/i,
    porCalendario:true, unoPorPartido:true, fijos:VIDEOS_PREMIER,
    zonas:{ champions:4, europa:6, descenso:3 } },

  { id:"seriea", pais:"it", nombre:"Serie A", color:"#1a8cff", handle:"@SerieA", futbolData:"SA",
    listas:/English Highlights \| Round (\d+) \| Serie A 2026\/27/i,
    forzar:{ 10:["qlLxbdZHqGM"] },                          // Atalanta–Parma: no estaba en la lista de la J10
    zonas:{ champions:4, europa:6, descenso:3 } },

  { id:"bund", pais:"de", nombre:"Bundesliga", color:"#e4002b", handle:"@bundesliga", futbolData:"BL1",
    listas:/Match\s*day\s*(\d+)\s*[-–—]\s*2026\/27/i,
    excluir:/Bundesliga\s*2\b|2\.\s*Bundesliga|lego/i,
    jornadaTitulo:/\b(?:Match\s*day|MD)\s*(\d+)\b/i,
    maxMinutos:20, unoPorPartido:true,
    forzar:{ 5:["VCTZvvBjr3U"], 8:["sjpjQmQyEYw"], 12:["8hRx3d6sBC0"] },
    zonas:{ champions:4, europa:6, promocion:16, descenso:2 } },

  { id:"l1", soloYouTube:true, pais:"fr", nombre:"Ligue 1", color:"#c8dc00", handle:"@Ligue1", futbolData:"FL1",
    listas:/\b(\d+)\s*(?:ème|eme|ère|ere|er)\b/i, listasDesde:"2026-07-01",
    soloPartidos:true, maxMinutos:8, unoPorPartido:true,   // 8 min: fuera los resúmenes largos comentados
    zonas:{ champions:4, europa:6, promocion:16, descenso:2 } },

  // Liga Portugal: QUITADA el 2/1/2027. VSPORTS no publica los partidos en casa del Moreirense (los emite la TVI)
  // y casi ningún club visitante sube ese resumen. Para volver a ponerla, basta con quitar los // de estas líneas.
  // { id:"portugal", pais:"pt", nombre:"Liga Portugal", color:"#00a651", handle:"@VSPORTSPORTUGAL", futbolData:"PPL",
  //   listas:/Liga Portugal Betclic 26\/27:\s*(\d+)\s*ª\s*Jornada/i, listasDesde:"2026-07-01",
  //   soloTitulos:/^Resumo:/i, subidasExtra:/^Resumo:.*\(Liga 26\/27\s*#\s*\d+\)/i, jornadaTitulo:/Liga\s*26\/27\s*#\s*(\d+)/i,
  //   maxMinutos:15, unoPorPartido:true,
  //   forzar:{ 10:["8w8MswjTfGs"] },                          // Académico–Rio Ave: subido pero fuera de la lista de la J10
  //   sinVideo:["Moreirense|*"],                              // VSPORTS no publica los partidos en casa del Moreirense
  //   zonas:{ champions:2, europa:4, promocion:16, descenso:2 } },

  // LaLiga Hypermotion: football-data (plan gratuito) no la incluye; calendario, resultados, clasificación y escudos salen de ESPN
  { id:"segunda", soloYouTube:true, pais:"es", nombre:"LaLiga Hypermotion", color:"#00b2a9", handle:"@LALIGAHYPERMOTION", espn:"esp.2",
    listas:/RES[UÚ]MENES\s*J\s*(\d+)\s*\|\s*LALIGA HYPERMOTION(?!\s*2025)/i, listasDesde:"2026-07-01",
    subidasExtra:/\|\s*RESUMEN LALIGA HYPERMOTION\s*$/i,
    forzar:{ 5:["NdEXAlVBlKs"], 11:["6Nn8gIwL3IU"], 15:["JFyTSXq-7mA"] },   // subidos al canal pero fuera de la lista de su jornada
    sinVideo:["Tenerife|FC Andorra"],                                       // J12: la liga no publicó el resumen; no avisar
    zonas:{ ascenso:2, playoff:6, descenso:4 } },
];

// Nombres de equipo tal como se muestran en la web (football-data los da en inglés o abreviados).
// Ojo: "Mis equipos" se guarda con estos nombres; si cambias uno, quien lo tenga marcado tendrá que volver a elegirlo.
export const NOMBRES = {
  laliga: { "Atleti":"Atlético de Madrid", "Barça":"Barcelona", "Athletic":"Athletic Club", "Sevilla FC":"Sevilla", "Santander":"Racing de Santander",
            "Deportivo":"Deportivo de La Coruña", "Real Betis":"Betis" },
  epl:    { "Man City":"Manchester City", "Man United":"Manchester United", "Brighton Hove":"Brighton", "Nottingham":"Nottingham Forest",
            "Leeds United":"Leeds", "Ipswich Town":"Ipswich", "Coventry City":"Coventry", "Hull City":"Hull" },
  seriea: { "Como 1907":"Como", "Venezia FC":"Venezia" },
  bund:   { "1. FC Köln":"Colonia", "Bayern":"Bayern Múnich", "Dortmund":"Borussia Dortmund", "Bremen":"Werder Bremen", "Frankfurt":"Eintracht Fráncfort",
            "Freiburg":"Friburgo", "HSV":"Hamburgo", "Leverkusen":"Bayer Leverkusen", "M'gladbach":"Mönchengladbach", "Mainz":"Mainz 05",
            "SC Paderborn":"Paderborn", "Augsburg":"Augsburgo" },
  segunda:{ "CD Sabadell":"Sabadell", "RC Celta Fortuna":"Celta Fortuna", "Real Sociedad II":"Real Sociedad B", "FC Andorra":"Andorra" },
  portugal:{ "SL Benfica":"Benfica", "Sporting CP":"Sporting", "Porto":"Oporto", "CD Nacional":"Nacional", "Acad. Viseu":"Académico de Viseu",
            "Amadora":"Estrela da Amadora", "Estoril Praia":"Estoril", "Vitória SC":"Vitória de Guimarães" },
  l1:     { "Angers SCO":"Angers", "Olympique Lyon":"Lyon", "Marseille":"Marsella", "Monaco":"Mónaco", "Nice":"Niza", "RC Lens":"Lens",
            "Stade Rennais":"Rennes", "Strasbourg":"Estrasburgo", "Le Havre":"Le Havre", "Le Mans":"Le Mans" },
};

// Correcciones a mano de un vídeo concreto: { "id": { marcador:[local, visitante], titulo:"..." } }
// Normalmente no hace falta: si el título y football-data no coinciden, manda football-data y el título se corrige solo.
export const CORRECCIONES = {
};

// Clasificaciones de respaldo (9 dic 2026). Solo se usan si football-data.org no responde y no hay datos anteriores.
// [equipo, PJ, G, E, P, Pts]
export const CLASIFICACION_RESPALDO = { fecha:"9 dic 2026",
  epl: { filas:[
    ["Arsenal",14,9,4,1,31],["Manchester City",14,8,3,3,27],["Liverpool",14,7,4,3,25],["Brighton",14,7,3,4,24],["Leeds United",14,6,5,3,23],
    ["Brentford",14,5,7,2,22],["Chelsea",14,7,1,6,22],["Bournemouth",14,6,4,4,22],["Hull City",14,5,6,3,21],["Tottenham",14,5,5,4,20],
    ["Aston Villa",14,4,7,3,19],["Newcastle",14,5,4,5,19],["Everton",14,4,6,4,18],["Coventry City",14,5,0,9,15],["Nottingham Forest",14,3,5,6,14],
    ["Fulham",14,2,7,5,13],["Ipswich Town",14,3,3,8,12],["Sunderland",14,3,3,8,12],["Manchester United",14,2,5,7,11],["Crystal Palace",14,2,2,10,8] ]},
  laliga: { filas:[
    ["Barcelona",16,15,0,1,45],["Real Madrid",16,12,1,3,37],["Atlético de Madrid",16,11,1,4,34],["Real Betis",15,9,3,3,30],["Sevilla",15,7,4,4,25],
    ["Real Sociedad",16,7,1,8,22],["Villarreal",15,6,3,6,21],["Athletic Club",14,5,5,4,20],["Alavés",15,5,5,5,20],["Racing de Santander",15,6,2,7,20],
    ["Osasuna",15,5,4,6,19],["Deportivo",15,4,6,5,18],["Rayo Vallecano",14,5,3,6,18],["Espanyol",15,4,5,6,17],["Valencia",15,4,4,7,16],
    ["Celta",15,2,7,6,15],["Getafe",15,3,4,8,13],["Levante",15,2,6,7,12],["Elche",15,2,5,8,11],["Málaga",15,0,5,10,5] ]},
  seriea: { filas:[
    ["Lazio",14,11,3,0,36],["Roma",14,10,3,1,33],["Inter",14,10,3,1,33],["Milan",14,10,3,1,33],["Como",14,9,2,3,29],
    ["Frosinone",14,7,3,4,24],["Juventus",14,7,3,4,24],["Bologna",14,6,4,4,22],["Napoli",14,5,4,5,19],["Atalanta",14,5,4,5,19],
    ["Genoa",14,5,2,7,17],["Cagliari",14,5,1,8,16],["Torino",14,4,3,7,15],["Monza",14,4,1,9,13],["Lecce",14,4,1,9,13],
    ["Fiorentina",14,3,3,8,12],["Venezia",14,3,1,10,10],["Sassuolo",14,2,3,9,9],["Udinese",14,2,3,9,9],["Parma",14,2,2,10,8] ]},
  bund: { filas:[
    ["Borussia Dortmund",12,8,3,1,27],["Bayern Múnich",12,7,5,0,26],["Bayer Leverkusen",12,8,1,3,25],["Friburgo",12,7,3,2,24],["RB Leipzig",12,7,1,4,22],
    ["Werder Bremen",12,5,4,3,19],["Eintracht Fráncfort",12,5,4,3,19],["Augsburgo",12,5,3,4,18],["Mainz 05",12,5,1,6,16],["Elversberg",12,5,1,6,16],
    ["Hamburgo",12,5,1,6,16],["Stuttgart",12,4,2,6,14],["Colonia",12,3,4,5,13],["Paderborn",12,3,4,5,13],["Hoffenheim",12,4,1,7,13],
    ["Schalke 04",12,1,4,7,7],["Union Berlin",12,1,4,7,7],["Mönchengladbach",12,1,2,9,5] ]},
  l1: { filas:[
    ["Paris Saint-Germain",13,10,2,1,32],["Marsella",13,8,0,5,24],["Paris FC",13,7,3,3,24],["Lyon",13,7,2,4,23],["Mónaco",13,6,5,2,23],
    ["Lille",13,6,4,3,22],["Brest",13,6,3,4,21],["Niza",13,6,2,5,20],["Rennes",13,6,2,5,20],["Lorient",13,5,4,4,19],
    ["Lens",13,5,2,6,17],["Toulouse",13,4,5,4,17],["Le Mans",13,3,6,4,15],["Estrasburgo",13,4,1,8,13],["Auxerre",13,3,3,7,12],
    ["Troyes",13,3,2,8,11],["Angers",13,2,2,9,8],["Le Havre",13,1,2,10,5] ]}
};
