// PROTOTYPE - NOT FOR PRODUCTION
// Question: can the writer put the story in without touching the code?
//
// THIS FILE IS THE WRITER'S. What stands here now is a first draft: change it or delete it freely. An empty list tells nothing.
//
// HOW TO FILL IT IN
//   1. Every sentence stands between two ` marks (the key left of 1), with a comma after it:   `line one`,
//      Inside the ` marks you may use ' and " freely. Do not use a ` or a \ inside a sentence.
//   2. A piece is a run number and its sentences:
//        { run: 1, lines: [
//          `line one`,
//          `line two`,
//        ] },
//      Put it between the [ and the ] of the boss or the bonfire it belongs to. Put as many pieces there as you like.
//   3. run: 1 is told in the first run, run: 2 in the second, and so on. A run without a piece of its own uses the
//      closest earlier one: with pieces for 1 and 4, the third run uses 1 and the ninth uses 4.
//   4. A sentence can be as long as you like: it wraps, and what does not fit goes on in the next box.
//   5. Save the file and open the game again. If nothing you wrote appears, a ` or a comma or a bracket is missing;
//      developer mode then says so when the game starts.
//
// WHO SPEAKS (boss talks only): begin the sentence with  boss:  or  hero:
//        `boss: line one`,
//        `hero: line two`,
//      Without either, the boss speaks.
//
// HEARD ONCE: a piece the player has heard is not told again. It can be read again at the stone in the first room.
//      To have a boss say something every single time, add  every: true  to its piece:   { run: 1, every: true, lines: [
//      Developer mode (chosen on the title) tells every piece every time and saves nothing: use it to try your text.
//
// SONGS: put the music file in the folder  assets/px/songs  and write its name between the ` marks:   song: `my-song.ogg`,
//      .ogg and .mp3 both work. It plays round and round, quietly, while the hero rests. Left empty, nothing changes.

/** The names shown above what is said. */
const STORY_NAMES = {
  hero: `The Unburned`,
  kiln: `The Kiln Matron`,
  bellwarden: `The Bellwarden`,
  ember_root: `Mother of Cinders`,
};

/** What is said before each boss fight. */
const STORY_BOSS = {
  // The Kiln Matron, floor 1
  kiln: [
    { run: 1, every: true, lines: [
      `boss: You again.`,
      `hero: I have never seen you before.`,
      `boss: No. You never have.`,
    ] },
    { run: 2, every: true, lines: [
      `boss: You again.`,
      `hero: I remember you. I killed you.`,
      `boss: And did they tell you it was over?`,
    ] },
    { run: 3, every: true, lines: [
      `boss: You again.`,
      `hero: Let me pass. We do not have to do this.`,
      `boss: I have tried. My body does not ask me.`,
    ] },
    { run: 4, every: true, lines: [
      `boss: You again. It likes you, you know.`,
      `hero: Who does?`,
      `boss: The one who told you to get up.`,
    ] },
    { run: 5, every: true, lines: [
      `boss: You again.`,
      `hero: Me again.`,
      `boss: Then let us give it something to look at.`,
    ] },
    { run: 8, every: true, lines: [
      `boss: You again. I have stopped counting.`,
      `hero: So have I.`,
    ] },
  ],
  // The Bellwarden, floor 2
  bellwarden: [
    { run: 1, lines: [
      `boss: I ring, and they lie down. I ring for you, and you walk.`,
      `hero: Something told me to walk.`,
      `boss: Yes. I heard it too.`,
    ] },
    { run: 2, lines: [
      `hero: What does the voice say to you?`,
      `boss: Kill the one who walks.`,
      `hero: It told me to fight you.`,
      `boss: It is the same voice, bone. It always was.`,
    ] },
    { run: 3, lines: [
      `hero: You could stop ringing.`,
      `boss: I stopped once. My hands rang on without me.`,
    ] },
    { run: 4, lines: [
      `boss: Do you know why I sing so loud?`,
      `hero: To put the dead to sleep.`,
      `boss: So that I do not hear it laugh.`,
    ] },
    { run: 5, lines: [
      `hero: Is there a door out of here?`,
      `boss: I have rung for every door. They all open on the first room.`,
    ] },
    { run: 8, lines: [
      `boss: Shall I ring?`,
      `hero: Ring.`,
    ] },
  ],
  // Mother of Cinders, floor 3
  ember_root: [
    { run: 1, lines: [
      `boss: Little bone. You came all this way to put me out.`,
      `hero: Then it ends.`,
      `boss: Is that what it told you?`,
    ] },
    { run: 2, lines: [
      `hero: I put you out.`,
      `boss: You did. I felt it. Then I was told to burn.`,
    ] },
    { run: 3, lines: [
      `boss: Do you think I want your head?`,
      `hero: You have taken it often enough.`,
      `boss: I am a toy with a bigger fire. Nothing more.`,
    ] },
    { run: 4, lines: [
      `hero: Whose voice is it?`,
      `boss: A god. An old one, and bored.`,
      `hero: What does it want from us?`,
      `boss: This. Only this. It likes to watch.`,
    ] },
    { run: 5, lines: [
      `hero: How do we get out?`,
      `boss: We do not.`,
      `hero: There must be an end.`,
      `boss: I am the end. You have been here five times.`,
    ] },
    { run: 8, lines: [
      `hero: If I stood still, would it stop?`,
      `boss: You have never managed to.`,
    ] },
  ],
};

