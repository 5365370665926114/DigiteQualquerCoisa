import type { Category, Lang, MapId } from "./types";

/**
 * Semantic catalog + CapabilityRegistry data. Everything the engine can really do is listed here.
 * Words are stored normalised (lowercase, no accents) and in singular form.
 */
export interface CatalogEntry {
  key: string;
  category: Category;
  glyph: string;
  scale: number;
  color: string;
  names: [string, string, string]; // pt, en, es
  words: string[];
  cost: number;
  abilities?: string[];
  behavior?: string;
  shape?: string; // structures
  floors?: number;
  hover?: number; // default z for flyers
}

const LANG_INDEX: Record<Lang, number> = { pt: 0, en: 1, es: 2 };

function e(key: string, category: Category, glyph: string, scale: number, color: string, names: [string, string, string], words: string[], cost = 2, extra: Partial<CatalogEntry> = {}): CatalogEntry {
  return { key, category, glyph, scale, color, names, words, cost, ...extra };
}

export const ENTITIES: CatalogEntry[] = [
  // creatures
  e("cat", "creature", "🐱", 1, "#F2A65A", ["gato", "cat", "gato"], ["gato", "gata", "gatinho", "cat", "kitten", "kitty", "gatito", "felino"]),
  e("dog", "creature", "🐶", 1, "#C98F5B", ["cachorro", "dog", "perro"], ["cachorro", "cao", "cachorrinho", "dog", "puppy", "perro", "perrito", "doggo"]),
  e("dragon", "creature", "🐉", 2.4, "#E5484D", ["dragão", "dragon", "dragón"], ["dragao", "dragon"], 6, { abilities: ["flight"], hover: 3 }),
  e("dinosaur", "creature", "🦖", 2.2, "#4FB06D", ["dinossauro", "dinosaur", "dinosaurio"], ["dinossauro", "dinosaur", "dinosaurio", "dino", "trex"], 5),
  e("unicorn", "creature", "🦄", 1.6, "#F5A3D5", ["unicórnio", "unicorn", "unicornio"], ["unicornio", "unicorn"], 4),
  e("bird", "creature", "🐦", 0.8, "#4DA3FF", ["pássaro", "bird", "pájaro"], ["passaro", "ave", "bird", "pajaro", "passarinho"], 2, { abilities: ["flight"], hover: 4 }),
  e("duck", "creature", "🦆", 0.8, "#6FBF73", ["pato", "duck", "pato"], ["pato", "duck", "patito"]),
  e("fish", "creature", "🐟", 0.8, "#59B7F5", ["peixe", "fish", "pez"], ["peixe", "fish", "pez", "peces"]),
  e("horse", "creature", "🐴", 1.6, "#9C6B3F", ["cavalo", "horse", "caballo"], ["cavalo", "horse", "caballo", "pony"], 3),
  e("elephant", "creature", "🐘", 2.6, "#9AA7B8", ["elefante", "elephant", "elefante"], ["elefante", "elephant"], 4),
  e("lion", "creature", "🦁", 1.6, "#E8A93B", ["leão", "lion", "león"], ["leao", "lion", "leon"], 3),
  e("bear", "creature", "🐻", 1.6, "#8A5A3C", ["urso", "bear", "oso"], ["urso", "bear", "oso"], 3),
  e("rabbit", "creature", "🐰", 0.9, "#F2F2F2", ["coelho", "rabbit", "conejo"], ["coelho", "rabbit", "conejo", "bunny"]),
  e("penguin", "creature", "🐧", 1, "#2B3A55", ["pinguim", "penguin", "pingüino"], ["pinguim", "penguin", "pinguino"]),
  e("monster", "creature", "👹", 2, "#7C5CFA", ["monstro", "monster", "monstruo"], ["monstro", "monster", "monstruo"], 4),
  e("ghost", "creature", "👻", 1.2, "#E8EEF9", ["fantasma", "ghost", "fantasma"], ["fantasma", "ghost"], 2, { abilities: ["flight"], hover: 2 }),
  e("alien", "creature", "👽", 1.2, "#6EE0A0", ["alienígena", "alien", "alienígena"], ["alienigena", "alien", "extraterrestre", "marciano"], 3),
  // robots / npcs
  e("robot", "robot", "🤖", 1.4, "#9AA7B8", ["robô", "robot", "robot"], ["robo", "robot"], 4),
  e("person", "npc", "🧑", 1, "#FFD43B", ["pessoa", "person", "persona"], ["pessoa", "person", "persona", "npc", "aldeao", "villager", "habitante"], 3),
  // food
  e("pizza", "food", "🍕", 0.9, "#F5B342", ["pizza", "pizza", "pizza"], ["pizza"], 1),
  e("icecream", "food", "🍦", 0.9, "#FFD9EC", ["sorvete", "ice cream", "helado"], ["sorvete", "icecream", "helado", "ice cream", "picole"], 1),
  e("cake", "food", "🍰", 1, "#F7B6D2", ["bolo", "cake", "pastel"], ["bolo", "cake", "pastel", "tarta"], 1),
  e("donut", "food", "🍩", 0.9, "#E58BB7", ["donut", "donut", "dona"], ["donut", "rosquinha", "rosquilla", "dona", "doughnut"], 1),
  e("burger", "food", "🍔", 0.9, "#D98C3F", ["hambúrguer", "burger", "hamburguesa"], ["hamburguer", "burger", "hamburguesa"], 1),
  e("banana", "food", "🍌", 0.9, "#FFE066", ["banana", "banana", "plátano"], ["banana", "platano"], 1),
  e("apple", "food", "🍎", 0.8, "#E5484D", ["maçã", "apple", "manzana"], ["maca", "apple", "manzana"], 1),
  // plants / props
  e("flower", "plant", "🌸", 0.8, "#F78FB3", ["flor", "flower", "flor"], ["flor", "flower"], 1),
  e("tree", "plant", "🌳", 3, "#3FAE5A", ["árvore", "tree", "árbol"], ["arvore", "tree", "arbol"], 2),
  e("star", "object", "⭐", 0.8, "#FFD43B", ["estrela", "star", "estrella"], ["estrela", "star", "estrella"], 1, { hover: 2, behavior: "bob" }),
  e("ball", "prop", "⚽", 0.9, "#F5F7FC", ["bola", "ball", "pelota"], ["bola", "ball", "pelota", "balon"], 1),
  e("balloon", "prop", "🎈", 1, "#FF5869", ["balão", "balloon", "globo"], ["balao", "balloon", "globo"], 1, { hover: 3, behavior: "bob" }),
  e("gift", "prop", "🎁", 1, "#9565F5", ["presente", "gift", "regalo"], ["presente", "gift", "regalo"], 1),
  e("coin", "prop", "🪙", 0.8, "#FFD43B", ["moeda", "coin", "moneda"], ["moeda", "coin", "moneda"], 1),
  e("crystal", "prop", "💎", 1.2, "#7ADCF5", ["cristal", "crystal", "cristal"], ["cristal", "crystal", "diamante", "diamond", "gema"], 1),
  e("cloud", "object", "☁️", 3, "#F5F7FC", ["nuvem", "cloud", "nube"], ["nuvem", "cloud", "nube"], 1, { hover: 8, behavior: "bob" }),
  // vehicles
  e("car", "vehicle", "🚗", 1.6, "#E5484D", ["carro", "car", "coche"], ["carro", "car", "coche", "automovel", "auto"], 4),
  e("bus", "vehicle", "🚌", 2.4, "#FFB020", ["ônibus", "bus", "autobús"], ["onibus", "bus", "autobus"], 4),
  e("truck", "vehicle", "🚚", 2.4, "#4DA3FF", ["caminhão", "truck", "camión"], ["caminhao", "truck", "camion"], 4),
  e("bike", "vehicle", "🚲", 1.2, "#36CF83", ["bicicleta", "bike", "bicicleta"], ["bicicleta", "bike", "bicycle", "bici"], 3),
  e("motorcycle", "vehicle", "🏍️", 1.4, "#E5484D", ["moto", "motorcycle", "moto"], ["moto", "motocicleta", "motorcycle", "motorbike"], 3),
  e("boat", "vehicle", "⛵", 2, "#F5F7FC", ["barco", "boat", "barco"], ["barco", "boat", "navio", "ship", "barca", "veleiro"], 4, { abilities: ["swim"] }),
  e("submarine", "vehicle", "🚢", 2.2, "#FFD43B", ["submarino", "submarine", "submarino"], ["submarino", "submarine"], 5, { abilities: ["swim"] }),
  e("plane", "vehicle", "✈️", 2.4, "#F5F7FC", ["avião", "airplane", "avión"], ["aviao", "airplane", "plane", "avion"], 5, { abilities: ["flight"], hover: 5 }),
  e("helicopter", "vehicle", "🚁", 2.2, "#E5484D", ["helicóptero", "helicopter", "helicóptero"], ["helicoptero", "helicopter"], 5, { abilities: ["flight"], hover: 4 }),
  e("train", "vehicle", "🚂", 3, "#3B4A66", ["trem", "train", "tren"], ["trem", "train", "tren", "locomotiva"], 5),
  e("rocket", "vehicle", "🚀", 2.4, "#F5F7FC", ["foguete", "rocket", "cohete"], ["foguete", "rocket", "cohete"], 5, { abilities: ["flight"], hover: 6 }),
  e("ufo", "vehicle", "🛸", 2.2, "#9AA7B8", ["óvni", "UFO", "ovni"], ["ovni", "ufo", "disco voador", "flying saucer", "nave", "spaceship"], 5, { abilities: ["flight"], hover: 6 }),
  // structures
  e("house", "structure", "🏠", 1, "#38A8FF", ["casa", "house", "casa"], ["casa", "house", "home"], 12, { shape: "house", floors: 2 }),
  e("building", "structure", "🏢", 1, "#8FA3BF", ["prédio", "building", "edificio"], ["predio", "building", "edificio"], 16, { shape: "block", floors: 6 }),
  e("skyscraper", "structure", "🏙️", 1, "#5E7CA3", ["arranha-céu", "skyscraper", "rascacielos"], ["arranha ceu", "skyscraper", "rascacielos"], 24, { shape: "block", floors: 20 }),
  e("castle", "structure", "🏰", 1, "#B8B2C8", ["castelo", "castle", "castillo"], ["castelo", "castle", "castillo"], 30, { shape: "castle", floors: 3 }),
  e("tower", "structure", "🗼", 1, "#C9B8A0", ["torre", "tower", "torre"], ["torre", "tower"], 12, { shape: "tower", floors: 6 }),
  e("bridge", "structure", "🌉", 1, "#B08A5B", ["ponte", "bridge", "puente"], ["ponte", "bridge", "puente"], 10, { shape: "bridge" }),
  e("city", "structure", "🌆", 1, "#7C8FAD", ["cidade", "city", "ciudad"], ["cidade", "city", "ciudad"], 90, { shape: "city" }),
  e("school", "structure", "🏫", 1, "#E8B45B", ["escola", "school", "escuela"], ["escola", "school", "escuela", "colegio"], 14, { shape: "block", floors: 3 }),
  e("hospital", "structure", "🏥", 1, "#F5F7FC", ["hospital", "hospital", "hospital"], ["hospital"], 14, { shape: "block", floors: 4 }),
  e("shop", "structure", "🏪", 1, "#FF8A4C", ["loja", "shop", "tienda"], ["loja", "shop", "store", "tienda", "mercado"], 10, { shape: "house", floors: 1 }),
  e("restaurant", "structure", "🍽️", 1, "#E5484D", ["restaurante", "restaurant", "restaurante"], ["restaurante", "restaurant"], 10, { shape: "house", floors: 1 }),
  e("farm", "structure", "🌾", 1, "#C94F3D", ["fazenda", "farm", "granja"], ["fazenda", "farm", "granja"], 14, { shape: "house", floors: 1 }),
  e("stadium", "structure", "🏟️", 1, "#9AA7B8", ["estádio", "stadium", "estadio"], ["estadio", "stadium"], 22, { shape: "stadium" }),
  e("park", "structure", "🌳", 1, "#4FB06D", ["parque", "park", "parque"], ["parque", "park"], 14, { shape: "park" }),
  e("airport", "structure", "🛫", 1, "#8FA3BF", ["aeroporto", "airport", "aeropuerto"], ["aeroporto", "airport", "aeropuerto"], 20, { shape: "block", floors: 2 }),
  e("lighthouse", "structure", "🗼", 1, "#F5F7FC", ["farol", "lighthouse", "faro"], ["farol", "lighthouse", "faro"], 10, { shape: "tower", floors: 7 }),
  e("pyramid", "structure", "🔺", 1, "#E8C170", ["pirâmide", "pyramid", "pirámide"], ["piramide", "pyramid"], 10, { shape: "pyramid" }),
  e("windmill", "structure", "🌬️", 1, "#F5F7FC", ["moinho", "windmill", "molino"], ["moinho", "windmill", "molino"], 10, { shape: "windmill", floors: 4 }),
  e("fountain", "structure", "⛲", 1, "#7ADCF5", ["fonte", "fountain", "fuente"], ["fonte", "fountain", "fuente"], 8, { shape: "fountain" }),
  e("planet", "structure", "🪐", 1, "#9565F5", ["planeta", "planet", "planeta"], ["planeta", "planet"], 16, { shape: "planet", hover: 9 }),
  e("island", "structure", "🏝️", 1, "#4FB06D", ["ilha", "island", "isla"], ["ilha", "island", "isla"], 10, { shape: "island" }),
  // course pieces (created by build_course; also usable by name)
  e("platform", "structure", "🟦", 1, "#38A8FF", ["plataforma", "platform", "plataforma"], ["plataforma", "platform"], 3, { shape: "platform" }),
  e("spinner", "object", "🌀", 1, "#FF5869", ["obstáculo giratório", "spinner", "obstáculo giratorio"], ["spinner", "giratorio"], 3, { shape: "spinner" }),
  e("trophy", "object", "🏆", 1.2, "#FFD43B", ["troféu", "trophy", "trofeo"], ["trofeu", "trophy", "trofeo", "premio", "prize"], 1, { behavior: "bob" }),
  // procedural fallback
  e("mystery", "mystery", "✨", 1.2, "#9565F5", ["criatura procedural", "procedural creature", "criatura procedural"], [], 3, { shape: "blob" }),
];

