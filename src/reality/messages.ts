import type { Lang } from "./types";

/** ResultReporter text: all player-facing strings produced by the engine, in pt/en/es. */
const I: Record<Lang, number> = { pt: 0, en: 1, es: 2 };

const T: Record<string, [string, string, string]> = {
  spawned: ["{n}× {name} criado(s).", "{n}× {name} created.", "{n}× {name} creado(s)."],
  built: ["{name} construído(a).", "{name} built.", "{name} construido(a)."],
  built_city: ["Cidade construída com {n} prédios.", "City built with {n} buildings.", "Ciudad construida con {n} edificios."],
  modified: ["{name} atualizado.", "{name} updated.", "{name} actualizado."],
  transformed: ["{from} virou {to}.", "{from} became {to}.", "{from} se convirtió en {to}."],
  you_transformed: ["Você virou {to}!", "You became {to}!", "¡Te convertiste en {to}!"],
  attached: ["{what} adicionado a {name}.", "{what} added to {name}.", "{what} añadido a {name}."],
  ability: ["Habilidade {what} ativa{for}.", "Ability {what} active{for}.", "Habilidad {what} activa{for}."],
  behavior: ["{name}: comportamento {what}.", "{name}: behavior {what}.", "{name}: comportamiento {what}."],
  weather: ["Clima: {what}.", "Weather: {what}.", "Clima: {what}."],
  weather_obj: ["Chuva de {what}!", "Raining {what}!", "¡Lluvia de {what}!"],
  disaster: ["Acontecimento: {what}! Dura {s}s e tudo se reconstrói depois.", "Event: {what}! Lasts {s}s and everything rebuilds afterwards.", "Evento: {what}. Dura {s}s y todo se reconstruye después."],
  gravity: ["Gravidade ×{v} por {s}s.", "Gravity ×{v} for {s}s.", "Gravedad ×{v} durante {s}s."],
  time: ["Horário: {what}.", "Time of day: {what}.", "Hora del día: {what}."],
  ground: ["O chão agora é {what}.", "The ground is now {what}.", "El suelo ahora es {what}."],
  world: ["O mundo virou {what}.", "The world turned into {what}.", "El mundo se convirtió en {what}."],
  rule: ["Regra criada: {what}", "Rule created: {what}", "Regla creada: {what}"],
  removed: ["{n} objeto(s) removido(s).", "{n} object(s) removed.", "{n} objeto(s) eliminado(s)."],
  cleared: ["Suas criações foram limpas.", "Your creations were cleared.", "Tus creaciones fueron limpiadas."],
  cleared_all: ["O mundo foi reiniciado.", "The world was reset.", "El mundo fue reiniciado."],
  undone: ["Desfeito: {what}.", "Undone: {what}.", "Deshecho: {what}."],
  effect: ["Efeito: {what}!", "Effect: {what}!", "Efecto: {what}."],
  map: ["Mapa alterado para {what}.", "Map changed to {what}.", "Mapa cambiado a {what}."],
  course: ["Percurso com {n} plataformas pronto! Chegue ao troféu.", "Course with {n} platforms ready! Reach the trophy.", "¡Recorrido con {n} plataformas listo! Llega al trofeo."],
  e_no_target: ["Não encontrei o objeto a que você se refere.", "I couldn't find the object you mean.", "No encontré el objeto al que te refieres."],
  e_unsupported_target: ["Isso não pode ser aplicado a esse alvo.", "That can't be applied to that target.", "Eso no se puede aplicar a ese objetivo."],
  e_needs_host: ["Em mundos com outras pessoas, só o anfitrião pode fazer isso.", "In worlds with other people, only the host can do that.", "En mundos con más gente, solo el anfitrión puede hacerlo."],
  e_not_owner: ["Você só pode alterar o que você criou.", "You can only change what you created.", "Solo puedes cambiar lo que creaste."],
  e_rules_full: ["O limite de regras do mundo foi atingido.", "This world reached its rule limit.", "Este mundo alcanzó su límite de reglas."],
  e_nothing_undo: ["Não há nada para desfazer.", "There is nothing to undo.", "No hay nada que deshacer."],
  e_undo_others: ["A última criação é de outra pessoa; só ela pode desfazer.", "The latest creation belongs to someone else; only they can undo it.", "La última creación es de otra persona; solo ella puede deshacerla."],
  e_limit: ["Limite de segurança atingido.", "Safety limit reached.", "Límite de seguridad alcanzado."],
  e_generic: ["Não consegui executar este passo.", "I couldn't execute this step.", "No pude ejecutar este paso."],
  n_evicted: ["Para economizar desempenho, {n} objeto(s) antigo(s) foram reciclados.", "To save performance, {n} old object(s) were recycled.", "Para ahorrar rendimiento, se reciclaron {n} objeto(s) antiguo(s)."],
  n_approx: ["Não conheço “{label}” ainda, então criei uma versão procedural aproximada.", "I don't know “{label}” yet, so I made a procedural approximation.", "Aún no conozco “{label}”, así que creé una aproximación procedural."],
  n_disappear: ["O comportamento “desaparecer ao atravessar” ainda não é suportado; criei só a construção.", "“Disappear when crossed” isn't supported yet; I only built the structure.", "“Desaparecer al cruzar” aún no está soportado; solo construí la estructura."],
  n_unparsed: ["Entendi parte do pedido. Não consegui: “{label}”.", "I understood part of your request. I couldn't do: “{label}”.", "Entendí parte del pedido. No pude: “{label}”."],
  n_secret: ["Segredo descoberto: {what}!", "Secret discovered: {what}!", "¡Secreto descubierto: {what}!"],
  r_rejected: ["Esse pedido não pode ser usado aqui. Tente outra ideia!", "That request can't be used here. Try another idea!", "Ese pedido no se puede usar aquí. ¡Prueba otra idea!"],
  r_injection: ["Instruções internas não podem ser alteradas por texto.", "Internal rules can't be changed by text.", "Las reglas internas no se pueden cambiar con texto."],
  r_pii: ["Links e contatos pessoais não são permitidos.", "Links and personal contacts are not allowed.", "No se permiten enlaces ni contactos personales."],
  r_empty: ["Escreva uma ideia para começar.", "Write an idea to begin.", "Escribe una idea para empezar."],
  r_too_long: ["Ideia muito longa (máx. {max} caracteres).", "Idea too long (max {max} characters).", "Idea demasiado larga (máx. {max} caracteres)."],
  r_incompatible: ["Ainda não sei fazer isso. Veja algumas sugestões que funcionam.", "I can't do that yet. Here are some ideas that work.", "Aún no sé hacer eso. Mira algunas ideas que funcionan."],
  r_cooldown: ["Aguarde {s}s para a próxima criação deste tipo.", "Wait {s}s before the next creation of this kind.", "Espera {s}s para la siguiente creación de este tipo."],
  r_rate: ["Calma! Muitos pedidos em pouco tempo.", "Easy! Too many requests in a short time.", "¡Calma! Demasiados pedidos en poco tiempo."],
  r_invalid: ["O plano gerado era inválido e foi bloqueado.", "The generated plan was invalid and was blocked.", "El plan generado era inválido y fue bloqueado."],
  r_scope: ["Esta ideia exige o escopo “{need}”. Troque o escopo e tente de novo.", "This idea needs the “{need}” scope. Switch scope and try again.", "Esta idea requiere el alcance “{need}”. Cambia el alcance e inténtalo de nuevo."],
  r_failed: ["Não foi possível executar. Nada foi alterado.", "Could not execute. Nothing was changed.", "No se pudo ejecutar. No se cambió nada."],
  r_partial: ["Executado parcialmente.", "Partially completed.", "Completado parcialmente."],
  r_done: ["Pronto!", "Done!", "¡Listo!"],
};

