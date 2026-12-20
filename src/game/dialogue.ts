import { ARTIFICIAL_BELLS, HERO_PROFILES, STAGES } from './data';
import type { HeroId, SaveData, WeatherKind } from './types';

export interface DialogueLine {
  speaker: HeroId;
  text: string;
  mood?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  tag?: string;
  action?: 'open_gear' | 'swap_lead' | 'close';
  lines?: DialogueLine[];
}

export interface CompanionDialogueSession {
  companion: HeroId;
  lead: HeroId;
  greeting: DialogueLine[];
  choices: DialogueChoice[];
}

const WEATHER_REMARK: Record<HeroId, Record<WeatherKind, string>> = {
  alina: {
    snow: 'Powder is ankle-deep across the cobbles—good thing Mara kept the hearth stoked and our boots greased.',
    rain: 'Steady downpour out here. Watch your footing on the slick stone when we raid today.',
    mist: 'Thick valley mist creeping down from the ridge. Keep an ear out for Choir bell-cultists using the fog.',
    breeze: 'Crisp mountain wind off the Borderland Trail. Clear skies make for clean salvage runs.',
    embers: 'Wind-borne kiln ash drifting from the ridge. Feels like trouble smoldering near the foothill vaults.',
  },
  sareth: {
    snow: 'Fresh snow holds every boot-print within half a league. Nobody sneaks past our watch today.',
    rain: 'Rain muddies bowstrings unless you wax the hemp twice. Good thing Tala keeps spare resin in the foundry.',
    mist: 'Peat-fog sits low across the treeline. Rely on fletched sound cues before you draw.',
    breeze: 'Crosswind from the north ridge—give my arrows half a handbreadth of lead once we clear the gate.',
    embers: 'Dry cinders drifting on the wind. Keep spare bowstrings wrapped inside your oilskin cloak.',
  },
  garren: {
    snow: 'Frost settles fast on temple steel. I oiled the kite-shield rim twice at dawn so the hinge stays true.',
    rain: 'A foul sky for marching, yet stone holds steady under iron greaves. Keep the pace measured.',
    mist: 'In Caelum drills they marched us through choke-smoke thicker than this fog. Stay close to my shield arm.',
    breeze: 'Dry wind carries the clang of Bram’s hammer clear across camp. Honest iron sounds better than palace bells.',
    embers: 'Cinders drifting high over the timber roofs—remind Bram to bank his chimney screen before dusk.',
  },
  vespera: {
    snow: 'Look at that snowfall hiss right out of the air near my cuffs. Winter tries so hard, doesn’t it?',
    rain: 'Damp air makes igniting clean fire take twice the spark—so I’ll just burn twice as hot.',
    mist: 'Half this valley mist tastes of burnt copper and fen salt. Someone’s been tampering with old resonance veins.',
    breeze: 'A dry breeze feeds a flame nicely. Whenever you’re ready to melt a blockade, say the word.',
    embers: 'Now this sky speaks my language—floating kiln sparks all across the courtyard!',
  },
};