/** What is told while the hero rests at each floor's bonfire, and the song that plays. */
const STORY_FIRE = {
  floor1: { song: `ossuary.ogg`, tale: [
    { run: 1, lines: [
      `I woke because a voice said: get up.`,
      `It said: go on. It said: fight.`,
      `I did not ask who was speaking. Nobody else was.`,
    ] },
    { run: 2, lines: [
      `I know this fire. I have sat here before.`,
      `The voice said get up, as if it were the first time.`,
    ] },
    { run: 3, lines: [
      `A hollow one stood over me and did not strike at once.`,
      `Its arm shook. Then the voice came, and it struck.`,
    ] },
    { run: 4, lines: [
      `I tried not to get up this time.`,
      `I was already standing.`,
    ] },
    { run: 5, lines: [
      `The fire is warm. I think that is all there is.`,
    ] },
  ] },
  floor2: { song: `kiln.ogg`, tale: [
    { run: 1, lines: [
      `Why is everything here dead?`,
      `Why am I the one who walks?`,
    ] },
    { run: 2, lines: [
      `The one I killed today was saying something.`,
      `Two words, over and over. Kill it. Kill it.`,
      `It said them in the voice I follow.`,
    ] },
    { run: 3, lines: [
      `They do not hate me. They are sent, as I am.`,
    ] },
    { run: 4, lines: [
      `When I fall, it goes quiet, as if someone leaned closer.`,
      `When I rise, I can almost hear them clap.`,
    ] },
    { run: 5, lines: [
      `I looked for a way out behind every wall.`,
      `I found gold, and graves.`,
    ] },
  ] },
  floor3: { song: `deep.ogg`, tale: [
    { run: 1, lines: [
      `The voice is louder down here. It sounds pleased.`,
      `One more, it says. One more, and rest.`,
    ] },
    { run: 2, lines: [
      `It promised me rest the last time too.`,
    ] },
    { run: 3, lines: [
      `If it speaks to them and it speaks to me, then whose side is it on?`,
    ] },
    { run: 4, lines: [
      `We are not at war down here. We are being played with.`,
    ] },
    { run: 5, lines: [
      `There is no last fire. I know that now.`,
      `I will get up anyway. I do not get to choose.`,
    ] },
  ] },
};

/** What a worn skull remembers, very rarely, after a fight (memories.js). A memory is one or two short sentences: [`...`, `...`]. */
const STORY_SKULLS = {
  cracked: [
    [`There was a name here. I can feel the hole it left.`],
    [`This one is mine, I think.`, `It is the only one that is quiet.`],
  ],
  wanderer: [
    [`I walked to every town that would have me.`, `This was only meant to be shelter from the rain.`],
    [`Someone kept a light in the window for me.`, `I wonder how long.`],
    [`I have walked this hall before. My feet know it.`],
  ],
  shade: [
    [`I was a thief. I only came for the candlesticks.`],
    [`My brother held the rope.`, `I felt it go slack.`],
    [`Nobody saw me die. I was proud of that, once.`],
  ],
  warden: [
    [`I locked this door so that nothing would get out.`, `I was on the wrong side of it.`],
    [`They told me: one more night, and you are relieved.`],
    [`I still count the keys. There is always one too few.`],
  ],
  wick: [
    [`I lit the candles here. One for each name.`, `Then I ran out of names, and not of dead.`],
    [`My daughter was afraid of the dark.`, `I promised her it never lasts.`],
  ],
  hush: [
    [`I took a vow of silence.`, `The voice was glad. It had me to itself.`],
    [`The last word I spoke was no.`],
  ],
  gravedigger: [
    [`I dug four hundred graves.`, `I never once dug one deep enough.`],
    [`I dug my own on a slow day. It was only a joke.`],
  ],
  glasscrown: [
    [`I was king for one winter.`, `They were all so careful with me.`],
    [`It never broke. I did.`],
  ],
  millstone: [
    [`I ground the grain for the whole valley.`, `In the bad year I ground bones.`],
    [`The wheel turns whether there is grain or not.`],
  ],
  rotbeak: [
    [`I told them it was in the air.`, `It was in the well. I had drunk from it.`],
    [`I wore the beak so that they would not see me cry.`],
  ],
  ebb: [
    [`I went back for her. Then I went back again.`, `I am still going back.`],
    [`This has happened. You will say so in a moment.`],
  ],
  cradle: [
    [`We played it with string, my sisters and I.`, `Somebody else is holding the string now.`],
    [`Pull one thread and something far away will dance.`],
  ],
};

/** Shown when the game ends: with the heads go the memories, and all they could do. */
const STORY_FORGET = `The heads roll away, and what they knew goes with them. You forget.`;