export const CATALOG: Record<string, CatalogEntry> = Object.fromEntries(ENTITIES.map((x) => [x.key, x]));
export const STRUCTURE_KEYS = ENTITIES.filter((x) => x.category === "structure" && x.key !== "platform").map((x) => x.key);
export const SPAWNABLE_KEYS = ENTITIES.filter((x) => x.key !== "mystery").map((x) => x.key);

export function entityName(key: string, lang: Lang): string {
  const c = CATALOG[key];
  return c ? c.names[LANG_INDEX[lang]] : key;
}

export const COLORS: Record<string, { hex: string; words: string[] }> = {
  red: { hex: "#FF5869", words: ["vermelho", "vermelha", "red", "rojo", "roja"] },
  blue: { hex: "#38A8FF", words: ["azul", "blue"] },
  green: { hex: "#36CF83", words: ["verde", "green"] },
  yellow: { hex: "#FFD43B", words: ["amarelo", "amarela", "yellow", "amarillo", "amarilla"] },
  purple: { hex: "#9565F5", words: ["roxo", "roxa", "purple", "violet", "violeta", "morado", "morada", "lilas"] },
  pink: { hex: "#FF8FC7", words: ["rosa", "pink", "rosado", "rosada", "rosinha"] },
  orange: { hex: "#FF8A4C", words: ["laranja", "orange", "naranja"] },
  black: { hex: "#232B3B", words: ["preto", "preta", "black", "negro", "negra"] },
  white: { hex: "#F5F7FC", words: ["branco", "branca", "white", "blanco", "blanca"] },
  gray: { hex: "#9AA7B8", words: ["cinza", "gray", "grey", "gris"] },
  brown: { hex: "#8A5A3C", words: ["marrom", "brown", "cafe", "castanho"] },
  cyan: { hex: "#4DD6E0", words: ["ciano", "cyan", "turquesa", "turquoise", "celeste"] },
  rainbow: { hex: "rainbow", words: ["arco iris", "rainbow", "arcoiris", "colorido", "colorful", "multicolor", "multicolorido"] },
};

