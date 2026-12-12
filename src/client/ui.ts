import type { Lang } from "@/reality/types";

/** UI localisation (extensible: add a language object and it appears in Settings). */
const EN = {
  tagline: "Your imagination. Your reality.",
  play: "PLAY NOW", solo: "Solo world", friends: "Friends world", code: "World code", random: "Random", yourName: "Your name",
  chooseMap: "Choose a map", language: "Language", join: "Join",
  make: "MAKE IT REAL!", placeholder: "Type anything… “Create a giant purple cat”", scope: "Scope", personal: "Personal", global: "Global", studio: "Studio",
  scopeHelpPersonal: "Only things that affect you", scopeHelpGlobal: "Affects the whole world (shared cooldown)", scopeHelpStudio: "Experiments: courses and minigames",
  undo: "Undo", history: "History", favorites: "Favorites", noHistory: "Nothing yet — type your first idea!", noFav: "Tap ☆ to save ideas here.",
  players: "players", coins: "Reality Coins", level: "Lv", menu: "Menu", copy: "Copy link", copied: "Copied!",
  book: "Discovery Book", gallery: "Trending Ideas", profile: "Profile", settings: "Settings", help: "Help", studioBtn: "Studio course",
  sending: "Sending to the server…", stage_moderation: "Safety check", stage_language: "Language", stage_cache: "Cache", stage_interpret: "Interpreting", stage_validate: "Validating",
  stage_budget: "Budget", stage_execute: "Executing", stage_report: "Reporting",
  st_done: "Done", st_partial: "Partly done", st_failed: "Failed", st_rejected: "Blocked", st_incompatible: "Not supported yet", st_cooldown: "Cooldown", st_rate_limited: "Slow down", st_invalid: "Invalid plan",
  suggestions: "Try", close: "Close", discovered: "discovered", locked: "Not discovered yet", like: "Like", share: "Share", tryIt: "Try it", refresh: "Refresh", empty: "Nothing here yet.",
  saveName: "Save name", xp: "XP", title: "Title", commands: "Ideas made", titles: "Titles",
  reduceMotion: "Reduce motion", reduceFlashes: "Reduce flashes", shake: "Camera shake", quality: "Graphics", uiScale: "Interface size", volume: "Sound volume", auto: "Auto",
  low: "Low", medium: "Medium", high: "High",
  controls: "Controls", ctrl1: "WASD / arrows: move · Space: jump (or rise) · Shift: descend", ctrl2: "Fly button toggles flight · Teleport button dashes forward", ctrl3: "On touch: joystick + jump button",
  howTitle: "How to play", how1: "Type an idea in the big box and press MAKE IT REAL!", how2: "The engine understands Portuguese, English and Spanish, typos and references like “make it giant”.",
  how3: "Global ideas (weather, disasters, ground, map) have a shared cooldown.", how4: "Share the world code with friends to build together.",
  limits: "Honest limits", limit1: "It can't do literally anything: it composes from a catalog of real capabilities and tells you when it approximates.", limit2: "Destruction is visual only: everything rebuilds automatically.",
  credits: "Credits", creditsText: "TYPE ANYTHING! web edition — RealityOS engine, original procedural art. No third-party assets or code are bundled in the game client.",
  rules: "Active rules", noRules: "No custom rules", flyOn: "Flying", fly: "Fly", teleport: "Teleport", mapChanged: "Maps", hostOnly: "Only the host can change the map in shared worlds.",
  lava: "The floor is lava! Back to the start.", won: "You reached the trophy! +25 coins", levelUp: "Level up!", newDiscovery: "New discovery", secret: "Secret discovered", offline: "Connection problem. Retrying…",
  host: "Host", event: "Latest", by: "by", active: "Active",
};
type Dict = typeof EN;

