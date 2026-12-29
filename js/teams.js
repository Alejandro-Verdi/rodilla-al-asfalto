// Equipos, pilotos rivales y categorías. Los once equipos de MotoGP son los de la parrilla de 2026, escritos con texto normal
// (sin logotipos). Los pilotos, los equipos de Moto2 y todos los valores de rendimiento son inventados para el juego.
{
  // c: colores, st: dibujo del carenado, k: [motor, curva, frenada, desgaste] respecto a 1
  G.TEAMS = [
    { name: 'Ducati Lenovo', bike: 'Ducati', c: ['#cc0f22', '#f6f6f4', '#14161a'], sp: 'DUCATI', st: 0, k: [1.022, 1.008, 1.01, 1.0], tier: 5 },
    { name: 'Yamaha Factory', bike: 'Yamaha', c: ['#1436b4', '#0c0f18', '#e9edf4'], sp: 'YAMAHA', st: 1, k: [.985, 1.012, .998, .96], tier: 3 },
    { name: 'KTM Factory', bike: 'KTM', c: ['#ff6a00', '#0b1b3a', '#ffffff'], sp: 'KTM', st: 2, k: [1.012, .998, 1.014, 1.05], tier: 4 },
    { name: 'Aprilia Racing', bike: 'Aprilia', c: ['#15161a', '#d5182c', '#9a9ea6'], sp: 'APRILIA', st: 3, k: [1.0, 1.012, 1.0, .98], tier: 5 },
    { name: 'Honda HRC', bike: 'Honda', c: ['#f5f6f8', '#e4002b', '#123c8c'], sp: 'HONDA', st: 0, k: [1.004, .998, 1.004, 1.0], tier: 3 },
    { name: 'Gresini Racing', bike: 'Ducati', c: ['#93cdec', '#d8202f', '#f7fafc'], sp: 'GRESINI', st: 2, k: [1.018, 1.003, 1.004, 1.0], tier: 3 },
    { name: 'VR46 Racing', bike: 'Ducati', c: ['#e2f014', '#17181c', '#ffffff'], sp: 'VR46', st: 1, k: [1.018, 1.002, 1.004, 1.0], tier: 3 },
    { name: 'Trackhouse', bike: 'Aprilia', c: ['#1b52d2', '#f2f4f8', '#e0202e'], sp: 'TRACKHOUSE', st: 3, k: [.998, 1.006, .998, .98], tier: 2 },
    { name: 'LCR Honda', bike: 'Honda', c: ['#e9edf0', '#0b7a3c', '#e4002b'], sp: 'LCR', st: 1, k: [1.0, .994, 1.0, 1.0], tier: 1 },
    { name: 'Pramac Yamaha', bike: 'Yamaha', c: ['#5b2a9d', '#1f63e0', '#ffffff'], sp: 'PRAMAC', st: 0, k: [.985, 1.006, .996, .97], tier: 1 },
    { name: 'KTM Tech3', bike: 'KTM', c: ['#10203f', '#ff5a00', '#e8102a'], sp: 'TECH3', st: 2, k: [1.008, .994, 1.008, 1.05], tier: 1 },
    // ---- Moto2: equipos inventados ----
    { name: 'Falco Corse', bike: 'Falco', c: ['#d3122a', '#ffffff', '#14161a'], sp: 'FALCO', st: 0, k: [1.008, 1.006, 1.0, 1], tier: 3 }, { name: 'Hayate Racing', bike: 'Hayate', c: ['#1d3fa8', '#f4f6f8', '#e8432f'], sp: 'HAYATE', st: 1, k: [1.0, 1.006, 1.004, 1], tier: 3 },
    { name: 'Norte Motos', bike: 'Norte', c: ['#f36c13', '#10131c', '#ffffff'], sp: 'NORTE', st: 2, k: [1.004, 1, 1, 1], tier: 2 }, { name: 'Brenta GP', bike: 'Brenta', c: ['#0f7a5a', '#f2efe4', '#f2b705'], sp: 'BRENTA', st: 3, k: [1, 1.002, 1, 1], tier: 2 },
    { name: 'Krona Team', bike: 'Krona', c: ['#15171c', '#d8dce2', '#e33b2e'], sp: 'KRONA', st: 0, k: [1.004, 1, 1.004, 1], tier: 2 }, { name: 'Tauro Team', bike: 'Tauro', c: ['#6b1fa0', '#f7d23e', '#ffffff'], sp: 'TAURO', st: 1, k: [1, 1, 1, 1], tier: 2 },
    { name: 'Silbo Moto', bike: 'Silbo', c: ['#f4f5f7', '#1597d4', '#0e2340'], sp: 'SILBO', st: 2, k: [.996, 1, 1, 1], tier: 1 }, { name: 'Vulcano Racing', bike: 'Vulcano', c: ['#ffd400', '#1a1a1a', '#d42222'], sp: 'VULCANO', st: 3, k: [1, .998, 1, 1], tier: 1 },
    { name: 'Meridian', bike: 'Meridian', c: ['#0b2a4a', '#46c3c9', '#ffffff'], sp: 'MERIDIAN', st: 0, k: [.998, .998, 1, 1], tier: 1 }, { name: 'Polar Junior', bike: 'Polar', c: ['#bfe4f2', '#123a63', '#ff4f6d'], sp: 'POLAR', st: 1, k: [.994, .998, .998, 1], tier: 0 },
    { name: 'Granate Sport', bike: 'Granate', c: ['#7a0f2e', '#e9c9a0', '#ffffff'], sp: 'GRANATE', st: 2, k: [.994, .996, .998, 1], tier: 0 }
  ];
  G.STAFF = G.TEAMS.length; G.TEAMS.push({ name: 'Comisarios', bike: '', c: ['#ff6a00', '#ff7d1a', '#f4f4f0'], sp: '', st: 0, k: [1, 1, 1, 1], tier: 0 });   // monos naranjas de los comisarios
  G.MAXR = 25;                                                   // 22 pilotos y 3 comisarios
  G.CLASSES = {
    gp: { id: 'gp', name: 'MotoGP', pw: 1, vk: 1, mu: 1, teams: [0, 10], hp: 'más de 270 CV' },
    m2: { id: 'm2', name: 'Moto2', pw: .56, vk: .83, mu: .955, teams: [11, 21], hp: 'unos 140 CV' }
  };
  const mk = (cls, l) => l.map(([name, nat, num, team, skill]) => ({ name, nat, num, team, skill, cls }));
  G.RIDERS = [...mk('gp', [
    ['Iker Salvatierra', 'ESP', 27, 0, 1.0], ['Nico Baldessari', 'ITA', 63, 0, .992], ['Kenji Morikawa', 'JPN', 30, 1, .984], ['Rémy Castellane', 'FRA', 20, 1, .99],
    ['Joan Puigvert', 'ESP', 36, 2, .99], ['Owen Hartley', 'GBR', 44, 2, .979], ['Dario Contessa', 'ITA', 51, 3, .996], ['Theo Vandermeer', 'NED', 84, 3, .986],
    ['Mateus Loureiro', 'POR', 88, 4, .982], ['Jack Brannigan', 'AUS', 43, 4, .976], ['Pol Arizmendi', 'ESP', 12, 5, .991], ['Fabien Rousselet', 'FRA', 5, 5, .98],
    ['Björn Lindqvist', 'SWE', 90, 6, .983], ['Marco Tedeschi', 'ITA', 10, 6, .985], ['Takumi Hayasaka', 'JPN', 79, 7, .982], ['Diego Arancibia', 'ARG', 21, 7, .978],
    ['Cal Whitmore', 'USA', 6, 8, .974], ['Somchai Rattanakul', 'THA', 35, 8, .966], ['Lorenzo Vidali', 'ITA', 72, 9, .972], ['Emir Kocaman', 'TUR', 54, 9, .981], ['Álex Montcada', 'ESP', 73, 10, .978]
  ]), ...mk('m2', [
    ['Bruno Echegaray', 'ESP', 18, 11, .994], ['Luca Farinelli', 'ITA', 14, 11, .988], ['Sho Tanigawa', 'JPN', 53, 12, .99], ['Milo Verbruggen', 'BEL', 81, 12, .982],
    ['Arnau Sisquella', 'ESP', 24, 13, .986], ['Rhys Pendleton', 'GBR', 95, 13, .977], ['Tommaso Grandi', 'ITA', 62, 14, .984], ['Jonas Ekholm', 'FIN', 71, 14, .974],
    ['Hugo Marchetti', 'FRA', 28, 15, .985], ['Aiden Colliver', 'AUS', 99, 15, .979], ['Marc Rovirosa', 'ESP', 45, 16, .98], ['Farid Iskandar', 'INA', 16, 16, .97],
    ['Niklas Brandauer', 'AUT', 32, 17, .976], ['Caio Teixeira', 'BRA', 11, 17, .982], ['Ryo Kanemura', 'JPN', 64, 18, .973], ['Santi Olmedo', 'COL', 38, 18, .971],
    ['Piotr Zawadzki', 'POL', 47, 19, .972], ['Danilo Peruzzi', 'ITA', 75, 19, .969], ['Kasper Holm', 'DEN', 8, 20, .965], ['Zane Mokoena', 'RSA', 58, 20, .975], ['Unai Larrazabal', 'ESP', 41, 21, .968]
  ])];
  // Parrilla de rivales: 21 pilotos. El que ocupaba tu sitio pasa a la plaza libre y nadie repite tu dorsal.
  G.roster = (cls, p, names) => {
    const [a, b] = G.CLASSES[cls].teams, ls = G.RIDERS.filter(r => r.cls === cls).map(r => ({ ...r, id: r.num })); if (names) for (const r of ls) { const n = names[r.id]; if (n && n.trim()) r.name = n.trim().slice(0, 22); }
    return G.seat(ls, p, a, b);
  };
  G.seat = (ls, p, a, b) => {
    const n = {}; for (let t = a; t <= b; t++) n[t] = 0; for (const r of ls) n[r.team]++; const mine = ls.filter(r => r.team === p.team).sort((x, y) => x.skill - y.skill);
    if (mine.length > 1) { let free = b; for (let t = b; t >= a; t--) if (n[t] < 2) { free = t; break; } mine[0].team = free; }
    const used = new Set(ls.map(r => r.num)); for (const r of ls) if (r.num === p.num) { let k = r.num; do k = k % 98 + 1; while (used.has(k) || k === p.num); r.num = k; used.add(k); } return ls;
  };
}