export const MATERIALS: Record<string, { color: string; words: string[] }> = {
  gold: { color: "#FFC83D", words: ["ouro", "dourado", "dourada", "gold", "golden", "oro", "dorado", "dorada"] },
  chocolate: { color: "#6B3A1E", words: ["chocolate"] },
  ice: { color: "#BFE9FF", words: ["gelo", "ice", "icy", "hielo", "congelado", "frozen"] },
  lava: { color: "#FF5A1F", words: ["lava", "magma"] },
  slime: { color: "#7CE05B", words: ["slime", "gosma"] },
  water: { color: "#3FA7FF", words: ["agua", "water"] },
  candy: { color: "#FF8FC7", words: ["doce", "candy", "caramelo", "sweet", "dulce", "algodao doce"] },
  glass: { color: "#BFE8FF", words: ["vidro", "glass", "cristal de vidro", "vidrio"] },
  wood: { color: "#A8743F", words: ["madeira", "wood", "wooden", "madera"] },
  stone: { color: "#8E97A6", words: ["pedra", "stone", "rock", "piedra", "roca"] },
  metal: { color: "#AEB8C6", words: ["metal", "aco", "steel", "acero", "ferro", "iron"] },
  neon: { color: "#7CFFD9", words: ["neon"] },
  grass: { color: "#4FB06D", words: ["grama", "grass", "relva", "hierba", "pasto"] },
  sand: { color: "#E8D08A", words: ["areia", "sand", "arena", "deserto", "desert"] },
  snow: { color: "#F2F8FF", words: ["neve", "snow", "nieve"] },
};
export const GROUND_MATERIALS = ["gold", "chocolate", "ice", "lava", "slime", "water", "candy", "glass", "wood", "stone", "metal", "neon", "grass", "sand", "snow"] as const;
export const ENTITY_MATERIALS = GROUND_MATERIALS;

