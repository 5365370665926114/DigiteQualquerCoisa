--!strict
-- Schema validation: unknown actions / parameters / non-finite numbers / dangling references are rejected.
local GameConfig = require(script.Parent.Parent.Config.GameConfig)
local Catalog = require(script.Parent.Parent.Registry.Catalog)

local Validator = {}

type Spec = { kind: string, min: number?, max: number?, values: { string }?, required: boolean? }

local WEATHERS = { "rain", "snow", "fog", "storm", "clear" }
local TIMES = { "day", "night", "dawn", "sunset" }
local ABILITIES = { "flight", "speed" }

local SCHEMAS: { [string]: { target: string, params: { [string]: Spec } } } = {
	spawn_entity = { target = "optional", params = {
		entity = { kind = "entity", required = true },
		quantity = { kind = "int", min = 1, max = GameConfig.Limits.MaxQuantity },
		scale = { kind = "num", min = GameConfig.Limits.MinScale, max = GameConfig.Limits.MaxScale },
		colorName = { kind = "string" },
	} },
	modify_entity = { target = "required", params = {
		scale = { kind = "num", min = GameConfig.Limits.MinScale, max = GameConfig.Limits.MaxScale },
		colorName = { kind = "string" },
	} },
	grant_ability = { target = "required", params = {
		ability = { kind = "enum", values = ABILITIES, required = true },
		duration = { kind = "int", min = 5, max = 600 },
	} },
	set_weather = { target = "none", params = {
		weather = { kind = "enum", values = WEATHERS, required = true },
		duration = { kind = "int", min = 10, max = 300 },
	} },
	set_gravity = { target = "none", params = {
		value = { kind = "num", min = -1, max = 3, required = true },
		duration = { kind = "int", min = 10, max = 300 },
	} },
	set_time = { target = "none", params = {
		time = { kind = "enum", values = TIMES, required = true },
		duration = { kind = "int", min = 10, max = 300 },
	} },
	transform_ground = { target = "none", params = { material = { kind = "string", required = true } } },
	undo = { target = "none", params = {} },
}

local function finite(n: any): boolean
	return type(n) == "number" and n == n and n ~= math.huge and n ~= -math.huge
end

local function checkValue(spec: Spec, v: any): boolean
	if spec.kind == "num" or spec.kind == "int" then
		if not finite(v) then return false end
		if spec.kind == "int" and math.floor(v) ~= v then return false end
		return v >= (spec.min :: number) and v <= (spec.max :: number)
	elseif spec.kind == "enum" then
		return type(v) == "string" and table.find(spec.values :: { string }, v) ~= nil
	elseif spec.kind == "entity" then
		return type(v) == "string" and Catalog.get(v) ~= nil
	elseif spec.kind == "string" then
		return type(v) == "string" and #v <= 24
	end
	return false
end

function Validator.validate(plan: any): (boolean, string?)
	if type(plan) ~= "table" or plan.version ~= GameConfig.PlanVersion then
		return false, "version"
	end
	local ops = plan.operations
	if type(ops) ~= "table" or #ops < 1 or #ops > GameConfig.Limits.MaxOperations then
		return false, "operations"
	end
	local seen: { [string]: boolean } = {}
	for _, op in ops do
		local schema = SCHEMAS[op.action]
		if type(op.id) ~= "string" or schema == nil then
			return false, "unknown action"
		end
		if op.target ~= nil then
			if schema.target == "none" or type(op.target) ~= "string" then return false, "target" end
			if string.sub(op.target, 1, 1) == "$" and not seen[string.sub(op.target, 2)] then return false, "dangling reference" end
		elseif schema.target == "required" then
			return false, "target required"
		end
		for k, v in op.parameters do
			local spec = schema.params[k]
			if spec == nil or v == nil then
				if v ~= nil then return false, "unknown parameter " .. tostring(k) end
			elseif not checkValue(spec, v) then
				return false, "invalid parameter " .. tostring(k)
			end
		end
		for k, spec in schema.params do
			if spec.required and op.parameters[k] == nil then return false, "missing " .. k end
		end
		seen[op.id] = true
	end
	return true, nil
end

return Validator