const PT: Dict = {
  tagline: "Sua imaginação. Sua realidade.",
  play: "JOGAR AGORA", solo: "Mundo solo", friends: "Mundo com amigos", code: "Código do mundo", random: "Aleatório", yourName: "Seu nome",
  chooseMap: "Escolha um mapa", language: "Idioma", join: "Entrar",
  make: "MAKE IT REAL!", placeholder: "Digite qualquer coisa… “Crie um gato roxo gigante”", scope: "Escopo", personal: "Pessoal", global: "Global", studio: "Estúdio",
  scopeHelpPersonal: "Só o que afeta você", scopeHelpGlobal: "Afeta o mundo todo (cooldown compartilhado)", scopeHelpStudio: "Experimentos: percursos e minigames",
  undo: "Desfazer", history: "Histórico", favorites: "Favoritos", noHistory: "Nada ainda — digite sua primeira ideia!", noFav: "Toque em ☆ para guardar ideias aqui.",
  players: "jogadores", coins: "Reality Coins", level: "Nv", menu: "Menu", copy: "Copiar link", copied: "Copiado!",
  book: "Livro de Descobertas", gallery: "Ideias em Alta", profile: "Perfil", settings: "Configurações", help: "Ajuda", studioBtn: "Percurso Studio",
  sending: "Enviando ao servidor…", stage_moderation: "Segurança", stage_language: "Idioma", stage_cache: "Cache", stage_interpret: "Interpretando", stage_validate: "Validando",
  stage_budget: "Orçamento", stage_execute: "Executando", stage_report: "Relatório",
  st_done: "Concluído", st_partial: "Parcialmente concluído", st_failed: "Falhou", st_rejected: "Bloqueado", st_incompatible: "Ainda não suportado", st_cooldown: "Cooldown", st_rate_limited: "Mais devagar", st_invalid: "Plano inválido",
  suggestions: "Experimente", close: "Fechar", discovered: "descobertos", locked: "Ainda não descoberto", like: "Curtir", share: "Compartilhar", tryIt: "Testar", refresh: "Atualizar", empty: "Nada por aqui ainda.",
  saveName: "Salvar nome", xp: "XP", title: "Título", commands: "Ideias criadas", titles: "Títulos",
  reduceMotion: "Reduzir movimento", reduceFlashes: "Reduzir flashes", shake: "Tremor de câmera", quality: "Gráficos", uiScale: "Tamanho da interface", volume: "Volume do som", auto: "Auto",
  low: "Baixo", medium: "Médio", high: "Alto",
  controls: "Controles", ctrl1: "WASD / setas: mover · Espaço: pular (ou subir) · Shift: descer", ctrl2: "Botão Voar liga o voo · Botão Teleporte avança", ctrl3: "No toque: joystick + botão de pulo",
  howTitle: "Como jogar", how1: "Digite uma ideia na caixa grande e aperte MAKE IT REAL!", how2: "O motor entende português, inglês e espanhol, erros de digitação e referências como “deixe ele gigante”.",
  how3: "Ideias globais (clima, desastres, chão, mapa) têm cooldown compartilhado.", how4: "Compartilhe o código do mundo com amigos para construir juntos.",
  limits: "Limites honestos", limit1: "Não faz literalmente qualquer coisa: compõe a partir de um catálogo de capacidades reais e avisa quando aproxima.", limit2: "A destruição é só visual: tudo se reconstrói sozinho.",
  credits: "Créditos", creditsText: "TYPE ANYTHING! edição web — motor RealityOS, arte procedural original. Nenhum asset ou código de terceiros no cliente do jogo.",
  rules: "Regras ativas", noRules: "Sem regras personalizadas", flyOn: "Voando", fly: "Voar", teleport: "Teleporte", mapChanged: "Mapas", hostOnly: "Só o anfitrião pode trocar o mapa em mundos compartilhados.",
  lava: "O chão é lava! De volta ao início.", won: "Você chegou ao troféu! +25 moedas", levelUp: "Subiu de nível!", newDiscovery: "Nova descoberta", secret: "Segredo descoberto", offline: "Problema de conexão. Tentando de novo…",
  host: "Anfitrião", event: "Último", by: "por", active: "Ativo",
};