export const SIZES: Record<string, { factor: number; relative?: boolean; words: string[] }> = {
  giant: { factor: 8, words: ["gigante", "gigantesco", "gigantesca", "enorme", "giant", "huge", "colossal", "massive", "titanic", "immense", "enormous", "gigantic", "monumental", "gigantes"] },
  big: { factor: 2.5, words: ["grande", "big", "large", "grandote"] },
  small: { factor: 0.5, words: ["pequeno", "pequena", "small", "little", "chico", "chica", "pequeno", "pequena"] },
  tiny: { factor: 0.25, words: ["minusculo", "tiny", "mini", "minuscule", "diminuto", "microscopico", "miniatura", "miniature", "mini"] },
  bigger: { factor: 1.7, relative: true, words: ["maior", "bigger", "larger", "mais grande", "mas grande", "aumente", "aumentar", "grow", "crescer", "cresca", "crece", "engrandece"] },
  smaller: { factor: 0.6, relative: true, words: ["menor", "smaller", "mais pequeno", "mas pequeno", "diminua", "diminuir", "shrink", "encolher", "encolha", "reduce", "reduzir"] },
};

export const COMPONENTS: Record<string, string[]> = {
  wings: ["asa", "wing", "ala"],
  horns: ["chifre", "horn", "cuerno", "corno"],
  tail: ["cauda", "tail", "cola", "rabo"],
  crown: ["coroa", "crown", "corona"],
  jetpack: ["jetpack", "mochila a jato", "jato"],
  wheels: ["roda", "wheel", "rueda"],
  hat: ["chapeu", "hat", "sombrero", "gorro"],
  rings: ["anel", "ring", "anillo", "aneis"],
  glow: ["brilho", "glow", "brillo", "brilhante", "glowing", "luminoso", "magico", "magica", "magic", "magical", "mágico"],
  emitter: [],
  vendor: [],
};
export const COMPONENT_KEYS = Object.keys(COMPONENTS);

