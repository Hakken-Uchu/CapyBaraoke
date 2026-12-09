// Artistes graines emblématiques par catégorie (~48 par catégorie).
// À partir de ces graines, scripts/build-artist-pools.mjs construit un
// vivier d'au moins ~500 artistes cohérents par catégorie (artistes liés
// Deezer, filtrés par nombre de fans), embarqué dans src/artist-pools.js.
// À chaque partie, un échantillon d'artistes du vivier est tiré (pondéré
// selon la difficulté) et seuls leurs titres Deezer vérifiés entrent dans
// le pool. Pour les décennies, un filtre supplémentaire par vraie date de
// sortie de l'album est appliqué.
export const CATEGORIES = [
  {
    id: 'hits',
    label: 'Les plus gros hits tous genres',
    artists: ['Ed Sheeran', 'Dua Lipa', 'The Weeknd', 'Billie Eilish', 'Bruno Mars', 'Adele', 'Coldplay', 'Imagine Dragons', 'Ariana Grande', 'Justin Bieber', 'Shakira', 'Eminem', 'Rihanna', 'Beyoncé', 'David Guetta', 'Calvin Harris', 'OneRepublic', 'Maroon 5', 'Sia', 'Avicii', 'Taylor Swift', 'Drake', 'Post Malone', 'Lady Gaga', 'Katy Perry', 'Miley Cyrus', 'Harry Styles', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Selena Gomez', 'Shawn Mendes', 'Camila Cabello', 'Charlie Puth', 'One Direction', 'P!nk', 'Michael Jackson', 'Whitney Houston', 'Céline Dion', 'Mariah Carey', 'Elton John', 'Queen', 'ABBA', 'Stromae', 'Aya Nakamura', 'GIMS', 'Soprano', 'Black Eyed Peas', 'Jennifer Lopez'],
  },
  {
    id: 'pop',
    label: 'Pop',
    artists: ['Taylor Swift', 'Ariana Grande', 'Dua Lipa', 'Billie Eilish', 'Ed Sheeran', 'Bruno Mars', 'Adele', 'Justin Bieber', 'Shawn Mendes', 'Camila Cabello', 'Charlie Puth', 'One Direction', 'Katy Perry', 'Miley Cyrus', 'Selena Gomez', 'Harry Styles', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Lady Gaga', 'P!nk', 'Lana Del Rey', 'Lorde', 'Halsey', 'Zara Larsson', 'Bebe Rexha', 'Jason Derulo', 'Meghan Trainor', 'Fifth Harmony', 'Little Mix', 'Marshmello', 'Alan Walker', 'Clean Bandit', 'Jonas Brothers', 'Demi Lovato', 'Troye Sivan', 'Conan Gray', 'Tate McRae', 'Gracie Abrams', 'Chappell Roan', 'Benson Boone', 'Teddy Swims', 'Lewis Capaldi', 'James Arthur', 'Sam Smith', 'Ellie Goulding', 'Rita Ora', 'The Chainsmokers', 'Anne-Marie'],
  },
  {
    id: 'rap-fr',
    label: 'Rap français',
    artists: ['Booba', 'PNL', 'IAM', 'Orelsan', 'Jul', 'Ninho', 'Damso', 'GIMS', 'SCH', 'Kaaris', 'Nekfeu', 'Vald', 'Lomepal', 'Freeze Corleone', 'Heuss l\'Enfoiré', 'Soprano', 'Koba LaD', 'PLK', 'Laylow', 'MC Solaar', 'Niska', 'MHD', 'Gradur', 'Lacrim', 'Alonzo', 'Rohff', 'La Fouine', 'Médine', 'Youssoupha', 'Kery James', 'Akhenaton', 'Suprême NTM', 'Fonky Family', 'Oxmo Puccino', 'Sniper', 'Sinik', 'Diam\'s', 'Black M', 'Maes', 'Zola', 'Hamza', 'Tiakola', 'Gazo', 'SDM', 'Franglish', 'Dadju', 'Aya Nakamura', 'Josman'],
  },
  {
    id: 'rap-us',
    label: 'Rap US',
    artists: ['Eminem', 'Drake', 'Kendrick Lamar', 'Jay-Z', 'Kanye West', 'Travis Scott', 'Lil Wayne', '50 Cent', 'Snoop Dogg', '2Pac', 'The Notorious B.I.G.', 'Nas', 'J. Cole', 'Post Malone', 'Cardi B', 'Nicki Minaj', 'A$AP Rocky', 'Future', 'Outkast', 'Dr. Dre', 'Ice Cube', 'LL Cool J', 'Run-DMC', 'Beastie Boys', 'Wu-Tang Clan', 'Busta Rhymes', 'Missy Elliott', 'Ludacris', 'T.I.', 'Rick Ross', 'Gucci Mane', 'Wiz Khalifa', 'Mac Miller', 'Childish Gambino', 'Tyler, The Creator', 'Logic', 'Chance the Rapper', '21 Savage', 'Lil Baby', 'DaBaby', 'Megan Thee Stallion', 'Doja Cat', 'Jack Harlow', 'Lil Nas X', 'Juice WRLD', 'XXXTENTACION', 'Pop Smoke', 'Migos'],
  },
  {
    id: 'rock-metal',
    label: 'Rock / Metal',
    artists: ['Queen', 'Metallica', 'AC/DC', 'Nirvana', 'Led Zeppelin', 'Pink Floyd', 'The Rolling Stones', 'Guns N\' Roses', 'Linkin Park', 'System of a Down', 'Rammstein', 'Iron Maiden', 'Black Sabbath', 'Deep Purple', 'The Doors', 'Radiohead', 'Muse', 'Red Hot Chili Peppers', 'Foo Fighters', 'Slipknot', 'The Beatles', 'The Who', 'Aerosmith', 'Bon Jovi', 'U2', 'Arctic Monkeys', 'The Killers', 'Imagine Dragons', 'Green Day', 'Blink-182', 'The Offspring', 'Sum 41', 'Evanescence', 'Within Temptation', 'Nightwish', 'Disturbed', 'KoЯn', 'Limp Bizkit', 'Rage Against the Machine', 'Pearl Jam', 'The Cranberries', 'Oasis', 'The Cure', 'Depeche Mode', 'Scorpions', 'Europe', 'Toto', 'Dire Straits'],
  },
  {
    id: 'variete-fr',
    label: 'Variété française',
    artists: ['Johnny Hallyday', 'Édith Piaf', 'Jacques Brel', 'Georges Brassens', 'Jean-Jacques Goldman', 'Francis Cabrel', 'Mylène Farmer', 'Stromae', 'Indochine', 'Téléphone', 'Daniel Balavoine', 'Michel Sardou', 'Joe Dassin', 'Claude François', 'France Gall', 'Michel Berger', 'Alain Souchon', 'Laurent Voulzy', 'Véronique Sanson', 'Charles Aznavour', 'Serge Gainsbourg', 'Françoise Hardy', 'Barbara', 'Renaud', 'Jacques Dutronc', 'Eddy Mitchell', 'Sheila', 'Dalida', 'Michel Fugain', 'Gérard Lenorman', 'Michel Delpech', 'Pierre Bachelet', 'Jean Ferrat', 'Henri Salvador', 'Gilbert Bécaud', 'Patricia Kaas', 'Lara Fabian', 'Céline Dion', 'Garou', 'Florent Pagny', 'Pascal Obispo', 'Calogero', 'Christophe Maé', 'Kendji Girac', 'Vianney', 'Louane', 'Julien Doré', 'Zaz'],
  },
  {
    id: 'annees-80',
    label: 'Années 80',
    decade: [1980, 1989],
    artists: ['Michael Jackson', 'Madonna', 'Indochine', 'Téléphone', 'Daniel Balavoine', 'Queen', 'ABBA', 'a-ha', 'Depeche Mode', 'The Cure', 'U2', 'Prince', 'Whitney Houston', 'Cyndi Lauper', 'Bon Jovi', 'Europe', 'Duran Duran', 'George Michael', 'Jean-Jacques Goldman', 'Mylène Farmer', 'Wham!', 'Tears for Fears', 'Eurythmics', 'Culture Club', 'Kim Wilde', 'Bonnie Tyler', 'Tina Turner', 'Lionel Richie', 'Stevie Wonder', 'Billy Joel', 'Elton John', 'David Bowie', 'Genesis', 'Phil Collins', 'The Police', 'Dire Straits', 'Toto', 'Journey', 'Survivor', 'Scorpions', 'AC/DC', 'Guns N\' Roses', 'Roxette', 'Sandra', 'Modern Talking', 'Alphaville', 'Falco', 'Desireless', 'Les Rita Mitsouko'],
  },
  {
    id: 'annees-2000',
    label: 'Années 2000',
    decade: [2000, 2009],
    artists: ['Eminem', 'Beyoncé', 'Rihanna', 'Britney Spears', 'Coldplay', 'Linkin Park', 'Black Eyed Peas', 'Shakira', 'Justin Timberlake', 'Alicia Keys', 'Usher', 'Kanye West', 'Jay-Z', '50 Cent', 'Green Day', 'Avril Lavigne', 'Katy Perry', 'Lady Gaga', 'David Guetta', 'Mika', 'Christina Aguilera', 'Jennifer Lopez', 'Nelly', 'Sean Paul', 'Akon', 'Timbaland', 'Flo Rida', 'Destiny\'s Child', 'Nelly Furtado', 'Fergie', 'Gwen Stefani', 'Kelly Clarkson', 'P!nk', 'Evanescence', 'Nickelback', 'Maroon 5', 'OneRepublic', 'James Blunt', 'Jason Mraz', 'Amy Winehouse', 'Bob Sinclar', 'Amel Bent', 'Jenifer', 'Lorie', 'Alizée', 'Diam\'s', 'Kyo', 'Calogero'],
  },
  {
    id: 'annees-2010',
    label: 'Années 2010',
    decade: [2010, 2019],
    artists: ['Ed Sheeran', 'Adele', 'Bruno Mars', 'Dua Lipa', 'The Weeknd', 'Imagine Dragons', 'Coldplay', 'Ariana Grande', 'Justin Bieber', 'Shawn Mendes', 'Billie Eilish', 'Drake', 'Calvin Harris', 'David Guetta', 'Avicii', 'OneRepublic', 'Maroon 5', 'Sia', 'Eminem', 'Rihanna', 'Taylor Swift', 'Katy Perry', 'Lady Gaga', 'Pharrell Williams', 'Daft Punk', 'Stromae', 'Indila', 'Kendji Girac', 'GIMS', 'Soprano', 'Aya Nakamura', 'Angèle', 'Vitaa', 'Amir', 'Louane', 'Vianney', 'Julien Doré', 'One Direction', 'Camila Cabello', 'Charlie Puth', 'Selena Gomez', 'Miley Cyrus', 'Lana Del Rey', 'Alan Walker', 'Marshmello', 'The Chainsmokers', 'Clean Bandit', 'DJ Snake'],
  },
  {
    id: 'electro',
    label: 'Électro',
    artists: ['Daft Punk', 'David Guetta', 'Justice', 'DJ Snake', 'Bob Sinclar', 'Martin Solveig', 'Kungs', 'Ofenbach', 'Petit Biscuit', 'Madeon', 'Kavinsky', 'Gesaffelstein', 'Laurent Garnier', 'Air', 'Cassius', 'Feder', 'Klingande', 'Yuksek', 'Etienne de Crécy', 'The Avener', 'Synapson', 'Worakls', 'NTO', 'Møme', 'Calvin Harris', 'Avicii', 'Martin Garrix', 'Skrillex', 'deadmau5', 'Tiësto', 'Armin van Buuren', 'Hardwell', 'Afrojack', 'Steve Aoki', 'Major Lazer', 'The Chainsmokers', 'Marshmello', 'Alan Walker', 'Kygo', 'Zedd', 'Swedish House Mafia', 'Alesso', 'Fatboy Slim', 'The Chemical Brothers', 'The Prodigy', 'Moby', 'Disclosure', 'Lost Frequencies', 'Robin Schulz'],
  },
];

export const DIFFICULTIES = [
  { id: 'facile', label: 'Facile', multiplier: 1, hint: 'Les titres les plus écoutés (popularité Deezer) · points ×1' },
  { id: 'moyen', label: 'Moyen', multiplier: 1.5, hint: 'Popularité intermédiaire sur Deezer · points ×1,5' },
  { id: 'difficile', label: 'Difficile', multiplier: 2, hint: 'Les titres les moins écoutés des artistes cultes · points ×2' },
];
