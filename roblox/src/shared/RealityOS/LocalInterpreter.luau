--!strict
--[[
	LocalInterpreter (Roblox edition) — tier-1, no external API. A deliberately SMALLER port of the
	TypeScript interpreter in /src/reality (which is the tested reference implementation).
	Supported here: spawn (quantity/size/color), modify last (pronouns), weather, ground material,
	gravity, time, abilities (flight/speed), undo. Output is the same versioned Plan JSON.
]]
local Catalog = require(script.Parent.Parent.Registry.Catalog)
local TextUtil = require(script.Parent.TextUtil)

export type Operation = { id: string, action: string, target: string?, parameters: { [string]: any } }
export type Plan = { version: number, intent: string, scope: string, operations: { Operation }, confidence: number }

local LocalInterpreter = {}

local CREATE = { crie = true, criar = true, faca = true, quero = true, create = true, make = true, build = true, spawn = true, crea = true, haz = true, quiero = true, want = true }
local PRONOUNS = { ele = true, ela = true, isso = true, it = true, him = true, her = true, lo = true }
local TIMES = { noite = "night", night = "night", noche = "night", dia = "day", day = "day", amanhecer = "dawn", dawn = "dawn", sunset = "sunset" }
local ABILITIES = { voar = "flight", fly = "flight", volar = "flight", velocidade = "speed", speed = "speed", rapido = "speed", fast = "speed" }

local function fuzzyEntity(token: string): Catalog.Entry?
	local exact = Catalog.findByWord(token)
	if exact then
		return exact
	end
	local singular = string.gsub(token, "s$", "")
	exact = Catalog.findByWord(singular)
	if exact then
		return exact
	end
	if #token < 5 then
		return nil -- very short words: transposition-only typos are not worth the false positives
	end
	local best: Catalog.Entry? = nil
	local bestD = 2
	for _, w in Catalog.allWords() do
		if #w >= 5 then
			local d = TextUtil.distance(token, w)
			if d < bestD then
				bestD = d
				best = Catalog.findByWord(w)
			end
		end
	end
	return best
end

function LocalInterpreter.interpret(text: string): Plan?
	local tokens = TextUtil.tokenize(text)
	if #tokens == 0 then
		return nil
	end
	local ops: { Operation } = {}
	local function add(action: string, params: { [string]: any }, target: string?): string
		local id = "op" .. (#ops + 1)
		table.insert(ops, { id = id, action = action, target = target, parameters = params })
		return id
	end

	local entity: Catalog.Entry? = nil
	local entityIndex = 0
	local color: Color3? = nil
	local colorName: string? = nil
	local scale: number? = nil
	local quantity: number? = nil
	local weather: string? = nil
	local ground: string? = nil
	local create, pronoun, undo = false, false, false
	local time: string? = nil
	local ability: string? = nil
	local gravity: number? = nil

	for i, tk in tokens do
		if CREATE[tk] then create = true end
		if PRONOUNS[tk] then pronoun = true end
		if tk == "undo" or tk == "desfazer" or tk == "desfaca" or tk == "deshacer" then undo = true end
		if Catalog.Colors[tk] then color = Catalog.Colors[tk]; colorName = tk end
		if Catalog.Sizes[tk] then scale = Catalog.Sizes[tk] end
		if Catalog.Weather[tk] then weather = Catalog.Weather[tk] end
		if Catalog.GroundMaterials[tk] then ground = tk end
		if TIMES[tk] then time = TIMES[tk] end
		if ABILITIES[tk] then ability = ABILITIES[tk] end
		if tk == "gravidade" or tk == "gravity" or tk == "gravedad" then gravity = 0.3 end
		local n = TextUtil.parseNumber(tk)
		if n and i < #tokens then quantity = n end
		if not entity then
			local found = fuzzyEntity(tk)
			if found then
				entity = found
				entityIndex = i
			end
		end
	end

	if undo then
		add("undo", {})
	elseif weather then
		add("set_weather", { weather = weather, duration = 90 })
	elseif gravity then
		add("set_gravity", { value = gravity, duration = 120 })
	elseif ground and not entity then
		add("transform_ground", { material = ground })
	elseif ability and not entity then
		add("grant_ability", { ability = ability, duration = 120 }, "@player")
	elseif time and not entity then
		add("set_time", { time = time, duration = 150 })
	elseif entity and not pronoun and (create or entityIndex == 1 or #tokens <= 4) then
		local id = add("spawn_entity", {
			entity = entity.key,
			quantity = math.clamp(quantity or 1, 1, 30),
			scale = scale,
			colorName = colorName,
		})
		if ability then
			add("grant_ability", { ability = ability }, "$" .. id)
		end
	elseif pronoun and (scale or colorName) then
		add("modify_entity", { scale = scale, colorName = colorName }, "@last")
	end

	if #ops == 0 then
		return nil
	end
	return {
		version = 1,
		intent = if #ops == 1 then ops[1].action else "create_composite_entity",
		scope = if ops[1].action == "spawn_entity" or ops[1].action == "modify_entity" then "personal" else "global",
		operations = ops,
		confidence = 0.85,
	}
end

return LocalInterpreter