export const BEHAVIORS: Record<string, string[]> = {
  follow: ["seguir", "segue", "seguem", "follow", "follows", "sigue", "seguirme", "seguir me", "sigan", "siga"],
  dance: ["dancar", "danca", "dancem", "dance", "dancing", "bailar", "baila", "bailen", "dancarem", "dancando", "dançar"],
  flee: ["fugir", "fuja", "foge", "flee", "huir", "huye", "escape"],
  orbit: ["orbitar", "orbita", "orbit", "orbite"],
  guard: ["proteger", "proteja", "guard", "vigilar", "defender", "defend"],
  wander: ["passear", "wander", "vagar", "caminhar", "walk", "pasear", "roam"],
  idle: ["parar", "pare", "stop", "stay", "ficar parado", "quedate", "quieto", "quieta"],
  race: ["corrida", "race", "carrera", "correr", "correndo", "racing"],
};
export const BEHAVIOR_KEYS = ["follow", "dance", "flee", "orbit", "guard", "wander", "idle", "race", "bob"] as const;

export const ABILITIES: Record<string, string[]> = {
  flight: ["voar", "voa", "voo", "fly", "flies", "flight", "flying", "volar", "vuela", "vuelo", "voam", "voe", "levitar", "levitate"],
  speed: ["velocidade", "speed", "rapido", "rapida", "fast", "veloz", "velocidad", "super velocidade", "super speed", "superspeed"],
  invisibility: ["invisivel", "invisible", "invisibilidade", "invisibilidad"],
  teleport: ["teleporte", "teleportar", "teleport", "teletransporte", "teletransportar", "teletransportarme"],
  shield: ["escudo", "shield"],
  superjump: ["super salto", "salto alto", "pular alto", "pulo alto", "high jump", "jump higher", "superjump", "saltar alto", "super pulo"],
  magnet: ["ima", "magnet", "iman", "magnetismo", "magnetism"],
  swim: ["na agua", "on water", "on the water", "sobre el agua", "en el agua", "nadar", "swim", "anda na agua"],
};
export const ABILITY_KEYS = Object.keys(ABILITIES);
export const PLAYER_ABILITY_KEYS = ["flight", "speed", "invisibility", "teleport", "shield", "superjump", "magnet", "swim"];

export const WEATHERS: Record<string, string[]> = {
  rain: ["chuva", "chover", "chovendo", "chova", "rain", "raining", "llover", "lluvia", "llueva", "llueve", "chovam"],
  snow: ["neve", "nevar", "nevando", "snow", "snowing", "nieve", "nieva"],
  fog: ["neblina", "nevoeiro", "fog", "foggy", "niebla"],
  storm: ["tempestade", "temporal", "storm", "stormy", "tormenta", "trovoada", "thunder"],
  rainbow: ["arco iris", "rainbow", "arcoiris"],
  clear: ["ceu limpo", "clear sky", "sunny", "ensolarado", "despejado", "soleado", "sol", "sun", "limpar o tempo"],
};
export const WEATHER_KEYS = Object.keys(WEATHERS);

export const DISASTERS: Record<string, string[]> = {
  tornado: ["tornado", "furacao", "hurricane", "huracan", "ciclone", "cyclone"],
  tsunami: ["tsunami", "maremoto", "onda gigante", "tidal wave"],
  flood: ["enchente", "inundacao", "flood", "inundacion", "dilubio"],
  earthquake: ["terremoto", "earthquake", "sismo", "tremor"],
  meteors: ["meteoro", "meteor", "meteorito", "meteorite", "asteroide", "asteroid", "meteoros"],
  volcano: ["vulcao", "volcano", "volcan", "erupcao", "eruption"],
  blackhole: ["buraco negro", "black hole", "agujero negro"],
};
export const DISASTER_KEYS = Object.keys(DISASTERS);

export const TIMES: Record<string, string[]> = {
  night: ["noite", "night", "noche", "anoitecer", "anoiteca", "escuro", "dark", "anochecer", "anochezca"],
  day: ["dia", "day", "daytime", "meio dia", "noon", "mediodia"],
  sunset: ["por do sol", "sunset", "atardecer", "entardecer", "pôr do sol"],
  dawn: ["amanhecer", "amanheca", "dawn", "amanecer", "amanezca", "alvorada", "sunrise", "nascer do sol"],
};
export const TIME_KEYS = Object.keys(TIMES);

