--!strict
-- Semantic catalog (Roblox edition). Every entity is built PROCEDURALLY from Parts (no third-party assets).
export type Entry = {
	key: string,
	category: string,
	words: { string },
	color: Color3,
	size: Vector3, -- body size in studs at scale 1
	shape: string, -- quadruped | biped | blob | vehicle | food | prop
	hover: number,
	flies: boolean,
	cost: number,
}

local function e(key: string, category: string, words: { string }, color: Color3, size: Vector3, shape: string, hover: number?, flies: boolean?, cost: number?): Entry
	return { key = key, category = category, words = words, color = color, size = size, shape = shape, hover = hover or 0, flies = flies or false, cost = cost or 2 }
end

local entities = {
		e("cat", "creature", { "gato", "gata", "cat", "kitten", "gatito" }, Color3.fromRGB(242, 166, 90), Vector3.new(2, 1.6, 3), "quadruped"),
		e("dog", "creature", { "cachorro", "cao", "dog", "puppy", "perro" }, Color3.fromRGB(201, 143, 91), Vector3.new(2, 1.8, 3.2), "quadruped"),
		e("dragon", "creature", { "dragao", "dragon" }, Color3.fromRGB(229, 72, 77), Vector3.new(4, 3, 7), "quadruped", 4, true, 6),
		e("horse", "creature", { "cavalo", "horse", "caballo" }, Color3.fromRGB(156, 107, 63), Vector3.new(2.4, 3.4, 5), "quadruped", 0, false, 3),
		e("duck", "creature", { "pato", "duck" }, Color3.fromRGB(111, 191, 115), Vector3.new(1.4, 1.4, 2), "blob"),
		e("unicorn", "creature", { "unicornio", "unicorn" }, Color3.fromRGB(245, 163, 213), Vector3.new(2.4, 3.4, 5), "quadruped", 0, false, 4),
		e("robot", "robot", { "robo", "robot" }, Color3.fromRGB(154, 167, 184), Vector3.new(2, 4, 1.4), "biped", 0, false, 4),
		e("alien", "creature", { "alienigena", "alien" }, Color3.fromRGB(110, 224, 160), Vector3.new(2, 4, 1.4), "biped"),
		e("pizza", "food", { "pizza" }, Color3.fromRGB(245, 179, 66), Vector3.new(2, 0.3, 2), "food", 0, false, 1),
		e("cake", "food", { "bolo", "cake", "pastel" }, Color3.fromRGB(247, 182, 210), Vector3.new(2, 1.4, 2), "food", 0, false, 1),
		e("star", "prop", { "estrela", "star", "estrella" }, Color3.fromRGB(255, 212, 59), Vector3.new(1.6, 1.6, 0.4), "prop", 3, false, 1),
		e("balloon", "prop", { "balao", "balloon", "globo" }, Color3.fromRGB(255, 88, 105), Vector3.new(1.6, 2, 1.6), "prop", 5, false, 1),
		e("car", "vehicle", { "carro", "car", "coche" }, Color3.fromRGB(229, 72, 77), Vector3.new(4, 2, 8), "vehicle", 0, false, 4),
		e("house", "structure", { "casa", "house" }, Color3.fromRGB(56, 168, 255), Vector3.new(14, 8, 14), "house", 0, false, 12),
		e("tower", "structure", { "torre", "tower" }, Color3.fromRGB(201, 184, 160), Vector3.new(8, 24, 8), "tower", 0, false, 12),
} :: { Entry }

local Catalog = {}
Catalog.Entities = entities

local byKey: { [string]: Entry } = {}
local byWord: { [string]: Entry } = {}
for _, entry in entities do
	byKey[entry.key] = entry
	for _, w in entry.words do
		byWord[w] = entry
	end
end

function Catalog.get(key: string): Entry?
	return byKey[key]
end

function Catalog.findByWord(word: string): Entry?
	return byWord[word]
end

function Catalog.allWords(): { string }
	local out = {}
	for w in byWord do
		table.insert(out, w)
	end
	return out
end

Catalog.Colors = {
	vermelho = Color3.fromRGB(255, 88, 105), red = Color3.fromRGB(255, 88, 105), rojo = Color3.fromRGB(255, 88, 105),
	azul = Color3.fromRGB(56, 168, 255), blue = Color3.fromRGB(56, 168, 255),
	verde = Color3.fromRGB(54, 207, 131), green = Color3.fromRGB(54, 207, 131),
	amarelo = Color3.fromRGB(255, 212, 59), yellow = Color3.fromRGB(255, 212, 59), amarillo = Color3.fromRGB(255, 212, 59),
	roxo = Color3.fromRGB(149, 101, 245), purple = Color3.fromRGB(149, 101, 245), morado = Color3.fromRGB(149, 101, 245),
	rosa = Color3.fromRGB(255, 143, 199), pink = Color3.fromRGB(255, 143, 199),
	laranja = Color3.fromRGB(255, 138, 76), orange = Color3.fromRGB(255, 138, 76), naranja = Color3.fromRGB(255, 138, 76),
	preto = Color3.fromRGB(35, 43, 59), black = Color3.fromRGB(35, 43, 59), negro = Color3.fromRGB(35, 43, 59),
	branco = Color3.fromRGB(245, 247, 252), white = Color3.fromRGB(245, 247, 252), blanco = Color3.fromRGB(245, 247, 252),
	dourado = Color3.fromRGB(255, 200, 61), gold = Color3.fromRGB(255, 200, 61),
} :: { [string]: Color3 }

Catalog.Sizes = {
	gigante = 6, giant = 6, enorme = 6, huge = 6, grande = 2.5, big = 2.5, large = 2.5,
	pequeno = 0.5, small = 0.5, little = 0.5, minusculo = 0.25, tiny = 0.25, mini = 0.25,
} :: { [string]: number }

Catalog.Weather = {
	chuva = "rain", chover = "rain", rain = "rain", lluvia = "rain",
	neve = "snow", snow = "snow", nieve = "snow",
	neblina = "fog", fog = "fog", niebla = "fog",
	tempestade = "storm", storm = "storm", tormenta = "storm",
} :: { [string]: string }

Catalog.GroundMaterials = {
	lava = { material = Enum.Material.Neon, color = Color3.fromRGB(255, 90, 31) },
	gelo = { material = Enum.Material.Ice, color = Color3.fromRGB(191, 233, 255) },
	ice = { material = Enum.Material.Ice, color = Color3.fromRGB(191, 233, 255) },
	hielo = { material = Enum.Material.Ice, color = Color3.fromRGB(191, 233, 255) },
	ouro = { material = Enum.Material.Metal, color = Color3.fromRGB(255, 200, 61) },
	gold = { material = Enum.Material.Metal, color = Color3.fromRGB(255, 200, 61) },
	oro = { material = Enum.Material.Metal, color = Color3.fromRGB(255, 200, 61) },
	chocolate = { material = Enum.Material.Slate, color = Color3.fromRGB(107, 58, 30) },
	grama = { material = Enum.Material.Grass, color = Color3.fromRGB(79, 176, 109) },
	grass = { material = Enum.Material.Grass, color = Color3.fromRGB(79, 176, 109) },
} :: { [string]: { material: Enum.Material, color: Color3 } }

return Catalog
