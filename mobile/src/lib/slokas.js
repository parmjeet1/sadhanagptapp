// A rotating set of Bhagavad Gita verses for the dashboard.
export const SLOKAS = [
  {
    text: "The mind can be the best of friends or the worst of enemies. For one who has conquered it, it is the best of friends.",
    ref: "Bhagavad Gita 6.6",
  },
  {
    text: "You have a right to perform your prescribed duty, but you are not entitled to the fruits of your actions.",
    ref: "Bhagavad Gita 2.47",
  },
  {
    text: "Elevate yourself through the power of your own mind, and do not degrade yourself, for the mind can be the friend and also the enemy of the self.",
    ref: "Bhagavad Gita 6.5",
  },
  {
    text: "As a lamp in a windless place does not waver, so the disciplined mind of a yogi remains steady in meditation on the Self.",
    ref: "Bhagavad Gita 6.19",
  },
  {
    text: "To those who are constantly devoted and worship Me with love, I give the understanding by which they can come to Me.",
    ref: "Bhagavad Gita 10.10",
  },
  {
    text: "Whenever there is a decline in righteousness and a rise in unrighteousness, at that time I manifest Myself.",
    ref: "Bhagavad Gita 4.7",
  },
  {
    text: "It is far better to perform one's own duty imperfectly than to master another's. Better is death in one's own duty.",
    ref: "Bhagavad Gita 3.35",
  },
  {
    text: "For one who has conquered the mind, the Supersoul is already reached, for he has attained tranquillity.",
    ref: "Bhagavad Gita 6.7",
  },
  {
    text: "Abandon all varieties of duty and simply surrender unto Me. I shall deliver you from all sinful reactions. Do not fear.",
    ref: "Bhagavad Gita 18.66",
  },
  {
    text: "The soul is never born and never dies; it is unborn, eternal, ever-existing and primeval. It is not slain when the body is slain.",
    ref: "Bhagavad Gita 2.20",
  },
];

export const randomSloka = () => SLOKAS[Math.floor(Math.random() * SLOKAS.length)];