export const MAP_META: Record<MapId, { names: [string, string, string]; words: string[]; strong: string[]; gravity: number; ground: { material: string; color: string }; sky: [string, string]; blurb: [string, string, string] }> = {
  reality_city: {
    names: ["Reality City", "Reality City", "Reality City"],
    words: ["cidade", "city", "ciudad", "reality city", "centro", "downtown"],
    strong: [],
    gravity: 1,
    ground: { material: "stone", color: "#7F8A9C" },
    sky: ["#7CC4FF", "#DDF1FF"],
    blurb: ["Cidade moderna com ruas, semáforos e arranha-céus.", "A modern city with roads, traffic lights and skyscrapers.", "Ciudad moderna con calles, semáforos y rascacielos."],
  },
  paradise_island: {
    names: ["Paradise Island", "Paradise Island", "Paradise Island"],
    words: ["ilha", "island", "isla", "paradise", "praia", "beach", "playa", "tropical"],
    strong: ["praia", "beach", "playa"],
    gravity: 1,
    ground: { material: "sand", color: "#EBD79A" },
    sky: ["#55C8FF", "#FFF1C9"],
    blurb: ["Ilha tropical com palmeiras, praia e mar.", "Tropical island with palms, beach and sea.", "Isla tropical con palmeras, playa y mar."],
  },
  magic_kingdom: {
    names: ["Magic Kingdom", "Magic Kingdom", "Magic Kingdom"],
    words: ["reino", "kingdom", "magic kingdom", "medieval", "reino magico"],
    strong: [],
    gravity: 1,
    ground: { material: "grass", color: "#58B96B" },
    sky: ["#A58BFF", "#FFE3F4"],
    blurb: ["Reino medieval mágico com pinheiros e muralhas.", "Magical medieval kingdom with pines and walls.", "Reino medieval mágico con pinos y murallas."],
  },
  outer_space: {
    names: ["Outer Space", "Outer Space", "Outer Space"],
    words: ["espaco", "space", "espacio", "lua", "moon", "luna", "marte", "mars", "outer space", "galaxia", "galaxy"],
    strong: ["lua", "moon", "luna", "espaco", "space", "espacio", "marte", "mars"],
    gravity: 0.4,
    ground: { material: "stone", color: "#6E7390" },
    sky: ["#0B1030", "#2A2F6B"],
    blurb: ["Superfície lunar com gravidade reduzida e estrelas.", "Lunar surface with low gravity and stars.", "Superficie lunar con gravedad reducida y estrellas."],
  },
  blank_reality: {
    names: ["Blank Reality", "Blank Reality", "Blank Reality"],
    words: ["blank", "vazio", "em branco", "livre", "blank reality", "vacio"],
    strong: [],
    gravity: 1,
    ground: { material: "grass", color: "#A9D8B0" },
    sky: ["#BFE3FF", "#F5F7FC"],
    blurb: ["Tela em branco para criar livremente.", "A blank canvas for free creation.", "Lienzo en blanco para crear libremente."],
  },
};

export const EFFECTS: Record<string, string[]> = {
  fireworks: ["fogos", "fireworks", "fuegos artificiales", "fogos de artificio", "firework"],
  confetti: ["festa", "party", "fiesta", "confete", "confetti", "celebracao", "celebration", "celebrar"],
  sparkles: ["brilhos", "sparkles", "chispas", "faiscas", "glitter"],
};
export const EFFECT_KEYS = ["fireworks", "confetti", "sparkles", "shockwave", "portal"] as const;

export const VERBS: Record<string, string[]> = {
  create: ["crie", "criar", "cria", "criem", "faca", "fazer", "faz", "gere", "gerar", "invoque", "invocar", "construa", "construir", "coloque", "colocar", "adicione", "adicionar", "bota", "botar", "aparecer", "apareca", "surgir", "surja", "create", "make", "build", "spawn", "generate", "summon", "add", "put", "place", "appear", "crear", "crea", "haz", "hacer", "genera", "construye", "pon", "agrega", "invoca", "aparezca", "aparece", "invente", "inventar", "invent", "construct", "monte", "montar", "desenhe", "draw", "dibuja"],
  want: ["quero", "queria", "desejo", "quiero", "want", "wanna", "gostaria", "preciso", "need", "necesito", "give me", "me de", "me da", "dame", "me dê", "bring me", "traga"],
  give: ["de", "da", "dar", "entregue", "give", "ponle", "ponerle", "dale", "equip", "equipe", "adicione", "add"],
  transform: ["transforme", "transformar", "transforma", "transform", "turn", "convert", "converta", "converter", "convierte", "convertir", "muda", "mude", "mudar", "troque", "trocar", "change", "cambia", "cambiar", "vire", "morph"],
  become: ["virar", "tornar", "torne", "become", "convertirme", "transformarme", "transformame"],
  paint: ["pinte", "pintar", "pinta", "paint", "colora", "colorir", "color", "colorea", "tinge", "tint", "deixe", "deixa", "deixar", "ponga", "ficar", "fique"],
  remove: ["remova", "remover", "apague", "apagar", "delete", "remove", "destroy", "destrua", "destruir", "elimine", "eliminar", "deletar", "borra", "elimina", "destruye", "sumir", "some", "tire", "tirar"],
  undo: ["desfaca", "desfazer", "undo", "deshacer", "deshaz", "reverter", "revert", "volte atras", "go back"],
  clear: ["limpe", "limpar", "clear", "reset", "reinicie", "reiniciar", "limpia", "limpiar", "reinicia", "resetar", "wipe"],
  go: ["va para", "vai para", "ir para", "go to", "travel to", "take me to", "viaje a", "ir a", "teleporte para", "me leve para", "leve me para", "lleva me a", "llevame a", "vamos para", "vamos a", "let s go to", "visit", "visitar", "mude para", "troque para", "change to", "switch to"],
  emit: ["solta", "solte", "soltar", "soltando", "emite", "emitir", "suelta", "sueltan", "suelte", "deja caer", "dejando caer", "drops", "drop", "shoots", "shoot", "emits", "lanza", "lanzar", "deixa cair", "leaves", "sprays", "spits", "cospe", "throws"],
  sell: ["vende", "vendendo", "vender", "sells", "sell", "selling", "vendiendo", "vendo"],
  guardedby: ["protegido por", "protegida por", "guarded by", "defended by", "protected by", "custodiado por", "protegido pelos", "protegida pelos", "protegido pelas", "protegida pelas", "protegido por", "protegidos por"],
  jump: ["pular", "pule", "pulo", "saltar", "salto", "salte", "jump", "jumps", "jumping", "salta", "pula", "pulando", "pulem"],
  gain: ["ganham", "ganhar", "ganha", "gain", "gains", "get", "gets", "gana", "ganan", "receive", "recebem", "recebe"],
  disappear: ["desaparece", "desaparecer", "disappears", "disappear", "desaparecen", "some quando", "vanishes", "vanish"],
};