function getPairGreeting(companion: HeroId, lead: HeroId): DialogueLine[] {
  const pairKey = `${companion}_${lead}`;
  switch (pairKey) {
    case 'alina_sareth':
      return [
        { speaker: 'alina', text: 'You’re walking softly again, Sareth. Nearly missed you coming past Mara’s shutters.' },
        { speaker: 'sareth', text: 'Habit from Redgap watch duty. Just checking if our coin ledger matches our iron count.' },
      ];
    case 'alina_garren':
      return [
        { speaker: 'alina', text: 'At ease, Ser Garren—even Vaelor plates deserve an hour off the shoulder strap.' },
        { speaker: 'garren', text: 'A knight’s watch does not end because the camp gate is barred, Alina. Still... I appreciate the reminder.' },
      ];
    case 'alina_vespera':
      return [
        { speaker: 'alina', text: 'Easy with those embers near Old Fenn’s parchment barrels, Vespera.' },
        { speaker: 'vespera', text: 'Relax, Captain Ledger. If I wanted to scorch Fenn’s inkwork, I’d start with his commission fines.' },
      ];
    case 'sareth_alina':
      return [
        { speaker: 'sareth', text: 'Still tallying salvage margins, Alina? Your pack clinks louder than Bram’s rack.' },
        { speaker: 'alina', text: 'Every bent bronze plate pays for dry rations and Artificial Bells, Sareth.' },
      ];
    case 'sareth_garren':
      return [
        { speaker: 'sareth', text: 'You’re inspecting the cobbles like a siege engineer, Garren. Expecting Valen cavalry?' },
        { speaker: 'garren', text: 'No—only making sure the front stones won’t buckle if we haul heavier bronze through the gate.' },
      ];
    case 'sareth_vespera':
      return [
        { speaker: 'sareth', text: 'Smells like ozone and singed wool over here. Practicing a new Collegium trick, Vespera?' },
        { speaker: 'vespera', text: 'Call it winter heating, tracker. Even your arrows fly nicer when your fingertips aren’t numb.' },
      ];
    case 'garren_alina':
      return [
        { speaker: 'garren', text: 'Ah, Alina. Tell Bram his quench-oil held a keen edge on my broadsword through the last cellar fight.' },
        { speaker: 'alina', text: 'Glad to hear it, Garren. Your shield wall bought the rest of us half the breathing room down there.' },
      ];
    case 'garren_sareth':
      return [
        { speaker: 'garren', text: 'Scout Sareth. Keep an eye on the eastern pines—I heard crows scatter twice before noon.' },
        { speaker: 'sareth', text: 'Tracked two mountain foxes an hour ago, Ser. Nothing wearing boots within three miles.' },
      ];
    case 'garren_vespera':
      return [
        { speaker: 'garren', text: 'Mind your sparks near my cloak-hem, fire-binder. Wool from Caelum catches quickly.' },
        { speaker: 'vespera', text: 'If your cloak ever caught, Garren, at least the borderlands would finally see you shine.' },
      ];
    case 'vespera_alina':
      return [
        { speaker: 'vespera', text: 'Well met, Ruin-Runner! Did you count enough silver in the vault to buy out Oakhaven yet?' },
        { speaker: 'alina', text: 'Not nearly—but one more clean relic run and we won’t be sleeping beside damp fen walls.' },
      ];
    case 'vespera_sareth':
      return [
        { speaker: 'vespera', text: 'Tell me straight, Sareth—why does an Ironback scout trade pine ridges for flooded vaults?' },
        { speaker: 'sareth', text: 'Same reason a Collegium pyro trades library towers for a drafty timber camp. Better company.' },
      ];
    case 'vespera_garren':
      return [
        { speaker: 'vespera', text: 'Still polishing that disgraced crest, Ser Garren? You guard this courtyard better than Caelum’s throne.' },
        { speaker: 'garren', text: 'These three companions earned my oath cleanly. The Crown merely paid for it.' },
      ];
    default:
      return [
        { speaker: companion, text: `Good timing, ${HERO_PROFILES[lead].name}. Always ready when the crew moves.` },
      ];
  }
}

function getRuinsComment(companion: HeroId, save: SaveData): DialogueLine[] {
  const stageIdx = Math.min(save.unlockedStageIndex, STAGES.length - 1);
  const stage = STAGES[stageIdx];
  const relicsFound = save.relicsFound.length;

  if (companion === 'alina') {
    return [
      {
        speaker: 'alina',
        text: `Next up on our trail map is ${stage.chapterLabel}: ${stage.name} out in ${stage.region}.`,
      },
      {
        speaker: 'alina',
        text: stage.isFinalApproach
          ? `We’ve logged ${relicsFound}/${STAGES.length} relics so far. Something old hums past the hillside ridge—check Bram’s forge and Tala’s bells before we depart.`
          : `Word is ${stage.bossName} guards the vaults there. Grab every scrap of silvervein iron and watch for the glowing ${stage.relicName}.`,
      },
    ];
  }

  if (companion === 'sareth') {
    return [
      {
        speaker: 'sareth',
        text: `I scouted the trails toward ${stage.name}. Terrain favors ambushers who hold high balconies and crossfire lanes.`,
      },
      {
        speaker: 'sareth',
        text: `Expect ${stage.bossName} waiting near the inner threshold. Keep jumping and weaving across the Z-lanes so arbalests can’t pin us down.`,
      },
    ];
  }

  if (companion === 'garren') {
    return [
      {
        speaker: 'garren',
        text: `${stage.name} calls for steady iron discipline. ${stage.bossName} won’t yield to sloppy footwork.`,
      },
      {
        speaker: 'garren',
        text: `Remember our recovered count stands at ${relicsFound}/${STAGES.length} relics. When heavy shields form up on the stonework, swap me in to crack their line.`,
      },
    ];
  }

  return [
    {
      speaker: 'vespera',
      text: `I can already feel resonance humming out toward ${stage.region}. ${stage.name} isn’t sleeping quietly.`,
    },
    {
      speaker: 'vespera',
      text: `Whatever ${stage.bossName} thinks protects ${stage.relicName}, counterfeit chimes and stubborn masonry both melt the same way.`,
    },
  ];
}

