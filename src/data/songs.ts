import { slug, type Song } from '../music/chart';

/**
 * Built-in songs as beginner chord charts. Only chord progressions are included for
 * modern songs; words are included for traditional, public-domain ones.
 */
const W = 'D-------', H = 'D---D---', Q = 'D-D-D-D-', E8 = 'D-D-DUD-', CAMP = 'D-DU-UDU';
const W3 = 'D-----', Q3 = 'D-D-D-', E3 = 'D-DUDU';

const song = (title: string, artist: string, bpm: number, strum: string, chart: string, o: { capo?: number; note?: string } = {}): Song =>
  ({ id: slug(title), title, artist, bpm, strum, beatsPerBar: strum.length / 2, capo: o.capo ?? 0, note: o.note, chart: chart.trim().replace(/^[ \t]+/gm, '') });

const T = 'Traditional';
const KEY = 'Moved to an easier key, so it will not match the recording.';

export const SONGS: Song[] = [
  // ---- Em
  song('Hey, Ho, Nobody Home', T, 70, W, `[Round]
    | Em | Em | Em | Em |
    Hey, ho, nobody home
    | Em | Em | Em | Em |
    Meat nor drink nor money have I none
    | Em | Em | Em | Em |
    Yet will I be merry`),
  song('Zum Gali Gali', T, 76, W, `[Chorus]
    | Em | Em | Em | Em | x2
    [Verse]
    | Em | Em | Em | Em | x2`),
  song('Shalom Chaverim', T, 72, H, `[Round]
    | Em | Em | Em | Em |
    Shalom chaverim, shalom chaverim
    | Em | Em | Em | Em |
    Shalom, shalom
    | Em | Em | Em | Em |
    Lehitraot, lehitraot, shalom, shalom`),
  song('Ah, Poor Bird', T, 72, H, `[Round]
    | Em | Em |
    Ah, poor bird
    | Em | Em |
    Take thy flight
    | Em | Em |
    Far above the sorrows
    | Em | Em |
    Of this sad night`),
  song('Land of the Silver Birch', T, 84, H, `[Verse]
    | Em | Em | Em | Em | x2
    [Chorus]
    | Em | Em | Em | Em | x2`),
  song('Chain of Fools', 'Aretha Franklin', 88, Q, `[Groove]
    | Em | Em | Em | Em | x4`, { note: 'The whole song sits on one chord. ' + KEY }),

  // ---- D
  song('Row, Row, Row Your Boat', T, 76, H, `[Round]
    | D | D |
    Row, row, row your boat, gently down the stream
    | D | D |
    Merrily, merrily, merrily, merrily, life is but a dream
    | D | D | D | D |`),
  song('Frère Jacques', T, 84, H, `[Round]
    | D | D |
    Frère Jacques, Frère Jacques
    | D | D |
    Dormez-vous? Dormez-vous?
    | D | D |
    Sonnez les matines, sonnez les matines
    | D | D |
    Ding, dang, dong, ding, dang, dong`),
  song('Drunken Sailor', T, 92, H, `[Verse]
    | Em | Em | D | D |
    What shall we do with a drunken sailor?
    | Em | Em | D | Em |
    Early in the morning
    [Chorus]
    | Em | Em | D | D |
    Way, hay, and up she rises
    | Em | Em | D | Em |
    Early in the morning`),
  song('Shady Grove', T, 88, H, `[Verse]
    | Em | D | Em | Em |
    Shady Grove, my little love
    | Em | D | Em | Em |
    Shady Grove, I say
    [Chorus]
    | Em | D | Em | Em | x2`),
  song('A Horse with No Name', 'America', 100, H, `[Verse]
    | Em | D | Em | D | x3
    [Chorus]
    | Em | D | Em | D | x2`, { note: 'The recording uses a fancier D. Plain D works fine.' }),
  song('Break On Through', 'The Doors', 96, H, `[Verse]
    | Em | D | Em | D | x3
    [Chorus]
    | Em | Em | Em | Em |`, { note: 'Simplified, and slower than the record.' }),

  // ---- A
  song('Skip to My Lou', T, 92, Q, `[Verse]
    | D | D | A | A |
    Lou, Lou, skip to my Lou
    | D | D | A | D |
    Skip to my Lou, my darling
    | D | D | A | A |
    | D | D | A | D |`),
  song("He's Got the Whole World", T, 84, Q, `[Verse]
    | D | D | A | A |
    He's got the whole world in his hands
    | D | D | A | D |
    He's got the whole world in his hands`),
  song('Clementine', T, 96, Q3, `[Verse]
    | D | D | D | A |
    In a cavern, in a canyon, excavating for a mine
    | A | D | A | D |
    Dwelt a miner, forty-niner, and his daughter Clementine
    [Chorus]
    | D | D | D | A |
    Oh my darling, oh my darling, oh my darling Clementine
    | A | D | A | D |
    You are lost and gone forever, dreadful sorry, Clementine`),
  song('Tom Dooley', T, 88, Q, `[Chorus]
    | D | D | D | A |
    Hang down your head, Tom Dooley
    | A | A | A | D |
    Hang down your head and cry`),
  song('Jambalaya', 'Hank Williams', 100, Q, `[Verse]
    | D | D | A | A | A | A | D | D | x2`, { note: 'Moved to D.' }),
  song('Achy Breaky Heart', 'Billy Ray Cyrus', 100, Q, `[Verse]
    | D | D | D | A | A | A | A | D |
    [Chorus]
    | D | D | D | A | A | A | A | D |`, { note: 'Two chords, start to finish. ' + KEY }),
  song('Louie Louie', 'The Kingsmen', 92, Q, `[Riff]
    | A D | Em D | x4
    [Verse]
    | A D | Em D | x4`, { note: 'Two chords in every bar. Slow it down until the changes are clean.' }),

  // ---- E
  song('Amazing Grace', T, 80, W3, `[Verse]
    | A | A | D | A |
    Amazing grace, how sweet the sound
    | A | A | E | E |
    That saved a wretch like me
    | A | A | D | A |
    I once was lost, but now am found
    | A | E | A | A |
    Was blind, but now I see`),
  song('Happy Birthday', T, 84, Q3, `[Song]
    | A | E |
    Happy birthday to you
    | E | A |
    Happy birthday to you
    | A | D |
    Happy birthday, dear friend
    | A A E | A |
    Happy birthday to you`),
  song('When the Saints Go Marching In', T, 100, Q, `[Verse]
    | A | A | A | A |
    Oh when the saints go marching in
    | A | A | E | E |
    Oh when the saints go marching in
    | A | A | D | D |
    I want to be in that number
    | A | E | A | A |
    When the saints go marching in`),
  song('Three Little Birds', 'Bob Marley & The Wailers', 74, Q, `[Chorus]
    | A | A | D | A | x2
    [Verse]
    | A | E | A | D |
    | A | E | D | A |
    [Chorus]
    | A | A | D | A | x2`),
  song('Chasing Cars', 'Snow Patrol', 104, Q, `[Verse]
    | A | A | E | E | D | D | A | A | x2
    [Chorus]
    | A | A | E | E | D | D | A | A |`, { note: 'Simplified shapes, original key.' }),
  song('Stir It Up', 'Bob Marley & The Wailers', 74, Q, `[Groove]
    | A | D E | x8`),
  song('Wild Thing', 'The Troggs', 92, Q, `[Chorus]
    | A D | E D | x4
    [Verse]
    | A D | E D | x4`, { note: 'Leaves out the stop-start bits.' }),
  song('La Bamba', 'Ritchie Valens', 100, Q, `[Riff]
    | A D | E E | x4
    [Verse]
    | A D | E E | x4`, { note: KEY }),

  // ---- G
  song('This Land Is Your Land', 'Woody Guthrie', 96, E8, `[Verse]
    | G | G | D | D | A | A | D | D | x2`, { note: 'Played in D.' }),
  song('What I Got', 'Sublime', 92, E8, `[Verse]
    | D | G | D | G | x3
    [Chorus]
    | D | G | D | G |`),
  song('Mad World', 'Tears for Fears', 88, E8, `[Verse]
    | Em | G | D | A | x4
    [Chorus]
    | Em | A | Em | A | x2`, { capo: 2 }),
  song('Free Fallin’', 'Tom Petty', 84, E8, `[Verse]
    | D G | D A | x4
    [Chorus]
    | D G | D A | x4`, { capo: 3, note: 'Simplified: the record adds little finger moves to the D.' }),
  song('Bad Moon Rising', 'Creedence Clearwater Revival', 120, Q, `[Verse]
    | D | A G | D | D | x2
    [Chorus]
    | G | G | D | D |
    | A | G | D | D |`, { note: 'Slower than the record. Speed it up later.' }),
  song('Twist and Shout', 'The Beatles', 104, Q, `[Verse]
    | D G | A A | x8`),

  // ---- C
  song('Eleanor Rigby', 'The Beatles', 100, Q, `[Intro]
    | C | C | Em | Em | x2
    [Verse]
    | Em | Em | Em | Em | C | C | Em | Em |`, { note: 'Simplified to its two main chords.' }),
  song('Zombie', 'The Cranberries', 84, E8, `[Verse]
    | Em | C | G | D | x4
    [Chorus]
    | Em | C | G | D | x4`),
  song('Stand by Me', 'Ben E. King', 104, E8, `[Verse]
    | G | G | Em | Em | C | D | G | G | x2`, { capo: 2 }),
  song('Wagon Wheel', 'Old Crow Medicine Show', 104, CAMP, `[Verse]
    | G | D | Em | C | G | D | C | C |
    [Chorus]
    | G | D | Em | C | G | D | C | C |`, { capo: 2 }),
  song('Take Me Home, Country Roads', 'John Denver', 88, CAMP, `[Verse]
    | G | G | Em | Em | D | C | G | G |
    [Chorus]
    | G | G | D | D | Em | Em | C | C |
    | G | G | D | D | C | C | G | G |`, { capo: 2 }),
  song('Brown Eyed Girl', 'Van Morrison', 116, CAMP, `[Verse]
    | G | C | G | D | x4
    [Chorus]
    | C | D | G | Em | C | D | G | D |`),
  song('Good Riddance (Time of Your Life)', 'Green Day', 92, CAMP, `[Verse]
    | G | G | C | D | x2
    | Em | D | C | G | x2
    [Chorus]
    | Em | G | Em | G |
    | Em | D | G | G |`),
  song('Ring of Fire', 'Johnny Cash', 100, Q, `[Verse]
    | G | C G | G | D G | x2
    [Chorus]
    | D | C G | D | C G |
    | G | C G | G | D G |`),
  song('Sweet Home Alabama', 'Lynyrd Skynyrd', 92, Q, `[Verse]
    | D C | G G | x8`),
  song('Hey Joe', 'Jimi Hendrix', 82, Q, `[Verse]
    | C G | D A | E | E | x4`),

  // ---- Am
  song('Riptide', 'Vance Joy', 100, CAMP, `[Verse]
    | Am | G | C | C | x4
    [Chorus]
    | Am | G | C | C | x2`, { capo: 1 }),
  song("What's Up?", '4 Non Blondes', 124, CAMP, `[Verse]
    | G | G | Am | Am | C | C | G | G | x2`, { capo: 2 }),
  song("Knockin' on Heaven's Door", 'Bob Dylan', 72, CAMP, `[Verse]
    | G D | Am Am | G D | C C | x2
    [Chorus]
    | G D | Am Am | G D | C C | x2`),
  song('Oye Como Va', 'Santana', 112, Q, `[Groove]
    | Am | D | x8`, { note: 'Two chords all the way through.' }),
  song('Evil Ways', 'Santana', 108, Q, `[Verse]
    | Am | D | x8`, { note: 'Simplified, and moved up to Am.' }),
  song('Wish You Were Here', 'Pink Floyd', 62, CAMP, `[Intro]
    | Em | G | Em | G |
    | Em | A | Em | A | G |
    [Verse]
    | C | D | Am | G |
    | D | C | Am | G |`),
  song('Shape of You', 'Ed Sheeran', 84, Q, `[Verse]
    | Em Am | C D | x4
    [Chorus]
    | Em Am | C D | x4`, { note: KEY }),

  // ---- Dm
  song('Bella Ciao', T, 108, Q, `[Verse]
    | Am | Am | Am | Am |
    | Dm | Am | E | Am | x2`),
  song('Go Down Moses', T, 76, H, `[Verse]
    | Am | E | E | Am |
    When Israel was in Egypt's land, let my people go
    | Am | E | E | Am |
    Oppressed so hard they could not stand, let my people go
    [Chorus]
    | Am | Dm | E | E |
    Go down, Moses, way down in Egypt's land
    | Am | Dm | E | Am |
    Tell old Pharaoh, let my people go`),
  song('Wade in the Water', T, 88, Q, `[Chorus]
    | Am | Am | Dm | Am |
    Wade in the water, wade in the water, children
    | Am | Dm | E | Am |
    Wade in the water, God's gonna trouble the water`),
  song('St. James Infirmary', T, 92, Q, `[Verse]
    | Am | E | Am | Am |
    | Am | Dm | E | E |
    | Am | E | Am | Dm |
    | Am | E | Am | Am |`),
  song('Hava Nagila', T, 100, Q, `[Part 1]
    | E | E | Am | E | x2
    [Part 2]
    | E | Dm | Dm | E | x2
    [Part 3]
    | Am | Am | Am | Am |
    | E | E | E | Am |`),
  song('Ain’t No Sunshine', 'Bill Withers', 78, Q, `[Verse]
    | Am | Em G | Am | Em G |
    | Am | Em | Dm | Am | x2`),
  song('Minor Swing', 'Django Reinhardt', 112, Q, `[Changes]
    | Am | Am | Dm | Dm | E | E | Am | Am |
    | Dm | Dm | Am | Am | E | E | Am | Am |`),

  // ---- F
  song('House of the Rising Sun', T, 92, E3, `[Verse]
    | Am | C | D | F |
    There is a house in New Orleans
    | Am | C | E | E |
    They call the Rising Sun
    | Am | C | D | F |
    And it's been the ruin of many a poor boy
    | Am | E | Am | E |
    And God, I know I'm one`),
  song('Let It Be', 'The Beatles', 72, Q, `[Verse]
    | C | G | Am | F | C | G | F | C | x2
    [Chorus]
    | Am | G | F | C | C | G | F | C |`),
  song("I'm Yours", 'Jason Mraz', 76, CAMP, `[Verse]
    | C | G | Am | F | x4`, { note: KEY }),
  song('Another Brick in the Wall, Part 2', 'Pink Floyd', 100, Q, `[Verse]
    | Dm | Dm | Dm | Dm | Dm | Dm | G | G |
    [Chorus]
    | F | C | Dm | Dm | F | C | Dm | Dm |`),
  song('Losing My Religion', 'R.E.M.', 100, CAMP, `[Verse]
    | Am | Em | Am | Em | Am | Em | Dm | G | x2
    [Chorus]
    | F | Dm | G | Am | x2`, { note: 'Shortened version.' }),
  song('Imagine', 'John Lennon', 74, Q, `[Verse]
    | C | F | C | F | C | F | C | F |
    | F | Am | Dm | F | G | G |
    [Chorus]
    | F | G | C | E | F | G | C | E |
    | F | G | C | C |`),
  song('Hallelujah', 'Leonard Cohen', 100, E3, `[Verse]
    | C | Am | C | Am | F | G | C | G |
    | C | F | Am | F | G | E | Am | Am |
    [Chorus]
    | F | F | Am | Am | F | F | C | G |`),
  song('Save Tonight', 'Eagle-Eye Cherry', 108, CAMP, `[Verse]
    | Am F | C G | x4
    [Chorus]
    | Am F | C G | x4`),
  song('Hit the Road Jack', 'Ray Charles', 84, Q, `[Chorus]
    | Am G | F E | x4
    [Verse]
    | Am G | F E | x4`),

  // ---- Bm
  song('Get Up, Stand Up', 'Bob Marley & The Wailers', 76, Q, `[Groove]
    | Bm | Bm | Bm | Bm | x4`, { note: 'One chord, all groove. Great Bm practice.' }),
  song('With or Without You', 'U2', 108, E8, `[Verse]
    | D | A | Bm | G | x4
    [Chorus]
    | D | A | Bm | G | x2`),
  song('Photograph', 'Ed Sheeran', 104, CAMP, `[Verse]
    | D | D | Bm | Bm | A | A | G | G | x2`, { capo: 2 }),
  song('Love Story', 'Taylor Swift', 116, CAMP, `[Verse]
    | D | D | G | G | Bm | Bm | G | G |
    [Chorus]
    | D | D | A | A | Bm | Bm | G | A |`),
  song("Don't Stop Believin'", 'Journey', 112, E8, `[Verse]
    | D | A | Bm | G | x4`, { capo: 2, note: 'Simplified to the four main chords.' }),
  song('Down Under', 'Men at Work', 104, Q, `[Verse]
    | Bm | A | Bm | G A | x4
    [Chorus]
    | D | A | Bm | G A | x2`),
];