export const MISC: Record<string, { type: string; words: string[] }> = {
  floating: { type: "modifier", words: ["flutuante", "floating", "flotante", "no ceu", "in the sky", "en el cielo", "ceu", "sky", "cielo", "nas nuvens", "in the clouds", "voadora"] },
  ground: { type: "ground", words: ["chao", "ground", "floor", "suelo", "piso", "solo"] },
  world: { type: "world", words: ["mundo", "world", "tudo", "everything", "todo", "terreno", "terrain", "cenario", "scenery", "mapa"] },
  ownworld: { type: "ownworld", words: ["proprio mundo", "own world", "propio mundo", "meu mundo", "my world", "mi mundo"] },
  floors: { type: "unit", words: ["andar", "floor", "storey", "story", "piso", "planta", "nivel", "level"] },
  towers: { type: "unit", words: ["torre", "tower"] },
  platforms: { type: "unit", words: ["plataforma", "platform"] },
  obstacles: { type: "unit", words: ["obstaculo", "obstacle", "obstaculos", "spinner"] },
  seconds: { type: "unit", words: ["segundo", "second", "seg", "sec", "s"] },
  minutes: { type: "unit", words: ["minuto", "minute", "min"] },
  course: { type: "course", words: ["parkour", "obstacle course", "pista de obstaculos", "percurso", "circuito"] },
  pronoun: { type: "pronoun", words: ["ele", "ela", "isso", "isto", "aquilo", "it", "him", "her", "them", "eles", "elas", "lo", "esto", "eso", "ello", "hazlo", "hazla", "dele", "dela", "they", "aquele", "aquela"] },
  self: { type: "self", words: ["me", "mim", "eu", "i", "myself", "yo", "mismo", "comigo", "migo", "meu", "minha", "my"] },
  all: { type: "all", words: ["todos", "todas", "tudo", "all", "every", "everyone", "everything", "todo", "toda", "cada um", "everybody"] },
  last: { type: "last", words: ["ultimo", "ultima", "last", "latest", "anterior", "previous", "recente", "recent", "ultimos"] },
  hazardlava: { type: "hazard", words: ["lava embaixo", "lava below", "lava debajo", "lava no chao", "lava abaixo", "com lava", "with lava", "con lava"] },
  prize: { type: "prize", words: ["premio", "prize", "trofeu", "trophy", "trofeo", "recompensa", "reward"] },
  gravityword: { type: "gravity", words: ["gravidade", "gravity", "gravedad"] },
  gravlow: { type: "gravlow", words: ["baixa", "low", "reduzida", "menos", "less", "lunar", "lua", "moon", "baja", "menor", "leve", "light", "weightless", "leveza"] },
  gravzero: { type: "gravzero", words: ["sem gravidade", "no gravity", "sin gravedad", "zero g", "antigravidade", "zero gravity", "zero gravidade", "weightless"] },
  gravhigh: { type: "gravhigh", words: ["alta", "high", "pesada", "heavy", "forte", "strong", "mais forte", "alto"] },
  gravinvert: { type: "gravinvert", words: ["invertida", "inverted", "invertir", "inverter", "inverta", "invertida", "invertido", "reverse", "reversa", "ao contrario"] },
  gravnormal: { type: "gravnormal", words: ["normal", "padrao", "default", "restaurar", "restore", "reset"] },
};

export type LexType = "entity" | "color" | "material" | "size" | "component" | "behavior" | "ability" | "weather" | "disaster" | "time" | "map" | "verb" | "effect" | "modifier" | "ground" | "world" | "ownworld" | "unit" | "course" | "pronoun" | "self" | "all" | "last" | "hazard" | "prize" | "gravity" | "gravlow" | "gravzero" | "gravhigh" | "gravinvert" | "gravnormal";
export interface LexEntry {
  type: LexType;
  key: string;
}

const single = new Map<string, LexEntry[]>();
const phrases = new Map<string, LexEntry[]>();