function getCombatTacticsLines(companion: HeroId, save: SaveData): DialogueLine[] {
  const equippedBell = ARTIFICIAL_BELLS[save.equippedBell];
  const bellCount = save.artificialBells[save.equippedBell] || 0;
  const bellLine =
    bellCount > 0
      ? `We’re carrying ${bellCount}× ${equippedBell.name} right now—toll it with [R] when enemies cluster or wind up red strikes.`
      : `Notice our ${equippedBell.name} satchel is empty—swing into Tala’s Foundry next door before heading out.`;

  if (companion === 'alina') {
    return [
      {
        speaker: 'alina',
        text: 'Chain three crisp slashes into Cinder Lunge [K], or drop Cinderbreak Crucible [U] when foes swarm the lane to launch and ignite them.',
      },
      { speaker: 'alina', text: `${bellLine} And save Link Swap [Q/E] for mid-combo extensions—it cuts right through recovery frames.` },
    ];
  }

  if (companion === 'sareth') {
    return [
      {
        speaker: 'sareth',
        text: 'Don’t stand nose-to-nose if you don’t have to—shift your Z-depth with W/S, pin a crowd inside Rain of Thorns [U] for 60% slow, and crit from range.',
      },
      { speaker: 'sareth', text: `${bellLine} A Stillchime bell pairs wickedly with my Tempest of Ironback ultimate.` },
    ];
  }

  if (companion === 'garren') {
    return [
      {
        speaker: 'garren',
        text: 'Time your dash through incoming attacks for a Perfect Dodge, or trigger Bastion of Vaelor [U] to knock foes back and bolster party Defense by 45%.',
      },
      { speaker: 'garren', text: `${bellLine} When Sovereign Judgment lands, it also heals the whole crew for 25% HP.` },
    ];
  }

  return [
    {
      speaker: 'vespera',
      text: 'Drop Hellfire Vortex [U] in the thickest pack—the gravity pull drags stragglers right into Ember Barrage [K] and melts them together.',
    },
    { speaker: 'vespera', text: `${bellLine} Keep Mara’s rations stocked on [H] so we can burn full resonance gauges twice per run.` },
  ];
}

function getPersonalLines(companion: HeroId): DialogueLine[] {
  if (companion === 'alina') {
    return [
      {
        speaker: 'alina',
        text: 'People back in Silvervein think Ruin-Runners chase glory. Truth is, half this frontier only eats because someone hauls sunken brass back into circulation.',
      },
      {
        speaker: 'alina',
        text: 'Still... if the Stillbell myth at Alderbrook turns out real, I’d rather our crew decide what happens to it than some Collegium inquisitor.',
      },
    ];
  }
  if (companion === 'sareth') {
    return [
      {
        speaker: 'sareth',
        text: 'Spent four winters running dispatch routes out of Redgap Ridge before the border forts fractured. Most scouts vanished chasing ghost bells.',
      },
      {
        speaker: 'sareth',
        text: 'Camp smells like woodsmoke and iron instead of damp barracks. Best shelter I’ve had in five years.',
      },
    ];
  }
  if (companion === 'garren') {
    return [
      {
        speaker: 'garren',
        text: 'They stripped my commission after I refused to shell an evacuated granary in Caelum. Let the heralds keep the silver spurs.',
      },
      {
        speaker: 'garren',
        text: 'Watching Bram hammer old scrap into honest blades reminds me why steel was forged in the first place: to shelter folks, not quiet them.',
      },
    ];
  }
  return [
    {
      speaker: 'vespera',
      text: 'Before I walked out of the Oakhaven Collegium, the senior masters locked three apprentices in the Sub-Foundry just for asking why Hollow-Chimes bleed ash.',
    },
    {
      speaker: 'vespera',
      text: 'Let them keep their velvet robes. Down here I can actually test real pyromancy—and nobody tells me to bottle it.',
    },
  ];
}

export function buildCompanionDialogue(
  companion: HeroId,
  lead: HeroId,
  save: SaveData,
  weather: WeatherKind
): CompanionDialogueSession {
  const compProf = HERO_PROFILES[companion];
  const pairLines = getPairGreeting(companion, lead);
  const greeting: DialogueLine[] = [
    ...pairLines,
    { speaker: companion, text: WEATHER_REMARK[companion][weather], mood: weather },
  ];

  const choices: DialogueChoice[] = [
    {
      id: 'ruins',
      label: 'Ask about the Ruins ahead',
      tag: 'Trail & Lore',
      lines: getRuinsComment(companion, save),
    },
    {
      id: 'tactics',
      label: `Discuss ${compProf.name}’s combat style & Bell synergy`,
      tag: 'Combat Tips',
      lines: getCombatTacticsLines(companion, save),
    },
    {
      id: 'personal',
      label: `Share a quiet word by camp`,
      tag: 'Camp Story',
      lines: getPersonalLines(companion),
    },
    {
      id: 'gear',
      label: `Inspect ${compProf.name}’s Gear & Attributes`,
      tag: 'Equipment',
      action: 'open_gear',
    },
    {
      id: 'swap',
      label: `Have ${compProf.name} take the Lead`,
      tag: 'Swap Hero',
      action: 'swap_lead',
    },
    {
      id: 'close',
      label: 'See you by the gate',
      action: 'close',
    },
  ];

  return { companion, lead, greeting, choices };
}

