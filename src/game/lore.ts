export interface WorldLoreTablet {
  id: string;
  stageId: string;
  slot: 'main' | 'secret';
  title: string;
  category: 'Law of the Bells' | 'Powers of Aressia' | 'The 5 + 2 Bells' | 'Brasswright Secret' | 'Road Ledger';
  inscriptionTag: string;
  body: string;
  xpReward: number;
  echoReward: number;
}

/**
 * 24 discoverable in-world Lore Tablets / Brasswright Steles / Weathered Ledgers
 * placed across all 12 Story Ruins (1 on the main ruin path + 1 hidden in a Secret Chamber).
 * Teaches the player Aressia's geography, political factions, the Five Laws of the Bells,
 * the 5+2 Bells hierarchy, and the hidden "FIVE TO HOLD TWO" Brasswright truth organically.
 */
export const WORLD_LORE_TABLETS: WorldLoreTablet[] = [
  // RUIN I — Mossbound Tollhouse
  {
    id: 'lore_r1_main',
    stageId: 'mossbound-tollhouse',
    slot: 'main',
    title: 'First Law: Dormancy & Echo',
    category: 'Law of the Bells',
    inscriptionTag: 'Chiseled Brasswright Plaque · Silvervein Bend',
    body: 'Dormant bronze looks ordinary — indistinguishable from a merchant’s cracked dinner chime. Yet once a true Bell is rung loudly, every Bell within a hundred leagues answers with a faint sympathetic hum. Salvagers who carry salt-damp linen live longer than those who brag.',
    xpReward: 45,
    echoReward: 3,
  },
  {
    id: 'lore_r1_secret',
    stageId: 'mossbound-tollhouse',
    slot: 'secret',
    title: 'Ledger of the Silvervein Crossing',
    category: 'Powers of Aressia',
    inscriptionTag: 'Water-Stained Tollmaster Log',
    body: 'Bellmarch survives at the Silvervein choke point by bribing three empires at once: Valen iron-lords to the east, Oakhaven’s silver inquisitors to the west, and Caelum’s highland lords to the south. A day and a half upriver sits Alderbrook — quiet enough that fugitives and ruin-crews still drink there.',
    xpReward: 70,
    echoReward: 5,
  },

  // RUIN II — Sunken Granary Vaults
  {
    id: 'lore_r2_main',
    stageId: 'sunken-granary',
    slot: 'main',
    title: 'Fourth Law: Salt-Linen & Lead',
    category: 'Law of the Bells',
    inscriptionTag: 'Smuggler’s Cellar Chalk-Mark',
    body: 'Wrap counterfeit bronze in salt-damp linen to muffle its hum down a city street. But if you ever hold a pre-Collapse Bell, linen buys you nothing against Archive listening-towers — only a lead-lined coffer can hide true resonance from the hunters.',
    xpReward: 65,
    echoReward: 4,
  },
  {
    id: 'lore_r2_secret',
    stageId: 'sunken-granary',
    slot: 'secret',
    title: 'Oakhaven’s Silver & Blackmail',
    category: 'Powers of Aressia',
    inscriptionTag: 'Sealed Countinghouse Receipt',
    body: 'The Free Republic of Oakhaven keeps few standing regiments; it fights wars with ledgers, mercenary charters, and inquisitor vaults. Every ruin-runner who sells pre-Collapse bronze to a dockside fence leaves an ink trail straight to the Collegium.',
    xpReward: 95,
    echoReward: 6,
  },

  // RUIN III — Ironback Watchtower
  {
    id: 'lore_r3_main',
    stageId: 'ironback-watchtower',
    slot: 'main',
    title: 'The Valen Push Through Redgap',
    category: 'Powers of Aressia',
    inscriptionTag: 'Cracked Mile-Marker · Redgap Pass',
    body: 'East of the Ironback Mountains lies the Valen Empire — rich in iron ore, starved for grain, and ruthless in winter campaigns. Deserters from Redgap Pass still wear stamped boot-irons that trackers like Sareth recognize from fifty paces.',
    xpReward: 90,
    echoReward: 5,
  },
  {
    id: 'lore_r3_secret',
    stageId: 'ironback-watchtower',
    slot: 'secret',
    title: 'Second Law: The Hot-Potato Rule',
    category: 'Law of the Bells',
    inscriptionTag: 'Burnt Archive Dispatch',
    body: 'Once a true Bell self-activates to save a carrier, it attunes to their pulse and leaves faint silver-bronze webbing across their fingertips. From that hour, Ash-Compasses track both the bronze and its carrier — dropping the Bell only hands a town-killer to the hunters on your heels.',
    xpReward: 130,
    echoReward: 7,
  },

  // RUIN IV — Drowned Abbey of St. Orin
  {
    id: 'lore_r4_main',
    stageId: 'drowned-abbey',
    slot: 'main',
    title: 'The Drowned Marches & Salt-Tribes',
    category: 'Powers of Aressia',
    inscriptionTag: 'Moss-Covered Cloister Stele',
    body: 'North of Bellmarch the river breaks into freezing peat fens and sunken masonry. The Salt-Tribes bow to neither Valen nor Crown; they guard the flooded keep where legends place the Tidebell — the Bell of Flood and Frost.',
    xpReward: 120,
    echoReward: 6,
  },
  {
    id: 'lore_r4_secret',
    stageId: 'drowned-abbey',
    slot: 'secret',
    title: 'Hymn of the Tidebell',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Flooded Reliquary Bronze Plate',
    body: 'Of the five scattered Counter-Bells, the Tidebell drinks winter itself. When mortal Brasswrights try to imitate it with river-silver Tideknells, the frost splits the alloy on the first strike — proof that mortal bronze cannot hold an elder law.',
    xpReward: 165,
    echoReward: 8,
  },

  // RUIN V — Ashen Kiln Catacombs
  {
    id: 'lore_r5_main',
    stageId: 'ashen-kiln',
    slot: 'main',
    title: 'Fifth Law: No Free Power',
    category: 'Law of the Bells',
    inscriptionTag: 'Scorched Crucible Warning',
    body: 'Every ringing scars local reality. Cracked foundations, spontaneous timber fires, flooded streets, displaced vaults, or shadows growing thin enough to step through — no Bell answers for free, and even counterfeit chimes leave scorched echoes in stone.',
    xpReward: 155,
    echoReward: 7,
  },
  {
    id: 'lore_r5_secret',
    stageId: 'ashen-kiln',
    slot: 'secret',
    title: 'Why Artificial Bells Shatter',
    category: 'Road Ledger',
    inscriptionTag: 'Master Brasswright’s Cracked Journal',
    body: 'True pre-Collapse Bells were cast in acoustic harmonics we can no longer reproduce. Modern field bells — Stillchimes, Sunder-Tollers, Curfew Bells — store a single borrowed resonance. One toll unleashes the echo; the next heartbeat turns the casing to bright dust.',
    xpReward: 205,
    echoReward: 9,
  },

  // RUIN VI — Oakhaven Countinghouse Cellars
  {
    id: 'lore_r6_main',
    stageId: 'oakhaven-cellars',
    slot: 'main',
    title: 'The Hollowbell of the Catacombs',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Inquisitor’s Banned Folio',
    body: 'Beneath Oakhaven’s Collegium lies the Hollowbell — the Bell of Summoning. Clerks who lingered too close to its vault heard dead mentors reciting ledgers behind locked doors. Vespera still bears the faded manacle scars of the cellars where fire-binders were kept silent.',
    xpReward: 195,
    echoReward: 8,
  },
  {
    id: 'lore_r6_secret',
    stageId: 'oakhaven-cellars',
    slot: 'secret',
    title: 'Indentation in the Countinghouse Book',
    category: 'Brasswright Secret',
    inscriptionTag: 'Torn Ledger Impression · Old Fenn’s Lead',
    body: 'Someone tore out the commission page, yet the ink press still lingers on the sheet beneath: a paid survey of the hillside ruin above Alderbrook and recovery of "one bronze object — payment due whether the object looks valuable or ordinary." A second line paid a watcher to guard the road until dawn.',
    xpReward: 250,
    echoReward: 10,
  },

  // RUIN VII — Highland Watch of House Vaelor
  {
    id: 'lore_r7_main',
    stageId: 'vaelor-highlands',
    slot: 'main',
    title: 'Crown of Caelum & Broken Oaths',
    category: 'Powers of Aressia',
    inscriptionTag: 'Defaced Vaelor Banner-Stone',
    body: 'The southern terraced highlands of Caelum bleed from succession purges. Proud feudal houses fall overnight when royal envoys hunt leverage along the borders. Ser Garren filed the Vaelor crest off his own breastplate rather than kneel to the men who butchered his liege.',
    xpReward: 235,
    echoReward: 9,
  },
  {
    id: 'lore_r7_secret',
    stageId: 'vaelor-highlands',
    slot: 'secret',
    title: 'Whispers of The Dawnstrike',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Royal Keep Cryptogram',
    body: 'Far beneath the Royal Keep of Caelum sleeps one of the Two Greater Bells: The Dawnstrike, Bell of Light. Old chronicles say it scours battlefields white and mends shattered flesh — at the horrific price of burning away every memory and will of those it saves.',
    xpReward: 295,
    echoReward: 11,
  },

  // RUIN VIII — Submerged Salt-Tribe Causeway
  {
    id: 'lore_r8_main',
    stageId: 'salt-causeway',
    slot: 'main',
    title: 'Third Law: Autonomous Danger Trigger',
    category: 'Law of the Bells',
    inscriptionTag: 'Salt-Tribe Warning Cairn',
    body: 'Until a carrier masters a true Bell’s cadence, it does not wait for permission. In grave mortal danger a Bell tolls on its own — saving its carrier while tearing open walls, arches, and every bystander caught inside the blast.',
    xpReward: 275,
    echoReward: 10,
  },
  {
    id: 'lore_r8_secret',
    stageId: 'salt-causeway',
    slot: 'secret',
    title: 'The Pallid Rider’s Crusade',
    category: 'Brasswright Secret',
    inscriptionTag: 'Captured Iron Choir Orders',
    body: 'Arch-Marshal Cassian Vane — called the Pallid Rider by border folk — believes gathering all five scattered Bells back to The Scar will prevent another Collapse. His zealots march across every border with Ash-Compasses, never suspecting what reuniting the five truly does.',
    xpReward: 340,
    echoReward: 12,
  },

  // RUIN IX — Outer Rim of The Scar
  {
    id: 'lore_r9_main',
    stageId: 'scar-outer-rim',
    slot: 'main',
    title: 'The Scar & The Sunderbell',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Vitrified Glass-Stone Marker',
    body: 'Dead center in Aressia lies The Scar — an ash-grey crater left when the primordial Bells broke loose in the pre-Collapse war. In the Valen Siege Foundry to the east burns the Sunderbell of Cataclysm and Fire, while beneath The Scar itself Vane fortifies his Iron Foundry.',
    xpReward: 320,
    echoReward: 11,
  },
  {
    id: 'lore_r9_secret',
    stageId: 'scar-outer-rim',
    slot: 'secret',
    title: 'The Bell of Darkness: Nighttoll',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Sealed Obsidian Warning',
    body: 'Beneath The Scar sleeps the second Greater Bell: The Nighttoll. When rung, it unleashes total eclipse, swallows sound and ordinary fire, and tears open the seam where things from the dark crawl into Aressia.',
    xpReward: 395,
    echoReward: 13,
  },

  // RUIN X — Bellmarch Deep Archive Shafts
  {
    id: 'lore_r10_main',
    stageId: 'bellmarch-archives',
    slot: 'main',
    title: 'The Deepbell of Space',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Archive Vault Bronze Column',
    body: 'Beneath Bellmarch’s Archive Tower sleeps the Deepbell — master of space and displacement, watched over by Keeper Vex. Corridors around its shaft fold in upon themselves, hiding rooms that exist only between two heartbeats.',
    xpReward: 370,
    echoReward: 12,
  },
  {
    id: 'lore_r10_secret',
    stageId: 'bellmarch-archives',
    slot: 'secret',
    title: 'FIVE TO HOLD TWO',
    category: 'Brasswright Secret',
    inscriptionTag: 'Pre-Collapse Brasswright Confession',
    body: 'The Bell Makers were no saints — they were acoustic alchemists who trapped primordial Light and Darkness in bronze to rule forever. When both escaped and carved The Scar, the surviving Brasswrights forged the five lesser Bells as a five-point harmonic cage: FIVE TO HOLD TWO. Scatter them to keep the sleepers bound; bring them together and the cage unlocks.',
    xpReward: 460,
    echoReward: 15,
  },

  // RUIN XI — Iron Choir Staging Bastion
  {
    id: 'lore_r11_main',
    stageId: 'iron-choir-bastion',
    slot: 'main',
    title: 'The Ash-Compass Trail to Alderbrook',
    category: 'Road Ledger',
    inscriptionTag: 'Choir Field-Cartographer Map',
    body: 'Every brass needle on the Choir’s table points upriver toward Alderbrook Ridge. Something dormant inside a collapsed hillside niche has begun answering the far-off tremors of Vane’s Foundry — the Stillbell of Time is waking.',
    xpReward: 420,
    echoReward: 13,
  },
  {
    id: 'lore_r11_secret',
    stageId: 'iron-choir-bastion',
    slot: 'secret',
    title: 'The Tragedy of Cassian Vane',
    category: 'Brasswright Secret',
    inscriptionTag: 'Unsigned Letter in Lead Case',
    body: 'Vane fights to save Aressia from a second Collapse, convinced that locking all five Bells inside his Iron Foundry will silence them forever. If he succeeds in dragging Stillbell, Deepbell, Tidebell, Sunderbell, and Hollowbell into The Scar, Dawnstrike and Nighttoll will wake together.',
    xpReward: 510,
    echoReward: 16,
  },

  // RUIN XII — Approach to Alderbrook Ridge (Finale)
  {
    id: 'lore_r12_main',
    stageId: 'alderbrook-ridge',
    slot: 'main',
    title: 'The Stillbell of Time',
    category: 'The 5 + 2 Bells',
    inscriptionTag: 'Rain-Slicked Hillside Niche Marker',
    body: 'First of the five counter-bells: The Stillbell, forged to hold the cadence of time itself. Whoever lifts it from the stone niche above Alderbrook will not become a chosen hero — only a survivor carrying a terrifying burden while every power in Aressia closes in.',
    xpReward: 480,
    echoReward: 15,
  },
  {
    id: 'lore_r12_secret',
    stageId: 'alderbrook-ridge',
    slot: 'secret',
    title: 'Bram, Kess, and Dorn’s Road Pact',
    category: 'Road Ledger',
    inscriptionTag: 'Damp Chalk Note Under the Arch',
    body: '“One last hillside ruin before we head back to Bellmarch — Bram’s got his notched dice, Kess brought her narrow lockpick roll, Dorn left the cart on the Tollbridge road. Shelter from the rain inside the arch; wait for Alina at the mouth of the cave.”',
    xpReward: 580,
    echoReward: 18,
  },
];

const TABLET_BY_ID = new Map<string, WorldLoreTablet>(
  WORLD_LORE_TABLETS.map((t) => [t.id, t])
);

export function getLoreTabletById(id: string): WorldLoreTablet | undefined {
  return TABLET_BY_ID.get(id);
}

export function getStageLoreTablets(stageId: string): {
  main: WorldLoreTablet | undefined;
  secret: WorldLoreTablet | undefined;
} {
  const main = WORLD_LORE_TABLETS.find((t) => t.stageId === stageId && t.slot === 'main');
  const secret = WORLD_LORE_TABLETS.find((t) => t.stageId === stageId && t.slot === 'secret');
  return { main, secret };
}