function add(word: string, entry: LexEntry) {
  const w = word
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[-_']/g, " ")
    .trim();
  if (!w) return;
  const map = w.includes(" ") ? phrases : single;
  const list = map.get(w) ?? [];
  if (!list.some((x) => x.type === entry.type && x.key === entry.key)) list.push(entry);
  map.set(w, list);
}

for (const en of ENTITIES) for (const w of en.words) add(w, { type: "entity", key: en.key });
for (const [k, v] of Object.entries(COLORS)) for (const w of v.words) add(w, { type: "color", key: k });
for (const [k, v] of Object.entries(MATERIALS)) for (const w of v.words) add(w, { type: "material", key: k });
for (const [k, v] of Object.entries(SIZES)) for (const w of v.words) add(w, { type: "size", key: k });
for (const [k, v] of Object.entries(COMPONENTS)) for (const w of v) add(w, { type: "component", key: k });
for (const [k, v] of Object.entries(BEHAVIORS)) for (const w of v) add(w, { type: "behavior", key: k });
for (const [k, v] of Object.entries(ABILITIES)) for (const w of v) add(w, { type: "ability", key: k });
for (const [k, v] of Object.entries(WEATHERS)) for (const w of v) add(w, { type: "weather", key: k });
for (const [k, v] of Object.entries(DISASTERS)) for (const w of v) add(w, { type: "disaster", key: k });
for (const [k, v] of Object.entries(TIMES)) for (const w of v) add(w, { type: "time", key: k });
for (const [k, v] of Object.entries(MAP_META)) for (const w of v.words) add(w, { type: "map", key: k });
for (const [k, v] of Object.entries(EFFECTS)) for (const w of v) add(w, { type: "effect", key: k });
for (const [k, v] of Object.entries(VERBS)) for (const w of v) add(w, { type: "verb", key: k });
for (const [k, v] of Object.entries(MISC)) for (const w of v.words) add(w, { type: v.type as LexType, key: k });

export const LEX_SINGLE = single;
export const LEX_PHRASES = phrases;
export const LEX_VOCAB: string[] = [...single.keys()];

/** CapabilityRegistry summary, used for suggestions and for the Discovery Book. */
export const CAPABILITIES = {
  actions: 19,
  entities: SPAWNABLE_KEYS.length,
  structures: STRUCTURE_KEYS.length,
  weathers: WEATHER_KEYS.length,
  disasters: DISASTER_KEYS.length,
  abilities: ABILITY_KEYS.length,
  maps: 5,
};

export const SUGGESTIONS: Record<Lang, string[]> = {
  pt: [
    "Crie um gato gigante", "Quero virar um dragão", "Faça chover pizzas", "Crie uma casa azul com cinco andares",
    "Transforme o chão em lava", "Quero voar", "Crie um castelo flutuante vermelho com quatro torres protegido por dragões",
    "Crie um cachorro que me segue e solta estrelas", "Faça um tornado", "Crie uma cidade no céu",
    "Quando alguém pular, crie uma estrela", "A cada dez segundos, apareça um pato", "Crie uma corrida com dez plataformas flutuantes e lava embaixo",
    "Faça uma festa na Lua", "Transforme a cidade em chocolate", "Faça todos os prédios dançarem", "Crie um planeta roxo com anéis",
  ],
  en: [
    "Create a giant cat", "I want to become a dragon", "Make it rain pizzas", "Build a blue house with five floors",
    "Turn the ground into lava", "I want to fly", "Create a floating red castle with four towers guarded by dragons",
    "Create a dog that follows me and drops stars", "Make a tornado", "Create a city in the sky",
    "When someone jumps, create a star", "Every ten seconds, spawn a duck", "Create a race with ten floating platforms and lava below",
    "Throw a party on the Moon", "Turn the city into chocolate", "Make all the buildings dance", "Create a purple planet with rings",
  ],
  es: [
    "Crea un gato gigante", "Quiero convertirme en dragón", "Haz llover pizzas", "Crea una casa azul con cinco pisos",
    "Convierte el suelo en lava", "Quiero volar", "Crea un castillo flotante rojo con cuatro torres protegido por dragones",
    "Crea un perro que me sigue y suelta estrellas", "Haz un tornado", "Crea una ciudad en el cielo",
    "Cuando alguien salte, crea una estrella", "Cada diez segundos, aparece un pato", "Crea una carrera con diez plataformas flotantes y lava debajo",
    "Haz una fiesta en la Luna", "Convierte la ciudad en chocolate", "Haz que todos los edificios bailen", "Crea un planeta morado con anillos",
  ],
};

export const MAP_SUGGESTIONS: Record<MapId, Record<Lang, string[]>> = {
  reality_city: { pt: ["Faça os prédios dançarem", "Crie um helicóptero"], en: ["Make the buildings dance", "Create a helicopter"], es: ["Haz bailar los edificios", "Crea un helicóptero"] },
  paradise_island: { pt: ["Crie um barco", "Faça chover pizzas"], en: ["Create a boat", "Make it rain pizzas"], es: ["Crea un barco", "Haz llover pizzas"] },
  magic_kingdom: { pt: ["Crie um dragão gigante", "Crie um unicórnio"], en: ["Create a giant dragon", "Create a unicorn"], es: ["Crea un dragón gigante", "Crea un unicornio"] },
  outer_space: { pt: ["Crie um foguete", "Faça chover meteoros"], en: ["Create a rocket", "Make meteors"], es: ["Crea un cohete", "Haz meteoros"] },
  blank_reality: { pt: ["Crie uma corrida de plataformas", "Crie uma cidade"], en: ["Create a platform race", "Create a city"], es: ["Crea una carrera de plataformas", "Crea una ciudad"] },
};
