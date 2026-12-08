// Listes fermées d'artistes emblématiques par catégorie.
// Le pool d'une partie ne contient que les top titres Deezer de ces artistes,
// vérifiés par nom d'artiste exact. Pour les décennies, un filtre
// supplémentaire par vraie date de sortie de l'album est appliqué.
export const CATEGORIES = [
  {
    id: 'hits',
    label: 'Les plus gros hits tous genres',
    artists: ['Ed Sheeran', 'Dua Lipa', 'The Weeknd', 'Billie Eilish', 'Bruno Mars', 'Adele', 'Coldplay', 'Imagine Dragons', 'Ariana Grande', 'Justin Bieber', 'Shakira', 'Eminem', 'Rihanna', 'Beyoncé', 'David Guetta', 'Calvin Harris', 'OneRepublic', 'Maroon 5', 'Sia', 'Avicii'],
  },
  {
    id: 'pop',
    label: 'Pop',
    artists: ['Taylor Swift', 'Ariana Grande', 'Dua Lipa', 'Billie Eilish', 'Ed Sheeran', 'Bruno Mars', 'Adele', 'Justin Bieber', 'Shawn Mendes', 'Camila Cabello', 'Charlie Puth', 'One Direction', 'Katy Perry', 'Miley Cyrus', 'Selena Gomez', 'Harry Styles', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Lady Gaga', 'P!nk'],
  },
  {
    id: 'rap-fr',
    label: 'Rap français',
    artists: ['Booba', 'PNL', 'IAM', 'Orelsan', 'Jul', 'Ninho', 'Damso', 'GIMS', 'SCH', 'Kaaris', 'Nekfeu', 'Vald', 'Lomepal', 'Freeze Corleone', 'Heuss l\'Enfoiré', 'Soprano', 'Koba LaD', 'PLK', 'Laylow', 'MC Solaar'],
  },
  {
    id: 'rap-us',
    label: 'Rap US',
    artists: ['Eminem', 'Drake', 'Kendrick Lamar', 'Jay-Z', 'Kanye West', 'Travis Scott', 'Lil Wayne', '50 Cent', 'Snoop Dogg', '2Pac', 'The Notorious B.I.G.', 'Nas', 'J. Cole', 'Post Malone', 'Cardi B', 'Nicki Minaj', 'A$AP Rocky', 'Future', 'Outkast', 'Dr. Dre'],
  },
  {
    id: 'rock-metal',
    label: 'Rock / Metal',
    artists: ['Queen', 'Metallica', 'AC/DC', 'Nirvana', 'Led Zeppelin', 'Pink Floyd', 'The Rolling Stones', 'Guns N\' Roses', 'Linkin Park', 'System of a Down', 'Rammstein', 'Iron Maiden', 'Black Sabbath', 'Deep Purple', 'The Doors', 'Radiohead', 'Muse', 'Red Hot Chili Peppers', 'Foo Fighters', 'Slipknot'],
  },
  {
    id: 'variete-fr',
    label: 'Variété française',
    artists: ['Johnny Hallyday', 'Édith Piaf', 'Jacques Brel', 'Georges Brassens', 'Jean-Jacques Goldman', 'Francis Cabrel', 'Mylène Farmer', 'Stromae', 'Indochine', 'Téléphone', 'Daniel Balavoine', 'Michel Sardou', 'Joe Dassin', 'Claude François', 'France Gall', 'Michel Berger', 'Alain Souchon', 'Laurent Voulzy', 'Véronique Sanson', 'Charles Aznavour'],
  },
  {
    id: 'annees-80',
    label: 'Années 80',
    decade: [1980, 1989],
    artists: ['Michael Jackson', 'Madonna', 'Indochine', 'Téléphone', 'Daniel Balavoine', 'Queen', 'ABBA', 'a-ha', 'Depeche Mode', 'The Cure', 'U2', 'Prince', 'Whitney Houston', 'Cyndi Lauper', 'Bon Jovi', 'Europe', 'Duran Duran', 'George Michael', 'Jean-Jacques Goldman', 'Mylène Farmer'],
  },
  {
    id: 'annees-2000',
    label: 'Années 2000',
    decade: [2000, 2009],
    artists: ['Eminem', 'Beyoncé', 'Rihanna', 'Britney Spears', 'Coldplay', 'Linkin Park', 'Black Eyed Peas', 'Shakira', 'Justin Timberlake', 'Alicia Keys', 'Usher', 'Kanye West', 'Jay-Z', '50 Cent', 'Green Day', 'Avril Lavigne', 'Katy Perry', 'Lady Gaga', 'David Guetta', 'Mika'],
  },
  {
    id: 'annees-2010',
    label: 'Années 2010',
    decade: [2010, 2019],
    artists: ['Ed Sheeran', 'Adele', 'Bruno Mars', 'Dua Lipa', 'The Weeknd', 'Imagine Dragons', 'Coldplay', 'Ariana Grande', 'Justin Bieber', 'Shawn Mendes', 'Billie Eilish', 'Drake', 'Calvin Harris', 'David Guetta', 'Avicii', 'OneRepublic', 'Maroon 5', 'Sia', 'Eminem', 'Rihanna'],
  },
];

export const DIFFICULTIES = [
  { id: 'facile', label: 'Facile', multiplier: 1, hint: 'Les titres les plus connus · points ×1' },
  { id: 'moyen', label: 'Moyen', multiplier: 1.5, hint: 'Milieu du classement · points ×1,5' },
  { id: 'difficile', label: 'Difficile', multiplier: 2, hint: 'Les titres les moins connus · points ×2' },
];