export function say(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const tpl = T[key]?.[I[lang]] ?? T.e_generic[I[lang]];
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

const TERMS: Record<string, Record<string, [string, string, string]>> = {
  ability: {
    flight: ["Voo", "Flight", "Vuelo"], speed: ["Super velocidade", "Super speed", "Súper velocidad"], invisibility: ["Invisibilidade", "Invisibility", "Invisibilidad"],
    teleport: ["Teleporte", "Teleport", "Teletransporte"], shield: ["Escudo", "Shield", "Escudo"], superjump: ["Super salto", "Super jump", "Súper salto"],
    magnet: ["Magnetismo", "Magnetism", "Magnetismo"], swim: ["Navegar na água", "Water travel", "Viajar por el agua"],
  },
  component: {
    wings: ["Asas", "Wings", "Alas"], horns: ["Chifres", "Horns", "Cuernos"], tail: ["Cauda", "Tail", "Cola"], crown: ["Coroa", "Crown", "Corona"], jetpack: ["Jetpack", "Jetpack", "Jetpack"],
    wheels: ["Rodas", "Wheels", "Ruedas"], hat: ["Chapéu", "Hat", "Sombrero"], rings: ["Anéis", "Rings", "Anillos"], glow: ["Brilho mágico", "Magic glow", "Brillo mágico"],
    emitter: ["Emissor de partículas", "Particle emitter", "Emisor de partículas"], vendor: ["Barraca de vendas", "Vending stall", "Puesto de venta"],
  },
  behavior: {
    follow: ["seguir", "follow", "seguir"], dance: ["dançar", "dance", "bailar"], flee: ["fugir", "flee", "huir"], orbit: ["orbitar", "orbit", "orbitar"], guard: ["proteger", "guard", "proteger"],
    wander: ["passear", "wander", "pasear"], idle: ["ficar parado", "stay", "quedarse quieto"], race: ["correr", "race", "correr"], bob: ["flutuar", "bob", "flotar"],
  },
  weather: {
    rain: ["chuva", "rain", "lluvia"], snow: ["neve", "snow", "nieve"], fog: ["neblina", "fog", "niebla"], storm: ["tempestade", "storm", "tormenta"], rainbow: ["arco-íris", "rainbow", "arcoíris"], clear: ["céu limpo", "clear sky", "cielo despejado"],
  },
  disaster: {
    tornado: ["Tornado", "Tornado", "Tornado"], tsunami: ["Tsunami", "Tsunami", "Tsunami"], flood: ["Enchente", "Flood", "Inundación"], earthquake: ["Terremoto", "Earthquake", "Terremoto"],
    meteors: ["Chuva de meteoros", "Meteor shower", "Lluvia de meteoros"], volcano: ["Vulcão", "Volcano", "Volcán"], blackhole: ["Buraco negro", "Black hole", "Agujero negro"],
  },
  time: { day: ["dia", "day", "día"], night: ["noite", "night", "noche"], sunset: ["pôr do sol", "sunset", "atardecer"], dawn: ["amanhecer", "dawn", "amanecer"], auto: ["ciclo automático", "automatic cycle", "ciclo automático"] },
  material: {
    gold: ["ouro", "gold", "oro"], chocolate: ["chocolate", "chocolate", "chocolate"], ice: ["gelo", "ice", "hielo"], lava: ["lava", "lava", "lava"], slime: ["gosma", "slime", "slime"],
    water: ["água", "water", "agua"], candy: ["doce", "candy", "dulce"], glass: ["vidro", "glass", "vidrio"], wood: ["madeira", "wood", "madera"], stone: ["pedra", "stone", "piedra"],
    metal: ["metal", "metal", "metal"], neon: ["neon", "neon", "neón"], grass: ["grama", "grass", "césped"], sand: ["areia", "sand", "arena"], snow: ["neve", "snow", "nieve"],
  },
  effect: { fireworks: ["fogos de artifício", "fireworks", "fuegos artificiales"], confetti: ["festa de confete", "confetti party", "fiesta de confeti"], sparkles: ["brilhos", "sparkles", "destellos"], shockwave: ["onda de choque", "shockwave", "onda de choque"], portal: ["portal", "portal", "portal"] },
  secret: {
    golden_universe: ["Golden Universe", "Golden Universe", "Golden Universe"], giant_reality: ["Giant Reality", "Giant Reality", "Giant Reality"], inverted_world: ["Inverted World", "Inverted World", "Inverted World"],
    the_nothing: ["The Nothing", "The Nothing", "The Nothing"], reality_error: ["Reality Error", "Reality Error", "Reality Error"],
  },
  trigger: { jump: ["quando alguém pular", "when someone jumps", "cuando alguien salte"], interval: ["a cada {s}s", "every {s}s", "cada {s}s"], weather: ["quando o clima mudar", "when the weather changes", "cuando cambie el clima"], disaster: ["quando um acontecimento começar", "when an event starts", "cuando empiece un evento"] },
};

export function term(lang: Lang, group: string, key: string): string {
  return TERMS[group]?.[key]?.[I[lang]] ?? key;
}