const ES: Dict = {
  ...EN,
  tagline: "Tu imaginación. Tu realidad.",
  play: "JUGAR YA", solo: "Mundo solo", friends: "Mundo con amigos", code: "Código del mundo", random: "Aleatorio", yourName: "Tu nombre", chooseMap: "Elige un mapa", language: "Idioma", join: "Entrar",
  placeholder: "Escribe cualquier cosa… “Crea un gato morado gigante”", scope: "Alcance", personal: "Personal", global: "Global", studio: "Estudio",
  scopeHelpPersonal: "Solo lo que te afecta a ti", scopeHelpGlobal: "Afecta a todo el mundo (cooldown compartido)", scopeHelpStudio: "Experimentos: recorridos y minijuegos",
  undo: "Deshacer", history: "Historial", favorites: "Favoritos", noHistory: "Nada aún — ¡escribe tu primera idea!", noFav: "Toca ☆ para guardar ideas aquí.",
  players: "jugadores", menu: "Menú", copy: "Copiar enlace", copied: "¡Copiado!", book: "Libro de Descubrimientos", gallery: "Ideas en Tendencia", profile: "Perfil", settings: "Ajustes", help: "Ayuda", studioBtn: "Recorrido Studio",
  sending: "Enviando al servidor…", stage_moderation: "Seguridad", stage_interpret: "Interpretando", stage_validate: "Validando", stage_execute: "Ejecutando", stage_report: "Informe", stage_budget: "Presupuesto", stage_language: "Idioma",
  st_done: "Completado", st_partial: "Parcialmente completado", st_failed: "Falló", st_rejected: "Bloqueado", st_incompatible: "Aún no soportado", st_cooldown: "Enfriamiento", st_rate_limited: "Más despacio", st_invalid: "Plan inválido",
  suggestions: "Prueba", close: "Cerrar", discovered: "descubiertos", locked: "Aún no descubierto", like: "Me gusta", share: "Compartir", tryIt: "Probar", refresh: "Actualizar", empty: "Nada por aquí todavía.",
  saveName: "Guardar nombre", commands: "Ideas creadas", titles: "Títulos", reduceMotion: "Reducir movimiento", reduceFlashes: "Reducir destellos", shake: "Temblor de cámara", quality: "Gráficos", uiScale: "Tamaño de la interfaz", volume: "Volumen", low: "Bajo", medium: "Medio", high: "Alto",
  controls: "Controles", ctrl1: "WASD / flechas: mover · Espacio: saltar (o subir) · Shift: bajar", ctrl2: "El botón Volar activa el vuelo · Teletransporte avanza", ctrl3: "En táctil: joystick + botón de salto",
  howTitle: "Cómo jugar", how1: "Escribe una idea en la caja grande y pulsa MAKE IT REAL!", how2: "El motor entiende portugués, inglés y español, errores de escritura y referencias como “hazlo gigante”.",
  how3: "Las ideas globales (clima, desastres, suelo, mapa) tienen enfriamiento compartido.", how4: "Comparte el código del mundo con amigos para construir juntos.",
  limits: "Límites honestos", limit1: "No hace literalmente cualquier cosa: compone desde un catálogo de capacidades reales y avisa cuando aproxima.", limit2: "La destrucción es solo visual: todo se reconstruye solo.",
  credits: "Créditos", creditsText: "TYPE ANYTHING! edición web — motor RealityOS, arte procedural original. Sin assets ni código de terceros en el cliente.",
  rules: "Reglas activas", noRules: "Sin reglas personalizadas", flyOn: "Volando", fly: "Volar", teleport: "Teletransporte", mapChanged: "Mapas", hostOnly: "Solo el anfitrión puede cambiar el mapa en mundos compartidos.",
  lava: "¡El suelo es lava! De vuelta al inicio.", won: "¡Llegaste al trofeo! +25 monedas", levelUp: "¡Subiste de nivel!", newDiscovery: "Nuevo descubrimiento", secret: "Secreto descubierto", offline: "Problema de conexión. Reintentando…",
  host: "Anfitrión", event: "Último", by: "por", active: "Activo",
};

export const UI: Record<Lang, Dict> = { en: EN, pt: PT, es: ES };
export type UiKey = keyof Dict;
export const LANGS: { id: Lang; label: string }[] = [
  { id: "pt", label: "Português" },
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
];