export interface TavernMeeting {
  heroId: Exclude<HeroId, 'alina'>;
  title: string;
  chapterHint: string;
  unlockStageReq: number;
  rewardGold: number;
  rewardEchoes: number;
  lines: DialogueLine[];
}

/**
 * Authored one-at-a-time tavern introduction scenes so Alina meets her future
 * Tactics Bell companions across the Ruin-Runners trail before the Alderbrook cave.
 */
export const TAVERN_MEETINGS: TavernMeeting[] = [
  {
    heroId: 'sareth',
    title: 'Boots of Ironback',
    chapterHint: 'Available from the start · Before Ruin I',
    unlockStageReq: 0,
    rewardGold: 45,
    rewardEchoes: 12,
    lines: [
      {
        speaker: 'sareth',
        text: 'Mind the stool leg—the flagstone under it cracked last winter. You’re the salvager running the Mossbound Tollhouse?',
      },
      {
        speaker: 'alina',
        text: 'Depends who’s asking. Most folks in Hearth-Kettle only ask about a ruin if they want a cut of the bronze.',
      },
      {
        speaker: 'sareth',
        text: 'Name’s Sareth. I track boots, not bronze. Valen iron-nails crossed the river two nights back heading straight for the border towers.',
      },
      {
        speaker: 'alina',
        text: 'Bram, Kess, and Dorn are already scouting upriver toward Alderbrook. If Valen patrols are moving, I need clean trails—fast.',
      },
      {
        speaker: 'sareth',
        text: 'Keep moving between the rear and front lanes so their arbalests miss. When you finally reach that cave above Alderbrook... I’ll be watching the ridge.',
      },
    ],
  },
  {
    heroId: 'garren',
    title: 'An Oath Without a Banner',
    chapterHint: 'Clear Ruin I: Mossbound Tollhouse',
    unlockStageReq: 1,
    rewardGold: 65,
    rewardEchoes: 18,
    lines: [
      {
        speaker: 'garren',
        text: 'You held the Tollhouse breach with a short-blade and a half-spent chime. Forgive an old soldier for looking twice.',
      },
      {
        speaker: 'alina',
        text: 'That’s a Caelum kite-shield rim—and somebody filed the crest clean off the breastplate. You’re a long way from the southern terraces.',
      },
      {
        speaker: 'garren',
        text: 'Ser Garren. Formerly of House Vaelor. Now just a man who prefers honest camp iron over a Crown that trades towns for leverage.',
      },
      {
        speaker: 'alina',
        text: 'The Sunken Granary and Ironback Watchtower are crawling with shield bulwarks. I can use advice from someone who knows how to crack one.',
      },
      {
        speaker: 'garren',
        text: 'Heavy finishers break the line, and never turn your back on a gold telegraph. Clear these border ruins first, Alina—our roads cross again at Alderbrook.',
      },
    ],
  },
  {
    heroId: 'vespera',
    title: 'Ash & Counterfeit Bronze',
    chapterHint: 'Clear Ruin II: Sunken Granary Vaults',
    unlockStageReq: 2,
    rewardGold: 90,
    rewardEchoes: 24,
    lines: [
      {
        speaker: 'vespera',
        text: 'Oh, don’t jump—it’s only hearth-soot on my cuffs. Though that cracked bronze in your satchel is humming loud enough to wake half the fen.',
      },
      {
        speaker: 'alina',
        text: 'Keep your voice down. Those are Tala’s Artificial Bells—single-use, lead-lined, and nobody’s business.',
      },
      {
        speaker: 'vespera',
        text: 'Call me Vespera. Ex-Collegium, if you like polite lies. Tell me, Ruin-Runner—ever wonder why every counterfeit chime in Aressia rings flat except one?',
      },
      {
        speaker: 'alina',
        text: 'The survey notes Kess took pointed to a hillside cave above Alderbrook. Whatever’s inside started answering our packs.',
      },
      {
        speaker: 'vespera',
        text: 'Five lesser bells to hold a cage shut... and fools marching north trying to unlock it. Go clear the rest of the trail, Captain Ledger. When the cave mouth opens, we finish this together.',
      },
    ],
  },
];
