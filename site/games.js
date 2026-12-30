// Список игр на главной странице сайта.
// Новая игра: положите её папку рядом с этим файлом (внутри должен быть index.html) и добавьте сюда такой же блок.
// folder: имя папки латиницей без пробелов, color: цвет карточки (текст на ней белый).
// players: сколько человек играет, цифрами. shot: кадр из игры, лежит в папке shots; без него карточка просто без картинки.
// logo: логотип SVG из папки logos (буквы контурами, не шрифтом), logoSize: его ширина и высота; без него на карточке название текстом.
// rooms: какие коды комнат принадлежат игре, по ним главная пишет, в какую игру войдёт человек. 'all' значит все коды.
// Когда появится вторая игра с комнатами, у каждой должен быть свой список кодов (rooms: ['KTKB', …]), и те же коды надо развести по страницам в root.htaccess.
const GAMES = [
  {
    folder: 'dublyash',
    title: 'Дубляшь!',
    text: 'Озвучьте сцену своим голосом',
    players: '1–10',
    color: '#c92c18',
    logo: 'logos/dublyash.svg', logoSize: [1027, 171],
    shot: 'shots/dublyash-2.webp',
    rooms: 'BKBH BKBT BKMK BKMH BKMT BKTK BHBK BHBT BHKM BHKH BHKT BHMK BHMH BHMT BHTK BTBK KBKM KBKT KBHB KBHK KBHM KBTB KMKB KMKH KMKT KMHB KMHK KMHM KMTK KMTM KMTH KHBK KHBH KHKM KHMK KHMH KTKB KTKM KTKH KTMK KTMH KTMT KTHB MKBK MKBH MKBT MKMH MKMT MKHB MKHK MKHM MKTK MKTM MKTH MHBK MHBH MHKM MHKH MHMK MTKM MTKH MTKT MTMK MTMH HBKB HBKM HBKT HBHK HBHM HBHT HKMK HKMH HKMT HKHB HKHM HKTK HKTM HKTH HMKB HMKM HMKH HMKT HMHB HMHK HMTK HMTM HMTH HTKM HTKH HTKT HTMK HTMH HTMT TBKB TBKM TBKT TBHB TBHT TKBK TKBH TKBT TKMK TKMH TKMT TKHB TKTM TKTH TMKB TMKM TMKH TMKT TMHB TMTK TMTH THBH THBT'.split(' '),
  },
  {
    folder: 'svoyaigra',
    title: 'Своя игра',
    text: 'Квиз с кнопкой: отвечайте с телефона',
    players: '1–10',
    color: '#2b3a8c',
    logo: 'logos/svoyaigra.svg', logoSize: [477, 271],
    shot: 'shots/svoyaigra.webp',
    rooms: 'PBKM PBKT PBMK PBMT PBMH PBTK PBTM PBHM PBHT PKBM PKBT PKBH PKMB PKMT PKMH PKTB PKTM PKTH PMBK PMBT PMBH PMKB PMKT PMTB PMTK PMTH PMHB PMHT PTBK PTBM PTBH PTKB PTKM PTMB PTMK PTMH PTHB PTHM PHBK PHBM PHBT PHMB PHMK PHMT PHTB PHTK PHTM'.split(' '),
    join: 'svoyaigra/room/#', // вход по коду идёт сюда, а не на partyv.ru/КОД
  },
  {
    folder: 'tancy',
    title: 'Танцы с Виской и Севой',
    text: 'Повторите танец за котами перед камерой',
    players: '1–4',
    color: '#2a1457',
    logo: 'logos/tancy.svg', logoSize: [2006, 681],
    shot: 'shots/tancy.webp',
  },
];
